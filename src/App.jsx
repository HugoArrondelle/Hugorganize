import DcrDialog, { ModalFrame } from "./components/DcrDialog";
import { nextAction } from "../shared/dcr";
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
export default function App() {
  const [db, setDb] = useState(null),
    [error, setError] = useState(""),
    [page, setPage] = useState(location.hash.slice(1) || "dashboard"),
    [modal, setModal] = useState(null),
    [mobile, setMobile] = useState(false),
    [profile, setProfile] = useState(
      localStorage.getItem("hug-profile") || "u0",
    ),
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
  const lastProfile = useRef(null);
  useEffect(() => {
    if (!db || lastProfile.current === profile) return;
    lastProfile.current = profile;
    if (db.tasks.some((t) => personalLate(t, profile)))
      setModal({ type: "overdue" });
  }, [db, profile]);
  function personalLate(t, id) {
    return (
      due(t) === "late" &&
      (t.person === id || t.dcr?.manager === id || t.dcr?.reviewer === id)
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
    me = people.find((p) => p.id === profile) || people[0],
    detailTask = tasks.find((t) => "task/" + t.id === page),
    project = projects.find((p) => p.id === (detailTask?.project || page)),
    late = tasks.filter((t) => due(t) === "late");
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
      alltasks: "Toutes les tâches",
      late: "Tâches en retard",
      week: "Échéances de la semaine",
      doing: "Tâches en cours",
    }[page] ||
    "Tableau de bord";
  const setMe = (id) => {
    localStorage.setItem("hug-profile", id);
    setProfile(id);
    setPop("");
  };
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
        project: project?.id || projects[0]?.id,
        date: key(new Date()),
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
              <h1>{title}</h1>
              <p>
                {page === "dashboard"
                  ? "Une vue d’ensemble de vos projets et des priorités de l’équipe."
                  : page === "projects"
                    ? "Retrouvez tous les projets de votre équipe."
                    : page === "team"
                      ? "Les membres de votre espace de travail."
                      : project
                        ? project.category
                        : "Suivez les tâches et mettez à jour leur avancement."}
              </p>
            </div>
            {!detailTask &&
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
          {page.startsWith("task/") ? (
            detailTask ? (
              detailTask.dcr ? (
                <DcrDialog
                  key={detailTask.id + detailTask.revision}
                  inline
                  task={detailTask}
                  people={people}
                  me={me}
                  close={() => go(detailTask.project)}
                  saved={refresh}
                />
              ) : (
                <WorkspaceDialog
                  key={detailTask.id + detailTask.revision}
                  inline
                  modal={{ type: "task", item: detailTask }}
                  db={db}
                  me={me}
                  close={() => go(detailTask.project)}
                  saved={async () => {
                    await refresh();
                    go(detailTask.project);
                  }}
                />
              )
            ) : (
              <p>Tâche introuvable.</p>
            )
          ) : page === "dashboard" ? (
            <DashboardPage {...db} go={go} edit={edit} late={late} />
          ) : page === "projects" ? (
            <ProjectsPage
              projects={projects}
              tasks={tasks}
              people={people}
              go={go}
            />
          ) : page === "team" ? (
            <TeamPage people={people} tasks={tasks} />
          ) : (
            <TasksPage
              refresh={refresh}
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
      {modal?.type === "overdue" ? (
        <ModalFrame title="Mes actions en retard" close={() => setModal(null)}>
          <div className="profiles">
            {tasks
              .filter((t) => personalLate(t, me.id))
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((t) => (
                <button key={t.id} onClick={() => edit(t)}>
                  <span>
                    <b>{t.name}</b> ·{" "}
                    {projects.find((p) => p.id === t.project)?.name}
                    <br />
                    {t.dcr ? nextAction(t) : "Échéance"} · {t.date}
                  </span>
                </button>
              ))}
          </div>
        </ModalFrame>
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
            pick={setMe}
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
