import React from "react";
const initials = (n) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
export default function Avatar({ p, people }) {
  return (
    <span
      title={p?.name || "Non assignée"}
      className={
        "avatar a" +
        (Math.max(
          0,
          people.findIndex((x) => x.id === p?.id),
        ) %
          5)
      }
    >
      {p?.avatar ? (
        <img src={p.avatar} alt={p.name} />
      ) : p ? (
        initials(p.name)
      ) : (
        "–"
      )}
    </span>
  );
}
