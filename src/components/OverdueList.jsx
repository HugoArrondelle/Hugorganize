import React from "react";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { fmt, parse, daysLate } from "../tasks";
import { nextAction } from "../../shared/dcr";
export default function OverdueList({ tasks, projects, people, edit }) {
  return (
    <div className="overdue-items">
      {tasks
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((task) => (
          <button
            className="overdue-task"
            key={task.id}
            onClick={() => edit(task)}
          >
            <div>
              <span className="overdue-project">
                {projects.find((p) => p.id === task.project)?.name}
              </span>
              <b>{task.name}</b>
              <small>
                {task.dcr
                  ? nextAction(task)
                  : people.find((p) => p.id === task.person)?.name ||
                    "Non assignée"}
              </small>
            </div>
            <span className="overdue-date">
              <strong>
                {daysLate(task.date)} jour{daysLate(task.date) > 1 ? "s" : ""}{" "}
                de retard
              </strong>
              <small>
                <CalendarDays size={14} />
                {fmt(parse(task.date), {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </small>
            </span>
            <ArrowUpRight size={20} />
          </button>
        ))}
    </div>
  );
}
