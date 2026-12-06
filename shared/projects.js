export const projectStatuses = {
  active: "En cours",
  completed: "Terminé",
  archived: "Archivé",
};
export function projectStatus(project, tasks) {
  if (project.archivedAt) return "archived";
  const items = tasks.filter((task) => task.project === project.id);
  return items.length > 0 && items.every((task) => task.status === "done")
    ? "completed"
    : "active";
}
