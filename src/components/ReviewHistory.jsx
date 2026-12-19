import React from "react";
import { historyLabel } from "../../shared/dcr";
export default function ReviewHistory({ history, people, hideTitle = false }) {
  if (!history?.length) return null;
  return (
    <section className="surface review-history">
      {!hideTitle && <h2>Historique des relectures</h2>}
      <ol>
        {history.map((event, index) => (
          <li key={index}>
            <b>{historyLabel(event)}</b>
            <span>
              {people.find((p) => p.id === event.actor)?.name || event.actor} ·{" "}
              {new Date(event.at).toLocaleString("fr-FR")}
            </span>
            {event.note && <p>{event.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
