import { validPlanningHistory } from "../shared/planning.js";
import { isCategoryColor } from "../shared/category-colors.js";
import { validWeek } from "./weekly-meetings.mjs";
import { ensureCategories } from "./categories.mjs";
import { dateValid } from "./task-details.mjs";
import { Router } from "express";
import { randomUUID, createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { db, list, findItem, transaction, put } from "./database.mjs";
import { requireAdmin } from "./auth.mjs";
import { canAssign, canSeeProject } from "./permissions.mjs";
const router = Router();
export function moveToTrash(kind, item, user) {
  const records = [{ kind, item }];
  if (kind === "projects")
    for (const childKind of ["tasks", "dcr"])
      for (const child of list(childKind).filter((t) => t.project === item.id))
        records.push({ kind: childKind, item: child });
  const entry = {
    id: randomUUID(),
    kind,
    name: item.name,
    at: new Date().toISOString(),
    actor: user.name,
    records,
  };
  transaction(() => {
    db.prepare("INSERT INTO trash VALUES(?,?)").run(
      entry.id,
      JSON.stringify(entry),
    );
    for (const { kind, item } of records)
      db.prepare("DELETE FROM items WHERE kind=? AND id=?").run(kind, item.id);
  });
}
router.get("/api/trash", requireAdmin, (req, res) =>
  res.json(
    db
      .prepare("SELECT data FROM trash ORDER BY rowid DESC")
      .all()
      .map((r) => {
        const { records, ...entry } = JSON.parse(r.data);
        return {
          ...entry,
          teamId: records.find((r) => r.kind === "projects")?.item.teamId,
          count: records.length,
        };
      }),
  ),
);
router.post("/api/trash/:id/restore", requireAdmin, (req, res) => {
  const row = db
    .prepare("SELECT data FROM trash WHERE id=?")
    .get(req.params.id);
  if (!row) return res.sendStatus(404);
  const entry = JSON.parse(row.data),
    records = entry.records;
  if (req.body?.teamId) {
    if (!findItem("teams", req.body.teamId))
      return res
        .status(400)
        .json({ error: "Équipe de restauration invalide." });
    for (const record of records)
      if (record.kind === "projects") record.item.teamId = req.body.teamId;
  }
  if (
    records.some(({ item }) =>
      db.prepare("SELECT id FROM items WHERE id=?").get(item.id),
    )
  )
    return res
      .status(409)
      .json({ error: "Un élément de même identifiant existe déjà." });
  const restoredProjects = new Set(
    records.filter((r) => r.kind === "projects").map((r) => r.item.id),
  );
  if (
    records.some(({ kind, item }) =>
      kind === "projects"
        ? !findItem("teams", item.teamId)
        : !restoredProjects.has(item.project) &&
          !findItem("projects", item.project),
    )
  )
    return res.status(409).json({
      error: "Restaurez d’abord le projet parent ; son équipe doit exister.",
    });
  transaction(() => {
    for (const { kind, item } of records) {
      const next = structuredClone(item);
      if (kind === "tasks") {
        const project =
          records.find(
            (r) => r.kind === "projects" && r.item.id === next.project,
          )?.item || findItem("projects", next.project);
        if (!canAssign(next.person, project)) next.person = "";
        if (next.details?.reviews)
          next.details.reviews = Object.fromEntries(
            Object.entries(next.details.reviews).map(([round, r]) => [
              round,
              canAssign(r.person, project) ? r : { ...r, person: "" },
            ]),
          );
        if (next.dcr?.manager && !findItem("people", next.dcr.manager))
          next.dcr.manager = "";
        next.revision = (next.revision || 0) + 1;
      }
      put(kind, next);
    }
    db.prepare("DELETE FROM trash WHERE id=?").run(entry.id);
  });
  res.sendStatus(204);
});
router.get("/api/audit", (req, res) => {
  const entries = db
    .prepare("SELECT * FROM audit ORDER BY id DESC")
    .all()
    .filter((e) => {
      if (req.query.item && e.item !== req.query.item) return false;
      if (req.user.role === "admin") return true;
      if (e.kind !== "tasks") return false;
      const task = findItem("tasks", e.item);
      return (
        task && canSeeProject(req.user, findItem("projects", task.project))
      );
    })
    .slice(0, 500)
    .map((e) => {
      const before = JSON.parse(e.beforeData || "null"),
        after = JSON.parse(e.afterData || "null");
      const fields = [
        ...new Set([...Object.keys(before || {}), ...Object.keys(after || {})]),
      ].filter(
        (k) =>
          !["revision", "avatar"].includes(k) &&
          JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k]),
      );
      return {
        id: e.id,
        item: e.item,
        kind: e.kind,
        action: e.action,
        at: e.at,
        actor: JSON.parse(e.actor),
        name: after?.name || before?.name || e.item,
        fields,
        changes: Object.fromEntries(
          fields
            .filter((f) =>
              [
                "name",
                "date",
                "status",
                "person",
                "reviewCycle",
                "deadline",
                "category",
                "warningDays",
                "teamId",
                "color",
              ].includes(f),
            )
            .map((f) => [
              f,
              { before: before?.[f] ?? "", after: after?.[f] ?? "" },
            ]),
        ),
      };
    });
  res.json(entries);
});
// Portable logical backup of the entire application database; sessions are revoked on restore.
const tables = ["items", "trash", "audit", "accounts", "external_accounts"];
function snapshot() {
  return {
    format: "hugorganize",
    version: 1,
    at: new Date().toISOString(),
    tables: Object.fromEntries(
      tables.map((t) => [t, db.prepare(`SELECT * FROM ${t}`).all()]),
    ),
  };
}
function envelope(data) {
  return {
    ...data,
    checksum: createHash("sha256").update(JSON.stringify(data)).digest("hex"),
  };
}
router.get("/api/backup", requireAdmin, (req, res) => {
  res
    .set("Cache-Control", "no-store")
    .attachment(
      "hugorganize-" + new Date().toISOString().slice(0, 10) + ".json",
    )
    .json(envelope(snapshot()));
});
router.post("/api/backup/restore", requireAdmin, (req, res) => {
  const { checksum, ...data } = req.body || {};
  if (
    data.format !== "hugorganize" ||
    data.version !== 1 ||
    !data.tables ||
    checksum !==
      createHash("sha256").update(JSON.stringify(data)).digest("hex") ||
    tables.some((t) => !Array.isArray(data.tables[t]))
  )
    return res
      .status(400)
      .json({ error: "Sauvegarde invalide ou endommagée." });
  try {
    const items = data.tables.items,
      ids = new Set();
    const parsed = items.map((r) => {
      if (
        !r ||
        typeof r.id !== "string" ||
        ids.has(r.id) ||
        ![
          "tasks",
          "projects",
          "people",
          "teams",
          "dcr",
          "templates",
          "categories",
          "meetings",
          "weeklyMeetings",
          "leave",
        ].includes(r.kind)
      )
        throw Error();
      ids.add(r.id);
      const v = JSON.parse(r.data);
      if (v.id !== r.id) throw Error();
      return { ...v, kind: r.kind };
    });
    const has = (kind, id) =>
      parsed.some((r) => r.kind === kind && r.id === id);
    const validProjectDates = (p) =>
      (!p.startDate || dateValid(p.startDate)) &&
      (!p.startDate || !p.deadline || p.startDate <= p.deadline);
    for (const row of data.tables.trash)
      for (const record of JSON.parse(row.data).records || [])
        if (
          record.kind === "projects" &&
          (!validPlanningHistory(record.item) ||
            !validProjectDates(record.item))
        )
          throw Error();
    for (const item of parsed) {
      if (
        item.kind === "templates" &&
        item.project &&
        (!validPlanningHistory(item.project) ||
          !validProjectDates(item.project))
      )
        throw Error();
      if (item.kind === "projects" && !validPlanningHistory(item))
        throw Error();
      if (
        item.kind === "categories" &&
        item.color !== undefined &&
        !isCategoryColor(item.color)
      )
        throw Error();
      if (
        item.kind === "leave" &&
        (!has("teams", item.teamId) ||
          typeof item.person !== "string" ||
          typeof item.personName !== "string" ||
          !dateValid(item.start) ||
          !dateValid(item.end) ||
          item.start > item.end ||
          !Number.isInteger(item.revision))
      )
        throw Error();
      if (
        item.kind === "people" &&
        item.vacation !== undefined &&
        typeof item.vacation !== "boolean"
      )
        throw Error();
      if (
        item.kind === "weeklyMeetings" &&
        (!has("teams", item.teamId) ||
          !validWeek(item.week) ||
          item.id !== `weekly:${item.teamId}:${item.week}` ||
          !Number.isInteger(item.revision) ||
          typeof item.notes !== "string" ||
          !Array.isArray(item.projects) ||
          item.projects.some(
            (p) =>
              !p ||
              typeof p.id !== "string" ||
              typeof p.name !== "string" ||
              typeof p.category !== "string" ||
              typeof p.deadline !== "string" ||
              (p.deadline && !dateValid(p.deadline)) ||
              ["progress", "total", "done", "review", "late"].some(
                (k) => !Number.isInteger(p[k]) || p[k] < 0,
              ) ||
              !Array.isArray(p.tasks) ||
              p.tasks.some(
                (t) =>
                  !t ||
                  typeof t.id !== "string" ||
                  typeof t.name !== "string" ||
                  typeof t.person !== "string" ||
                  !["todo", "doing", "review", "done"].includes(t.status) ||
                  !dateValid(t.date) ||
                  typeof t.late !== "boolean",
              ),
          ))
      )
        throw Error();
      if (
        item.kind === "meetings" &&
        (!has("teams", item.teamId) ||
          !dateValid(item.date) ||
          item.id !== `meeting:${item.teamId}:${item.date}` ||
          !Number.isInteger(item.revision) ||
          (item.vacations !== undefined &&
            (!Array.isArray(item.vacations) ||
              item.vacations.some(
                (p) =>
                  !p ||
                  typeof p.person !== "string" ||
                  typeof p.personName !== "string",
              ))) ||
          !Array.isArray(item.entries) ||
          typeof item.notes !== "string" ||
          item.entries.some(
            (e) =>
              !e ||
              typeof e.id !== "string" ||
              typeof e.person !== "string" ||
              typeof e.task !== "string" ||
              typeof e.activity !== "string" ||
              typeof e.blocker !== "string" ||
              typeof e.personName !== "string" ||
              typeof e.taskName !== "string" ||
              typeof e.projectName !== "string",
          ))
      )
        throw Error();
      if (
        item.kind !== "dcr" &&
        (typeof item.name !== "string" || !item.name.trim())
      )
        throw Error();
      if (
        item.kind === "tasks" &&
        (!dateValid(item.date) ||
          !Number.isInteger(item.revision) ||
          item.steps?.some(
            (step) =>
              !step ||
              typeof step.name !== "string" ||
              typeof step.done !== "boolean",
          ) ||
          (item.dcr &&
            (!Array.isArray(item.dcr.history) ||
              !Number.isInteger(item.dcr.round))) ||
          (item.comments &&
            (!Array.isArray(item.comments) ||
              item.comments.some(
                (c) => typeof c.body !== "string" || typeof c.url !== "string",
              ))))
      )
        throw Error();

      if (
        item.kind === "tasks" &&
        (!has("projects", item.project) ||
          !Array.isArray(item.steps) ||
          !["todo", "doing", "review", "done"].includes(item.status))
      )
        throw Error();
      if (
        item.kind === "projects" &&
        (!has("teams", item.teamId) ||
          (item.warningDays !== undefined &&
            (!Number.isInteger(item.warningDays) ||
              item.warningDays < 0 ||
              item.warningDays > 365)) ||
          (item.deadline && !dateValid(item.deadline)) ||
          (item.startDate !== undefined &&
            item.startDate !== "" &&
            !dateValid(item.startDate)) ||
          (item.startDate && item.deadline && item.startDate > item.deadline))
      )
        throw Error();
      if (
        item.kind === "people" &&
        (!Array.isArray(item.teamIds) ||
          !item.teamIds.every((id) => has("teams", id)))
      )
        throw Error();
    }
    if (
      !data.tables.accounts.some(
        (a) =>
          parsed.some(
            (p) =>
              p.id === a.person && p.kind === "people" && p.role === "admin",
          ) && typeof a.password === "string",
      )
    )
      throw Error();
    for (const table of tables) {
      const cols = db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .map((c) => c.name);
      if (
        data.tables[table].some(
          (row) =>
            Object.keys(row).length !== cols.length ||
            !cols.every((c) => Object.hasOwn(row, c)) ||
            Object.values(row).some(
              (v) => v !== null && !["string", "number"].includes(typeof v),
            ),
        )
      )
        throw Error();
    }
  } catch {
    return res.status(400).json({
      error: "La structure ou les références de la sauvegarde sont invalides.",
    });
  }
  const directory = resolve(process.env.HUGORGANIZE_DATA || ".data", "backups");
  mkdirSync(directory, { recursive: true });
  writeFileSync(
    resolve(directory, "before-restore-" + Date.now() + ".json"),
    JSON.stringify(envelope(snapshot())),
    { mode: 0o600 },
  );
  transaction(() => {
    for (const table of tables) {
      db.prepare(`DELETE FROM ${table}`).run();
      const cols = db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .map((c) => c.name);
      const insert = db.prepare(
        `INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
      );
      for (const row of data.tables[table])
        insert.run(...cols.map((c) => row[c]));
    }
    ensureCategories();
    db.exec("DELETE FROM sessions; DELETE FROM oauth_states;");
  });
  res.json({
    restored: true,
    counts: {
      projects: list("projects").length,
      tasks: list("tasks").length,
      people: list("people").length,
    },
  });
});
export default router;
