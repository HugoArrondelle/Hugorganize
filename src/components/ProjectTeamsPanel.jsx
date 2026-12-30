import React from "react";
import Avatar from "./Avatar";
export default function ProjectTeamsPanel({ teams, people, tasks }) {
  const participants = people.filter((person) =>
    tasks.some((task) => task.person === person.id),
  );
  const groups = [...teams]
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .map((team) => ({
      ...team,
      people: participants.filter((person) =>
        person.teamIds?.includes(team.id),
      ),
    }));
  const ungrouped = participants.filter(
    (person) => !teams.some((team) => person.teamIds?.includes(team.id)),
  );
  if (ungrouped.length)
    groups.push({
      id: "unassigned-team",
      name: "Sans équipe",
      people: ungrouped,
    });
  return (
    <section className="surface project-teams-panel">
      <div className="section-head">
        <h2>Équipes et participants</h2>
        <span className="muted">
          {teams.length} équipe{teams.length > 1 ? "s" : ""} ·{" "}
          {participants.length} participant{participants.length > 1 ? "s" : ""}
        </span>
      </div>
      <p className="muted project-teams-description">
        Les personnes assignées aux tâches de ce projet sont regroupées par
        équipe.
      </p>
      {groups.map((group) => (
        <div className="project-team-group" key={group.id}>
          <h3>
            {group.name}
            <small>
              {group.people.length} participant
              {group.people.length > 1 ? "s" : ""}
            </small>
          </h3>
          {group.people.map((person) => {
            const count = tasks.filter(
              (task) => task.person === person.id && task.status !== "done",
            ).length;
            return (
              <div key={person.id} className="member-workload">
                <Avatar p={person} people={people} />
                <span>{person.name}</span>
                <b>
                  {count} tâche{count > 1 ? "s" : ""} ouverte
                  {count > 1 ? "s" : ""}
                </b>
              </div>
            );
          })}
          {!group.people.length && (
            <p className="muted project-team-empty">
              Aucun participant assigné à ce projet.
            </p>
          )}
        </div>
      ))}
      {!groups.length && <p className="empty">Aucune équipe à afficher.</p>}
    </section>
  );
}
