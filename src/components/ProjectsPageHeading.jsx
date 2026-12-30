import React from "react";
import { Folder } from "lucide-react";
import { groupProjects } from "../../shared/projects";
export default function ProjectsPageHeading({ projects }) {
  const current = projects.filter((project) => !project.archivedAt),
    categoryCount = groupProjects(current).length;
  return (
    <div className="project-page-heading">
      <div className="project-context">
        <Folder size={13} aria-hidden="true" />
        <span>Espace de travail</span>
        <span aria-hidden="true">/</span>
        <span>Tous les projets</span>
      </div>
      <h1>Projets</h1>
      <div className="project-page-meta projects-page-meta">
        <span>
          {current.length} projet{current.length > 1 ? "s" : ""}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {categoryCount} catégorie{categoryCount > 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}
