import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { planningExpected } from "../shared/planning.js";
test("Date de début projet : création, droits, cohérence, concurrence, copies, modèles et sauvegarde", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hug-start-"));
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
    email: "start@example.test",
    password: "Testing-Password-123",
  });
  await user("auth/select", { person: "u1" });
  const ws = await admin("workspace"),
    teamId = ws.teams[0].id,
    baseProject = {
      name: "Projet avec début",
      teamId,
      category: ws.categories[0].name,
      color: "mint",
      startDate: "2027-01-01",
      deadline: "2027-12-31",
    };
  await admin(
    "projects",
    { ...baseProject, startDate: "2027-02-30" },
    "POST",
    400,
  );
  await admin(
    "projects",
    { ...baseProject, startDate: "2028-01-01" },
    "POST",
    400,
  );
  const project = await admin("projects", baseProject, "POST", 201);
  assert.equal(project.startDate, "2027-01-01");
  const path = "projects/" + project.id + "/deadline";
  await user(
    path,
    { startDate: "2026-12-01", deadline: "2027-12-31" },
    "PUT",
    403,
  );
  await admin(
    path,
    { startDate: "2028-01-01", deadline: "2027-12-31" },
    "PUT",
    400,
  );
  await admin(
    path,
    {
      startDate: "2026-12-01",
      deadline: "2027-12-31",
      previousStartDate: "2020-01-01",
    },
    "PUT",
    409,
  );
  let dated = await admin(
    path,
    {
      startDate: "2026-12-01",
      deadline: "2027-12-31",
      previousStartDate: project.startDate,
      previousDeadline: project.deadline,
    },
    "PUT",
  );
  assert.equal(dated.startDate, "2026-12-01");
  dated = await admin(path, { deadline: "2027-11-30" }, "PUT");
  assert.equal(dated.startDate, "2026-12-01");
  await admin(path, { deadline: "2026-11-01" }, "PUT", 400);
  dated = await admin(
    path,
    { startDate: "2027-01-01", deadline: "2027-12-31" },
    "PUT",
  );
  const task = await admin(
    "tasks",
    {
      name: "Travail",
      project: project.id,
      person: "u1",
      date: "2027-03-01",
      status: "doing",
      steps: [],
      reviewCycle: "none",
    },
    "POST",
    201,
  );
  const copied = await admin(
    "projects/" + project.id + "/copy",
    { name: "Copie datée", teamId, startDate: "2029-01-01", keepPeople: false },
    "POST",
    201,
  );
  assert.equal(copied.startDate, "2029-01-01");
  assert.equal(copied.deadline, "2029-12-31");
  const copiedTask = (await admin("workspace")).tasks.find(
    (t) => t.project === copied.id,
  );
  assert.equal(copiedTask.date, "2029-03-01");
  const template = await admin(
    "templates",
    { name: "Modèle daté", kind: "project", source: project.id },
    "POST",
    201,
  );
  const applied = await admin(
    "templates/" + template.id + "/apply",
    { name: "Depuis modèle", teamId, date: "2030-01-01" },
    "POST",
    201,
  );
  const templated = (await admin("workspace")).projects.find(
    (p) => p.id === applied.project,
  );
  assert.equal(templated.startDate, "2030-01-01");
  assert.equal(templated.deadline, "2030-12-31");
  const expected = planningExpected(dated, [task]);
  await admin(
    path,
    { startDate: "2027-02-01", deadline: dated.deadline },
    "PUT",
  );
  await admin(
    "projects/" + project.id + "/planning-shifts",
    {
      days: 2,
      scope: { project: true, tasks: false, reviews: false },
      reason: "Conflit début",
      expected,
    },
    "POST",
    409,
  );
  const current = (await admin("workspace")).projects.find(
    (p) => p.id === project.id,
  );
  await admin(
    "projects/" + project.id + "/planning-shifts",
    {
      days: -365,
      scope: { project: true, tasks: false, reviews: false },
      reason: "Échéance avant début",
      expected: planningExpected(current, [task]),
    },
    "POST",
    400,
  );
  const backup = await admin("backup");
  await admin(path, { startDate: "", deadline: "" }, "PUT");
  await admin("backup/restore", backup);
  await admin("auth/login", {
    email: "start@example.test",
    password: "Testing-Password-123",
  });
  assert.equal(
    (await admin("workspace")).projects.find((p) => p.id === project.id)
      .startDate,
    "2027-02-01",
  );
});
