import { randomUUID } from "node:crypto";
import { db, list, put, saveItem } from "./database.mjs";
export const categoryKey = (name) =>
  typeof name === "string" ? name.trim().toLocaleLowerCase("fr") : "";
export function findCategory(name) {
  return list("categories").find(
    (c) => categoryKey(c.name) === categoryKey(name),
  );
}
export function ensureCategories() {
  const names = [
    ...list("projects").map((p) => p.category),
    ...list("templates").map((t) => t.project?.category),
  ];
  for (const row of db.prepare("SELECT data FROM trash").all())
    for (const r of JSON.parse(row.data).records || [])
      if (r.kind === "projects") names.push(r.item.category);
  for (const name of names)
    if (typeof name === "string" && name.trim() && !findCategory(name))
      put("categories", { id: randomUUID(), name: name.trim() });
}

export function categoryReferences(name) {
  const matches = (value) => categoryKey(value) === categoryKey(name);
  return {
    projects: list("projects").filter((p) => matches(p.category)),
    templates: list("templates").filter((t) => matches(t.project?.category)),
    trash: db
      .prepare("SELECT id,data FROM trash")
      .all()
      .filter((row) =>
        (JSON.parse(row.data).records || []).some(
          (r) => r.kind === "projects" && matches(r.item.category),
        ),
      ),
  };
}
export function replaceCategory(name, replacement) {
  const refs = categoryReferences(name);
  for (const p of refs.projects)
    saveItem("projects", { ...p, category: replacement });
  for (const t of refs.templates)
    saveItem("templates", {
      ...t,
      project: { ...t.project, category: replacement },
    });
  for (const row of refs.trash) {
    const entry = JSON.parse(row.data);
    for (const r of entry.records || [])
      if (
        r.kind === "projects" &&
        categoryKey(r.item.category) === categoryKey(name)
      )
        r.item.category = replacement;
    db.prepare("UPDATE trash SET data=? WHERE id=?").run(
      JSON.stringify(entry),
      row.id,
    );
  }
}
