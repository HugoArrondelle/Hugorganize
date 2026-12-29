import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Projet terminé automatiquement, archivage groupé, consultation et restauration", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "hug-projects-"));
  process.env.HUGORGANIZE_DATA = directory;
  process.env.PORT = "0";
  delete process.env.APP_URL;
  process.argv.push("--production");
  const { server } = await import("../server.mjs");
  const { db } = await import("../server/database.mjs");
  if (!server.listening) await once(server, "listening");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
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
        headers: { "content-type": "application/json", cookie },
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
  const initial = await admin("workspace"),
    teamId = initial.teams[0].id;
  const project = await admin(
    "projects",
    { name: "Livraison", category: "Dev", color: "mint", teamId },
    "POST",
    201,
  );
  const status = async (id) =>
    (await admin("workspace")).projects.find((p) => p.id === id).status;
  assert.equal(await status(project.id), "active");
  await admin(
    "projects/" + project.id + "/archive",
    { archived: true },
    "POST",
    409,
  );
  let task = await admin(
    "tasks",
    {
      name: "Document",
      project: project.id,
      person: "u1",
      date: "2027-01-02",
      status: "doing",
      steps: [],
      reviewCycle: "internal",
    },
    "POST",
    201,
  );
  await user("auth/select", { person: "u1" });
  const beforeRename = await admin("workspace");
  await user(
    "projects/" + project.id + "/name",
    { name: "Interdit" },
    "PUT",
    403,
  );
  for (const name of ["   ", "x".repeat(121), null])
    await admin("projects/" + project.id + "/name", { name }, "PUT", 400);
  const renamed = await admin(
    "projects/" + project.id + "/name",
    { name: "  Livraison renommée  " },
    "PUT",
  );
  assert.equal(renamed.name, "Livraison renommée");
  const afterRename = await admin("workspace");
  assert.equal(
    afterRename.projects.find((p) => p.id === project.id).name,
    renamed.name,
  );
  assert.deepEqual(afterRename.tasks, beforeRename.tasks);
  await user(
    "projects/" + project.id + "/archive",
    { archived: true },
    "POST",
    403,
  );
  for (const target of [1, 2, 5])
    task = await user("tasks/" + task.id + "/review-position", {
      actor: "u1",
      target,
      revision: task.revision,
    });
  assert.equal(await status(project.id), "completed");
  const closedRevision = task.revision;
  task = await user("tasks/" + task.id + "/progress", {
    revision: task.revision,
    value: "doing",
  });
  assert.equal(task.status, "doing");
  assert.equal(task.dcr.round, 0);
  assert.equal(task.dcr.sentAt, null);
  assert.equal(task.dcr.history.at(-1).action, "restart");
  assert.equal(await status(project.id), "active");
  await user(
    "tasks/" + task.id + "/progress",
    { revision: closedRevision, value: "done" },
    "POST",
    409,
  );
  task = await user("tasks/" + task.id + "/progress", {
    revision: task.revision,
    value: "review:1",
  });
  assert.deepEqual(task.dcr.history.at(-1).completedRounds, [0]);
  task = await user("tasks/" + task.id + "/progress", {
    revision: task.revision,
    value: "done",
  });
  assert.equal(await status(project.id), "completed");

  let extra = await admin(
    "tasks",
    {
      name: "Dernière tâche",
      project: project.id,
      person: "",
      date: "2027-01-02",
      status: "doing",
      steps: [],
      reviewCycle: "none",
    },
    "POST",
    201,
  );
  assert.equal(await status(project.id), "active");
  extra = await admin("tasks/" + extra.id, { ...extra, status: "done" }, "PUT");
  assert.equal(await status(project.id), "completed");
  const second = await admin(
    "projects",
    { name: "Livraison 2", category: "Dev", color: "coral", teamId },
    "POST",
    201,
  );
  await admin(
    "tasks",
    {
      name: "Finie",
      project: second.id,
      person: "u0",
      date: "2027-01-02",
      status: "done",
      steps: [],
      reviewCycle: "none",
    },
    "POST",
    201,
  );
  assert.equal((await admin("projects/archive-completed", {})).count, 2);
  assert.equal((await admin("projects/archive-completed", {})).count, 0);
  assert.equal(await status(project.id), "archived");
  await admin(
    "projects/" + project.id + "/name",
    { name: "Archive renommée" },
    "PUT",
    409,
  );
  const archived = (await user("workspace")).projects.find(
    (p) => p.id === project.id,
  );
  assert.ok(archived.archivedAt);
  await user(
    "tasks/" + task.id + "/progress",
    { revision: task.revision, value: "doing" },
    "POST",
    403,
  );

  assert.equal(archived.archivedBy, "u0");
  assert.ok(
    (await user("workspace")).tasks.find((t) => t.id === task.id)
      .projectArchived,
  );
  await user("tasks/" + task.id, { ...task, reviewCycle: "full" }, "PUT", 409);
  await user(
    "tasks/" + task.id + "/review-position",
    { actor: "u1", revision: task.revision, target: 1 },
    "POST",
    403,
  );
  await admin("tasks", { ...extra, name: "Ajout interdit" }, "POST", 409);
  await user(
    "tasks/" + extra.id + "/claim",
    { revision: extra.revision },
    "POST",
    409,
  );
  await admin("projects/" + project.id + "/team", { teamId }, "PUT", 409);

  await user(
    "projects/" + project.id + "/copy",
    { name: "Interdit", teamId, startDate: "2028-01-03", keepPeople: true },
    "POST",
    403,
  );
  const oldTasks = (await admin("workspace")).tasks.filter(
    (t) => t.project === project.id,
  );
  const copy = await admin(
    "projects/" + project.id + "/copy",
    {
      name: "Nouvelle livraison",
      teamId,
      startDate: "2028-01-03",
      keepPeople: false,
    },
    "POST",
    201,
  );
  const copied = (await admin("workspace")).tasks.filter(
    (t) => t.project === copy.id,
  );
  assert.equal(copied.length, oldTasks.length);
  assert.ok(
    copied.every(
      (t) => t.status === "todo" && t.revision === 1 && t.person === "",
    ),
  );
  assert.ok(copied.every((t) => !oldTasks.some((old) => old.id === t.id)));
  assert.equal(copied.map((t) => t.date).sort()[0], "2028-01-03");
  assert.ok(
    copied
      .filter((t) => t.dcr)
      .every((t) => t.dcr.history.length === 0 && t.dcr.sentAt === null),
  );
  assert.equal(await status(project.id), "archived");
  assert.equal(await status(copy.id), "active");
  assert.deepEqual(
    (await admin("workspace")).tasks.filter((t) => t.project === project.id),
    oldTasks,
  );
  await admin(
    "projects/" + project.id + "/copy",
    { name: "Invalide", teamId, startDate: "2028-02-31", keepPeople: true },
    "POST",
    400,
  );
  await admin("projects/" + project.id + "/archive", { archived: false });
  assert.equal(await status(project.id), "completed");
  task = await user(
    "tasks/" + task.id,
    { ...task, reviewCycle: "full" },
    "PUT",
  );
  assert.equal(await status(project.id), "active");
  assert.equal(task.dcr.round, 2);
  assert.ok(task.dcr.history.length);
  assert.equal(await status(second.id), "archived");
  const dcrProject = await admin(
    "projects",
    { name: "Modèle DCR", category: "Dev", color: "coral", teamId },
    "POST",
    201,
  );
  const items = Array.from({ length: 4 }, () => ({
    person: "u0",
    date: "2027-01-02",
    reviewCycle: "internal",
  }));
  await admin(
    "projects/" + dcrProject.id + "/dcr",
    { manager: "u0", items },
    "POST",
    201,
  );
  const dcrCopy = await admin(
    "projects/" + dcrProject.id + "/copy",
    { name: "DCR suivante", teamId, startDate: "2028-04-04", keepPeople: true },
    "POST",
    201,
  );
  const copiedStages = (await admin("workspace")).tasks.filter(
    (t) => t.project === dcrCopy.id,
  );
  assert.equal(copiedStages.length, 4);
  assert.ok(
    copiedStages.every(
      (t) =>
        t.dcrId === "dcr-" + dcrCopy.id &&
        t.date === "2028-04-04" &&
        t.person === "u0",
    ),
  );
  await admin(
    "projects/" + dcrCopy.id + "/dcr",
    { manager: "u0", items },
    "POST",
    409,
  );
  // Administrative deletion must preserve unrelated records and revoke access.
  for (const path of [
    "tasks/" + task.id,
    "projects/" + dcrCopy.id,
    "teams/" + teamId,
    "people/u0",
    "teams/" + teamId + "/members/u1",
  ])
    await user(path, {}, "DELETE", 403);
  await admin(
    "projects/" + dcrCopy.id + "/color",
    { color: "teal" },
    "PUT",
    204,
  );
  await admin(
    "projects/" + dcrCopy.id + "/color",
    { color: "invalid" },
    "PUT",
    400,
  );
  await admin("tasks/" + copiedStages[0].id, {}, "DELETE", 204);
  assert.ok(
    !(await admin("workspace")).tasks.some((t) => t.id === copiedStages[0].id),
  );
  await admin("projects/" + dcrCopy.id, {}, "DELETE", 204);
  const afterDelete = await admin("workspace");
  assert.ok(!afterDelete.projects.some((p) => p.id === dcrCopy.id));
  assert.ok(!afterDelete.tasks.some((t) => t.project === dcrCopy.id));
  assert.ok(afterDelete.projects.some((p) => p.id === dcrProject.id));
  assert.ok(
    !db
      .prepare("SELECT data FROM items WHERE kind='dcr'")
      .all()
      .some((row) => JSON.parse(row.data).project === dcrCopy.id),
  );
  await admin("teams/" + teamId, {}, "DELETE", 409);
  const emptyTeam = await admin("teams", { name: "À supprimer" }, "POST", 201);
  await admin("teams/" + emptyTeam.id, { name: "Renommée" }, "PUT");
  const member = await admin(
    "people",
    { name: "Temporaire", email: "", role: "user", teamIds: [emptyTeam.id] },
    "POST",
    201,
  );
  await admin(
    "teams/" + emptyTeam.id + "/members/" + member.id,
    {},
    "DELETE",
    204,
  );
  assert.deepEqual(
    (await admin("workspace")).people.find((p) => p.id === member.id).teamIds,
    [],
  );
  await admin("teams/" + emptyTeam.id, {}, "DELETE", 204);
  await admin(
    "people/" + member.id,
    { name: member.name, email: "", role: "user", teamIds: [teamId] },
    "PUT",
  );
  const assignedTask = await admin(
    "tasks",
    {
      name: "À réattribuer",
      project: dcrProject.id,
      person: member.id,
      date: "2028-04-04",
      status: "todo",
      steps: [],
      reviewCycle: "none",
    },
    "POST",
    201,
  );
  const removedClient = client();
  await removedClient("auth/select", { person: member.id });
  await admin("people/" + member.id, {}, "DELETE", 204);
  await removedClient("workspace", undefined, "GET", 401);
  assert.equal(
    (await admin("workspace")).tasks.find((t) => t.id === assignedTask.id)
      .person,
    "",
  );
  assert.ok(!(await admin("workspace")).people.some((p) => p.id === member.id));
  await admin("people/u0", {}, "DELETE", 409);

  const datedProject = await admin(
    "projects",
    {
      name: "Échéance indépendante",
      category: "Dev",
      color: "mint",
      teamId,
      deadline: "2028-05-04",
    },
    "POST",
    201,
  );
  assert.equal(datedProject.deadline, "2028-05-04");
  await admin(
    "projects",
    {
      name: "Date invalide",
      category: "Dev",
      color: "mint",
      teamId,
      deadline: "2027-02-29",
    },
    "POST",
    400,
  );
  const datedTask = await admin(
    "tasks",
    {
      name: "Livrable",
      project: datedProject.id,
      person: "u1",
      date: "2028-04-04",
      status: "done",
      steps: [{ name: "Étape conservée", done: true }],
      reviewCycle: "none",
    },
    "POST",
    201,
  );
  await user(
    "projects/" + datedProject.id + "/deadline",
    { deadline: "2028-06-01" },
    "PUT",
    403,
  );
  await admin(
    "projects/" + datedProject.id + "/deadline",
    { deadline: "2028-02-30" },
    "PUT",
    400,
  );
  await admin(
    "projects/" + datedProject.id + "/deadline",
    { deadline: "2028-06-01", previousDeadline: "2028-05-03" },
    "PUT",
    409,
  );
  const cleared = await admin(
    "projects/" + datedProject.id + "/deadline",
    { deadline: "", previousDeadline: "2028-05-04" },
    "PUT",
  );
  assert.equal(cleared.deadline, "");
  await admin(
    "projects/" + datedProject.id + "/deadline",
    { deadline: "2028-05-04" },
    "PUT",
  );
  assert.equal(
    (await admin("workspace")).tasks.find((t) => t.id === datedTask.id).date,
    "2028-04-04",
  );
  const shifted = await admin(
    "projects/" + datedProject.id + "/copy",
    { name: "Copie datée", teamId, startDate: "2029-01-01", keepPeople: false },
    "POST",
    201,
  );
  assert.equal(shifted.deadline, "2029-01-31");
  const datedTemplate = await admin(
    "templates",
    { name: "Modèle daté", kind: "project", source: datedProject.id },
    "POST",
    201,
  );
  const appliedTemplate = await admin(
    "templates/" + datedTemplate.id + "/apply",
    { name: "Projet depuis modèle daté", teamId, date: "2029-01-01" },
    "POST",
    201,
  );
  assert.equal(
    (await admin("workspace")).projects.find(
      (p) => p.id === appliedTemplate.project,
    ).deadline,
    "2029-01-31",
  );
  await admin("projects/" + datedProject.id + "/archive", { archived: true });
  await admin(
    "projects/" + datedProject.id + "/deadline",
    { deadline: "2028-06-01" },
    "PUT",
    409,
  );
  await admin("categories", { name: "Embarqué" }, "POST", 201);
  await admin(
    "projects/" + shifted.id + "/settings",
    { category: "Embarqué", warningDays: 7 },
    "PUT",
  );
  const configured = (await admin("workspace")).projects.find(
    (p) => p.id === shifted.id,
  );
  assert.equal(configured.category, "Embarqué");
  assert.equal(configured.warningDays, 7);
  assert.ok(
    (await admin("workspace")).tasks
      .filter((t) => t.project === shifted.id)
      .every((t) => t.warningDays === 7),
  );
  await user(
    "projects/" + shifted.id + "/settings",
    { category: "Interdit", warningDays: 3 },
    "PUT",
    403,
  );
  for (const days of [-1, 366, 1.5, "3"])
    await admin(
      "projects/" + shifted.id + "/settings",
      { category: "Dev", warningDays: days },
      "PUT",
      400,
    );
  await admin(
    "projects/" + shifted.id + "/settings",
    { category: " ", warningDays: 3 },
    "PUT",
    400,
  );
  await admin(
    "projects/" + datedProject.id + "/settings",
    { category: "Dev", warningDays: 3 },
    "PUT",
    409,
  );
  await user("categories", { name: "Interdite" }, "POST", 403);
  await admin("categories", { name: "  embarqué " }, "POST", 409);
  for (const name of ["", "  ", "x".repeat(31), null])
    await admin("categories", { name }, "POST", 400);
  await admin(
    "projects",
    {
      name: "Sans catégorie valide",
      category: "Inconnue",
      color: "mint",
      teamId,
    },
    "POST",
    400,
  );
  const catalog = await admin("categories", { name: "Réserve" }, "POST", 201);
  assert.ok(
    (await admin("workspace")).categories.some((c) => c.id === catalog.id),
  );
  const sourceCategory = await admin(
    "categories",
    { name: "Source de fusion" },
    "POST",
    201,
  );
  await admin(
    "projects/" + shifted.id + "/settings",
    { category: sourceCategory.name, warningDays: 3 },
    "PUT",
  );
  const renameTemplate = await admin(
    "templates",
    { name: "Modèle de catégorie", kind: "project", source: shifted.id },
    "POST",
    201,
  );
  const deletedCategoryProject = await admin(
    "projects",
    {
      name: "Projet corbeille catégorie",
      category: sourceCategory.name,
      color: "mint",
      teamId,
    },
    "POST",
    201,
  );
  await admin("projects/" + deletedCategoryProject.id, {}, "DELETE", 204);
  await user(
    "categories/" + sourceCategory.id,
    { name: "Interdit" },
    "PUT",
    403,
  );
  await user("categories/" + sourceCategory.id, {}, "DELETE", 403);
  await admin("categories/" + sourceCategory.id, { name: "Dev" }, "PUT", 409);
  await admin(
    "categories/" + sourceCategory.id,
    { name: "Nouveau", previousName: "Périmé" },
    "PUT",
    409,
  );
  const renamedCategory = await admin(
    "categories/" + sourceCategory.id,
    { name: "Renommée", previousName: sourceCategory.name },
    "PUT",
  );
  assert.equal(
    (await admin("workspace")).projects.find((p) => p.id === shifted.id)
      .category,
    "Renommée",
  );
  const renamedBackup = await admin("backup");
  assert.equal(
    JSON.parse(
      renamedBackup.tables.items.find((r) => r.id === renameTemplate.id).data,
    ).project.category,
    "Renommée",
  );
  const trashedRecord = renamedBackup.tables.trash
    .map((r) => JSON.parse(r.data))
    .find((r) =>
      r.records.some((entry) => entry.item.id === deletedCategoryProject.id),
    );
  assert.equal(
    trashedRecord.records.find((r) => r.kind === "projects").item.category,
    "Renommée",
  );
  await admin("categories/" + sourceCategory.id, {}, "DELETE", 409);
  await admin(
    "categories/" + sourceCategory.id,
    { replacementId: sourceCategory.id },
    "DELETE",
    400,
  );
  await admin(
    "categories/" + sourceCategory.id,
    { replacementId: catalog.id, previousName: renamedCategory.name },
    "DELETE",
    204,
  );
  const afterCategoryDelete = await admin("workspace");
  assert.equal(
    afterCategoryDelete.projects.find((p) => p.id === shifted.id).category,
    catalog.name,
  );
  assert.ok(
    !afterCategoryDelete.categories.some((c) => c.id === sourceCategory.id),
  );
  const restoredCategoryProject = (await admin("trash")).find(
    (r) => r.id === trashedRecord.id,
  );
  await admin(
    "trash/" + restoredCategoryProject.id + "/restore",
    {},
    "POST",
    204,
  );
  assert.equal(
    (await admin("workspace")).projects.find(
      (p) => p.id === deletedCategoryProject.id,
    ).category,
    catalog.name,
  );
  const emptyCategory = await admin(
    "categories",
    { name: "Vide" },
    "POST",
    201,
  );
  await admin("categories/" + emptyCategory.id, {}, "DELETE", 204);
});
