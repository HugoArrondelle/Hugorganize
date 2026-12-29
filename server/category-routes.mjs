import { Router } from "express";
import { randomUUID } from "node:crypto";
import { put } from "./database.mjs";
import { requireAdmin } from "./auth.mjs";
import { findCategory } from "./categories.mjs";
const router = Router();
router.post("/api/categories", requireAdmin, (req, res) => {
  const name = req.body?.name;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 30)
    return res
      .status(400)
      .json({ error: "Indiquez un nom de catégorie de 1 à 30 caractères." });
  if (findCategory(name))
    return res.status(409).json({ error: "Cette catégorie existe déjà." });
  const item = { id: randomUUID(), name: name.trim() };
  put("categories", item);
  res.status(201).json(item);
});
export default router;
