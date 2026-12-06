import React from "react";
import ProjectCard from "../components/ProjectCard";

export default function ProjectsPage({ projects, tasks, people, go }) {
  return (
    <div className="cards">
      {projects.map((p) => (
        <ProjectCard
          key={p.id}
          project={p}
          tasks={tasks}
          people={people}
          go={go}
        />
      ))}
    </div>
  );
}
