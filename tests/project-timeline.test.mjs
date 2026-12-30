import test from "node:test";
import assert from "node:assert/strict";
import {
  projectTimelineRows,
  timelineAxis,
} from "../shared/project-timeline.js";
test("La frise contient tous les projets actifs, sans dates inventées", () => {
  const projects = [
    { id: "a", name: "En cours", deadline: "2028-12-01" },
    { id: "b", name: "Clos" },
    { id: "c", name: "Archivé", archivedAt: "2026-01-01" },
    { id: "d", name: "Sans date" },
    { id: "e", name: "Jalon", deadline: "2029-01-01" },
  ];
  const tasks = [
    {
      id: "t1",
      project: "a",
      name: "Document",
      date: "2028-06-01",
      status: "review",
      reviewCycle: "full",
      dcr: { round: 2 },
      steps: [{ name: "Étape", date: "2028-02-29", done: true }],
      details: { reviews: { 2: { date: "2028-10-15" } } },
    },
    { id: "t2", project: "b", date: "2028-01-01", status: "done" },
    { id: "t3", project: "c", date: "2030-01-01", status: "doing" },
  ];
  const source = JSON.stringify({ projects, tasks }),
    rows = projectTimelineRows(projects, tasks);
  assert.deepEqual(
    rows.map((r) => r.project.id),
    ["a", "e", "d"],
  );
  assert.equal(rows[0].start, "2028-02-29");
  assert.equal(rows[0].end, "2028-12-01");
  assert.equal(rows[1].start, rows[1].end);
  assert.equal(rows[2].start, null);
  assert.equal(rows[2].end, null);
  assert.equal(JSON.stringify({ projects, tasks }), source);
  const later = projectTimelineRows(
    [{ ...projects[0], deadline: "2029-02-01" }],
    tasks,
  );
  assert.equal(later[0].end, "2029-02-01");
});
test("Les échelles de la frise couvrent chaque date, y compris les années bissextiles", () => {
  const rows = [{ start: "2028-02-29", end: "2029-01-02" }];
  for (const unit of ["auto", "months", "quarters", "years"]) {
    const axis = timelineAxis(rows, unit);
    assert.ok(axis.start <= Date.parse(rows[0].start));
    assert.ok(axis.end > Date.parse(rows[0].end));
    assert.ok(axis.position(rows[0].start) >= 0);
    assert.ok(axis.position(rows[0].end) < 100);
    assert.ok(
      Math.abs(axis.ticks.reduce((n, t) => n + t.width, 0) - 100) < 0.001,
    );
    assert.ok(
      axis.ticks.every((t, i) => !i || t.left > axis.ticks[i - 1].left),
    );
  }
  assert.equal(timelineAxis([{ start: null, end: null }]), null);
  const point = timelineAxis([{ start: "2028-02-29", end: "2028-02-29" }]);
  assert.ok(point.end > point.start);
  assert.ok(point.position("2028-02-29") < 100);
  assert.equal(
    timelineAxis([{ start: "2025-01-01", end: "2031-12-31" }]).unit,
    "years",
  );
  assert.equal(
    timelineAxis([{ start: "2025-01-01", end: "2027-01-01" }]).unit,
    "quarters",
  );
});

test("Les dates propres au projet priment sur les échéances des tâches", () => {
  const rows = projectTimelineRows(
    [
      {
        id: "explicit",
        name: "Période définie",
        startDate: "2027-01-01",
        deadline: "2027-12-31",
      },
      { id: "start-only", name: "Début seul", startDate: "2028-02-29" },
    ],
    [
      {
        id: "t1",
        project: "explicit",
        date: "2026-01-01",
        status: "doing",
        details: { reviews: { 0: { date: "2028-01-01" } } },
      },
      { id: "t2", project: "start-only", date: "2027-06-01", status: "doing" },
    ],
  );
  assert.equal(rows[0].start, "2027-01-01");
  assert.equal(rows[0].end, "2027-12-31");
  assert.equal(rows[0].explicitStart, true);
  assert.equal(rows[0].explicitEnd, true);
  assert.equal(rows[1].start, "2028-02-29");
  assert.equal(rows[1].end, "2028-02-29");
  assert.equal(rows[1].endKnown, false);
});
