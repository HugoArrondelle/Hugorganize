import { projectColors } from "../../shared/colors";
import React from "react";
export function projectStyle(id, projects) {
  const index = Math.max(
    0,
    projects.findIndex((p) => p.id === id),
  );
  return {
    "--project-color": projectColors[projects.find((p) => p.id === id)?.color]?.[1] || "hsl(" + ((index * 137.508 + 15) % 360) + " 64% 58%)",
  };
}
export default function ProjectBadge({ id, projects }) {
  return (
    <span className="project-badge" style={projectStyle(id, projects)}>
      <i />
      {projects.find((p) => p.id === id)?.name}
    </span>
  );
}
