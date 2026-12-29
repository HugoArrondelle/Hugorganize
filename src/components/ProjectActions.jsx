import ProjectSettingsControl from "./ProjectSettingsControl";
import ProjectDeadlineControl from "./ProjectDeadlineControl";
import React from "react";
import { Ellipsis } from "lucide-react";
import ActionDropdown from "./ActionDropdown";
import RenameProjectControl from "./RenameProjectControl";
import CopyProjectControl from "./CopyProjectControl";
import ProjectColorControl from "./ProjectColorControl";
import ArchiveControl from "./ArchiveControl";
import DeleteControl from "./DeleteControl";
export default function ProjectActions({
  project,
  teams,
  me,
  refresh,
  go,
  categories,
}) {
  if (me.role !== "admin") return null;
  return (
    <ActionDropdown
      label="Actions du projet"
      summary={<Ellipsis size={20} />}
      className="project-actions"
    >
      <p className="dropdown-heading">Paramètres du projet</p>
      <RenameProjectControl project={project} me={me} refresh={refresh} />
      <ProjectSettingsControl
        project={project}
        me={me}
        refresh={refresh}
        categories={categories}
      />
      <ProjectDeadlineControl project={project} me={me} refresh={refresh} />
      <label className="project-color-setting">
        Couleur du projet
        <ProjectColorControl project={project} me={me} refresh={refresh} />
      </label>
      <CopyProjectControl
        project={project}
        teams={teams}
        me={me}
        refresh={refresh}
        go={go}
      />
      <ArchiveControl project={project} me={me} refresh={refresh} />
      {!project.archivedAt && project.status !== "completed" && (
        <p className="dropdown-hint">
          L’archivage sera disponible lorsque toutes les tâches seront closes.
        </p>
      )}
      <div className="dropdown-danger">
        <DeleteControl
          me={me}
          path={"projects/" + project.id}
          label="Supprimer le projet"
          description={
            "Déplacer dans la corbeille « " +
            project.name +
            " », toutes ses tâches et ses relectures ?"
          }
          refresh={refresh}
          after={() => go("projects")}
        />
      </div>
    </ActionDropdown>
  );
}
