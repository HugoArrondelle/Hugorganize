import React, { useEffect, useState } from "react";
import { accountRequest } from "../api";
import { key } from "../tasks";
import DeleteControl from "./DeleteControl";
export default function TemplatesPanel({
  me,
  projects,
  tasks,
  teams,
  refresh,
  go,
}) {
  const [templates, setTemplates] = useState([]),
    [name, setName] = useState(""),
    [kind, setKind] = useState("project"),
    [source, setSource] = useState(""),
    [chosen, setChosen] = useState(null),
    [target, setTarget] = useState(""),
    [team, setTeam] = useState(teams[0]?.id || ""),
    [date, setDate] = useState(key(new Date())),
    [newName, setNewName] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = () => accountRequest("templates").then(setTemplates);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await accountRequest("templates", { name, kind, source });
      await load();
      setName("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function apply(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await accountRequest("templates/" + chosen.id + "/apply", {
        name: newName,
        teamId: team,
        date,
        project: target,
      });
      await refresh();
      go(result.project);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="feature-stack">
      {error && <p role="alert">{error}</p>}
      <section className="surface feature-section">
        <h2>Modèles réutilisables</h2>
        <p className="muted">
          Les nouvelles tâches repartent à faire, sans responsable ni
          commentaires. Les échéances sont décalées depuis la date de départ
          choisie.
        </p>
        {!templates.length && <p>Aucun modèle enregistré.</p>}
        {templates.map((t) => (
          <div className="feature-row" key={t.id}>
            <b>{t.name}</b>
            <span>
              {{ project: "Projet", task: "Tâche", dcr: "DCR" }[t.kind]} ·{" "}
              {t.count} tâches
            </span>
            <button
              className="secondary"
              onClick={() => {
                setChosen(t);
                setNewName(t.name);
              }}
            >
              Utiliser
            </button>
            <DeleteControl
              me={me}
              path={"templates/" + t.id}
              label="Supprimer le modèle"
              description={
                "Supprimer le modèle « " +
                t.name +
                " » ? Les projets créés avec restent conservés."
              }
              refresh={load}
              iconOnly
              subtle
            />
          </div>
        ))}
      </section>
      <section className="surface feature-section">
        <h2>Créer un modèle depuis l’existant</h2>
        <form onSubmit={create}>
          <label>
            Nom du modèle
            <input
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Type
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setSource("");
              }}
            >
              <option value="project">Projet complet</option>
              <option value="dcr">DCR</option>
              <option value="task">Tâche</option>
            </select>
          </label>
          <label>
            Source
            <select
              required
              aria-label="Source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="">Choisir…</option>
              {(kind === "task" ? tasks : projects).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <button className="primary" disabled={busy}>
            Enregistrer le modèle
          </button>
        </form>
      </section>
      {chosen && (
        <section className="surface feature-section">
          <h2>Utiliser « {chosen.name} »</h2>
          <form onSubmit={apply}>
            {chosen.kind === "project" ? (
              <>
                <label>
                  Nom du projet
                  <input
                    required
                    maxLength={120}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </label>
                <label>
                  Équipe
                  <select
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <label>
                Projet cible
                <select
                  required
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">Choisir…</option>
                  {projects
                    .filter((p) => !p.archivedAt)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              Date de départ
              <input
                required
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              Créer depuis le modèle
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setChosen(null)}
            >
              Annuler
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
