import React, { useEffect, useState } from "react";
import { accountRequest } from "../api";
import { ModalFrame } from "../components/DcrDialog";
export function AuditList({ item, people = [], hideTitle = false }) {
  const [entries, setEntries] = useState([]),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const read = () =>
      accountRequest(
        "audit" + (item ? "?item=" + encodeURIComponent(item) : ""),
      )
        .then((v) => active && setEntries(v))
        .catch((e) => active && setError(e.message));
    read();
    const timer = setInterval(read, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [item]);
  const labels = {
    name: "Nom",
    date: "Échéance",
    deadline: "Échéance du projet",
    status: "Statut",
    person: "Responsable",
    steps: "Étapes",
    dcr: "Relectures",
    reviewCycle: "Cycle",
    teamId: "Équipe",
    color: "Couleur",
    category: "Catégorie",
    warningDays: "Délai d’alerte",
    details: "Organisation",
    comments: "Commentaires",
  };
  const value = (field, v) =>
    field === "person"
      ? people.find((p) => p.id === v)?.name || v || "Non assignée"
      : String(v || "—");
  return (
    <section className="surface feature-section">
      {!hideTitle && <h2>Historique des modifications</h2>}
      {error && <p role="alert">{error}</p>}
      {!entries.length && (
        <p className="muted">Aucune modification enregistrée.</p>
      )}
      <ul className="activity-list">
        {entries.map((e) => (
          <li key={e.id}>
            <b>{e.name}</b> ·{" "}
            {
              {
                create: "Création",
                update: "Modification",
                delete: "Mise à la corbeille / suppression",
              }[e.action]
            }
            <p className="muted">
              {e.actor.name} · {new Date(e.at).toLocaleString("fr-FR")}
            </p>
            <small>{e.fields.map((f) => labels[f] || f).join(" · ")}</small>
            {Object.entries(e.changes).map(([field, v]) => (
              <p key={field}>
                {labels[field] || field} : {value(field, v.before)} →{" "}
                {value(field, v.after)}
              </p>
            ))}
          </li>
        ))}
      </ul>
      <p className="muted">
        Les 500 dernières modifications sont affichées. Le suivi commence à
        l’installation de cette fonctionnalité.
      </p>
    </section>
  );
}
export default function SafetyPage({ me, refresh, people, teams }) {
  const [restoreTeams, setRestoreTeams] = useState({});
  const [trash, setTrash] = useState([]),
    [error, setError] = useState(""),
    [file, setFile] = useState(null),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const load = () => accountRequest("trash").then(setTrash);
  useEffect(() => {
    if (me.role === "admin") load().catch((e) => setError(e.message));
  }, [me.role]);
  if (me.role !== "admin") return <p>Cette page est réservée aux admins.</p>;
  async function restore(id) {
    setBusy(true);
    setError("");
    try {
      await accountRequest("trash/" + id + "/restore", {
        teamId: restoreTeams[id],
      });
      await load();
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function restoreBackup() {
    setBusy(true);
    setError("");
    try {
      const data = JSON.parse(await file.text());
      await accountRequest("backup/restore", data);
      window.location.reload();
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
        <h2>Corbeille</h2>
        <p className="muted">
          Restaurez un projet avec ses tâches et ses relectures, ou une tâche
          seule. Aucune purge automatique.
        </p>
        {!trash.length && <p>La corbeille est vide.</p>}
        {trash.map((e) => (
          <div className="feature-row" key={e.id}>
            <div>
              <b>{e.name}</b>
              <p className="muted">
                {e.kind === "projects" ? "Projet" : "Tâche"} · {e.actor} ·{" "}
                {new Date(e.at).toLocaleString("fr-FR")}
              </p>
            </div>
            {e.kind === "projects" && !teams.some((t) => t.id === e.teamId) && (
              <label>
                Équipe de restauration
                <select
                  aria-label={"Équipe de restauration pour " + e.name}
                  value={restoreTeams[e.id] || ""}
                  onChange={(event) =>
                    setRestoreTeams({
                      ...restoreTeams,
                      [e.id]: event.target.value,
                    })
                  }
                >
                  <option value="">Choisir une équipe…</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              className="secondary"
              disabled={
                busy ||
                (e.kind === "projects" &&
                  !teams.some((t) => t.id === e.teamId) &&
                  !restoreTeams[e.id])
              }
              onClick={() => restore(e.id)}
            >
              Restaurer
            </button>
          </div>
        ))}
      </section>
      <section className="surface feature-section">
        <h2>Sauvegarde et restauration</h2>
        <p>
          La sauvegarde contient les projets, tâches, profils, mots de passe
          hachés, modèles, corbeille et historique. Conservez ce fichier dans un
          emplacement privé.
        </p>
        <a className="secondary" href="/api/backup" download>
          Télécharger la sauvegarde complète
        </a>
        <label>
          Fichier de sauvegarde
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => setFile(e.target.files[0] || null)}
          />
        </label>
        <button
          className="secondary"
          disabled={!file || busy}
          onClick={() => setConfirm(true)}
        >
          Restaurer une sauvegarde…
        </button>
        <p className="muted">
          Une copie de secours est enregistrée dans .data/backups avant la
          restauration. Les sessions seront déconnectées.
        </p>
      </section>
      <AuditList people={people} />
      {confirm && (
        <ModalFrame
          title="Restaurer la sauvegarde"
          close={() => !busy && setConfirm(false)}
        >
          <p>
            Cette opération remplace toutes les données actuelles par le contenu
            de « {file?.name} ». Une copie de secours sera créée sur le serveur
            avant le remplacement.
          </p>
          <div className="delete-actions">
            {e.kind === "projects" && !teams.some((t) => t.id === e.teamId) && (
              <label>
                Équipe de restauration
                <select
                  aria-label={"Équipe de restauration pour " + e.name}
                  value={restoreTeams[e.id] || ""}
                  onChange={(event) =>
                    setRestoreTeams({
                      ...restoreTeams,
                      [e.id]: event.target.value,
                    })
                  }
                >
                  <option value="">Choisir une équipe…</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              className="secondary"
              disabled={
                busy ||
                (e.kind === "projects" &&
                  !teams.some((t) => t.id === e.teamId) &&
                  !restoreTeams[e.id])
              }
              onClick={() => setConfirm(false)}
            >
              Annuler
            </button>
            <button
              className="primary danger-button"
              disabled={busy}
              onClick={restoreBackup}
            >
              {busy ? "Restauration…" : "Remplacer et restaurer"}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </ModalFrame>
      )}
    </div>
  );
}
