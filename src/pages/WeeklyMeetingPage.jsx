import "./weekly-meeting.css";
import { categoryAccent } from "../../shared/category-colors";
import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Save,
  FolderOpen,
  CalendarDays,
  TriangleAlert,
  ScanEye,
  Palmtree,
  Check,
} from "lucide-react";
import { accountRequest } from "../api";
import { key, parse } from "../tasks";
import { groupProjects } from "../../shared/projects";
import LeavePlanner from "../components/meetings/LeavePlanner";
import WeeklyProjectRow from "../components/meetings/WeeklyProjectRow";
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
    [message, setMessage] = useState(""),
    [view, setView] = useState("projects");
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
  const lateCount = projects.reduce((n, p) => n + p.late, 0),
    reviewCount = projects.reduce((n, p) => n + p.review, 0);
  return (
    <div className="weekly-page weekly-v2">
      <div className="v1-controls">
        <label className="v1-team-field">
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
        <div className="v1-period">
          <div className="v1-period-nav">
            <button
              aria-label="Semaine précédente"
              disabled={busy}
              onClick={() => step(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <div>
              <span>Point hebdomadaire</span>
              <b>
                {parse(week).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}{" "}
                <span className="v1-period-dash">—</span>{" "}
                {end.toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </b>
            </div>
            <button
              aria-label="Semaine suivante"
              disabled={busy}
              onClick={() => step(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <label className="v1-week-picker">
            <CalendarDays size={13} />
            Choisir une date
            <input
              aria-label="Semaine de la réunion V1"
              type="date"
              value={week}
              disabled={busy}
              onChange={(e) => changeWeek(e.target.value)}
            />
          </label>
        </div>
        <div className="v1-period-actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => changeWeek(key(new Date()))}
          >
            Cette semaine
          </button>
          <select
            aria-label="Semaines enregistrées"
            disabled={busy}
            value={weeks.includes(week) ? week : ""}
            onChange={(e) => changeWeek(e.target.value)}
          >
            <option value="">Historique des semaines</option>
            {weeks.map((w) => (
              <option key={w} value={w}>
                Semaine du {parse(w).toLocaleDateString("fr-FR")}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="v1-summary-strip">
        <div className="v1-summary-item">
          <span className="v1-summary-icon">
            <FolderOpen size={18} />
          </span>
          <div>
            <b>{projects.length}</b>
            <span>Projets en cours</span>
          </div>
        </div>
        <div
          className={"v1-summary-item" + (lateCount ? " v1-summary-alert" : "")}
        >
          <span className="v1-summary-icon">
            <TriangleAlert size={18} />
          </span>
          <div>
            <b>{lateCount}</b>
            <span>Tâches en retard</span>
          </div>
        </div>
        <div className="v1-summary-item">
          <span className="v1-summary-icon">
            <ScanEye size={18} />
          </span>
          <div>
            <b>{reviewCount}</b>
            <span>En relecture</span>
          </div>
        </div>
      </div>
      <div className="v1-view-row">
        <nav
          className="project-tabs v1-view-tabs"
          aria-label="Vues de la réunion V1"
        >
          <button
            aria-pressed={view === "projects"}
            onClick={() => setView("projects")}
          >
            Projets <small>{projects.length}</small>
          </button>
          <button
            aria-pressed={view === "leave"}
            onClick={() => setView("leave")}
          >
            <Palmtree size={15} />
            Congés de l’équipe
          </button>
        </nav>
        {admin && view === "projects" && (
          <button
            className="primary v1-save"
            disabled={busy || loading || Boolean(error)}
            onClick={save}
          >
            <Save size={15} />
            {busy ? "Enregistrement…" : "Enregistrer le résumé"}
          </button>
        )}
      </div>
      <div hidden={view !== "projects"}>
        <div className="v1-snapshot-status">
          {meeting ? (
            <>
              <Check size={13} />
              <span>
                Résumé enregistré le{" "}
                {new Date(meeting.updatedAt).toLocaleString("fr-FR")} ·{" "}
                {meeting.updatedBy}
              </span>
            </>
          ) : (
            <>
              <span className="v1-status-dot" />
              <span>Préparation · situation actuelle de l’équipe</span>
            </>
          )}
          <span className="v1-snapshot-help">
            {meeting
              ? "État conservé pour cette semaine"
              : "L’enregistrement conservera cet état pour la semaine."}
          </span>
        </div>
        {error && (
          <p role="alert" className="v1-feedback">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="v1-feedback">
            {message}
          </p>
        )}
        {loading ? (
          <p className="empty">Chargement des projets…</p>
        ) : (
          groupProjects(projects).map((group) => (
            <section
              className="v1-category"
              key={group.category}
              style={{
                "--category-accent": categoryAccent(group.category, categories),
              }}
            >
              <div className="v1-category-heading">
                <h2>
                  <i />
                  {group.category}
                </h2>
                <span>
                  {group.projects.length} projet
                  {group.projects.length > 1 ? "s" : ""}
                </span>
              </div>
              <div className="v1-project-list">
                {group.projects.map((project) => (
                  <WeeklyProjectRow
                    key={project.id}
                    project={project}
                    busy={busy}
                    go={go}
                  />
                ))}
              </div>
            </section>
          ))
        )}
        {!loading && !error && !projects.length && (
          <p className="empty">Aucun projet en cours pour cette équipe.</p>
        )}
      </div>
      <div hidden={view !== "leave"}>
        <LeavePlanner
          key={team}
          team={team}
          people={people}
          me={me}
          initialYear={parse(week).getFullYear()}
        />
      </div>
    </div>
  );
}
