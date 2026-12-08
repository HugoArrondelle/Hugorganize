import { changeContext } from "./change-context.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const dir = resolve(process.env.HUGORGANIZE_DATA || ".data");
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(resolve(dir, "workspace.sqlite"));
db.exec(
  "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, kind TEXT, data TEXT)",
);
db.function("change_actor", () =>
  JSON.stringify(
    changeContext.getStore() || { actor: "system", name: "Système" },
  ),
);
db.exec(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, item TEXT, action TEXT, at TEXT, actor TEXT, beforeData TEXT, afterData TEXT);
CREATE TABLE IF NOT EXISTS trash(id TEXT PRIMARY KEY, data TEXT);
CREATE TRIGGER IF NOT EXISTS audit_insert AFTER INSERT ON items BEGIN
 INSERT INTO audit(kind,item,action,at,actor,afterData) VALUES(NEW.kind,NEW.id,'create',strftime('%Y-%m-%dT%H:%M:%fZ','now'),change_actor(),NEW.data); END;
CREATE TRIGGER IF NOT EXISTS audit_update AFTER UPDATE ON items WHEN OLD.data <> NEW.data BEGIN
 INSERT INTO audit(kind,item,action,at,actor,beforeData,afterData) VALUES(NEW.kind,NEW.id,'update',strftime('%Y-%m-%dT%H:%M:%fZ','now'),change_actor(),OLD.data,NEW.data); END;
CREATE TRIGGER IF NOT EXISTS audit_delete AFTER DELETE ON items BEGIN
 INSERT INTO audit(kind,item,action,at,actor,beforeData) VALUES(OLD.kind,OLD.id,'delete',strftime('%Y-%m-%dT%H:%M:%fZ','now'),change_actor(),OLD.data); END;`);
const insert = db.prepare("INSERT INTO items VALUES (?, ?, ?)");
const list = (kind) =>
  db
    .prepare("SELECT data FROM items WHERE kind=? ORDER BY rowid")
    .all(kind)
    .map((row) => JSON.parse(row.data));
const put = (kind, item) => insert.run(item.id, kind, JSON.stringify(item));
const has = (kind, id) =>
  Boolean(
    db.prepare("SELECT id FROM items WHERE kind=? AND id=?").get(kind, id),
  );
function findTask(id) {
  const row = db
    .prepare("SELECT data FROM items WHERE id=? AND kind='tasks'")
    .get(id);
  return row ? JSON.parse(row.data) : null;
}
function updateTask(task) {
  db.prepare("UPDATE items SET data=? WHERE id=?").run(
    JSON.stringify(task),
    task.id,
  );
}
function transaction(fn) {
  db.exec("BEGIN");
  try {
    fn();
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export { list, put, has, findTask, updateTask, transaction };

function findItem(kind, id) {
  if (typeof id !== "string") return null;
  const row = db
    .prepare("SELECT data FROM items WHERE kind=? AND id=?")
    .get(kind, id);
  return row ? JSON.parse(row.data) : null;
}
function saveItem(kind, item) {
  db.prepare("UPDATE items SET data=? WHERE kind=? AND id=?").run(
    JSON.stringify(item),
    kind,
    item.id,
  );
}
export { db, findItem, saveItem };
