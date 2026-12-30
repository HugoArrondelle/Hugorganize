import ProjectPlanningControl from "./components/planning/ProjectPlanningControl";
import WeeklyMeetingPage from "./pages/WeeklyMeetingPage";
import MeetingsPage from "./pages/MeetingsPage";
import AdminPage from "./pages/AdminPage";
import ProjectDeadlineBadge from "./components/ProjectDeadlineBadge";
import ProjectActions from "./components/ProjectActions";
import SettingsDialog from "./components/SettingsDialog";
import useInterfacePreferences from "./hooks/useInterfacePreferences";
import PlanningPage, { ReminderBanner } from "./pages/PlanningPage";
import SafetyPage from "./pages/SafetyPage";
import OverdueDialog from "./components/OverdueDialog";
import { projectStatuses } from "../shared/projects";
import ProfilePage from "./pages/ProfilePage";
import TaskDetailPage from "./pages/TaskDetailPage";
import DcrDialog from "./components/DcrDialog";
import React, { useEffect, useState, useRef } from "react";
import { Plus } from "lucide-react";
import { key, due } from "./tasks";
import { nav } from "./navigation";
import { fetchWorkspace } from "./api";
import WorkspaceDialog from "./components/WorkspaceDialog";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import DashboardPage from "./pages/DashboardPage";
import TeamPage from "./pages/TeamPage";
import TasksPage from "./pages/TasksPage";
import ProjectsPage from "./pages/ProjectsPage";
export default function App({ providers, logout, switchProfile }) {
  const [db, setDb] = useState(null),
    [error, setError] = useState(""),
    [page, setPage] = useState(location.hash.slice(1) || "dashboard"),
    [modal, setModal] = useState(null),
    [mobile, setMobile] = useState(false),
    [pop, setPop] = useState("");
  const req = useRef(0);
  async function refresh() {
    const id = ++req.current;
    try {
      const v = await fetchWorkspace();
      if (id === req.current) {
        setDb(v);
        setError("");
      }
    } catch {
      if (id === req.current)
        setError("Connexion interrompue. Nouvelle tentative en cours…");
    }
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 4500);
    const hash = () => {
      setPage(location.hash.slice(1) || "dashboard");
      setMobile(false);
      setPop("");
    };
    window.addEventListener("hashchange", hash);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") {
        setModal(null);
        setPop("");
        setMobile(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const profile = db?.me?.id;
  const { preferences, updatePreferences, storageError } =
    useInterfacePreferences(profile);
  const lastProfile = useRef(null);
  useEffect(() => {
    if (!db || lastProfile.current === profile) return;
    lastProfile.current = profile;
    if (db.tasks.some((t) => personalLate(t, profile)))
      setModal({ type: "overdue" });
  }, [db, profile]);
  function personalLate(t, id) {
    return (
      !t.projectArchived &&
      due(t) === "late" &&
      (t.person === id ||
        t.dcr?.manager === id ||
        t.dcr?.reviewer === id ||
        t.details?.reviews?.[t.dcr?.round]?.person === id)
    );
  }
  async function saved() {
    await refresh();
    setModal(null);
  }
  if (!db)
    return (
      <main className="loading">{error || "Ouverture de votre espace…"}</main>
    );
  const { projects, people, tasks } = db,
    me = db.me,
    detailTask = tasks.find((t) => "task/" + t.id === page),
    project = projects.find((p) => p.id === (detailTask?.project || page)),
    operationalTasks = tasks.filter((t) => !t.projectArchived),
    late = operationalTasks.filter((t) => due(t) === "late");
  const go = (v) => {
    location.hash = v;
    setMobile(false);
    setPop("");
  };
  const title =
    detailTask?.name ||
    project?.name ||
    {
      ...Object.fromEntries(nav.map(([k, v]) => [k, v])),
      "planning/alerts": "Mes rappels",
      profile: "Mon profil",
      alltasks: "Toutes les tâches",
      late: "Tâches en retard",
      week: "Échéances de la semaine",
      doing: "Tâches en cours",
    }[page] ||
    "Tableau de bord";
  function edit(t) {
    setPop("");
    setModal(null);
    location.hash = "task/" + t.id;
  }
  function addTask() {
    setModal({
      type: "task",
      item: {
        name: "",
        person: me.id,
        project: project?.id || projects.find((p) => !p.archivedAt)?.id,
        date:
          (project || projects.find((p) => !p.archivedAt))?.deadline ||
          key(new Date()),
        status: "todo",
        steps: [],
      },
    });
  }
  const action = (text, fn) => (
    <button className="primary" onClick={fn}>
      <Plus size={17} />
      {text}
    </button>
  );
  return (
    <div className="shell">
      {mobile && (
        <button
          className="mobile-back"
          aria-label="Fermer le menu"
          onClick={() => setMobile(false)}
        />
      )}
      <Sidebar
        preferences={preferences}
        switchProfile={switchProfile}
        mobile={mobile}
        go={go}
        page={page}
        setModal={setModal}
        setMobile={setMobile}
        projects={projects}
        people={people}
        me={me}
      />
      <div className="workspace">
        <Header
          showDate={preferences.showDate}
          openSettings={() => {
            setPop("");
            setModal({ type: "settings" });
          }}
          title={title}
          late={late}
          pop={pop}
          setPop={setPop}
          setMobile={setMobile}
          edit={edit}
        />
        <main>
          {error && <p role="alert">{error}</p>}
          <div className="page-head">
            <div>
              <div className="project-heading">
                <h1>{title}</h1>
                {project && !detailTask && (
                  <span
                    className={
                      "pill " +
                      (project.status === "completed"
                        ? "done"
                        : project.archivedAt
                          ? "todo"
                          : "doing")
                    }
                  >
                    {projectStatuses[project.status]}
                  </span>
                )}
              </div>
              <p>
                {page === "dashboard"
                  ? "Une vue d’ensemble de vos projets et des priorités de l’équipe."
                  : page === "projects"
                    ? "Retrouvez tous les projets de votre équipe."
                    : page === "weekly"
                      ? "Le point hebdomadaire sur les projets en cours de votre équipe."
                      : page === "meetings"
                        ? "Préparez le point quotidien et retrouvez les activités des jours précédents."
                        : page === "team"
                          ? "Les membres de votre espace de travail."
                          : project
                            ? project.category
                            : "Suivez les tâches et mettez à jour leur avancement."}
              </p>
              {project && !detailTask && (
                <ProjectDeadlineBadge project={project} />
              )}
            </div>
            {project && !detailTask && (
              <div className="project-header-actions">
                <ProjectPlanningControl
                  key={"planning-" + project.id}
                  project={project}
                  tasks={tasks.filter((t) => t.project === project.id)}
                  me={me}
                  refresh={refresh}
                />
                <ProjectActions
                  key={project.id}
                  categories={db.categories}
                  project={project}
                  teams={db.teams}
                  me={me}
                  refresh={refresh}
                  go={go}
                />
              </div>
            )}
            {!project &&
              !detailTask &&
              page !== "profile" &&
              page !== "safety" &&
              page !== "admin" &&
              page !== "meetings" &&
              page !== "weekly" &&
              !page.startsWith("planning") &&
              page !== "team" &&
              !project?.archivedAt &&
              (page === "projects" ||
                page === "dashboard" ||
                projects.some((p) => !p.archivedAt)) &&
              (me.role === "admin" ||
                (page !== "projects" && page !== "dashboard")) &&
              (page === "team"
                ? action("Ajouter un membre", () =>
                    setModal({ type: "member" }),
                  )
                : page === "projects" || page === "dashboard"
                  ? action("Nouveau projet", () =>
                      setModal({ type: "project" }),
                    )
                  : action("Nouvelle tâche", addTask))}
          </div>
          {page === "dashboard" && (
            <ReminderBanner tasks={tasks} me={me} go={go} />
          )}
          {project?.archivedAt && !detailTask && (
            <p className="muted project-archive-note">
              Projet archivé · consultation des tâches et de l’historique.
            </p>
          )}
          {page.startsWith("task/") ? (
            detailTask ? (
              <TaskDetailPage
                task={detailTask}
                tasks={tasks}
                projects={projects}
                people={people}
                me={me}
                refresh={refresh}
                go={go}
              />
            ) : (
              <p>Tâche introuvable.</p>
            )
          ) : page === "dashboard" ? (
            <DashboardPage
              {...db}
              projects={projects.filter((p) => !p.archivedAt)}
              tasks={operationalTasks}
              go={go}
              edit={edit}
              late={late}
            />
          ) : page === "projects" ? (
            <ProjectsPage
              teams={db.teams}
              me={me}
              refresh={refresh}
              projects={projects}
              tasks={tasks}
              people={people}
              go={go}
            />
          ) : page.startsWith("planning") ? (
            <PlanningPage
              key={page}
              {...db}
              refresh={refresh}
              go={go}
              initialTab={page === "planning/alerts" ? "alerts" : "search"}
            />
          ) : page === "weekly" ? (
            <WeeklyMeetingPage key={me.id} {...db} go={go} />
          ) : page === "meetings" ? (
            <MeetingsPage key={me.id} {...db} go={go} />
          ) : page === "admin" ? (
            <AdminPage
              me={me}
              categories={db.categories}
              projects={projects}
              refresh={refresh}
            />
          ) : page === "safety" ? (
            <SafetyPage
              me={me}
              refresh={refresh}
              people={people}
              teams={db.teams}
            />
          ) : page === "profile" ? (
            <ProfilePage
              me={me}
              people={people}
              teams={db.teams}
              refresh={refresh}
              providers={providers}
              externalLinks={db.externalLinks}
              logout={logout}
            />
          ) : page === "team" ? (
            <TeamPage {...db} me={me} refresh={refresh} />
          ) : (
            <TasksPage
              refresh={refresh}
              newTask={addTask}
              newDcr={() => setModal({ type: "dcr", project })}
              key={page + me.id}
              {...db}
              page={page}
              me={me}
              project={project}
              edit={edit}
            />
          )}
        </main>
      </div>
      {modal?.type === "settings" ? (
        <SettingsDialog
          me={me}
          preferences={preferences}
          updatePreferences={updatePreferences}
          storageError={storageError}
          close={() => setModal(null)}
        />
      ) : modal?.type === "overdue" ? (
        <OverdueDialog
          tasks={tasks.filter((t) => personalLate(t, me.id))}
          projects={projects}
          people={people}
          edit={edit}
          close={() => setModal(null)}
        />
      ) : ["review", "dcr"].includes(modal?.type) ? (
        <DcrDialog
          task={modal.item}
          initialAction={modal.initialAction}
          project={modal.project}
          people={people}
          me={me}
          close={() => setModal(null)}
          saved={saved}
        />
      ) : (
        modal && (
          <WorkspaceDialog
            modal={modal}
            db={db}
            me={me}
            close={() => setModal(null)}
            pick={() => {}}
            saved={async () => {
              await refresh();
              setModal(null);
            }}
          />
        )
      )}
    </div>
  );
}
