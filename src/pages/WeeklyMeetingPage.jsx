import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Save,
  CalendarDays,
  ArrowUpRight,
} from "lucide-react";
import { accountRequest } from "../api";
import { key, parse, statuses } from "../tasks";
const monday = (value) => {
  const date = parse(value);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return key(date);
};
export default function WeeklyMeetingPage({ teams, me, go }) {
  const [team, setTeam] = useState(teams[0]?.id || ""),
    [week, setWeek] = useState(monday(key(new Date()))),
    [meeting, setMeeting] = useState(null),
    [projects, setProjects] = useState([]),
    [weeks, setWeeks] = useState([]),
    [notes, setNotes] = useState(""),
    [dirty, setDirty] = useState(false),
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
    setNotes("");
    setWeeks([]);
    setError("");
    setMessage("");
    setDirty(false);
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
        setNotes(result.meeting?.notes || "");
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
  useEffect(() => {
    const handler = (event) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  function leave(fn) {
    if (
      !dirty ||
      confirm(
        "Les notes ne sont pas enregistrées. Continuer sans les enregistrer ?",
      )
    )
      fn();
  }
  function changeWeek(value) {
    if (value) leave(() => setWeek(monday(value)));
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
        { notes, revision: meeting?.revision || 0 },
        "PUT",
      );
      setMeeting(result);
      setProjects(result.projects);
      setNotes(result.notes);
      setWeeks((rows) => [...new Set([week, ...rows])].sort().reverse());
      setDirty(false);
      setMessage("Compte rendu hebdomadaire enregistré.");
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
    <div>
      <div className="meeting-toolbar">
        <label>
          Équipe
          <select
            aria-label="Équipe de la réunion V1"
            value={team}
            disabled={busy}
            onChange={(e) => leave(() => setTeam(e.target.value))}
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
      </div>
      <div className="meeting-layout">
        <section>
          <div className="surface feature-section weekly-notes">
            <h2>
              Point hebdomadaire · {parse(week).toLocaleDateString("fr-FR")} au{" "}
              {end.toLocaleDateString("fr-FR")}
            </h2>
            <p className="muted">
              {meeting
                ? "État des projets conservé lors de l’enregistrement du " +
                  new Date(meeting.updatedAt).toLocaleString("fr-FR")
                : "Préparation avec l’état actuel des projets en cours de l’équipe."}
            </p>
            {error && <p role="alert">{error}</p>}
            {message && <p role="status">{message}</p>}
            {loading ? (
              <p>Chargement…</p>
            ) : error && !projects.length ? (
              <p>Le résumé n’a pas pu être chargé.</p>
            ) : (
              <>
                <div className="weekly-metrics">
                  <span>
                    <b>{projects.length}</b> projets en cours
                  </span>
                  <span>
                    <b>{projects.reduce((n, p) => n + p.late, 0)}</b> tâches en
                    retard
                  </span>
                  <span>
                    <b>{projects.reduce((n, p) => n + p.review, 0)}</b>{" "}
                    relectures
                  </span>
                </div>
                <label>
                  Décisions et points à suivre
                  <textarea
                    aria-label="Notes de la réunion V1"
                    disabled={!admin || busy}
                    maxLength={10000}
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      setDirty(true);
                      setMessage("");
                    }}
                  />
                </label>
                {admin && (
                  <>
                    <p className="muted">
                      Enregistrer capture l’état actuel des projets avec ces
                      notes pour cette semaine. Un nouvel enregistrement
                      remplace le résumé de cette semaine.
                    </p>
                    <button className="primary" disabled={busy} onClick={save}>
                      <Save size={16} />
                      {busy
                        ? "Enregistrement…"
                        : "Enregistrer le point hebdomadaire"}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
          {!loading &&
            projects.map((project) => (
              <article
                className="surface feature-section weekly-project"
                key={project.id}
              >
                <div className="meeting-entry-head">
                  <div>
                    <small className="muted">{project.category}</small>
                    <h3>{project.name}</h3>
                  </div>
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => leave(() => go(project.id))}
                  >
                    Ouvrir le projet
                    <ArrowUpRight size={15} />
                  </button>
                </div>
                <p>
                  Progression : <b>{project.progress} %</b> · {project.done}/
                  {project.total} tâches closes · {project.review} en relecture
                </p>
                {project.deadline && (
                  <p>
                    Échéance projet :{" "}
                    {parse(project.deadline).toLocaleDateString("fr-FR")}
                  </p>
                )}
                {project.late > 0 && (
                  <p className="weekly-alert">
                    {project.late} tâche{project.late > 1 ? "s" : ""} en retard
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
          {!loading && !error && !projects.length && (
            <p className="empty">Aucun projet en cours pour cette équipe.</p>
          )}
        </section>
        <section className="surface feature-section meeting-history">
          <h2>
            <CalendarDays size={18} />
            Semaines enregistrées
          </h2>
          {!weeks.length && (
            <p className="muted">
              Enregistrez votre premier point hebdomadaire pour le retrouver
              ici.
            </p>
          )}
          {weeks.map((value) => (
            <button
              className={
                "meeting-history-day" + (value === week ? " selected" : "")
              }
              key={value}
              disabled={busy}
              aria-current={value === week ? "date" : undefined}
              onClick={() => changeWeek(value)}
            >
              Semaine du {parse(value).toLocaleDateString("fr-FR")}
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
