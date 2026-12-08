import React from "react";
import { key } from "../../tasks";
import { statuses } from "../../tasks";
import { reviews } from "../../../shared/dcr";
export const read = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
};
export const deadline = (t) =>
  (t.status === "review" && t.details?.reviews?.[t.dcr?.round]?.date) || t.date;
export function upcoming(tasks, me, days) {
  const today = key(new Date()),
    end = new Date();
  end.setDate(end.getDate() + days);
  return tasks.filter(
    (t) =>
      !t.projectArchived &&
      t.status !== "done" &&
      (!t.dcr?.sentAt || Boolean(t.details?.reviews?.[t.dcr?.round]?.date)) &&
      (t.person === me.id ||
        t.details?.reviews?.[t.dcr?.round]?.person === me.id ||
        t.dcr?.reviewer === me.id) &&
      deadline(t) >= today &&
      deadline(t) <= key(end),
  );
}
export function ReminderBanner({ tasks, me, go }) {
  const days = read("hug-reminders-" + me.id, 3),
    items = days >= 0 ? upcoming(tasks, me, days) : [];
  if (!items.length) return null;
  return (
    <button className="reminder-banner" onClick={() => go("planning/alerts")}>
      <b>
        {items.length} échéance{items.length > 1 ? "s" : ""} à anticiper
      </b>
      <span>Dans les {days} prochains jours · Voir mes rappels</span>
    </button>
  );
}
export function csv(rows, projects, people) {
  const cell = (value) => {
    let v = String(value ?? "");
    if (/^[=+@\-\t\r\n]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  const data = [
    [
      "Projet",
      "Tâche",
      "Responsable",
      "Statut",
      "Échéance",
      "Étape de relecture",
      "Bloquée",
      "Charge estimée (h)",
    ],
    ...rows.map((t) => [
      projects.find((p) => p.id === t.project)?.name,
      t.name,
      people.find((p) => p.id === t.person)?.name || "Non assignée",
      statuses[t.status],
      deadline(t),
      t.status === "review" ? reviews[t.dcr?.round] : "",
      t.details?.blockedReason || "",
      t.details?.estimate || 0,
    ]),
  ]
    .map((r) => r.map(cell).join(";"))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "hugorganize-taches-" + key(new Date()) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
