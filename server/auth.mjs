import { Router } from "express";
import {
  randomBytes,
  createHash,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { db, findItem, saveItem, list, transaction } from "./database.mjs";
const scrypt = promisify(scryptCallback);
export const auth = Router();
db.exec(`CREATE TABLE IF NOT EXISTS accounts(person TEXT PRIMARY KEY,email TEXT UNIQUE COLLATE NOCASE,password TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,person TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS external_accounts(issuer TEXT,subject TEXT,person TEXT,PRIMARY KEY(issuer,subject));
CREATE TABLE IF NOT EXISTS oauth_states(state TEXT PRIMARY KEY,data TEXT,expires INTEGER);`);
// Existing sessions were created after a password or OAuth login.
if (
  !db
    .prepare("PRAGMA table_info(sessions)")
    .all()
    .some((column) => column.name === "authenticated")
)
  db.exec(
    "ALTER TABLE sessions ADD COLUMN authenticated INTEGER NOT NULL DEFAULT 1",
  );
export const emailValid = (value) =>
  typeof value === "string" &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) &&
  value.length <= 254;
export const passwordValid = (value) =>
  typeof value === "string" && value.length >= 10 && value.length <= 256;
export async function hashPassword(value) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await scrypt(value, salt, 64)).toString("hex");
}
async function verifyPassword(value, encoded) {
  if (typeof value !== "string" || value.length > 256 || !encoded) return false;
  const [salt, hash] = encoded.split(":");
  return timingSafeEqual(
    await scrypt(value, salt, 64),
    Buffer.from(hash, "hex"),
  );
}
const digest = (token) => createHash("sha256").update(token).digest("hex");
const cookieName = "hug-session";
export function readSession(req) {
  const raw = req.headers.cookie
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  if (!raw) return null;
  const row = db
    .prepare(
      "SELECT person,authenticated FROM sessions WHERE token=? AND expires>?",
    )
    .get(digest(raw), Date.now());
  const person = row ? findItem("people", row.person) : null;
  req.authenticated = Boolean(row?.authenticated);
  if (person?.role === "admin" && !req.authenticated) return null;
  return person;
}
const isSecure = () => process.env.APP_URL?.startsWith("https://");
export function sessionCookie(res, person, authenticated = true) {
  const token = randomBytes(32).toString("hex");
  db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  db.prepare(
    "INSERT INTO sessions(token,person,expires,authenticated) VALUES(?,?,?,?)",
  ).run(
    digest(token),
    person,
    Date.now() + 7 * 86400000,
    authenticated ? 1 : 0,
  );
  res.cookie(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure(),
    maxAge: 7 * 86400000,
    path: "/",
  });
}
export function attachUser(req, _, next) {
  req.user = readSession(req);
  next();
}
export function requireUser(req, res, next) {
  if (!req.user)
    return res.status(401).json({ error: "Connectez-vous pour continuer." });
  next();
}
export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin")
    return res
      .status(403)
      .json({ error: "Cette action est réservée aux admins." });
  next();
}
export function sameOrigin(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.headers.origin;
  const allowed = process.env.APP_URL
    ? new URL(process.env.APP_URL).origin
    : null;
  if (
    origin &&
    (allowed ? origin !== allowed : new URL(origin).host !== req.get("host"))
  )
    return res.status(403).json({ error: "Origine de la requête refusée." });
  next();
}
const attempts = new Map();
auth.get("/status", (req, res) =>
  res.set("Cache-Control", "no-store").json({
    user: req.user,
    people: list("people").map(({ id, name, role, avatar }) => ({
      id,
      name,
      role,
      avatar,
    })),
    setup: !db.prepare("SELECT person FROM accounts LIMIT 1").get(),
    providers: {
      google: Boolean(
        process.env.GOOGLE_CLIENT_ID &&
          process.env.GOOGLE_CLIENT_SECRET &&
          process.env.APP_URL,
      ),
      microsoft: Boolean(
        process.env.MICROSOFT_CLIENT_ID &&
          process.env.MICROSOFT_CLIENT_SECRET &&
          process.env.MICROSOFT_TENANT_ID &&
          process.env.APP_URL,
      ),
    },
  }),
);
auth.post("/setup", async (req, res) => {
  if (db.prepare("SELECT person FROM accounts LIMIT 1").get())
    return res
      .status(409)
      .json({ error: "Le compte administrateur est déjà configuré." });
  const { name, email, password } = req.body || {};
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 60 ||
    !emailValid(email) ||
    !passwordValid(password)
  )
    return res.status(400).json({
      error:
        "Renseignez un nom, un e-mail et un mot de passe de 10 caractères minimum.",
    });
  const hash = await hashPassword(password);
  let person;
  transaction(() => {
    if (db.prepare("SELECT person FROM accounts LIMIT 1").get()) return;
    person =
      list("people").find((p) => p.role === "admin") || list("people")[0];
    person = {
      ...person,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: "admin",
    };
    saveItem("people", person);
    db.prepare("INSERT INTO accounts VALUES(?,?,?)").run(
      person.id,
      person.email,
      hash,
    );
  });
  if (!person)
    return res
      .status(409)
      .json({ error: "Le compte administrateur a déjà été créé." });
  sessionCookie(res, person.id);
  res.json(person);
});
auth.post("/login", async (req, res) => {
  const ip = req.socket.remoteAddress,
    now = Date.now();
  for (const [key, value] of attempts)
    if (value.until < now) attempts.delete(key);
  if ((attempts.get(ip)?.count || 0) >= 15)
    return res
      .status(429)
      .json({ error: "Trop de tentatives. Réessayez dans 15 minutes." });
  const { email, password } = req.body || {};
  const account = emailValid(email)
    ? db
        .prepare("SELECT * FROM accounts WHERE email=?")
        .get(email.trim().toLowerCase())
    : null;
  if (
    !account ||
    (req.body.person && req.body.person !== account.person) ||
    !(await verifyPassword(password, account.password))
  ) {
    const old = attempts.get(ip);
    attempts.set(ip, {
      count: (old?.count || 0) + 1,
      until: old?.until || now + 900000,
    });
    return res.status(401).json({ error: "E-mail ou mot de passe incorrect." });
  }
  attempts.delete(ip);
  sessionCookie(res, account.person);
  res.json(findItem("people", account.person));
});
function revokeSession(req) {
  const raw = req.headers.cookie
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  if (raw) db.prepare("DELETE FROM sessions WHERE token=?").run(digest(raw));
}
auth.post("/select", (req, res) => {
  const person = findItem("people", req.body?.person);
  if (!person || person.role !== "user")
    return res
      .status(403)
      .json({ error: "Un profil admin nécessite une authentification." });
  revokeSession(req);
  sessionCookie(res, person.id, false);
  res.json(person);
});
auth.post("/logout", (req, res) => {
  revokeSession(req);
  res.clearCookie(cookieName, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure(),
  });
  res.sendStatus(204);
});
auth.put("/password", requireUser, async (req, res) => {
  if (!req.authenticated)
    return res
      .status(403)
      .json({
        error: "La gestion des identifiants nécessite une authentification.",
      });
  const { password, currentPassword } = req.body || {};
  if (!passwordValid(password))
    return res
      .status(400)
      .json({ error: "Choisissez un mot de passe de 10 caractères minimum." });
  const old = db
    .prepare("SELECT * FROM accounts WHERE person=?")
    .get(req.user.id);
  if (old?.password && !(await verifyPassword(currentPassword, old.password)))
    return res
      .status(400)
      .json({ error: "Le mot de passe actuel est incorrect." });
  const hash = await hashPassword(password);
  db.prepare(
    "INSERT INTO accounts VALUES(?,?,?) ON CONFLICT(person) DO UPDATE SET password=excluded.password",
  ).run(req.user.id, req.user.email, hash);
  db.prepare("DELETE FROM sessions WHERE person=?").run(req.user.id);
  sessionCookie(res, req.user.id);
  res.json({ ok: true });
});
export function externalLinks(person) {
  return db
    .prepare("SELECT issuer FROM external_accounts WHERE person=?")
    .all(person)
    .map((v) => v.issuer);
}
