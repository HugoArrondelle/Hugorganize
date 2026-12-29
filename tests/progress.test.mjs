import test from "node:test";
import assert from "node:assert/strict";
import { taskProgress, projectProgress } from "../shared/progress.js";
import { deadlineState } from "../shared/deadlines.js";
import { groupProjects } from "../shared/projects.js";
test("Progression partielle, cycles de relecture et clôture", () => {
  const t = { steps: [], reviewCycle: "full", status: "todo" };
  assert.equal(taskProgress(t), 0);
  assert.equal(taskProgress({ ...t, status: "doing" }), 20);
  assert.equal(
    taskProgress({
      ...t,
      status: "doing",
      steps: [{ done: true }, { done: false }],
    }),
    40,
  );
  const rounds = [0, 1, 2, 3].map((round) =>
    taskProgress({ ...t, status: "review", dcr: { round } }),
  );
  assert.ok(
    rounds.every((v, i) => v > 20 && v < 100 && (i === 0 || v > rounds[i - 1])),
  );
  assert.equal(
    taskProgress({
      ...t,
      status: "review",
      reviewCycle: "client",
      dcr: { round: 2 },
    }),
    60,
  );
  assert.equal(taskProgress({ ...t, status: "done" }), 100);
  assert.equal(projectProgress([]), 0);
  assert.equal(
    projectProgress([
      { ...t, status: "todo" },
      { ...t, status: "done" },
    ]),
    50,
  );
  assert.ok(
    projectProgress([{ ...t, status: "review", dcr: { round: 0 } }]) > 0,
  );
  assert.ok(
    projectProgress([
      ...Array.from({ length: 500 }, () => ({ ...t, status: "done" })),
      t,
    ]) < 100,
  );
});
test("Alertes calendaires par projet, relecture et échéance passée", () => {
  const t = { date: "2028-03-01", status: "doing", warningDays: 3 };
  assert.equal(deadlineState(t, "2028-02-26"), "upcoming");
  assert.equal(deadlineState(t, "2028-02-27"), "soon");
  assert.equal(
    deadlineState({ ...t, warningDays: 1 }, "2028-02-27"),
    "upcoming",
  );
  assert.equal(deadlineState(t, "2028-03-01"), "today");
  assert.equal(deadlineState(t, "2028-03-02"), "late");
  assert.equal(deadlineState({ ...t, status: "done" }, "2028-03-02"), "done");
  assert.equal(
    deadlineState(
      {
        ...t,
        status: "review",
        dcr: { round: 2, sentAt: "2028-01-01" },
        details: { reviews: { 2: { date: "2028-02-29" } } },
      },
      "2028-02-27",
    ),
    "soon",
  );
  assert.equal(
    deadlineState({ ...t, dcr: { sentAt: "2028-01-01" } }, "2028-03-02"),
    "sent",
  );
});
test("Catégories regroupées et triées par nombre de projets puis nom", () => {
  const groups = groupProjects([
    { name: "Zèbre", category: "Logiciel" },
    { name: "Alpha", category: "logiciel" },
    { name: "Autre", category: "Audit" },
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].category, "Logiciel");
  assert.equal(groups[0].projects[0].name, "Alpha");
  assert.deepEqual(
    groupProjects([
      { name: "P", category: "Z" },
      { name: "Q", category: "A" },
    ]).map((g) => g.category),
    ["A", "Z"],
  );
});
