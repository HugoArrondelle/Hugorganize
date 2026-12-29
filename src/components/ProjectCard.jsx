import { projectProgress } from "../../shared/progress";
import ProjectDeadlineBadge from "./ProjectDeadlineBadge";
import { projectStatuses } from "../../shared/projects";
import React from "react";
import { SquareCheckBig } from "lucide-react";
import Avatar from "./Avatar";
import Art from "./Art";
export default function ProjectCard({ project: p, tasks, people, go }) {
  const ts = tasks.filter((t) => t.project === p.id),
    completed = ts.filter((t) => t.status === "done").length,
    pct = projectProgress(ts),
    members = people.filter((u) => ts.some((t) => t.person === u.id));
  return (
    <button
      className={"project-card " + p.color}
      key={p.id}
      onClick={() => go(p.id)}
    >
      <div className="cover">
        <Art color={p.color} />
        <span className="category">{p.category}</span>
        {p.status && (
          <span className={"project-status " + p.status}>
            {projectStatuses[p.status]}
          </span>
        )}
      </div>
      <div className="project-body">
        <h3>{p.name}</h3>
        <ProjectDeadlineBadge project={p} />
        <div className="progress-meta">
          <span>Progression</span>
          <strong>{pct} %</strong>
        </div>
        <div className="track">
          <i style={{ width: pct + "%" }} />
        </div>
        <div className="card-foot">
          <div className="avatar-stack">
            {members.slice(0, 3).map((u) => (
              <Avatar key={u.id} p={u} people={people} />
            ))}
            {members.length > 3 && (
              <span className="avatar extra">+{members.length - 3}</span>
            )}
          </div>
          <span>
            <SquareCheckBig size={14} />
            {completed}/{ts.length} tâches
          </span>
        </div>
      </div>
    </button>
  );
}
