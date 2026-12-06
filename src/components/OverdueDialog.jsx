import React from "react";
import { TriangleAlert } from "lucide-react";
import { ModalFrame } from "./DcrDialog";
import OverdueList from "./OverdueList";
export default function OverdueDialog({
  tasks,
  projects,
  people,
  edit,
  close,
}) {
  return (
    <ModalFrame
      title="Mes actions en retard"
      className="overdue-dialog"
      close={close}
    >
      <div className="overdue-hero" role="alert">
        <TriangleAlert size={42} />
        <div>
          <strong>{tasks.length}</strong>
          <h3>action{tasks.length > 1 ? "s" : ""} en retard</h3>
          <p>À traiter en priorité</p>
        </div>
      </div>
      <OverdueList
        tasks={tasks}
        projects={projects}
        people={people}
        edit={edit}
      />
    </ModalFrame>
  );
}
