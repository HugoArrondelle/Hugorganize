import React, { useState } from "react";
import { Tags, Plus } from "lucide-react";
import { accountRequest } from "../api";
export default function AdminPage({ me, categories, projects, refresh }) {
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
      await accountRequest("categories", { name });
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
              <b>{c.name}</b>
              <span className="muted">
                {count(c)} projet{count(c) > 1 ? "s" : ""}, archives comprises
              </span>
            </div>
          ))}
      </div>
    </section>
  );
}
