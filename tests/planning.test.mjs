import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { planningExpected } from "../shared/planning.js";
test("Décalage atomique : périmètre, dates, historique, concurrence, droits, copies et restauration", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hug-planning-"));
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
    email: "planning@example.test",
    password: "Testing-Password-123",
  });
  await user("auth/select", { person: "u1" });
  let ws = await admin("workspace"),
    teamId = ws.teams[0].id,
    category = ws.categories[0].name;
  const project = await admin(
    "projects",
    {
      name: "Décalage livraison",
      teamId,
      category,
      color: "mint",
      deadline: "2028-12-31",
    },
    "POST",
    201,
  );
  const other = await admin(
    "projects",
    { name: "Autre projet", teamId, category, color: "mint" },
    "POST",
    201,
  );
  const makeTask = (
    name,
    projectId,
    status = "doing",
    date = "2028-02-28",
    reviewCycle = "none",
    steps = [],
  ) =>
    admin(
      "tasks",
      {
        name,
        project: projectId,
        person: "u1",
        status,
        date,
        reviewCycle,
        steps,
      },
      "POST",
      201,
    );
  let doc = await makeTask(
    "Document FDL",
    project.id,
    "doing",
    "2028-02-28",
    "full",
    [
      { name: "À terminer", done: false, date: "2028-02-29" },
      { name: "Validée", done: true, date: "2028-02-27" },
    ],
  );
  doc = await admin("tasks/" + doc.id + "/progress", {
    revision: doc.revision,
    value: "review:1",
  });
  doc = await admin(
    "tasks/" + doc.id + "/details",
    {
      revision: doc.revision,
      details: {
        blockedReason: "",
        dependencies: [],
        estimate: 4,
        reviews: Object.fromEntries(
          ["2028-02-27", "2028-02-29", "2028-03-01", "2028-03-02"].map(
            (date, i) => [i, { date, person: "u1", contact: "" }],
          ),
        ),
      },
    },
    "PUT",
  );
  const dev = await makeTask("Voie B", project.id, "doing", "2028-12-30"),
    closed = await makeTask(
      "Checklist close",
      project.id,
      "done",
      "2028-01-15",
    ),
    unrelated = await makeTask("Hors périmètre", other.id);
  const snapshot = async () => {
    const workspace = await admin("workspace");
    return {
      workspace,
      project: workspace.projects.find((p) => p.id === project.id),
      tasks: workspace.tasks.filter((t) => t.project === project.id),
    };
  };
  const before = await snapshot(),
    payload = {
      days: 2,
      scope: { project: true, tasks: true, reviews: true },
      reason: "Retard des retours client",
      expected: planningExpected(before.project, before.tasks),
    },
    path = "projects/" + project.id + "/planning-shifts";
  await user(path, payload, "POST", 403);
  for (const body of [
    { ...payload, days: 0 },
    { ...payload, days: 366 },
    { ...payload, days: 1.5 },
    { ...payload, reason: " " },
    { ...payload, scope: { project: false, tasks: false, reviews: false } },
  ])
    await admin(path, body, "POST", 400);
  const result = await admin(path, payload);
  assert.equal(result.entry.changes.length, 7);
  assert.equal(result.entry.actorName, "Admin");
  assert.equal(result.project.deadline, "2029-01-02");
  assert.equal(result.project.planningHistory.length, 1);
  let after = await snapshot();
  const shifted = after.tasks.find((t) => t.id === doc.id);
  assert.equal(shifted.date, "2028-03-01");
  assert.equal(shifted.steps[0].date, "2028-03-02");
  assert.equal(shifted.steps[1].date, "2028-02-27");
  assert.equal(shifted.details.reviews[0].date, "2028-02-27");
  assert.equal(shifted.details.reviews[1].date, "2028-03-02");
  assert.equal(shifted.details.reviews[3].date, "2028-03-04");
  assert.deepEqual(shifted.dcr, doc.dcr);
  assert.equal(shifted.revision, doc.revision + 1);
  assert.equal(after.tasks.find((t) => t.id === dev.id).date, "2029-01-01");
  assert.deepEqual(
    after.tasks.find((t) => t.id === closed.id),
    before.tasks.find((t) => t.id === closed.id),
  );
  assert.deepEqual(
    after.workspace.tasks.find((t) => t.id === unrelated.id),
    before.workspace.tasks.find((t) => t.id === unrelated.id),
  );
  await admin(path, payload, "POST", 409);
  assert.deepEqual((await snapshot()).tasks, after.tasks);
  const stale = {
    ...payload,
    expected: planningExpected(after.project, after.tasks),
  };
  await makeTask("Ajout concurrent", project.id);
  await admin(path, stale, "POST", 409);
  after = await snapshot();
  const second = await admin(path, {
    ...payload,
    days: -1,
    reason: "Avance du développement",
    scope: { project: false, tasks: true, reviews: false },
    expected: planningExpected(after.project, after.tasks),
  });
  assert.equal(second.project.deadline, "2029-01-02");
  assert.equal(second.project.planningHistory.length, 2);
  assert.ok(
    second.entry.changes.every((c) => ["task", "step"].includes(c.kind)),
  );
  after = await snapshot();
  assert.equal(
    after.tasks.find((t) => t.id === doc.id).details.reviews[1].date,
    "2028-03-02",
  );
  await admin(
    "projects/" + project.id + "/deadline",
    { deadline: "9999-12-31" },
    "PUT",
  );
  const limit = await snapshot();
  await admin(
    path,
    { ...payload, expected: planningExpected(limit.project, limit.tasks) },
    "POST",
    400,
  );
  assert.deepEqual((await snapshot()).tasks, limit.tasks);
  assert.equal((await snapshot()).project.planningHistory.length, 2);
  await admin(
    "projects/" + project.id + "/deadline",
    { deadline: "2029-01-02" },
    "PUT",
  );
  const copied = await admin(
    "projects/" + project.id + "/copy",
    {
      name: "Copie sans historique",
      teamId,
      startDate: "2029-01-01",
      keepPeople: false,
    },
    "POST",
    201,
  );
  assert.equal(copied.planningHistory, undefined);
  const template = await admin(
    "templates",
    { name: "Modèle planning", kind: "project", source: project.id },
    "POST",
    201,
  );
  const applied = await admin(
    "templates/" + template.id + "/apply",
    { name: "Nouveau projet modèle", teamId, date: "2029-02-01" },
    "POST",
    201,
  );
  const templated = (await admin("workspace")).projects.find(
    (p) => p.id === applied.project,
  );
  assert.equal(templated.planningHistory, undefined);
  assert.equal(templated.planningRevision, undefined);
  const completed = await admin(
    "projects",
    {
      name: "Archivé",
      teamId,
      category,
      color: "mint",
      deadline: "2028-01-15",
    },
    "POST",
    201,
  );
  await makeTask("Terminée", completed.id, "done");
  await admin("projects/" + completed.id + "/archive", { archived: true });
  await admin(
    "projects/" + completed.id + "/planning-shifts",
    payload,
    "POST",
    409,
  );
  const backup = await admin("backup"),
    bad = structuredClone(backup),
    row = bad.tables.items.find((r) => r.id === project.id),
    badProject = JSON.parse(row.data);
  badProject.planningHistory[0].changes[0].after = "invalid";
  row.data = JSON.stringify(badProject);
  delete bad.checksum;
  bad.checksum = createHash("sha256").update(JSON.stringify(bad)).digest("hex");
  await admin("backup/restore", bad, "POST", 400);
  await admin("projects/" + project.id, {}, "DELETE", 204);
  const trash = (await admin("trash")).find((e) => e.name === project.name);
  await admin("trash/" + trash.id + "/restore", {}, "POST", 204);
  assert.equal((await snapshot()).project.planningHistory.length, 2);
  await admin("backup/restore", backup);
  await admin("auth/login", {
    email: "planning@example.test",
    password: "Testing-Password-123",
  });
  assert.equal((await snapshot()).project.planningHistory.length, 2);
  assert.deepEqual((await snapshot()).project.planningHistory[0], result.entry);
});
