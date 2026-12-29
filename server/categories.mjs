import { randomUUID } from "node:crypto";
import { db, list, put } from "./database.mjs";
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
