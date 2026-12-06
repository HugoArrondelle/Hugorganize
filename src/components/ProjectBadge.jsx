import React from "react";
export function projectStyle(id, projects) {
  const index = Math.max(
    0,
    projects.findIndex((p) => p.id === id),
  );
  return {
    "--project-color": "hsl(" + ((index * 137.508 + 15) % 360) + " 64% 58%)",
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
