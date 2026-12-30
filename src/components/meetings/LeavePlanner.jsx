import React, { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { accountRequest } from "../../api";
import { parse } from "../../tasks";
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2027, i, 1).toLocaleDateString("fr-FR", { month: "long" }),
);
export default function LeavePlanner({ team, people, me, initialYear }) {
  const [year, setYear] = useState(initialYear),
    [data, setData] = useState({ periods: [], days: [] }),
    [draft, setDraft] = useState(null),
    [month, setMonth] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const req = useRef(0);
  const admin = me.role === "admin";
  const members = people.filter((p) => p.teamIds?.includes(team));
  async function load() {
    const id = ++req.current;
    setLoading(true);
    setError("");
    try {
      const result = await accountRequest(
        "leave?teamId=" + encodeURIComponent(team) + "&year=" + year,
      );
      if (id === req.current) setData(result);
    } catch (e) {
      if (id === req.current) setError(e.message);
    } finally {
      if (id === req.current) setLoading(false);
    }
  }
  useEffect(() => {
    setDraft(null);
    setData({ periods: [], days: [] });
    setMonth("");
    load();
    return () => {
      req.current++;
    };
  }, [team, year]);
  function edit(period) {
    setDraft(
      period || {
        person: members.some((p) => p.id === me.id)
          ? me.id
          : members[0]?.id || "",
        start: year + "-01-01",
        end: year + "-01-01",
      },
    );
    setError("");
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "leave" + (draft.id ? "/" + encodeURIComponent(draft.id) : ""),
        { ...draft, teamId: team },
        draft.id ? "PUT" : "POST",
      );
      setDraft(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(period) {
    if (
      !confirm(
        "Supprimer ce congé du planning ? Les réunions déjà enregistrées garderont leur historique.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "leave/" + encodeURIComponent(period.id),
        { revision: period.revision },
        "DELETE",
      );
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const inMonth = (period, value) =>
    !value ||
    (period.start <= year + "-" + value + "-31" &&
      period.end >= year + "-" + value + "-01");
  return (
    <section className="surface feature-section leave-planner">
      <div className="meeting-entry-head">
        <div>
          <h2>🌴 Congés dans l’année</h2>
          <p className="muted">
            Périodes posées, dates incluses. Les absences sont proposées dans
            les réunions quotidiennes.
          </p>
        </div>
        <label>
          Année
          <input
            type="number"
            aria-label="Année des congés"
            min={1900}
            max={9999}
            value={year}
            disabled={busy}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (value >= 1900 && value <= 9999) setYear(value);
            }}
          />
        </label>
        <button
          className="secondary"
          disabled={
            busy || loading || !members.some((p) => admin || p.id === me.id)
          }
          onClick={() => edit(null)}
        >
          <Plus size={16} />
          Poser un congé
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {draft && (
        <form className="leave-form" onSubmit={save}>
          <label>
            Personne
            <select
              aria-label="Personne du congé"
              value={draft.person}
              disabled={busy || !admin}
              onChange={(e) => setDraft({ ...draft, person: e.target.value })}
            >
              {members.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              {!members.some((p) => p.id === draft.person) && (
                <option value={draft.person}>{draft.personName}</option>
              )}
            </select>
          </label>
          <label>
            Début
            <input
              aria-label="Début du congé"
              type="date"
              required
              value={draft.start}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, start: e.target.value })}
            />
          </label>
          <label>
            Fin incluse
            <input
              aria-label="Fin du congé"
              type="date"
              required
              min={draft.start}
              value={draft.end}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, end: e.target.value })}
            />
          </label>
          <button className="primary" disabled={busy}>
            Enregistrer le congé
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => setDraft(null)}
          >
            <X size={15} />
            Annuler
          </button>
        </form>
      )}
      {loading ? (
        <p>Chargement des congés…</p>
      ) : (
        <>
          <div className="leave-months">
            {months.map((name, i) => {
              const value = String(i + 1).padStart(2, "0"),
                periods = data.periods.filter((p) => inMonth(p, value));
              return (
                <button
                  key={name}
                  className={month === value ? "selected" : ""}
                  aria-pressed={month === value}
                  onClick={() => setMonth(month === value ? "" : value)}
                >
                  <b>{name}</b>
                  <small>
                    {new Set(periods.map((p) => p.person)).size} personne
                    {new Set(periods.map((p) => p.person)).size > 1 ? "s" : ""}
                  </small>
                </button>
              );
            })}
          </div>
          {month && (
            <button className="link" onClick={() => setMonth("")}>
              Afficher toute l’année
            </button>
          )}
          <div className="leave-periods">
            {data.periods
              .filter((p) => inMonth(p, month))
              .map((period) => (
                <article className="leave-period" key={period.id}>
                  <div>
                    <b>
                      {people.find((p) => p.id === period.person)?.name ||
                        period.personName}
                    </b>
                    <p>
                      Du {parse(period.start).toLocaleDateString("fr-FR")} au{" "}
                      {parse(period.end).toLocaleDateString("fr-FR")}
                    </p>
                  </div>
                  {(admin || period.person === me.id) && (
                    <div className="leave-actions">
                      <button
                        className="secondary"
                        aria-label={"Modifier le congé de " + period.personName}
                        disabled={busy}
                        onClick={() => edit(period)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="secondary delete-subtle delete-icon"
                        aria-label={
                          "Supprimer le congé de " + period.personName
                        }
                        disabled={busy}
                        onClick={() => remove(period)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </article>
              ))}
          </div>
          {!data.periods.filter((p) => inMonth(p, month)).length && (
            <p className="muted">
              Aucun congé posé pour {month ? "ce mois" : "cette année"}.
            </p>
          )}
          <details className="leave-observed">
            <summary>
              Vacances enregistrées dans les réunions ({data.days.length}{" "}
              journées-personnes)
            </summary>
            <p className="muted">
              Historique conservé lors de l’enregistrement de chaque réunion,
              distinct des périodes prévues ci-dessus.
            </p>
            {data.days.map((day) => (
              <p key={day.date + day.person}>
                {parse(day.date).toLocaleDateString("fr-FR")} · {day.personName}{" "}
                🌴
              </p>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
