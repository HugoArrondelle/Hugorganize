import { categoryAccent, isCategoryColor } from "../shared/category-colors.js";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { put, findItem, saveItem, transaction, db } from "./database.mjs";
import { requireAdmin } from "./auth.mjs";
import {
  findCategory,
  categoryReferences,
  replaceCategory,
} from "./categories.mjs";
const router = Router();
router.post("/api/categories", requireAdmin, (req, res) => {
  const name = req.body?.name;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 30)
    return res
      .status(400)
      .json({ error: "Indiquez un nom de catégorie de 1 à 30 caractères." });
  if (findCategory(name))
    return res.status(409).json({ error: "Cette catégorie existe déjà." });
  if (req.body.color !== undefined && !isCategoryColor(req.body.color))
    return res.status(400).json({ error: "Choisissez une couleur valide." });
  const item = {
    id: randomUUID(),
    name: name.trim(),
    color: (req.body.color || categoryAccent(name)).toLowerCase(),
  };
  put("categories", item);
  res.status(201).json(item);
});
router.put("/api/categories/:id/color", requireAdmin, (req, res) => {
  const category = findItem("categories", req.params.id),
    b = req.body || {};
  if (!category) return res.sendStatus(404);
  if (!isCategoryColor(b.color))
    return res.status(400).json({ error: "Choisissez une couleur valide." });
  if (
    b.previousColor !== categoryAccent(category.name, [category]) ||
    b.previousName !== category.name
  )
    return res
      .status(409)
      .json({
        error: "Cette catégorie a changé. Rouvrez le choix de couleur.",
      });
  const next = { ...category, color: b.color.toLowerCase() };
  saveItem("categories", next);
  res.json(next);
});
router.put("/api/categories/:id", requireAdmin, (req, res) => {
  const category = findItem("categories", req.params.id),
    name = req.body?.name;
  if (!category) return res.sendStatus(404);
  if (typeof name !== "string" || !name.trim() || name.trim().length > 30)
    return res
      .status(400)
      .json({ error: "Indiquez un nom de 1 à 30 caractères." });
  if (
    req.body.previousName !== undefined &&
    req.body.previousName !== category.name
  )
    return res
      .status(409)
      .json({ error: "Cette catégorie a changé. Rouvrez ce formulaire." });
  const duplicate = findCategory(name);
  if (duplicate && duplicate.id !== category.id)
    return res.status(409).json({ error: "Cette catégorie existe déjà." });
  const next = {
    ...category,
    name: name.trim(),
    color: categoryAccent(category.name, [category]),
  };
  transaction(() => {
    replaceCategory(category.name, next.name);
    saveItem("categories", next);
  });
  res.json(next);
});
router.delete("/api/categories/:id", requireAdmin, (req, res) => {
  const category = findItem("categories", req.params.id);
  if (!category) return res.sendStatus(404);
  if (
    req.body?.previousName !== undefined &&
    req.body.previousName !== category.name
  )
    return res
      .status(409)
      .json({ error: "Cette catégorie a changé. Rouvrez ce formulaire." });
  const refs = categoryReferences(category.name),
    used = Object.values(refs).some((items) => items.length);
  const replacement = req.body?.replacementId
    ? findItem("categories", req.body.replacementId)
    : null;
  if (
    req.body?.replacementId &&
    (!replacement || replacement.id === category.id)
  )
    return res
      .status(400)
      .json({ error: "Choisissez une autre catégorie de remplacement." });
  if (used && !replacement)
    return res.status(409).json({
      error:
        "Cette catégorie est utilisée par des projets, modèles ou éléments de la corbeille. Choisissez une catégorie de remplacement.",
    });
  transaction(() => {
    if (replacement) replaceCategory(category.name, replacement.name);
    db.prepare("DELETE FROM items WHERE kind='categories' AND id=?").run(
      category.id,
    );
  });
  res.sendStatus(204);
});
export default router;
