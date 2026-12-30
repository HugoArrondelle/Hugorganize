import { isPresetAvatar } from "../shared/avatars.js";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { list, put, findItem, saveItem, transaction, db } from "./database.mjs";
import {
  requireAdmin,
  emailValid,
  passwordValid,
  hashPassword,
} from "./auth.mjs";
import { isAdmin } from "./permissions.mjs";
const router = Router();
function releaseAssignments(person, teamId) {
  const projects = list("projects")
    .filter((p) => !teamId || p.teamId === teamId)
    .map((p) => p.id);
  for (const task of list("tasks")) {
    if (!projects.includes(task.project)) continue;
    let next = { ...task };
    if (task.person === person) next.person = "";
    if (task.dcr?.manager === person) next.dcr = { ...task.dcr, manager: "" };
    if (task.dcr?.reviewer === person) next.dcr = { ...next.dcr, reviewer: "" };
    if (task.details?.reviews)
      next.details = {
        ...task.details,
        reviews: Object.fromEntries(
          Object.entries(task.details.reviews).map(([round, r]) => [
            round,
            r.person === person ? { ...r, person: "" } : r,
          ]),
        ),
      };
    if (JSON.stringify(next) !== JSON.stringify(task))
      saveItem("tasks", { ...next, revision: (task.revision || 0) + 1 });
  }
}
router.delete("/api/teams/:id/members/:person", requireAdmin, (req, res) => {
  const person = findItem("people", req.params.person);
  if (!findItem("teams", req.params.id) || !person) return res.sendStatus(404);
  transaction(() => {
    saveItem("people", {
      ...person,
      teamIds: person.teamIds.filter((id) => id !== req.params.id),
    });
    releaseAssignments(person.id, req.params.id);
  });
  res.sendStatus(204);
});
router.delete("/api/teams/:id", requireAdmin, (req, res) => {
  if (!findItem("teams", req.params.id)) return res.sendStatus(404);
  if (
    [...list("meetings"), ...list("weeklyMeetings")].some(
      (m) => m.teamId === req.params.id,
    )
  )
    return res.status(409).json({
      error: "Cette équipe possède un historique de réunions à conserver.",
    });
  if (list("projects").some((p) => p.teamId === req.params.id))
    return res.status(409).json({
      error:
        "Déplacez ou supprimez les projets de cette équipe avant de la supprimer (archives comprises).",
    });
  transaction(() => {
    for (const person of list("people"))
      saveItem("people", {
        ...person,
        teamIds: person.teamIds.filter((id) => id !== req.params.id),
      });
    db.prepare("DELETE FROM items WHERE kind='teams' AND id=?").run(
      req.params.id,
    );
  });
  res.sendStatus(204);
});
router.delete("/api/people/:id", requireAdmin, (req, res) => {
  const person = findItem("people", req.params.id);
  if (!person) return res.sendStatus(404);
  if (person.id === req.user.id)
    return res
      .status(409)
      .json({ error: "Vous ne pouvez pas supprimer votre propre profil." });
  if (
    person.role === "admin" &&
    !list("people").some(
      (p) =>
        p.id !== person.id &&
        p.role === "admin" &&
        db.prepare("SELECT person FROM accounts WHERE person=?").get(p.id),
    )
  )
    return res
      .status(409)
      .json({ error: "Conservez au moins un admin avec des identifiants." });
  transaction(() => {
    releaseAssignments(person.id);
    for (const table of ["sessions", "external_accounts", "accounts"])
      db.prepare("DELETE FROM " + table + " WHERE person=?").run(person.id);
    db.prepare("DELETE FROM items WHERE kind='people' AND id=?").run(person.id);
  });
  res.sendStatus(204);
});
const nameValid = (v) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= 60;
function avatarValid(value, previous) {
  return (
    value === "" ||
    isPresetAvatar(value) ||
    (typeof value === "string" &&
      value === previous &&
      value.startsWith("data:image/"))
  );
}
router.post("/api/teams", requireAdmin, (req, res) => {
  if (!nameValid(req.body?.name))
    return res.status(400).json({ error: "Indiquez le nom de l’équipe." });
  const item = { id: randomUUID(), name: req.body.name.trim() };
  put("teams", item);
  res.status(201).json(item);
});
router.put("/api/teams/:id", requireAdmin, (req, res) => {
  const prev = findItem("teams", req.params.id);
  if (!prev) return res.sendStatus(404);
  if (!nameValid(req.body?.name))
    return res.status(400).json({ error: "Nom d’équipe invalide." });
  const next = { ...prev, name: req.body.name.trim() };
  saveItem("teams", next);
  res.json(next);
});
async function savePerson(req, res) {
  const prev = req.params.id ? findItem("people", req.params.id) : null;
  if (req.params.id && !prev) return res.sendStatus(404);
  if (!isAdmin(req.user) && prev?.id !== req.user.id)
    return res
      .status(403)
      .json({ error: "Vous pouvez modifier uniquement votre profil." });
  const b = req.body || {};
  if (prev && !req.authenticated && b.email !== prev.email)
    return res
      .status(403)
      .json({ error: "Seul un admin peut modifier l’e-mail de ce profil." });
  const effectiveRole = isAdmin(req.user)
    ? b.role || prev?.role || "user"
    : prev.role;
  const hasAccount =
    prev &&
    db.prepare("SELECT person FROM accounts WHERE person=?").get(prev.id);
  if (
    !nameValid(b.name) ||
    typeof b.email !== "string" ||
    (b.email !== "" && !emailValid(b.email)) ||
    ((effectiveRole === "admin" || hasAccount || b.password) &&
      !emailValid(b.email)) ||
    (b.avatar !== undefined && !avatarValid(b.avatar, prev?.avatar))
  )
    return res.status(400).json({
      error:
        "Vérifiez le nom, l’e-mail et l’avatar. Un admin doit avoir un e-mail valide.",
    });
  const email = b.email.trim().toLowerCase();
  if (
    list("people").some(
      (p) => p.id !== prev?.id && email && p.email?.toLowerCase() === email,
    )
  )
    return res.status(409).json({ error: "Cet e-mail est déjà utilisé." });
  const role = isAdmin(req.user) ? b.role || prev?.role || "user" : prev.role;
  const teamIds = isAdmin(req.user)
    ? b.teamIds || prev?.teamIds || []
    : prev.teamIds;
  if (
    !["admin", "user"].includes(role) ||
    !Array.isArray(teamIds) ||
    !teamIds.every((id) => typeof id === "string" && findItem("teams", id))
  )
    return res.status(400).json({ error: "Rôle ou équipes invalides." });
  if (
    prev?.role === "admin" &&
    role !== "admin" &&
    !list("people").some(
      (p) =>
        p.id !== prev.id &&
        p.role === "admin" &&
        db.prepare("SELECT person FROM accounts WHERE person=?").get(p.id),
    )
  )
    return res.status(400).json({ error: "Conservez au moins un admin." });
  if (b.password && !isAdmin(req.user))
    return res
      .status(403)
      .json({ error: "Utilisez le formulaire de changement de mot de passe." });
  if (b.password && !passwordValid(b.password))
    return res
      .status(400)
      .json({ error: "Le mot de passe doit contenir au moins 10 caractères." });
  const hash = b.password ? await hashPassword(b.password) : null;
  const next = {
    ...prev,
    id: prev?.id || randomUUID(),
    name: b.name.trim(),
    email,
    role,
    teamIds: [...new Set(teamIds)],
    avatar: b.avatar ?? prev?.avatar ?? "",
  };
  transaction(() => {
    if (prev) saveItem("people", next);
    else put("people", next);
    const old = db
      .prepare("SELECT person FROM accounts WHERE person=?")
      .get(next.id);
    if (old)
      db.prepare("UPDATE accounts SET email=? WHERE person=?").run(
        email,
        next.id,
      );
    if (hash) {
      db.prepare(
        "INSERT INTO accounts VALUES(?,?,?) ON CONFLICT(person) DO UPDATE SET password=excluded.password,email=excluded.email",
      ).run(next.id, email, hash);
      db.prepare("DELETE FROM sessions WHERE person=? AND person<>?").run(
        next.id,
        req.user.id,
      );
    }
  });
  res.status(prev ? 200 : 201).json(next);
}
router.post("/api/people", requireAdmin, savePerson);
router.put("/api/people/:id/vacation", (req, res) => {
  const person = findItem("people", req.params.id);
  if (!person) return res.sendStatus(404);
  if (!isAdmin(req.user) && person.id !== req.user.id)
    return res.sendStatus(403);
  if (typeof req.body?.vacation !== "boolean")
    return res.status(400).json({ error: "Statut de vacances invalide." });
  if (req.body.previous !== Boolean(person.vacation))
    return res
      .status(409)
      .json({ error: "Ce statut a changé. Rechargez la page." });
  const next = { ...person, vacation: req.body.vacation };
  saveItem("people", next);
  res.json(next);
});
router.put("/api/people/:id", savePerson);
router.put("/api/projects/:id/team", requireAdmin, (req, res) => {
  const p = findItem("projects", req.params.id),
    team = findItem("teams", req.body?.teamId);
  if (!p || !team)
    return res.status(400).json({ error: "Projet ou équipe introuvable." });
  if (p.archivedAt)
    return res
      .status(409)
      .json({ error: "Restaurez le projet avant de le modifier." });
  const next = { ...p, teamId: team.id };
  saveItem("projects", next);
  res.json(next);
});
export default router;
