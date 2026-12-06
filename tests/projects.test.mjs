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
});
