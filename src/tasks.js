const statuses = {
  todo: "À faire",
  doing: "En développement",
  review: "En relecture",
  done: "Clos",
};
const fmt = (d, opts) => new Intl.DateTimeFormat("fr-FR", opts).format(d);
const key = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const parse = (s) => new Date(s + "T12:00:00");
export const taskDeadline = (t) =>
  (t.status === "review" && t.details?.reviews?.[t.dcr?.round]?.date) || t.date;
function due(t) {
  const reviewDate =
    t.status === "review" && t.details?.reviews?.[t.dcr?.round]?.date;
  if (reviewDate)
    return reviewDate < key(new Date())
      ? "late"
      : reviewDate === key(new Date())
        ? "today"
        : "upcoming";
  if (t.dcr?.sentAt) return "sent";
  const today = key(new Date());
  return t.status === "done"
    ? "done"
    : t.date < today
      ? "late"
      : t.date === today
        ? "today"
        : "upcoming";
}
function inWeek(t) {
  const now = new Date(),
    end = new Date();
  end.setDate(now.getDate() + ((7 - now.getDay()) % 7));
  return (
    !t.dcr?.sentAt &&
    t.status !== "done" &&
    t.date >= key(now) &&
    t.date <= key(end)
  );
}
export { statuses, fmt, key, parse, due, inWeek };

export function daysLate(date) {
  const today = key(new Date()).split("-").map(Number),
    deadline = date.split("-").map(Number);
  return Math.max(
    0,
    Math.floor(
      (Date.UTC(today[0], today[1] - 1, today[2]) -
        Date.UTC(deadline[0], deadline[1] - 1, deadline[2])) /
        86400000,
    ),
  );
}
