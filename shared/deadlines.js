export function deadlineState(task, today) {
  if (task.status === "done") return "done";
  const reviewDate =
    task.status === "review" && task.details?.reviews?.[task.dcr?.round]?.date;
  if (!reviewDate && task.dcr?.sentAt) return "sent";
  const date = reviewDate || task.date;
  if (date < today) return "late";
  if (date === today) return "today";
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  return days <= (task.warningDays ?? 3) ? "soon" : "upcoming";
}
