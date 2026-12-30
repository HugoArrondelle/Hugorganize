import PlanningHistory, {
  PlanningSummary,
} from "../components/planning/PlanningHistory";
import { projectProgress } from "../../shared/progress";
import { accountRequest } from "../api";
import { useState } from "react";
import React from "react";
import { ArrowRight, CheckCheck, Clock3, Layers, ScanEye } from "lucide-react";
import Avatar from "../components/Avatar";
import { due, fmt, parse, statuses, taskDeadline } from "../tasks";
import { nextAction } from "../../shared/dcr";

export default function ProjectOverview({
  project,
  teams,
  me,
  refresh,
  tasks,
  people,
  edit,
  chooseView,
}) {
  const [teamError, setTeamError] = useState("");
  async function assignTeam(teamId) {
    try {
      await accountRequest(
        "projects/" + project.id + "/team",
        { teamId },
        "PUT",
      );
      await refresh();
      setTeamError("");
    } catch (e) {
      setTeamError(e.message);
    }
  }
  const done = tasks.filter((t) => t.status === "done").length;
  const late = tasks.filter((t) => due(t) === "late");
  const next = tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => taskDeadline(a).localeCompare(taskDeadline(b)))
    .slice(0, 5);
  const percent = projectProgress(tasks);
  const comments = tasks
    .flatMap((task) =>
      (task.comments || []).map((comment) => ({ ...comment, task })),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
  const members = people.filter((p) => tasks.some((t) => t.person === p.id));
  return (
    <div className="project-overview">
      {me.role === "admin" ? (
        <label className="project-team-choice">
          Équipe du projet
          <select
            disabled={Boolean(project.archivedAt)}
            aria-label="Équipe du projet"
            value={project.teamId}
            onChange={(e) => assignTeam(e.target.value)}
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="muted">
          {teams.find((t) => t.id === project.teamId)?.name}
        </p>
      )}
      {teamError && <p role="alert">{teamError}</p>}
      <PlanningSummary project={project} />
      <div className="metrics">
        {[
          [Layers, "Tâches", tasks.length, "board"],
          [
            ScanEye,
            "En relecture",
            tasks.filter((t) => t.status === "review").length,
            "reviews",
          ],
          [CheckCheck, "Closes", done, "list"],
          [Clock3, "En retard", late.length, "recap"],
        ].map(([Icon, label, count, view]) => (
          <button
            key={label}
            className={
              "metric" +
              (label === "En retard" && count > 0 ? " metric-overdue" : "")
            }
            onClick={() => chooseView(view)}
          >
            <span className="overview-metric-label">
              <Icon size={18} />
              {label}
            </span>
            <strong>{count}</strong>
          </button>
        ))}
      </div>
      <div className="overview-grid">
        <section className="surface">
          <div className="section-head">
            <h2>Avancement du projet</h2>
            <strong>{percent} %</strong>
          </div>
          <div className={"track " + project.color}>
            <i style={{ width: percent + "%" }} />
          </div>
          <p className="muted">
            Progression estimée selon le développement, les étapes et les
            relectures.
          </p>
          <p className="muted">
            {done} tâche{done > 1 ? "s" : ""} close{done > 1 ? "s" : ""} sur{" "}
            {tasks.length}
          </p>
          <div className="status-breakdown">
            {Object.entries(statuses).map(([v, n]) => (
              <div key={v}>
                <span className={"pill " + v}>{n}</span>
                <b>{tasks.filter((t) => t.status === v).length}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="surface">
          <div className="section-head">
            <h2>Équipe du projet</h2>
            <span className="muted">{members.length} membres</span>
          </div>
          {members.map((p) => (
            <div key={p.id} className="member-workload">
              <Avatar p={p} people={people} />
              <span>{p.name}</span>
              <b>
                {
                  tasks.filter((t) => t.person === p.id && t.status !== "done")
                    .length
                }{" "}
                ouvertes
              </b>
            </div>
          ))}
          {!members.length && (
            <p className="empty">
              Les tâches assignées feront apparaître les membres ici.
            </p>
          )}
        </section>
      </div>
      <section className="surface project-next-deadlines">
        <div className="section-head">
          <h2>Prochaines échéances</h2>
          <button className="link" onClick={() => chooseView("recap")}>
            Tout le récapitulatif <ArrowRight size={14} />
          </button>
        </div>
        <div className="overview-deadline-table">
          <table>
            <thead>
              <tr>
                <th>Tâche / étape</th>
                <th>Responsable</th>
                <th>Statut</th>
                <th>Échéance</th>
              </tr>
            </thead>
            <tbody>
              {next.map((task) => {
                const state = due(task),
                  person = people.find((p) => p.id === task.person);
                return (
                  <tr
                    key={task.id}
                    className={
                      state === "late"
                        ? "task-overdue"
                        : ["today", "soon"].includes(state)
                          ? "task-soon"
                          : ""
                    }
                  >
                    <td>
                      <button className="task-name" onClick={() => edit(task)}>
                        {task.name}
                      </button>
                    </td>
                    <td>
                      <span className="inline">
                        <Avatar p={person} people={people} />
                        {person?.name || "Non assignée"}
                      </span>
                    </td>
                    <td>
                      <span className={"pill " + task.status}>
                        {statuses[task.status]}
                      </span>
                      {task.status === "review" && (
                        <small className="overview-review-step">
                          {nextAction(task)}
                        </small>
                      )}
                    </td>
                    <td className={"date " + state}>
                      {state === "late" ? "En retard · " : ""}
                      {fmt(parse(taskDeadline(task)), {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!next.length && <p className="empty">Aucune tâche ouverte.</p>}
      </section>
      <section className="surface project-comments">
        <h2>
          Commentaires du projet <small>({comments.length})</small>
        </h2>
        {!comments.length && (
          <p className="muted">Aucun commentaire dans ce projet.</p>
        )}
        {comments.map((c) => (
          <article className="comment" key={c.task.id + c.id}>
            <div className="comment-heading">
              <div>
                <b>{c.name}</b>
                <small className="muted">
                  {new Date(c.at).toLocaleString("fr-FR")}
                  {c.editedAt ? " · modifié" : ""}
                </small>
              </div>
              <button className="link" onClick={() => edit(c.task)}>
                {c.task.name}
                <ArrowRight size={14} />
              </button>
            </div>
            <p style={{ whiteSpace: "pre-wrap" }}>
              {c.body || "Ancien commentaire sans texte"}
            </p>
          </article>
        ))}
      </section>
      <PlanningHistory project={project} />
    </div>
  );
}
