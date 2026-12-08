import React, { useState } from "react";
import { projectColors } from "../../shared/colors";
import { accountRequest } from "../api";
export default function ProjectColorControl({ project, me, refresh }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  if (me.role !== "admin") return null;
  return <div><select aria-label="Couleur du projet" value={project.color} disabled={busy} onChange={async (e) => {
    setBusy(true); setError("");
    try { await accountRequest("projects/" + project.id + "/color", {color: e.target.value}, "PUT"); await refresh(); }
    catch(e) {setError(e.message);} finally {setBusy(false);}
  }}>{Object.entries(projectColors).map(([id,[label]]) => <option key={id} value={id}>{label}</option>)}</select>{error && <p role="alert">{error}</p>}</div>;
}
