import CategoryColorPicker from "../components/CategoryColorPicker";
import { categoryAccent } from "../../shared/category-colors";
import { ModalFrame } from "../components/DcrDialog";
import React, { useState } from "react";
import { Tags, Plus, Pencil, Trash2 } from "lucide-react";
import { accountRequest } from "../api";
export default function AdminPage({ me, categories, projects, refresh }) {
  const [editing, setEditing] = useState(null),
    [draft, setDraft] = useState(""),
    [color, setColor] = useState("#657fa3"),
    [colorEditing, setColorEditing] = useState(null),
    [draftColor, setDraftColor] = useState("#657fa3"),
    [deleting, setDeleting] = useState(null),
    [replacement, setReplacement] = useState("");
  const [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  if (me.role !== "admin") return <p>Cette page est réservée aux admins.</p>;
  async function create(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await accountRequest("categories", { name, color });
      await refresh();
      setMessage(
        "Catégorie créée. Elle est disponible dans les formulaires de projet.",
      );
      setName("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function saveColor(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "categories/" + colorEditing.id + "/color",
        {
          color: draftColor,
          previousColor: categoryAccent(colorEditing.name, [colorEditing]),
          previousName: colorEditing.name,
        },
        "PUT",
      );
      await refresh();
      setColorEditing(null);
      setMessage("Couleur enregistrée et appliquée aux réunions.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function rename(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "categories/" + editing.id,
        { name: draft, previousName: editing.name },
        "PUT",
      );
      await refresh();
      setEditing(null);
      setMessage("Catégorie renommée dans tous les projets associés.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "categories/" + deleting.id,
        { replacementId: replacement, previousName: deleting.name },
        "DELETE",
      );
      await refresh();
      setDeleting(null);
      setMessage("Catégorie supprimée.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const count = (c) =>
    projects.filter(
      (p) =>
        p.category.trim().toLocaleLowerCase("fr") ===
        c.name.toLocaleLowerCase("fr"),
    ).length;
  return (
    <section className="surface feature-section admin-categories">
      <h2>
        <Tags size={20} />
        Catégories des projets
      </h2>
      <p className="muted">
        Prépare les catégories proposées lors de la création ou de la
        modification d’un projet. Les catégories existantes ont été reprises
        automatiquement.
      </p>
      <form onSubmit={create} className="category-create-form">
        <label>
          Nouvelle catégorie
          <input
            required
            maxLength={30}
            value={name}
            disabled={busy}
            placeholder="Ex. Logiciel embarqué"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <CategoryColorPicker
          value={color}
          onChange={setColor}
          disabled={busy}
          label="Couleur de la nouvelle catégorie"
        />
        <button className="primary" disabled={busy || !name.trim()}>
          <Plus size={16} />
          {busy ? "Création…" : "Créer la catégorie"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <div>
        {[...categories]
          .sort(
            (a, b) => count(b) - count(a) || a.name.localeCompare(b.name, "fr"),
          )
          .map((c) => (
            <div className="feature-row" key={c.id}>
              <b className="category-name-with-color">
                <i
                  style={{ background: categoryAccent(c.name, [c]) }}
                  aria-hidden="true"
                />
                {c.name}
              </b>
              <span className="muted">
                {count(c)} projet{count(c) > 1 ? "s" : ""}, archives comprises
              </span>
              <div className="category-row-actions">
                <button
                  className="secondary category-color-button"
                  aria-label={"Choisir la couleur de la catégorie " + c.name}
                  disabled={busy}
                  onClick={() => {
                    setColorEditing(c);
                    setDraftColor(categoryAccent(c.name, [c]));
                    setError("");
                    setMessage("");
                  }}
                >
                  <i
                    style={{ background: categoryAccent(c.name, [c]) }}
                    aria-hidden="true"
                  />
                  Couleur
                </button>
                <button
                  className="secondary"
                  aria-label={"Renommer la catégorie " + c.name}
                  disabled={busy}
                  onClick={() => {
                    setEditing(c);
                    setDraft(c.name);
                    setError("");
                    setMessage("");
                  }}
                >
                  <Pencil size={15} />
                  Renommer
                </button>
                <button
                  className="secondary delete-icon delete-control delete-subtle"
                  aria-label={"Supprimer la catégorie " + c.name}
                  disabled={busy}
                  onClick={() => {
                    setDeleting(c);
                    setReplacement("");
                    setError("");
                    setMessage("");
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
      </div>
      {colorEditing && (
        <ModalFrame
          title={"Couleur · " + colorEditing.name}
          close={() => !busy && setColorEditing(null)}
        >
          <form onSubmit={saveColor}>
            <CategoryColorPicker
              value={draftColor}
              onChange={setDraftColor}
              disabled={busy}
            />
            <p className="muted">
              Cette couleur sera utilisée pour les pastilles et les fines
              bordures dans Réunion V1 et Réunions quotidiennes.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="delete-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setColorEditing(null)}
              >
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                Enregistrer la couleur
              </button>
            </div>
          </form>
        </ModalFrame>
      )}
      {editing && (
        <ModalFrame
          title="Renommer la catégorie"
          close={() => !busy && setEditing(null)}
        >
          <form onSubmit={rename}>
            <label>
              Nouveau nom
              <input
                autoFocus
                required
                maxLength={30}
                value={draft}
                disabled={busy}
                onChange={(e) => setDraft(e.target.value)}
              />
            </label>
            <p className="muted">
              Le nouveau nom sera repris dans les projets actifs et archivés,
              les modèles et la corbeille.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="delete-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                Annuler
              </button>
              <button className="primary" disabled={busy || !draft.trim()}>
                Enregistrer
              </button>
            </div>
          </form>
        </ModalFrame>
      )}
      {deleting && (
        <ModalFrame
          title="Supprimer la catégorie"
          close={() => !busy && setDeleting(null)}
        >
          <p>
            Supprimer « {deleting.name} » ? Les projets ne seront pas supprimés.
          </p>
          <label className="category-replacement-label">
            Catégorie de remplacement
            <select
              aria-label="Catégorie de remplacement"
              value={replacement}
              disabled={busy}
              onChange={(e) => setReplacement(e.target.value)}
            >
              <option value="">
                Aucune · uniquement si la catégorie est inutilisée
              </option>
              {categories
                .filter((c) => c.id !== deleting.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <p className="muted">
            Si cette catégorie est utilisée, choisissez où déplacer ses projets,
            modèles et éléments de la corbeille.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="delete-actions">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => setDeleting(null)}
            >
              Annuler
            </button>
            <button
              className="primary danger-button"
              disabled={busy}
              onClick={remove}
            >
              Confirmer la suppression
            </button>
          </div>
        </ModalFrame>
      )}
    </section>
  );
}
