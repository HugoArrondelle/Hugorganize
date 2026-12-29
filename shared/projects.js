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

export function groupProjects(projects) {
  const groups = new Map();
  for (const p of projects) {
    const category = p.category?.trim() || "Sans catégorie",
      key = category.toLocaleLowerCase("fr");
    if (!groups.has(key)) groups.set(key, { category, projects: [] });
    groups.get(key).projects.push(p);
  }
  return [...groups.values()]
    .sort(
      (a, b) =>
        b.projects.length - a.projects.length ||
        a.category.localeCompare(b.category, "fr", { sensitivity: "base" }),
    )
    .map((group) => ({
      ...group,
      projects: group.projects.sort((a, b) =>
        a.name.localeCompare(b.name, "fr", {
          numeric: true,
          sensitivity: "base",
        }),
      ),
    }));
}
