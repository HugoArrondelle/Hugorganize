import DeleteControl from "../components/DeleteControl";
import React, { useState } from "react";
import Avatar from "../components/Avatar";
import { ModalFrame } from "../components/DcrDialog";
import PersonEditor from "../components/PersonEditor";
import { accountRequest } from "../api";
export default function TeamPage({
  people,
  tasks,
  teams,
  me,
  refresh,
  projects,
}) {
  const [team, setTeam] = useState("all"),
    [editing, setEditing] = useState(null),
    [teamForm, setTeamForm] = useState(null),
    [error, setError] = useState("");
  const admin = me.role === "admin";
  async function saveTeam(e) {
    e.preventDefault();
    try {
      await accountRequest(
        "teams" + (teamForm.id ? "/" + teamForm.id : ""),
        { name: teamForm.name },
        teamForm.id ? "PUT" : "POST",
      );
      await refresh();
      setTeamForm(null);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <div className="team-toolbar">
        <select
          aria-label="Filtrer par équipe"
          value={team}
          onChange={(e) => setTeam(e.target.value)}
        >
          <option value="all">Toutes mes équipes</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        {admin && (
          <>
            <button
              className="secondary"
              onClick={() => setTeamForm({ name: "" })}
            >
              Nouvelle équipe
            </button>
            <button
              className="primary"
              onClick={() => setEditing({ new: true })}
            >
              Ajouter un membre
            </button>
          </>
        )}
      </div>
      <div className="team-summaries">
        {teams
          .filter((t) => team === "all" || team === t.id)
          .map((t) => (
            <section className="surface" key={t.id}>
              <h2>{t.name}</h2>
              <p className="muted">
                {people.filter((p) => p.teamIds.includes(t.id)).length} membres
                · {projects.filter((p) => p.teamId === t.id).length} projets
              </p>
              {admin && (
                <>
                <DeleteControl subtle me={me} path={"teams/" + t.id} label="Supprimer l’équipe" description={"Supprimer « " + t.name + " » ? Les profils sont conservés. Une équipe contenant des projets doit d’abord être vidée."} refresh={refresh} after={() => setTeam("all")} />
                <button className="link" onClick={() => setTeamForm(t)}>
                  Renommer
                </button></>
              )}
            </section>
          ))}
      </div>
      <div className="cards">
        {people
          .filter((p) => team === "all" || p.teamIds.includes(team))
          .map((p) => (
            <article className="person-card" key={p.id}>
              <Avatar p={p} people={people} />
              <h3>{p.name}</h3>
              {admin && <>
                {p.teamIds.map((id) => <DeleteControl subtle key={id} me={me} path={"teams/" + id + "/members/" + p.id} label={"Retirer de " + (teams.find((t) => t.id === id)?.name || id)} description={"Retirer « " + p.name + " » de cette équipe ? Ses tâches dans cette équipe seront non assignées. Son profil sera conservé."} refresh={refresh} />)}
                {p.id !== me.id && <DeleteControl subtle me={me} path={"people/" + p.id} label="Supprimer le profil" description={"Supprimer définitivement « " + p.name + " » et ses accès ? Ses tâches seront conservées et non assignées."} refresh={refresh} />}
              </>}
              <span
                className={"pill " + (p.role === "admin" ? "review" : "todo")}
              >
                {p.role === "admin" ? "Admin" : "User"}
              </span>
              <p className="muted">{p.email || "E-mail à renseigner"}</p>
              <small>
                {
                  tasks.filter((t) => t.person === p.id && t.status !== "done")
                    .length
                }{" "}
                tâches ouvertes
              </small>
              <p className="muted">
                {teams
                  .filter((t) => p.teamIds.includes(t.id))
                  .map((t) => t.name)
                  .join(" · ") || "Aucune équipe"}
              </p>
              {!p.hasAccount && admin && (
                <p className="muted">
                  {p.role === "admin"
                    ? "Admin · identifiants à configurer"
                    : "Accès direct · sans mot de passe"}
                </p>
              )}
              {(admin || p.id === me.id) && (
                <button className="secondary" onClick={() => setEditing(p)}>
                  Modifier le profil
                </button>
              )}
            </article>
          ))}
      </div>
      {editing && (
        <ModalFrame
          title={editing.new ? "Nouveau membre" : "Modifier le profil"}
          close={() => setEditing(null)}
        >
          <PersonEditor
            person={editing.new ? null : editing}
            me={me}
            people={people}
            teams={teams}
            saved={async () => {
              await refresh();
              setEditing(null);
            }}
          />
        </ModalFrame>
      )}
      {teamForm && (
        <ModalFrame
          title={teamForm.id ? "Renommer l’équipe" : "Nouvelle équipe"}
          close={() => setTeamForm(null)}
        >
          <form onSubmit={saveTeam}>
            <label>
              Nom de l’équipe
              <input
                required
                maxLength={60}
                value={teamForm.name}
                onChange={(e) =>
                  setTeamForm({ ...teamForm, name: e.target.value })
                }
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary">Enregistrer l’équipe</button>
          </form>
        </ModalFrame>
      )}
    </>
  );
}
