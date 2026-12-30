import "./meeting-accents.css";
import CategoryLabel from "../components/meetings/CategoryLabel";
import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Save,
  CalendarDays,
  Flag,
} from "lucide-react";
import { accountRequest } from "../api";
import { key, parse, due, taskDeadline } from "../tasks";
import MeetingPersonSection from "../components/meetings/MeetingPersonSection";
export default function MeetingsPage({
  teams,
  people,
  tasks,
  projects,
  categories,
  me,
  go,
}) {
  const [team, setTeam] = useState(teams[0]?.id || ""),
    [date, setDate] = useState(key(new Date())),
    [meeting, setMeeting] = useState(null),
    [entries, setEntries] = useState([]),
    [vacations, setVacations] = useState([]),
    [notes, setNotes] = useState(""),
    [days, setDays] = useState([]),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const request = useRef(0),
    dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const admin = me.role === "admin";
  async function load(background = false) {
    if (!team) return;
    const id = ++request.current;
    if (!background) setLoading(true);
    setError("");
    try {
      const result = await accountRequest(
        "meetings?teamId=" + encodeURIComponent(team) + "&date=" + date,
      );
      if (id !== request.current || dirtyRef.current) return;
      setMeeting(result.meeting);
      setEntries(result.meeting?.entries || []);
      setNotes(result.meeting?.notes || "");
      setVacations(
        result.meeting
          ? result.meeting.vacations || []
          : result.plannedVacations || [],
      );
      setDays(result.days);
      setDirty(false);
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }
  useEffect(() => {
    setMeeting(null);
    setEntries([]);
    setVacations([]);
    setNotes("");
    setDays([]);
    setDirty(false);
    load();
    return () => {
      request.current++;
    };
  }, [team, date]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!dirtyRef.current) load(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [team, date]);
  useEffect(() => {
    const handler = (event) => {
      if (dirtyRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);
  function leave(fn) {
    if (
      !dirty ||
      window.confirm(
        "Les modifications ne sont pas enregistrées. Changer de vue sans les enregistrer ?",
      )
    ) {
      setMessage("");
      setDirty(false);
      fn();
    }
  }
  function changeDate(value) {
    if (value) leave(() => setDate(value));
  }
  function stepDate(n) {
    const next = parse(date);
    next.setDate(next.getDate() + n);
    changeDate(key(next));
  }
  function update(id, k, v) {
    setEntries((rows) => rows.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
    setDirty(true);
    setMessage("");
  }
  function add(person) {
    setEntries((rows) => [
      ...rows,
      {
        id:
          globalThis.crypto?.randomUUID?.() ||
          "activity-" + Date.now() + "-" + Math.random().toString(36).slice(2),
        person,
        task: "",
        activity: "",
        blocker: "",
      },
    ]);
    setDirty(true);
    setMessage("");
  }
  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await accountRequest(
        "meetings/" + encodeURIComponent(team) + "/" + date,
        { revision: meeting?.revision || 0, entries, notes, vacations },
        "PUT",
      );
      setMeeting(result);
      setEntries(result.entries);
      setNotes(result.notes);
      setVacations(result.vacations || []);
      setDays((list) =>
        [
          { date, count: result.entries.length, updatedAt: result.updatedAt },
          ...list.filter((d) => d.date !== date),
        ].sort((a, b) => b.date.localeCompare(a.date)),
      );
      setDirty(false);
      setMessage("Réunion enregistrée.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const members = people.filter((p) => p.teamIds?.includes(team));
  const participants = members.map((p) => ({
    ...p,
    vacation: vacations.some((v) => v.person === p.id),
  }));
  for (const row of [...entries, ...vacations]) {
    if (!participants.some((p) => p.id === row.person)) {
      participants.push({
        id: row.person,
        vacation: vacations.some((v) => v.person === row.person),
        name:
          row.personName ||
          people.find((p) => p.id === row.person)?.name ||
          "Ancien membre",
      });
    }
  }
  participants.sort(
    (a, b) =>
      Number(Boolean(a.vacation)) - Number(Boolean(b.vacation)) ||
      Number(entries.some((r) => r.person === b.id)) -
        Number(entries.some((r) => r.person === a.id)) ||
      a.name.localeCompare(b.name, "fr"),
  );
  function toggleVacation(person) {
    setVacations((rows) =>
      person.vacation
        ? rows.filter((p) => p.person !== person.id)
        : [...rows, { person: person.id, personName: person.name }],
    );
    setDirty(true);
    setMessage("");
  }
  const available = tasks.filter((t) =>
    projects.some(
      (p) => p.id === t.project && p.teamId === team && !p.archivedAt,
    ),
  );
  const priorities = available
    .filter((t) => t.status !== "done")
    .sort(
      (a, b) =>
        taskDeadline(a).localeCompare(taskDeadline(b)) ||
        a.name.localeCompare(b.name, "fr"),
    )
    .slice(0, 6);
  function remove(id) {
    setEntries((rows) => rows.filter((row) => row.id !== id));
    setDirty(true);
    setMessage("");
  }
  if (!teams.length)
    return (
      <p className="empty">
        Rejoignez une équipe pour accéder aux réunions quotidiennes.
      </p>
    );
  return (
    <div className="meetings-page">
      <div className="meeting-toolbar">
        <label>
          Équipe
          <select
            aria-label="Équipe de la réunion"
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
        <div className="meeting-date-navigation">
          <button
            className="secondary"
            aria-label="Jour précédent"
            disabled={busy}
            onClick={() => stepDate(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <label>
            Date de réunion
            <input
              type="date"
              aria-label="Date de réunion"
              required
              value={date}
              disabled={busy}
              onChange={(e) => changeDate(e.target.value)}
            />
          </label>
          <button
            className="secondary"
            aria-label="Jour suivant"
            disabled={busy}
            onClick={() => stepDate(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => changeDate(key(new Date()))}
        >
          Aujourd’hui
        </button>
      </div>
      <div className="meeting-layout">
        <section className="surface feature-section meeting-content">
          <div className="meeting-title">
            <div>
              <h2>
                {parse(date).toLocaleDateString("fr-FR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </h2>
              <p className="muted">
                {meeting
                  ? "Compte rendu enregistré"
                  : "Aucune réunion enregistrée pour ce jour"}
              </p>
            </div>
            <span className="pill doing">
              {entries.length} activité{entries.length > 1 ? "s" : ""}
            </span>
          </div>
          <p className="muted">
            Notez l’activité du jour et les blocages. Ce compte rendu conserve
            les noms des participants et des tâches au moment de
            l’enregistrement ; il ne réassigne pas les tâches.
          </p>
          <p className="muted">
            🌴 Les vacances concernent uniquement cette date. Cliquez sur
            Enregistrer la réunion pour conserver les absences du jour.
          </p>
          {!admin && (
            <p className="muted">
              Vous pouvez renseigner vos activités. Un admin peut organiser
              celles de toute l’équipe et modifier les notes collectives.
            </p>
          )}
          {error && (
            <div role="alert">
              <p>{error}</p>
              <button
                className="link"
                disabled={busy}
                onClick={() => leave(load)}
              >
                Recharger la réunion
              </button>
            </div>
          )}
          {message && <p role="status">{message}</p>}
          {loading ? (
            <p>Chargement de la réunion…</p>
          ) : (
            <>
              <div className="meeting-entries">
                {!participants.length && (
                  <p className="empty">
                    Cette équipe n’a pas encore de membres.
                  </p>
                )}
                {participants.map((person) => (
                  <MeetingPersonSection
                    key={team + date + person.id}
                    person={person}
                    people={people}
                    entries={entries.filter((row) => row.person === person.id)}
                    admin={admin}
                    me={me}
                    busy={busy}
                    limitReached={entries.length >= 100}
                    add={add}
                    toggleVacation={toggleVacation}
                    available={available}
                    projects={projects}
                    categories={categories}
                    tasks={tasks}
                    update={update}
                    remove={remove}
                    openTask={(id) => leave(() => go("task/" + id))}
                  />
                ))}
              </div>
              <label className="meeting-notes-label">
                Notes et décisions de la réunion
                <textarea
                  aria-label="Notes et décisions de la réunion"
                  maxLength={4000}
                  value={notes}
                  disabled={!admin || busy}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setDirty(true);
                    setMessage("");
                  }}
                />
              </label>
              <div className="meeting-save">
                <small className="muted">
                  {dirty
                    ? "Modifications non enregistrées"
                    : meeting
                      ? "Dernière mise à jour : " +
                        new Date(meeting.updatedAt).toLocaleString("fr-FR") +
                        " · " +
                        meeting.updatedBy
                      : ""}
                </small>
                <button
                  className="primary"
                  disabled={(!dirty && Boolean(meeting)) || busy}
                  onClick={save}
                >
                  <Save size={16} />
                  {busy ? "Enregistrement…" : "Enregistrer la réunion"}
                </button>
              </div>
            </>
          )}
        </section>
        <div
          className="meeting-sidebar"
          role="complementary"
          aria-label="Historique et priorités de la réunion"
        >
          <section className="surface feature-section meeting-history">
            <h2>
              <CalendarDays size={18} />
              Jours enregistrés
            </h2>
            {!days.length && (
              <p className="muted">
                L’historique apparaîtra après votre première réunion.
              </p>
            )}
            {days.map((day) => (
              <button
                className={
                  "meeting-history-day" + (day.date === date ? " selected" : "")
                }
                key={day.date}
                aria-current={day.date === date ? "date" : undefined}
                disabled={busy}
                onClick={() => changeDate(day.date)}
              >
                <b>
                  {parse(day.date).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </b>
                <small>
                  {day.count} activité{day.count > 1 ? "s" : ""}
                </small>
              </button>
            ))}
          </section>
          <section className="surface feature-section meeting-priorities">
            <h2>
              <Flag size={18} />
              Tâches prioritaires
            </h2>
            <p className="muted">
              Situation actuelle de l’équipe : les 6 tâches ouvertes aux
              échéances les plus proches, même en consultant une ancienne
              réunion.
            </p>
            {!priorities.length && (
              <p className="muted">Aucune tâche ouverte pour cette équipe.</p>
            )}
            {priorities.map((task) => {
              const state = due(task);
              return (
                <button
                  key={task.id}
                  className={
                    "meeting-priority" +
                    (state === "late"
                      ? " task-overdue"
                      : ["today", "soon"].includes(state)
                        ? " meeting-priority-soon"
                        : "")
                  }
                  disabled={busy}
                  onClick={() => leave(() => go("task/" + task.id))}
                >
                  <b>{task.name}</b>
                  <CategoryLabel
                    categories={categories}
                    category={
                      projects.find((p) => p.id === task.project)?.category
                    }
                  />
                  <small>
                    {projects.find((p) => p.id === task.project)?.name}
                  </small>
                  <small>
                    {people.find((p) => p.id === task.person)?.name ||
                      "Non assignée"}
                  </small>
                  <span>
                    {state === "late"
                      ? "En retard · "
                      : state === "today"
                        ? "Aujourd’hui · "
                        : "Échéance · "}
                    {parse(taskDeadline(task)).toLocaleDateString("fr-FR")}
                  </span>
                </button>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
