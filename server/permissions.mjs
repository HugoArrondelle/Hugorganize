import { findItem, list, put, saveItem } from "./database.mjs";
export const isAdmin = (user) => user?.role === "admin";
export const memberOf = (user, teamId) =>
  Boolean(user?.teamIds?.includes(teamId));
export function canSeeProject(user, project) {
  return Boolean(project && (isAdmin(user) || memberOf(user, project.teamId)));
}
export function canEditTask(user, task) {
  const project = findItem("projects", task.project);
  return (
    canSeeProject(user, project) &&
    !project.archivedAt &&
    (isAdmin(user) || task.person === user.id)
  );
}
export function canAssign(personId, project) {
  const person = findItem("people", personId);
  return (
    !personId ||
    Boolean(person && (isAdmin(person) || memberOf(person, project?.teamId)))
  );
}
export function migrateTeams() {
  if (!list("teams").length)
    put("teams", { id: "team-default", name: "Équipe principale" });
  const defaultId = list("teams")[0].id;
  for (const p of list("people"))
    if (!p.teamIds)
      saveItem("people", {
        ...p,
        teamIds: [defaultId],
        role: p.id === "u0" ? "admin" : "user",
        email: p.email || "",
        avatar: p.avatar || "",
      });
  for (const p of list("projects"))
    if (!p.teamId) saveItem("projects", { ...p, teamId: defaultId });
}
