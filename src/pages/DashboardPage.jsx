import ProjectTimeline from "../components/timeline/ProjectTimeline";
import React from "react";
import {
  FolderOpen,
  CalendarDays,
  Activity,
  Clock3,
  ArrowUpRight,
  ArrowRight,
} from "lucide-react";
import ProjectCard from "../components/ProjectCard";
import TaskTable from "../components/TaskTable";
import { inWeek } from "../tasks";
export default function DashboardPage({
  projects,
  tasks,
  people,
  go,
  edit,
  late,
}) {
  const ordered = tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => a.date.localeCompare(b.date));
  const section = (name, link, fn) => (
    <div className="section-head">
      <h2>{name}</h2>
      {link && (
        <button className="link" onClick={fn}>
          {link}
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
  return (
    <>
      <div className="metrics">
        {[
          [
            FolderOpen,
            "Projets actifs",
            projects.filter(
              (p) =>
                !tasks.some((t) => t.project === p.id) ||
                tasks.some((t) => t.project === p.id && t.status !== "done"),
            ).length,
            "orange",
            "projects",
          ],
          [
            Activity,
            "Tâches en cours",
            tasks.filter((t) => t.status === "doing").length,
            "blue",
            "doing",
          ],
          [
            CalendarDays,
            "Échéances cette semaine",
            tasks.filter(inWeek).length,
            "purple",
            "week",
          ],
          [Clock3, "Tâches en retard", late.length, "red", "late"],
        ].map(([I, name, n, color, target]) => (
          <button
            key={name}
            onClick={() => go(target)}
            className={"metric " + color}
          >
            <div className="metric-top">
              <span className="icon-tile">
                <I size={18} />
              </span>
              <ArrowUpRight size={14} />
            </div>
            <strong>{n}</strong>
            <span>{name}</span>
          </button>
        ))}
      </div>
      {section("Projets en cours", "Tous les projets", () => go("projects"))}
      <div className="cards">
        {projects
          .filter(
            (p) =>
              !tasks.some((t) => t.project === p.id) ||
              tasks.some((t) => t.project === p.id && t.status !== "done"),
          )
          .slice(0, 3)
          .map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              tasks={tasks}
              people={people}
              go={go}
            />
          ))}
      </div>
      {section("Tâches prioritaires", "Toutes les tâches", () =>
        go("alltasks"),
      )}
      <TaskTable
        rows={ordered.slice(0, 5)}
        projects={projects}
        people={people}
        edit={edit}
      />
      <ProjectTimeline
        projects={projects}
        tasks={tasks}
        people={people}
        go={go}
      />
    </>
  );
}
