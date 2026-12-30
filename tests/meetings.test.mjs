import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("Réunions par équipe et date : historique, droits, snapshots, conflits et sauvegarde", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hug-meetings-"));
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
    email: "daily@example.test",
    password: "Testing-Password-123",
  });
  await user("auth/select", { person: "u1" });
  const workspace = await admin("workspace"),
    team = workspace.teams[0].id,
    task = workspace.tasks[0];
  const path = "meetings/" + team + "/2027-01-03";
  const row = (id, person, activity) => ({
    id,
    person,
    task: task.id,
    activity,
    blocker: "",
  });
  assert.equal(
    (await admin("meetings?teamId=" + team + "&date=2027-01-03")).meeting,
    null,
  );
  let meeting = await admin(
    path,
    {
      revision: 0,
      entries: [row("one", "u1", "Document"), row("two", "u2", "Tests")],
      notes: "Décision collective",
    },
    "PUT",
  );
  assert.equal(meeting.entries[0].taskName, task.name);
  assert.equal(meeting.entries[0].personName, "Léa Martin");
  assert.deepEqual((await admin("workspace")).tasks, workspace.tasks);
  await admin(
    path,
    { revision: 0, entries: meeting.entries, notes: meeting.notes },
    "PUT",
    409,
  );
  await user(
    path,
    {
      revision: meeting.revision,
      entries: [{ ...meeting.entries[1], activity: "Interdit" }],
      notes: meeting.notes,
    },
    "PUT",
    403,
  );
  await user(
    path,
    {
      revision: meeting.revision,
      entries: meeting.entries,
      notes: "Changer notes",
    },
    "PUT",
    403,
  );
  meeting = await user(
    path,
    {
      revision: meeting.revision,
      entries: meeting.entries.map((r) =>
        r.person === "u1" ? { ...r, activity: "Avancée du jour" } : r,
      ),
      notes: meeting.notes,
    },
    "PUT",
  );
  const second = await admin(
    "meetings/" + team + "/2027-01-04",
    {
      revision: 0,
      entries: [row("three", "u1", "Suite du document")],
      notes: "",
    },
    "PUT",
  );
  const history = await user("meetings?teamId=" + team + "&date=2027-01-03");
  assert.equal(history.meeting.entries[0].activity, "Avancée du jour");
  assert.deepEqual(
    history.days.map((d) => d.date),
    ["2027-01-04", "2027-01-03"],
  );
  await admin(
    "projects/" + task.project + "/name",
    { name: "Projet renommé" },
    "PUT",
  );
  assert.equal(
    (await admin("meetings?teamId=" + team + "&date=2027-01-03")).meeting
      .entries[0].projectName,
    meeting.entries[0].projectName,
  );
  const other = await admin("teams", { name: "Autre" }, "POST", 201);
  await user(
    "meetings?teamId=" + other.id + "&date=2027-01-03",
    undefined,
    "GET",
    404,
  );
  await user(
    "meetings/" + other.id + "/2027-01-03",
    { revision: 0, entries: [], notes: "" },
    "PUT",
    404,
  );
  await admin(
    "meetings/" + team + "/2027-02-30",
    { revision: 0, entries: [], notes: "" },
    "PUT",
    400,
  );
  await admin(
    "meetings/" + team + "/2027-01-05",
    { revision: 0, entries: [row("one", "missing", "Oops")], notes: "" },
    "PUT",
    400,
  );
  await admin(
    "meetings/" + team + "/2027-01-05",
    {
      revision: 0,
      entries: [row("one", "u1", "A"), row("one", "u1", "B")],
      notes: "",
    },
    "PUT",
    400,
  );
  await user(
    "meetings/" + team + "/2027-01-05",
    { revision: 0, entries: [null], notes: "" },
    "PUT",
    400,
  );
  // Vacations are recorded for a specific meeting day, with the same permissions as activities.
  const originalTasks = (await admin("workspace")).tasks;
  let day = (await admin("meetings?teamId=" + team + "&date=2027-01-03"))
    .meeting;
  day = await admin(
    path,
    { ...day, vacations: [{ person: "u1" }, { person: "u2" }] },
    "PUT",
  );
  await user(path, { ...day, vacations: [{ person: "u1" }] }, "PUT", 403);
  await user(
    path,
    { ...day, vacations: [{ person: "missing" }, ...day.vacations] },
    "PUT",
    403,
  );
  day = await user(path, { ...day, vacations: [{ person: "u2" }] }, "PUT");
  assert.deepEqual(
    day.vacations.map((p) => p.person),
    ["u2"],
  );
  day = await admin(path, { ...day, vacations: [{ person: "u1" }] }, "PUT");
  assert.equal(day.vacations[0].personName, "Léa Martin");
  assert.deepEqual(
    (await admin("meetings?teamId=" + team + "&date=2027-01-04")).meeting
      .vacations,
    [],
  );
  assert.deepEqual((await admin("workspace")).tasks, originalTasks);
  // Planned periods span years, but never rewrite saved meeting absences.
  await user(
    "leave",
    { teamId: team, person: "u2", start: "2026-12-30", end: "2027-01-06" },
    "POST",
    403,
  );
  await user(
    "leave",
    { teamId: team, person: "u1", start: "2027-01-06", end: "2027-01-01" },
    "POST",
    400,
  );
  let leave = await user(
    "leave",
    { teamId: team, person: "u1", start: "2026-12-30", end: "2027-01-06" },
    "POST",
    201,
  );
  assert.equal(
    (await admin("leave?teamId=" + team + "&year=2026")).periods.length,
    1,
  );
  assert.equal(
    (await admin("leave?teamId=" + team + "&year=2027")).periods.length,
    1,
  );
  await user("leave?teamId=" + other.id + "&year=2027", undefined, "GET", 404);
  await admin("leave?teamId=" + team + "&year=invalid", undefined, "GET", 400);
  await user(
    "leave",
    { teamId: team, person: "u1", start: "2027-01-05", end: "2027-01-07" },
    "POST",
    409,
  );
  const preview = await user("meetings?teamId=" + team + "&date=2027-01-05");
  assert.deepEqual(
    preview.plannedVacations.map((p) => p.person),
    ["u1"],
  );
  assert.equal(preview.meeting, null);
  await user("leave/" + leave.id, { ...leave, revision: 0 }, "PUT", 409);
  leave = await user(
    "leave/" + leave.id,
    { ...leave, start: "2027-01-08", end: "2027-01-10" },
    "PUT",
  );
  assert.deepEqual(
    (await admin("meetings?teamId=" + team + "&date=2027-01-03")).meeting
      .vacations,
    day.vacations,
  );
  assert.equal(
    (await admin("leave?teamId=" + team + "&year=2027")).days[0].date,
    "2027-01-03",
  );
  const otherLeave = await admin(
    "leave",
    { teamId: team, person: "u2", start: "2027-02-01", end: "2027-02-05" },
    "POST",
    201,
  );
  await user(
    "leave/" + otherLeave.id,
    { ...otherLeave, start: "2027-02-02" },
    "PUT",
    403,
  );
  await user(
    "leave/" + otherLeave.id,
    { revision: otherLeave.revision },
    "DELETE",
    403,
  );
  await admin(
    "leave/" + otherLeave.id,
    { revision: otherLeave.revision },
    "DELETE",
    204,
  );
  const weeklyPath = "weekly-meetings/" + team + "/2027-01-04";
  await user(weeklyPath, { notes: "Forbidden", revision: 0 }, "PUT", 403);
  await admin(
    "weekly-meetings/" + team + "/2027-01-05",
    { notes: "Bad date", revision: 0 },
    "PUT",
    400,
  );
  const draft = await user(
    "weekly-meetings?teamId=" + team + "&week=2027-01-04",
  );
  assert.equal(draft.meeting, null);
  assert.ok(draft.projects.length > 0);
  const weekly = await admin(
    weeklyPath,
    { notes: "Décisions V1", revision: 0 },
    "PUT",
  );
  assert.ok(
    weekly.projects.every((p) =>
      workspace.projects.some(
        (item) => item.id === p.id && item.teamId === team && !item.archivedAt,
      ),
    ),
  );
  await admin(weeklyPath, { notes: "Stale", revision: 0 }, "PUT", 409);
  await user(
    "weekly-meetings?teamId=" + other.id + "&week=2027-01-04",
    undefined,
    "GET",
    404,
  );
  await admin(
    "projects/" + task.project + "/name",
    { name: "Renommé après réunion V1" },
    "PUT",
  );
  const savedWeekly = await user(
    "weekly-meetings?teamId=" + team + "&week=2027-01-04",
  );
  assert.deepEqual(savedWeekly.meeting.projects, weekly.projects);
  assert.deepEqual(savedWeekly.weeks, ["2027-01-04"]);
  assert.equal(savedWeekly.meeting.notes, "Décisions V1");
  await admin(
    "weekly-meetings/" + other.id + "/2027-01-04",
    { notes: "Équipe sans projet", revision: 0 },
    "PUT",
  );
  const previousWeekly = (
    await admin("weekly-meetings?teamId=" + other.id + "&week=2027-01-04")
  ).meeting;
  const noNotesUpdate = await admin(
    "weekly-meetings/" + other.id + "/2027-01-04",
    { revision: previousWeekly.revision },
    "PUT",
  );
  assert.equal(noNotesUpdate.notes, previousWeekly.notes);
  await admin("teams/" + other.id, undefined, "DELETE", 409);
  const colorCategory = await admin(
    "categories",
    { name: "Couleur personnalisée", color: "#336699" },
    "POST",
    201,
  );
  assert.equal(colorCategory.color, "#336699");
  await admin(
    "categories",
    { name: "Couleur invalide", color: "red" },
    "POST",
    400,
  );
  const colorPath = "categories/" + colorCategory.id + "/color";
  await user(
    colorPath,
    {
      color: "#123456",
      previousColor: colorCategory.color,
      previousName: colorCategory.name,
    },
    "PUT",
    403,
  );
  await admin(
    colorPath,
    {
      color: "bad",
      previousColor: colorCategory.color,
      previousName: colorCategory.name,
    },
    "PUT",
    400,
  );
  await admin(
    colorPath,
    {
      color: "#123456",
      previousColor: "#000000",
      previousName: colorCategory.name,
    },
    "PUT",
    409,
  );
  const colored = await admin(
    colorPath,
    {
      color: "#Aa55Cc",
      previousColor: colorCategory.color,
      previousName: colorCategory.name,
    },
    "PUT",
  );
  assert.equal(colored.color, "#aa55cc");
  const colorRenamed = await admin(
    "categories/" + colored.id,
    { name: "Couleur renommée", previousName: colored.name },
    "PUT",
  );
  assert.equal(colorRenamed.color, colored.color);
  const backup = await admin("backup");
  assert.equal(
    backup.tables.items.filter((r) => r.kind === "meetings").length,
    2,
  );
  await admin(
    "meetings/" + team + "/2027-01-06",
    { revision: 0, entries: [], notes: "" },
    "PUT",
  );
  await admin("backup/restore", backup);
  await admin("auth/login", {
    email: "daily@example.test",
    password: "Testing-Password-123",
  });
  const restored = await admin("meetings?teamId=" + team + "&date=2027-01-04");
  assert.equal(restored.meeting.id, second.id);
  assert.equal(restored.days.length, 2);
  assert.equal(
    (await admin("workspace")).categories.find((c) => c.id === colorCategory.id)
      .color,
    "#aa55cc",
  );
  assert.deepEqual(
    (await admin("meetings?teamId=" + team + "&date=2027-01-03")).meeting
      .vacations,
    day.vacations,
  );
  assert.equal(
    (await admin("leave?teamId=" + team + "&year=2027")).periods[0].start,
    leave.start,
  );
  const restoredWeekly = await admin(
    "weekly-meetings?teamId=" + team + "&week=2027-01-04",
  );
  assert.deepEqual(restoredWeekly.meeting.projects, weekly.projects);
  assert.equal(restoredWeekly.meeting.notes, "Décisions V1");
});
