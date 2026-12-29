import TaskStatusSelect from "./TaskStatusSelect";
import React from "react";
import { CalendarDays } from "lucide-react";
import Avatar from "./Avatar";
import { statuses, fmt, parse, due } from "../tasks";
export default function TaskTable({
  rows,
  projects,
  people,
  edit,
  me,
  refresh,
}) {
  return (
    <div className="table-box">
      <table>
        <thead>
          <tr>
            {["Tâche", "Projet", "Assignée à", "Échéance", "Statut"].map(
              (h) => (
                <th key={h}>{h}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const p = projects.find((p) => p.id === t.project),
              u = people.find((u) => u.id === t.person);
            return (
              <tr
                className={
                  due(t) === "late"
                    ? "task-overdue"
                    : ["soon", "today"].includes(due(t))
                      ? "task-soon"
                      : ""
                }
                key={t.id}
                onClick={() => edit(t)}
              >
                <td>
                  <button
                    className="task-name"
                    onClick={(e) => {
                      e.stopPropagation();
                      edit(t);
                    }}
                  >
                    {t.name}
                  </button>
                </td>
                <td>
                  <span className="inline">
                    <i className={"dot " + p.color} />
                    {p.name}
                  </span>
                </td>
                <td>
                  <span className="inline">
                    <Avatar p={u} people={people} />
                    {u?.name.split(" ")[0] || "Libre"}
                  </span>
                </td>
                <td>
                  <span className={"inline date " + due(t)}>
                    <CalendarDays size={13} />
                    {fmt(parse(t.date), { day: "numeric", month: "short" })}
                  </span>
                </td>
                <td>
                  {me && refresh ? (
                    <TaskStatusSelect task={t} me={me} refresh={refresh} />
                  ) : (
                    <span className={"pill " + t.status}>
                      {statuses[t.status]}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <p className="empty">Aucune tâche à afficher.</p>}
    </div>
  );
}
