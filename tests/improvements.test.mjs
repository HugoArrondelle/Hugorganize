import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
test("Corbeille, historique, sauvegarde, dépendances, relectures, commentaires, modèles et actions groupées", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hug-features-"));
  process.env.HUGORGANIZE_DATA = dir;
  process.env.PORT = "0";
  delete process.env.APP_URL;
  process.argv.push("--production");
  const { server } = await import("../server.mjs"),
    { db } = await import("../server/database.mjs");
  if (!server.listening) await once(server, "listening");
  t.after(async () => {
    await new Promise((r) => server.close(r));
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const base = "http://localhost:" + server.address().port + "/api/";
  function client() {
    let cookie = "";
    return async (
      path,
      data,
      method = data === undefined ? "GET" : "POST",
      expected = 200,
    ) => {
      const response = await fetch(base + path, {
        method,
        headers: { cookie, "content-type": "application/json" },
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      if (response.headers.get("set-cookie"))
        cookie = response.headers.get("set-cookie").split(";")[0];
      assert.equal(response.status, expected, await response.clone().text());
      return response.headers.get("content-type")?.includes("json")
        ? response.json()
        : null;
    };
  }
  const admin = client(),
    user = client();
  await admin("auth/setup", {
    name: "Admin",
    email: "admin@example.test",
    password: "Testing-Password-123",
  });
  await admin("categories", { name: "Dev" }, "POST", 201);
  await user("auth/select", { person: "u1" });
  const workspace = await admin("workspace"),
    teamId = workspace.teams[0].id;
  const project = await admin(
    "projects",
    { name: "Projet test", category: "Dev", color: "blue", teamId },
    "POST",
    201,
  );
  const makeTask = (name, reviewCycle = "none") =>
    admin(
      "tasks",
      {
        name,
        project: project.id,
        person: "u1",
        date: "2027-01-02",
        status: "todo",
        steps: [],
        reviewCycle,
      },
      "POST",
      201,
    );
  let a = await makeTask("Prérequis"),
    b = await makeTask("Document", "full");
  const details = (dependencies = [], reviews = {}) => ({
    dependencies,
    reviews,
    blockedReason: "",
    estimate: 8,
  });
  b = await user(
    "tasks/" + b.id + "/details",
    {
      revision: b.revision,
      details: details([a.id], {
        0: { person: "u1", contact: "", date: "2027-01-03" },
      }),
    },
    "PUT",
  );
  await user(
    "tasks/" + a.id + "/details",
    { revision: a.revision, details: details([b.id]) },
    "PUT",
    400,
  );
  await user(
    "tasks/" + b.id + "/progress",
    { revision: b.revision, value: "done" },
    "POST",
    409,
  );
  await user(
    "tasks/" + b.id + "/comments",
    {
      revision: b.revision,
      body: "Lien dangereux",
      url: "javascript:alert(1)",
    },
    "POST",
    400,
  );
  b = await user("tasks/" + b.id + "/comments", {
    revision: b.revision,
    body: "Document prêt",
  });
  assert.equal(b.comments[0].name, "Léa Martin");
  const commentId = b.comments[0].id,
    originalAt = b.comments[0].at;
  const other = client();
  await other("auth/select", { person: "u2" });
  await other(
    "tasks/" + b.id + "/comments/" + commentId,
    { revision: b.revision, body: "Interdit" },
    "PUT",
    403,
  );
  await other(
    "tasks/" + b.id + "/comments/" + commentId,
    { revision: b.revision },
    "DELETE",
    403,
  );
  await user(
    "tasks/" + b.id + "/comments/" + commentId,
    { revision: b.revision, body: " " },
    "PUT",
    400,
  );
  b = await user(
    "tasks/" + b.id + "/comments/" + commentId,
    { revision: b.revision, body: "Commentaire corrigé" },
    "PUT",
  );
  assert.equal(b.comments[0].at, originalAt);
  assert.ok(b.comments[0].editedAt);
  assert.equal(b.comments[0].body, "Commentaire corrigé");
  await user(
    "tasks/" + b.id + "/comments/" + commentId,
    { revision: b.revision - 1, body: "Écrasement" },
    "PUT",
    409,
  );
  b = await admin(
    "tasks/" + b.id + "/comments/" + commentId,
    { revision: b.revision, body: "Correction admin" },
    "PUT",
  );
  b = await user("tasks/" + b.id + "/comments", {
    revision: b.revision,
    body: "À supprimer",
  });
  const temporaryId = b.comments.at(-1).id;
  await user(
    "tasks/" + b.id + "/comments/" + temporaryId,
    { revision: b.revision },
    "DELETE",
    204,
  );
  b = (await admin("workspace")).tasks.find((t) => t.id === b.id);
  assert.equal(b.comments.length, 1);
  await user(
    "tasks/" + b.id + "/comments",
    {
      revision: b.revision,
      body: "Lien",
      url: "https://example.test/document",
    },
    "POST",
    400,
  );

  await user(
    "tasks/" + b.id + "/details",
    { revision: b.revision - 1, details: details() },
    "PUT",
    409,
  );
  a = await user("tasks/" + a.id + "/progress", {
    revision: a.revision,
    value: "done",
  });
  b = await user("tasks/" + b.id + "/progress", {
    revision: b.revision,
    value: "review:0",
  });
  b = await user("tasks/" + b.id, { ...b, name: "Document final" }, "PUT");
  assert.equal(b.details.reviews[0].date, "2027-01-03");
  assert.equal(b.comments.length, 1);
  await user(
    "tasks/bulk",
    {
      items: [
        { id: a.id, revision: a.revision },
        { id: b.id, revision: b.revision - 1 },
      ],
      operation: "deadline",
      value: "2027-02-01",
    },
    "POST",
    409,
  );
  assert.equal(
    (await admin("workspace")).tasks.find((t) => t.id === a.id).date,
    "2027-01-02",
  );
  await user(
    "tasks/bulk",
    {
      items: [a, b].map(({ id, revision }) => ({ id, revision })),
      operation: "assign",
      value: "u0",
    },
    "POST",
    403,
  );
  await admin("tasks/bulk", {
    items: [a, b].map(({ id, revision }) => ({ id, revision })),
    operation: "deadline",
    value: "2027-02-01",
  });
  const template = await admin(
    "templates",
    { name: "Modèle complet", kind: "project", source: project.id },
    "POST",
    201,
  );
  const applied = await admin(
    "templates/" + template.id + "/apply",
    { name: "Copie modèle", teamId, date: "2028-04-04" },
    "POST",
    201,
  );
  const copied = (await admin("workspace")).tasks.filter(
    (t) => t.project === applied.project,
  );
  assert.equal(copied.length, 2);
  assert.ok(
    copied.every((t) => t.status === "todo" && t.person === "" && !t.comments),
  );
  assert.ok(
    copied
      .find((t) => t.details?.dependencies.length)
      .details.dependencies.every((id) => copied.some((t) => t.id === id)),
  );
  await user("templates", undefined, "GET", 403);
  await user("backup", undefined, "GET", 403);
  await user("trash", undefined, "GET", 403);
  const audit = await admin("audit?item=" + b.id);
  assert.ok(
    audit.some((e) => e.actor.actor === "u1" && e.fields.includes("name")),
  );
  assert.ok(!(await user("audit")).some((e) => e.kind !== "tasks"));
  await admin("projects/" + project.id, {}, "DELETE", 204);
  const trash = (await admin("trash")).find((e) => e.name === project.name);
  assert.equal(trash.count, 3);
  await user("trash/" + trash.id + "/restore", {}, "POST", 403);
  await admin("trash/" + trash.id + "/restore", {}, "POST", 204);
  assert.equal(
    (await admin("workspace")).tasks.filter((t) => t.project === project.id)
      .length,
    2,
  );
  await admin("tasks/" + b.id, {}, "DELETE", 204);
  const taskTrash = (await admin("trash")).find((e) => e.kind === "tasks");
  await admin("trash/" + taskTrash.id + "/restore", {}, "POST", 204);
  const taskTemplate = await admin(
    "templates",
    { name: "Tâche réutilisable", kind: "task", source: b.id },
    "POST",
    201,
  );
  await admin(
    "templates/" + taskTemplate.id + "/apply",
    { project: project.id, date: "2028-01-01" },
    "POST",
    201,
  );
  await admin(
    "projects/" + project.id + "/dcr",
    {
      manager: "u0",
      items: Array.from({ length: 4 }, () => ({
        person: "u1",
        date: "2027-01-02",
        reviewCycle: "internal",
      })),
    },
    "POST",
    201,
  );
  const dcrTemplate = await admin(
    "templates",
    { name: "DCR réutilisable", kind: "dcr", source: project.id },
    "POST",
    201,
  );
  await admin(
    "templates/" + dcrTemplate.id + "/apply",
    { project: applied.project, date: "2028-05-01" },
    "POST",
    201,
  );
  await admin(
    "templates/" + dcrTemplate.id + "/apply",
    { project: applied.project, date: "2028-05-01" },
    "POST",
    409,
  );
  const dcrTasks = (await admin("workspace")).tasks.filter(
    (t) => t.project === applied.project && t.dcrId,
  );
  assert.equal(dcrTasks.length, 4);
  assert.ok(
    dcrTasks.every(
      (t) => t.person === "" && t.status === "todo" && t.date === "2028-05-01",
    ),
  );
  const retiredTeam = await admin(
    "teams",
    { name: "Ancienne équipe" },
    "POST",
    201,
  );
  const orphan = await admin(
    "projects",
    {
      name: "Projet à récupérer",
      category: "Dev",
      color: "mint",
      teamId: retiredTeam.id,
    },
    "POST",
    201,
  );
  await admin("projects/" + orphan.id, {}, "DELETE", 204);
  await admin("teams/" + retiredTeam.id, {}, "DELETE", 204);
  const orphanTrash = (await admin("trash")).find(
    (e) => e.name === orphan.name,
  );
  await admin("trash/" + orphanTrash.id + "/restore", {}, "POST", 409);
  await admin("trash/" + orphanTrash.id + "/restore", { teamId }, "POST", 204);
  assert.equal(
    (await admin("workspace")).projects.find((p) => p.id === orphan.id).teamId,
    teamId,
  );
  const backup = await admin("backup");
  const invalid = { ...backup, checksum: "invalid" };
  await admin("backup/restore", invalid, "POST", 400);
  const bad = structuredClone(backup);
  const row = bad.tables.items.find((r) => r.id === b.id);
  const badTask = JSON.parse(row.data);
  badTask.project = "missing";
  row.data = JSON.stringify(badTask);
  delete bad.checksum;
  bad.checksum = createHash("sha256").update(JSON.stringify(bad)).digest("hex");
  await admin("backup/restore", bad, "POST", 400);
  await admin("projects/" + applied.project, {}, "DELETE", 204);
  const restored = await admin("backup/restore", backup);
  assert.deepEqual(
    restored.counts,
    Object.fromEntries(
      [
        ["projects", "projects"],
        ["tasks", "tasks"],
        ["people", "people"],
      ].map(([key, kind]) => [
        key,
        backup.tables.items.filter((item) => item.kind === kind).length,
      ]),
    ),
  );
  await admin("workspace", undefined, "GET", 401);
  assert.equal(readdirSync(join(dir, "backups")).length, 1);
  await admin("auth/login", {
    email: "admin@example.test",
    password: "Testing-Password-123",
  });
  assert.ok(
    (await admin("workspace")).projects.some((p) => p.id === applied.project),
  );
  await user("auth/select", { person: "u1" });
  const profile = (await user("workspace")).people.find((p) => p.id === "u1");
  const presetProfile = await user(
    "people/u1",
    { ...profile, avatar: "/avatars/avatar-02.svg" },
    "PUT",
  );
  assert.equal(presetProfile.avatar, "/avatars/avatar-02.svg");
  await user(
    "people/u1",
    { ...profile, avatar: "https://example.test/avatar.svg" },
    "PUT",
    400,
  );
  await user(
    "people/u1",
    { ...profile, avatar: "/avatars/missing.svg" },
    "PUT",
    400,
  );
  await user(
    "people/u1",
    { ...profile, avatar: "data:image/png;base64,iVBORw0KGgo=" },
    "PUT",
    400,
  );
  const avatarAsset = await fetch(
    base.replace(/api\/$/, "") + "avatars/avatar-02.svg",
  );
  assert.equal(avatarAsset.status, 200);
  assert.ok((await avatarAsset.text()).includes("<svg"));
  const archivedProject = await admin(
    "projects",
    { name: "Commentaires archivés", category: "Dev", color: "mint", teamId },
    "POST",
    201,
  );
  let archivedTask = await admin(
    "tasks",
    {
      name: "Tâche close",
      project: archivedProject.id,
      person: "u1",
      date: "2027-01-02",
      status: "done",
      steps: [],
      reviewCycle: "none",
    },
    "POST",
    201,
  );
  archivedTask = await user("tasks/" + archivedTask.id + "/comments", {
    revision: archivedTask.revision,
    body: "Conservé",
  });
  await admin("projects/" + archivedProject.id + "/archive", {
    archived: true,
  });
  await admin(
    "tasks/" + archivedTask.id + "/comments/" + archivedTask.comments[0].id,
    { revision: archivedTask.revision, body: "Interdit" },
    "PUT",
    403,
  );
  await admin(
    "tasks/" + archivedTask.id + "/comments/" + archivedTask.comments[0].id,
    { revision: archivedTask.revision },
    "DELETE",
    403,
  );
  const legacyBackup = structuredClone(backup);
  legacyBackup.tables.items = legacyBackup.tables.items.filter(
    (r) => r.kind !== "categories",
  );
  delete legacyBackup.checksum;
  legacyBackup.checksum = createHash("sha256")
    .update(JSON.stringify(legacyBackup))
    .digest("hex");
  await admin("backup/restore", legacyBackup);
  await admin("auth/login", {
    email: "admin@example.test",
    password: "Testing-Password-123",
  });
  const migrated = await admin("workspace");
  assert.ok(
    migrated.projects.every((p) =>
      migrated.categories.some(
        (c) => c.name.toLowerCase() === p.category.toLowerCase(),
      ),
    ),
  );
});
