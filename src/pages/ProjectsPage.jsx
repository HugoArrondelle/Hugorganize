import { groupProjects } from "../../shared/projects";
import CopyProjectControl from "../components/CopyProjectControl";
import React, { useState } from "react";
import ProjectCard from "../components/ProjectCard";
import ArchiveControl from "../components/ArchiveControl";
import { accountRequest } from "../api";
export default function ProjectsPage({
  projects,
  teams,
  tasks,
  people,
  go,
  me,
  refresh,
}) {
  const [filter, setFilter] = useState("all"),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const completed = projects.filter((p) => p.status === "completed");
  const shown = projects.filter((p) =>
    filter === "all" ? !p.archivedAt : p.status === filter,
  );
  async function archiveAll() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await accountRequest("projects/archive-completed", {});
      await refresh();
      setMessage(
        result.count +
          " projet" +
          (result.count > 1 ? "s" : "") +
          " archivé" +
          (result.count > 1 ? "s" : "") +
          ".",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="project-page-toolbar">
        <div
          className="project-tabs project-status-tabs"
          role="group"
          aria-label="Statut des projets"
        >
          {[
            ["all", "Tous"],
            ["active", "En cours"],
            ["completed", "Terminés"],
            ["archived", "Archives"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}{" "}
              <small>
                {
                  projects.filter((p) =>
                    value === "all" ? !p.archivedAt : p.status === value,
                  ).length
                }
              </small>
            </button>
          ))}
        </div>
        {me.role === "admin" && completed.length > 0 && (
          <button className="secondary" disabled={busy} onClick={archiveAll}>
            Archiver tous les projets terminés ({completed.length})
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {groupProjects(shown).map((group) => (
        <section className="project-category-section" key={group.category}>
          <h2>
            {group.category} <small>{group.projects.length}</small>
          </h2>
          <div className="cards">
            {group.projects.map((p) => (
              <article key={p.id} className="project-tile">
                <ProjectCard
                  project={p}
                  tasks={tasks}
                  people={people}
                  go={go}
                />
                <div className="project-copy-actions">
                  <CopyProjectControl
                    project={p}
                    teams={teams}
                    me={me}
                    refresh={refresh}
                    go={go}
                  />
                  <ArchiveControl project={p} me={me} refresh={refresh} />
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {!shown.length && (
        <p className="empty">
          {filter === "archived"
            ? "Aucun projet archivé."
            : "Aucun projet dans cette vue."}
        </p>
      )}
    </>
  );
}
