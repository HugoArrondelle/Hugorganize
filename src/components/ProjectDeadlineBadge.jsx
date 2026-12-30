import React from "react";
import { CalendarDays } from "lucide-react";
import { fmt, key, parse } from "../tasks";
export default function ProjectDeadlineBadge({ project, showEmpty = false }) {
  if (!project?.deadline)
    return showEmpty ? <b className="muted">Non renseignée</b> : null;
  const late =
    !project.archivedAt &&
    project.status !== "completed" &&
    project.deadline < key(new Date());
  return (
    <span
      className={"project-deadline" + (late ? " project-deadline-late" : "")}
    >
      <CalendarDays size={14} aria-hidden="true" />
      {late ? "Projet en retard · " : "Échéance · "}
      <time dateTime={project.deadline}>
        {fmt(parse(project.deadline), {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </time>
    </span>
  );
}
