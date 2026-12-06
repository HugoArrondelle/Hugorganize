import React from "react";
import Avatar from "../components/Avatar";

export default function TeamPage({ people, tasks }) {
  return (
    <div className="cards">
      {people.map((p) => (
        <div className="person-card" key={p.id}>
          <Avatar p={p} people={people} />
          <h3>{p.name}</h3>
          <small>
            {
              tasks.filter((t) => t.person === p.id && t.status !== "done")
                .length
            }{" "}
            tâches ouvertes
          </small>
        </div>
      ))}
    </div>
  );
}
