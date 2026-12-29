import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Comptes, permissions par équipe et changement des cycles de relecture", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hug-access-"));
  process.env.HUGORGANIZE_DATA = dir;
  process.env.PORT = "0";
  delete process.env.APP_URL;
  process.argv.push("--production");
  const { server } = await import("../server.mjs");
  const { db } = await import("../server/database.mjs");
  if (!server.listening) await once(server, "listening");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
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
        headers: { "content-type": "application/json", cookie },
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      const set = response.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      assert.equal(response.status, expected, await response.clone().text());
      return response.headers.get("content-type")?.includes("json")
        ? response.json()
        : null;
    };
  }
  const admin = client(),
    user = client(),
    other = client();
  await user("workspace", undefined, "GET", 401);
  await admin("auth/setup", {
    name: "Admin",
    email: "admin@example.test",
    password: "Testing-Password-123",
  });
  await admin("categories", { name: "Dev" }, "POST", 201);
  const workspace = await admin("workspace"),
    first = workspace.teams[0].id,
    adminId = workspace.me.id;
  const team = await admin("teams", { name: "Équipe B" }, "POST", 201);
  const alice = await admin(
    "people",
    {
      name: "Alice",
      email: "alice@example.test",
      role: "user",
      teamIds: [first],
      password: "Testing-Password-123",
    },
    "POST",
    201,
  );
  const bob = await admin(
    "people",
    {
      name: "Bob",
      email: "bob@example.test",
      role: "user",
      teamIds: [team.id],
      password: "Testing-Password-123",
    },
    "POST",
    201,
  );
  const project = await admin(
    "projects",
    { name: "Projet B", category: "Dev", color: "mint", teamId: team.id },
    "POST",
    201,
  );
  await user("auth/login", {
    email: alice.email,
    password: "Testing-Password-123",
  });
  await other("auth/login", {
    email: bob.email,
    password: "Testing-Password-123",
  });
  const visible = await user("workspace");
  assert.ok(!visible.projects.some((p) => p.id === project.id));
  assert.ok(!visible.people.some((p) => p.id === bob.id));
  await user(
    "people/" + alice.id,
    { ...alice, role: "admin", teamIds: [team.id] },
    "PUT",
  );
  assert.equal((await user("auth/status")).user.role, "user");
  assert.deepEqual((await user("auth/status")).user.teamIds, [first]);
  await user("teams", { name: "Interdit" }, "POST", 403);
  let task = await user(
    "tasks",
    {
      name: "Document",
      project: "p0",
      person: alice.id,
      date: "2027-01-02",
      status: "doing",
      steps: [],
      reviewCycle: "internal",
    },
    "POST",
    201,
  );
  await other("tasks/" + task.id, { ...task, name: "Interdit" }, "PUT", 404);
  await user("tasks/t00", {}, "PUT", 403);
  await user(
    "tasks/t00/progress",
    { revision: 1, value: "done", actor: adminId },
    "POST",
    403,
  );
  for (const target of [1, 2, 5])
    task = await user("tasks/" + task.id + "/review-position", {
      actor: adminId,
      target,
      revision: task.revision,
    });
  assert.equal(task.status, "done");
  assert.equal(task.dcr.history.at(-1).actor, alice.id);
  task = await user(
    "tasks/" + task.id,
    { ...task, reviewCycle: "full" },
    "PUT",
  );
  assert.equal(task.dcr.round, 2);
  assert.equal(task.status, "review");
  task = await user(
    "tasks/" + task.id,
    { ...task, reviewCycle: "none" },
    "PUT",
  );
  assert.ok(!task.dcr);
  assert.equal(task.status, "doing");
  assert.ok(task.reviewHistory.length);
  task = await user("tasks/" + task.id, { ...task, status: "done" }, "PUT");
  assert.equal(task.status, "done");
  task = await admin(
    "tasks/" + task.id,
    { ...task, name: "Modifiée par admin" },
    "PUT",
  );
  assert.equal(task.name, "Modifiée par admin");
  const free = await admin(
    "tasks",
    {
      name: "Libre",
      project: "p0",
      person: "",
      date: "2027-01-02",
      status: "todo",
      steps: [],
      reviewCycle: "none",
    },
    "POST",
    201,
  );
  assert.equal(
    (await user("tasks/" + free.id + "/claim", { revision: free.revision }))
      .person,
    alice.id,
  );
  await admin(
    "tasks/" + free.id + "/claim",
    { revision: free.revision },
    "POST",
    409,
  );
  await user("people/" + bob.id, bob, "PUT", 403);
  await admin(
    "people/" + adminId,
    { ...workspace.me, role: "user" },
    "PUT",
    400,
  );
  await user(
    "auth/password",
    { currentPassword: "incorrect", password: "New-Password-123" },
    "PUT",
    400,
  );
  await user(
    "auth/password",
    { currentPassword: "Testing-Password-123", password: "New-Password-123" },
    "PUT",
  );
  await user("auth/logout", {}, "POST", 204);
  await user("workspace", undefined, "GET", 401);
  await user("auth/login", {
    email: alice.email,
    password: "New-Password-123",
  });
  const denied = await fetch(base + "auth/login", {
    method: "POST",
    headers: {
      origin: "https://unrelated.example",
      "content-type": "application/json",
    },
    body: "{}",
  });
  assert.equal(denied.status, 403);
  const guest = client();
  const publicStatus = await guest("auth/status");
  assert.ok(publicStatus.people.some((p) => p.id === adminId));
  assert.ok(
    publicStatus.people.every((p) => !("email" in p) && !("password" in p)),
  );
  await guest("auth/select", { person: adminId }, "POST", 403);
  const direct = await admin(
    "people",
    { name: "Sans mot de passe", email: "", role: "user", teamIds: [first] },
    "POST",
    201,
  );
  await guest("auth/select", { person: direct.id });
  assert.equal((await guest("workspace")).me.id, direct.id);
  await guest("teams", { name: "Interdit" }, "POST", 403);
  await guest("auth/password", { password: "Not-Allowed-123" }, "PUT", 403);
  await guest(
    "people/" + direct.id,
    { ...direct, email: "changed@example.test" },
    "PUT",
    403,
  );
  await guest(
    "people/" + direct.id,
    { ...direct, name: "Profil direct modifié" },
    "PUT",
  );
  await admin(
    "people/" + direct.id,
    {
      ...direct,
      email: "promoted@example.test",
      role: "admin",
      password: "Promoted-Password-123",
    },
    "PUT",
  );
  await guest("workspace", undefined, "GET", 401);
  await guest("auth/select", { person: direct.id }, "POST", 403);
  const login = await fetch(base + "auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "admin@example.test",
      password: "Testing-Password-123",
    }),
  });
  const oldCookie = login.headers.get("set-cookie").split(";")[0];
  const selection = await fetch(base + "auth/select", {
    method: "POST",
    headers: { cookie: oldCookie, "content-type": "application/json" },
    body: JSON.stringify({ person: alice.id }),
  });
  assert.equal(selection.status, 200);
  assert.equal(
    (await fetch(base + "workspace", { headers: { cookie: oldCookie } }))
      .status,
    401,
  );
});
