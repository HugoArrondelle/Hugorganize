import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Save,
  Trash2,
  ArrowUpRight,
  CalendarDays,
} from "lucide-react";
import { accountRequest } from "../api";
import { key, parse } from "../tasks";
export default function MeetingsPage({
  teams,
  people,
  tasks,
  projects,
  me,
  go,
}) {
  const [team, setTeam] = useState(teams[0]?.id || ""),
    [date, setDate] = useState(key(new Date())),
    [meeting, setMeeting] = useState(null),
    [entries, setEntries] = useState([]),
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
  async function load() {
    if (!team) return;
    const id = ++request.current;
    setLoading(true);
    setError("");
    try {
      const result = await accountRequest(
        "meetings?teamId=" + encodeURIComponent(team) + "&date=" + date,
      );
      if (id !== request.current || dirtyRef.current) return;
      setMeeting(result.meeting);
      setEntries(result.meeting?.entries || []);
      setNotes(result.meeting?.notes || "");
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
      if (!dirtyRef.current) load();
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
  function add() {
    setEntries((rows) => [
      ...rows,
      {
        id:
          globalThis.crypto?.randomUUID?.() ||
          "activity-" + Date.now() + "-" + Math.random().toString(36).slice(2),
        person: me.id,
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
        { revision: meeting?.revision || 0, entries, notes },
        "PUT",
      );
      setMeeting(result);
      setEntries(result.entries);
      setNotes(result.notes);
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
  const members = people.filter(
    (p) => p.role === "admin" || p.teamIds?.includes(team),
  );
  const available = tasks.filter(
    (t) =>
      projects.some((p) => p.id === t.project && p.teamId === team && !p.archivedAt),
  );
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
                {!entries.length && (
                  <p className="empty">
                    Ajoutez une activité pour commencer la réunion.
                  </p>
                )}
                {entries.map((row, index) => {
                  const editable = admin || row.person === me.id;
                  return (
                    <article className="meeting-entry" key={row.id}>
                      <div className="meeting-entry-head">
                        <b>Activité {index + 1}</b>
                        {editable && (
                          <button
                            className="delete-control delete-subtle delete-icon secondary"
                            aria-label={"Retirer l’activité " + (index + 1)}
                            disabled={busy}
                            onClick={() => {
                              setEntries(
                                entries.filter((r) => r.id !== row.id),
                              );
                              setDirty(true);
                              setMessage("");
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                      <fieldset disabled={busy || !editable}>
                        <div className="form-grid">
                          <label>
                            Personne
                            <select
                              aria-label={
                                "Personne de l’activité " + (index + 1)
                              }
                              value={row.person}
                              disabled={!admin || busy}
                              onChange={(e) =>
                                update(row.id, "person", e.target.value)
                              }
                            >
                              {members.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                              {!members.some((p) => p.id === row.person) && (
                                <option value={row.person}>
                                  {row.personName || "Ancien membre"}
                                </option>
                              )}
                            </select>
                          </label>
                          <label>
                            Tâche du jour
                            <select
                              aria-label={"Tâche de l’activité " + (index + 1)}
                              value={row.task}
                              onChange={(e) =>
                                update(row.id, "task", e.target.value)
                              }
                            >
                              <option value="">
                                Hors tâche / activité libre
                              </option>
                              {available.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {
                                    projects.find((p) => p.id === t.project)
                                      ?.name
                                  }{" "}
                                  · {t.name}
                                </option>
                              ))}
                              {row.task &&
                                !available.some((t) => t.id === row.task) && (
                                  <option value={row.task}>
                                    {row.projectName} · {row.taskName}{" "}
                                    (historique)
                                  </option>
                                )}
                            </select>
                          </label>
                        </div>
                        <label>
                          Activité prévue ou réalisée
                          <textarea
                            aria-label={
                              "Activité prévue ou réalisée " + (index + 1)
                            }
                            maxLength={2000}
                            value={row.activity}
                            placeholder="Ce que la personne fait aujourd’hui…"
                            onChange={(e) =>
                              update(row.id, "activity", e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Blocage / aide nécessaire
                          <input
                            aria-label={"Blocage de l’activité " + (index + 1)}
                            maxLength={1000}
                            value={row.blocker}
                            placeholder="Facultatif"
                            onChange={(e) =>
                              update(row.id, "blocker", e.target.value)
                            }
                          />
                        </label>
                      </fieldset>
                      {row.task && tasks.some((t) => t.id === row.task) && (
                        <button
                          className="link"
                          onClick={() => leave(() => go("task/" + row.task))}
                        >
                          Ouvrir la tâche
                          <ArrowUpRight size={14} />
                        </button>
                      )}
                      {row.personName && (
                        <small className="muted">
                          Lors de l’enregistrement : {row.personName}
                          {row.taskName ? " · " + row.taskName : ""}
                        </small>
                      )}
                    </article>
                  );
                })}
              </div>
              <button
                className="secondary"
                disabled={busy || entries.length >= 100}
                onClick={add}
              >
                <Plus size={16} />
                Ajouter une activité
              </button>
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
                  disabled={!dirty || busy}
                  onClick={save}
                >
                  <Save size={16} />
                  {busy ? "Enregistrement…" : "Enregistrer la réunion"}
                </button>
              </div>
            </>
          )}
        </section>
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
      </div>
    </div>
  );
}
