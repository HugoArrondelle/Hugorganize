import express from "express";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const app = express();
app.use(express.json({ limit: "80kb" }));
const dir = resolve(process.env.HUGORGANIZE_DATA || ".data");
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(resolve(dir, "workspace.sqlite"));
db.exec(
  "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, kind TEXT, data TEXT)",
);
const insert = db.prepare("INSERT INTO items VALUES (?, ?, ?)");
const list = (kind) =>
  db
    .prepare("SELECT data FROM items WHERE kind=? ORDER BY rowid")
    .all(kind)
    .map((row) => JSON.parse(row.data));
const put = (kind, item) => insert.run(item.id, kind, JSON.stringify(item));
const date = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
if (!list("people").length) {
  db.exec("BEGIN");
  try {
    ["Hugo Arrondelle", "Léa Martin", "Thomas Bernard", "Emma Petit"].forEach(
      (name, i) => put("people", { id: "u" + i, name }),
    );
    const projects = [
      ["Refonte du site web", "Design", "coral"],
      ["Application mobile", "Produit", "mint"],
      ["Campagne de lancement", "Marketing", "violet"],
    ];
    const titles = [
      [
        "Valider les maquettes",
        "Intégrer la page d’accueil",
        "Tester la navigation",
        "Préparer les visuels",
        "Définir la palette",
      ],
      [
        "Finaliser le prototype",
        "Tester le parcours utilisateur",
        "Créer les composants",
        "Dessiner les écrans",
        "Définir le périmètre",
      ],
      [
        "Préparer le calendrier éditorial",
        "Rédiger la newsletter",
        "Programmer les publications",
        "Choisir les canaux",
      ],
    ];
    projects.forEach(([name, category, color], i) => {
      put("projects", { id: "p" + i, name, category, color });
      titles[i].forEach((name, j) => {
        const status = j >= [3, 2, 3][i] ? "done" : j === 0 ? "doing" : "todo";
        put("tasks", {
          id: "t" + i + j,
          project: "p" + i,
          name,
          person: "u" + ((i + j) % 4),
          date: date(j === 0 ? [-1, 0, 2][i] : j * 3 + i),
          status,
          steps: [
            { name: "Préparer les éléments", done: status !== "todo" },
            { name: "Faire valider par l’équipe", done: status === "done" },
          ],
          revision: 1,
        });
      });
    });
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
const has = (kind, id) =>
  Boolean(
    db.prepare("SELECT id FROM items WHERE kind=? AND id=?").get(kind, id),
  );
const label = (v, max = 120) =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;
app.get("/api/workspace", (_, res) =>
  res
    .set("Cache-Control", "no-store")
    .json({
      projects: list("projects"),
      people: list("people"),
      tasks: list("tasks"),
    }),
);
app.post("/api/:kind", (req, res) => {
  const { kind } = req.params,
    b = req.body || {},
    id = randomUUID();
  let item;
  if (kind === "people" && label(b.name, 60))
    item = { id, name: b.name.trim() };
  if (
    kind === "projects" &&
    label(b.name) &&
    label(b.category, 30) &&
    ["coral", "mint", "violet"].includes(b.color)
  )
    item = {
      id,
      name: b.name.trim(),
      category: b.category.trim(),
      color: b.color,
    };
  if (kind === "tasks" && validTask(b)) item = taskData(b, id, 1);
  if (!item)
    return res
      .status(400)
      .json({ error: "Vérifiez les champs du formulaire." });
  put(kind, item);
  res.status(201).json(item);
});
function validTask(b) {
  return (
    label(b.name) &&
    has("projects", b.project) &&
    (!b.person || has("people", b.person)) &&
    /^\d{4}-\d{2}-\d{2}$/.test(b.date) &&
    !Number.isNaN(Date.parse(b.date)) &&
    ["todo", "doing", "done"].includes(b.status) &&
    Array.isArray(b.steps) &&
    b.steps.length <= 100 &&
    b.steps.every((s) => s && label(s.name) && typeof s.done === "boolean")
  );
}
function taskData(b, id, revision) {
  return {
    id,
    name: b.name.trim(),
    project: b.project,
    person: b.person || "",
    date: b.date,
    status: b.status,
    steps: b.steps.map((s) => ({ name: s.name.trim(), done: s.done })),
    revision,
  };
}
app.put("/api/tasks/:id", (req, res) => {
  const row = db
    .prepare("SELECT data FROM items WHERE id=? AND kind='tasks'")
    .get(req.params.id);
  if (!row) return res.sendStatus(404);
  const prev = JSON.parse(row.data),
    b = req.body;
  if (prev.revision !== b.revision)
    return res
      .status(409)
      .json({
        error:
          "Cette tâche a changé. Fermez la fenêtre puis rouvrez-la pour voir la dernière version.",
      });
  if (!validTask(b))
    return res.status(400).json({ error: "Vérifiez les champs de la tâche." });
  const next = taskData(b, prev.id, prev.revision + 1);
  db.prepare("UPDATE items SET data=? WHERE id=?").run(
    JSON.stringify(next),
    prev.id,
  );
  res.json(next);
});
const port = Number(process.env.PORT || 3000);
if (process.argv.includes("--production")) {
  app.use(express.static(resolve("dist")));
  app.get("/{*path}", (_, res) => res.sendFile(resolve("dist/index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
app.listen(port, "0.0.0.0", () => console.log("Hugorganize — port " + port));
