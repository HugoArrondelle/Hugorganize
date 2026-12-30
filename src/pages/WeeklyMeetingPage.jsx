import "./meeting-accents.css";
import { categoryAccent } from "../../shared/category-colors";
import CategoryLabel from "../components/meetings/CategoryLabel";
import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Save, ArrowUpRight } from "lucide-react";
import { accountRequest } from "../api";
import { key, parse, statuses } from "../tasks";
import { groupProjects } from "../../shared/projects";
import LeavePlanner from "../components/meetings/LeavePlanner";
const monday = (value) => {
  const date = parse(value);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return key(date);
};
export default function WeeklyMeetingPage({
  teams,
  people,
  categories,
  me,
  go,
}) {
  const [team, setTeam] = useState(teams[0]?.id || ""),
    [week, setWeek] = useState(monday(key(new Date()))),
    [meeting, setMeeting] = useState(null),
    [projects, setProjects] = useState([]),
    [weeks, setWeeks] = useState([]),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const request = useRef(0);
  const admin = me.role === "admin";
  useEffect(() => {
    const id = ++request.current;
    setLoading(true);
    setMeeting(null);
    setProjects([]);
    setWeeks([]);
    setError("");
    setMessage("");
    if (!team) {
      setLoading(false);
      return;
    }
    accountRequest(
      "weekly-meetings?teamId=" + encodeURIComponent(team) + "&week=" + week,
    )
      .then((result) => {
        if (id !== request.current) return;
        setMeeting(result.meeting);
        setProjects(result.meeting?.projects || result.projects);
        setWeeks(result.weeks);
      })
      .catch((e) => {
        if (id === request.current) setError(e.message);
      })
      .finally(() => {
        if (id === request.current) setLoading(false);
      });
    return () => {
      request.current++;
    };
  }, [team, week]);
  function changeWeek(value) {
    if (value) setWeek(monday(value));
  }
  function step(n) {
    const date = parse(week);
    date.setDate(date.getDate() + n * 7);
    changeWeek(key(date));
  }
  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await accountRequest(
        "weekly-meetings/" + encodeURIComponent(team) + "/" + week,
        { revision: meeting?.revision || 0 },
        "PUT",
      );
      setMeeting(result);
      setProjects(result.projects);
      setWeeks((rows) => [...new Set([week, ...rows])].sort().reverse());
      setMessage("Résumé hebdomadaire enregistré.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const end = parse(week);
  end.setDate(end.getDate() + 6);
  if (!teams.length)
    return (
      <p className="empty">
        Rejoignez une équipe pour consulter les réunions V1.
      </p>
    );
  return (
    <div className="weekly-page">
      <div className="meeting-toolbar">
        <label>
          Équipe
          <select
            aria-label="Équipe de la réunion V1"
            value={team}
            disabled={busy}
            onChange={(e) => setTeam(e.target.value)}
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="secondary"
          aria-label="Semaine précédente"
          disabled={busy}
          onClick={() => step(-1)}
        >
          <ChevronLeft size={17} />
        </button>
        <label>
          Semaine du lundi
          <input
            type="date"
            aria-label="Semaine de la réunion V1"
            value={week}
            disabled={busy}
            onChange={(e) => changeWeek(e.target.value)}
          />
        </label>
        <button
          className="secondary"
          aria-label="Semaine suivante"
          disabled={busy}
          onClick={() => step(1)}
        >
          <ChevronRight size={17} />
        </button>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => changeWeek(key(new Date()))}
        >
          Cette semaine
        </button>
        <label>
          Semaines enregistrées
          <select
            aria-label="Semaines enregistrées"
            disabled={busy}
            value={weeks.includes(week) ? week : ""}
            onChange={(e) => changeWeek(e.target.value)}
          >
            <option value="">Choisir une semaine…</option>
            {weeks.map((w) => (
              <option key={w} value={w}>
                Semaine du {parse(w).toLocaleDateString("fr-FR")}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="surface feature-section weekly-overview">
        <div className="meeting-entry-head">
          <h2>
            Point hebdomadaire · {parse(week).toLocaleDateString("fr-FR")} au{" "}
            {end.toLocaleDateString("fr-FR")}
          </h2>
          {admin && !loading && (
            <button
              className="primary"
              disabled={busy || Boolean(error)}
              onClick={save}
            >
              <Save size={16} />
              {busy ? "Enregistrement…" : "Enregistrer le résumé"}
            </button>
          )}
        </div>
        <p className="muted">
          {meeting
            ? "État des projets conservé lors de l’enregistrement du " +
              new Date(meeting.updatedAt).toLocaleString("fr-FR")
            : "Préparation avec l’état actuel des projets en cours de l’équipe. Enregistrer capture leur état pour cette semaine."}
        </p>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {loading ? (
          <p>Chargement…</p>
        ) : (
          <div className="weekly-metrics">
            <span>
              <b>{projects.length}</b> projets en cours
            </span>
            <span>
              <b>{projects.reduce((n, p) => n + p.late, 0)}</b> tâches en retard
            </span>
            <span>
              <b>{projects.reduce((n, p) => n + p.review, 0)}</b> relectures
            </span>
          </div>
        )}
      </section>
      <LeavePlanner
        key={team}
        team={team}
        people={people}
        me={me}
        initialYear={parse(week).getFullYear()}
      />
      {!loading &&
        groupProjects(projects).map((group) => (
          <section
            className="weekly-category"
            key={group.category}
            style={{
              "--category-accent": categoryAccent(group.category, categories),
            }}
          >
            <h2>
              {group.category}{" "}
              <small className="muted">
                {group.projects.length} projet
                {group.projects.length > 1 ? "s" : ""}
              </small>
            </h2>
            <div className="weekly-project-grid">
              {group.projects.map((project) => (
                <article
                  className="surface feature-section weekly-project"
                  key={project.id}
                >
                  <div className="meeting-entry-head">
                    <div>
                      <CategoryLabel
                        category={project.category}
                        categories={categories}
                      />
                      <h3>{project.name}</h3>
                    </div>
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() => go(project.id)}
                    >
                      Ouvrir le projet
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                  <p>
                    Progression : <b>{project.progress} %</b> · {project.done}/
                    {project.total} tâches closes · {project.review} en
                    relecture
                  </p>
                  {project.deadline && (
                    <p>
                      Échéance projet :{" "}
                      {parse(project.deadline).toLocaleDateString("fr-FR")}
                    </p>
                  )}
                  {project.late > 0 && (
                    <p className="weekly-alert">
                      {project.late} tâche{project.late > 1 ? "s" : ""} en
                      retard
                    </p>
                  )}
                  <details>
                    <summary>Tâches ouvertes ({project.tasks.length})</summary>
                    {!project.tasks.length ? (
                      <p>Aucune tâche pour le moment.</p>
                    ) : (
                      <ul>
                        {project.tasks.map((task) => (
                          <li key={task.id}>
                            <b>{task.name}</b> · {task.person} ·{" "}
                            {statuses[task.status]} ·{" "}
                            {parse(task.date).toLocaleDateString("fr-FR")}
                            {task.late && " · En retard"}
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                </article>
              ))}
            </div>
          </section>
        ))}
      {!loading && !error && !projects.length && (
        <p className="empty">Aucun projet en cours pour cette équipe.</p>
      )}
    </div>
  );
}
