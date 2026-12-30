import React from "react";
import { Folder } from "lucide-react";
import ProjectDeadlineBadge from "./ProjectDeadlineBadge";
import { parse } from "../tasks";
import { projectStatuses } from "../../shared/projects";
export default function ProjectPageHeading({ project, teams }) {
  const team = teams.find((t) => t.id === project.teamId);
  return (
    <div className="project-page-heading">
      <div className="project-context">
        <Folder size={13} aria-hidden="true" />
        <span>{project.category || "Sans catégorie"}</span>
        {team && (
          <>
            <span aria-hidden="true">/</span>
            <span>{team.name}</span>
          </>
        )}
      </div>
      <h1>{project.name}</h1>
      <div className="project-page-meta">
        <span
          className={
            "pill " +
            (project.status === "completed"
              ? "done"
              : project.archivedAt
                ? "todo"
                : "doing")
          }
        >
          {projectStatuses[project.status]}
        </span>
        {project.startDate && (
          <span className="project-deadline project-start-date">
            Début ·{" "}
            <time dateTime={project.startDate}>
              {parse(project.startDate).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </time>
          </span>
        )}
        <ProjectDeadlineBadge project={project} />
      </div>
    </div>
  );
}
