import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  FolderOpen,
  SquareCheckBig,
  Users,
  ChevronDown,
  ChevronRight,
  Plus,
  CalendarDays,
  Bell,
  Layers,
  Activity,
  Clock3,
  TriangleAlert,
  ArrowUpRight,
  ArrowRight,
  Menu,
  X,
  Check,
  ListTodo,
  CheckCheck,
  LayoutGrid,
  Columns3,
  Search,
  SlidersHorizontal,
  UserRound,
  Flag,
  PanelLeft,
  Trash2,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import Art from "./Art";
import "./style.css";

const statuses = { todo: "À faire", doing: "En cours", done: "Terminée" };
const fmt = (d, opts) => new Intl.DateTimeFormat("fr-FR", opts).format(d);
const key = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const parse = (s) => new Date(s + "T12:00:00");
function due(t) {
  const today = key(new Date());
  return t.status === "done"
    ? "done"
    : t.date < today
      ? "late"
      : t.date === today
        ? "today"
        : "upcoming";
}
function inWeek(t) {
  const now = new Date(),
    end = new Date();
  end.setDate(now.getDate() + ((7 - now.getDay()) % 7));
  return t.status !== "done" && t.date >= key(now) && t.date <= key(end);
}
const initials = (n) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
const nav = [
  ["dashboard", "Tableau de bord", LayoutDashboard],
  ["projects", "Projets", FolderOpen],
  ["tasks", "Mes tâches", SquareCheckBig],
  ["team", "Équipe", Users],
];
function Avatar({ p, people }) {
  return (
    <span
      title={p?.name || "Non assignée"}
      className={
        "avatar a" +
        (Math.max(
          0,
          people.findIndex((x) => x.id === p?.id),
        ) %
          5)
      }
    >
      {p ? initials(p.name) : "–"}
    </span>
  );
}
function App() {
  const [db, setDb] = useState(null),
    [error, setError] = useState(""),
    [page, setPage] = useState(location.hash.slice(1) || "dashboard"),
    [modal, setModal] = useState(null),
    [mobile, setMobile] = useState(false),
    [profile, setProfile] = useState(
      localStorage.getItem("hug-profile") || "u0",
    ),
    [pop, setPop] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all");
  const req = useRef(0);
  async function refresh() {
    const id = ++req.current;
    try {
      const r = await fetch("/api/workspace");
      if (!r.ok) throw Error();
      const v = await r.json();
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
      setQuery("");
      setFilter("all");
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
  if (!db)
    return (
      <main className="loading">{error || "Ouverture de votre espace…"}</main>
    );
  const { projects, people, tasks } = db,
    me = people.find((p) => p.id === profile) || people[0],
    project = projects.find((p) => p.id === page),
    late = tasks.filter((t) => due(t) === "late"),
    ordered = tasks
      .filter((t) => t.status !== "done")
      .sort((a, b) => a.date.localeCompare(b.date));
  const go = (v) => {
    location.hash = v;
    setMobile(false);
    setPop("");
  };
  const title =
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
    setModal({ type: "task", item: t });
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
  function card(p) {
    const ts = tasks.filter((t) => t.project === p.id),
      completed = ts.filter((t) => t.status === "done").length,
      pct = ts.length ? Math.round((completed / ts.length) * 100) : 0,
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
        </div>
        <div className="project-body">
          <h3>{p.name}</h3>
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
  function table(rows) {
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
                <tr key={t.id} onClick={() => edit(t)}>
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
                    <span
                      className={
                        "pill " + (due(t) === "late" ? "late" : t.status)
                      }
                    >
                      <i />
                      {due(t) === "late" ? "En retard" : statuses[t.status]}
                    </span>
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
  let rows = tasks
    .filter((t) =>
      project
        ? t.project === project.id
        : page === "tasks"
          ? t.person === me.id
          : page === "late"
            ? due(t) === "late"
            : page === "week"
              ? inWeek(t)
              : page === "doing"
                ? t.status === "doing"
                : true,
    )
    .filter(
      (t) =>
        (filter === "all" || t.status === filter) &&
        t.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="shell">
      {mobile && (
        <button
          className="mobile-back"
          aria-label="Fermer le menu"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={mobile ? "open" : ""}>
        <button className="brand" onClick={() => go("dashboard")}>
          <img src="/mark.svg" alt="" />
          Hugorganize
        </button>
        <div className="side-scroll">
          <div className="side-label">ESPACE DE TRAVAIL</div>
          <nav>
            {nav.map(([id, text, I]) => (
              <button
                key={id}
                className={page === id ? "active" : ""}
                onClick={() => go(id)}
              >
                <I size={18} />
                {text}
              </button>
            ))}
          </nav>
          <div className="side-rule" />
          <div className="side-label side-group">
            MES PROJETS
            <button
              title="Nouveau projet"
              onClick={() => setModal({ type: "project" })}
            >
              <Plus size={15} />
            </button>
          </div>
          <nav className="project-nav">
            {projects.map((p) => (
              <button
                className={page === p.id ? "chosen" : ""}
                key={p.id}
                onClick={() => go(p.id)}
              >
                <i className={"dot " + p.color} />
                {p.name}
              </button>
            ))}
          </nav>
        </div>
        <button
          className="profile"
          onClick={() => {
            setMobile(false);
            setModal({ type: "profile" });
          }}
        >
          <Avatar p={me} people={people} />
          <span>
            <b>{me.name}</b>
            <small>Membre de l’équipe</small>
          </span>
          <ChevronDown size={16} />
        </button>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="hamb"
            aria-label="Navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={21} />
          </button>
          <div className="crumb">
            <PanelLeft size={16} />
            <span>Espace de travail</span>
            <ChevronRight size={13} />
            <b>{title}</b>
          </div>
          <div className="header-end">
            <span className="top-date">
              <CalendarDays size={15} />
              {fmt(new Date(), {
                weekday: "short",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <button
              aria-label="Notifications"
              className="bell"
              onClick={() => setPop(pop ? "" : "alerts")}
            >
              <Bell size={19} />
              {late.length > 0 && <i />}
            </button>
          </div>
          {pop && (
            <div className="popover">
              <b>Notifications</b>
              {late.length ? (
                late.map((t) => (
                  <button key={t.id} onClick={() => edit(t)}>
                    <i className="dot coral" />
                    <span>
                      {t.name}
                      <small>
                        En retard depuis le{" "}
                        {fmt(parse(t.date), { day: "numeric", month: "long" })}
                      </small>
                    </span>
                  </button>
                ))
              ) : (
                <p>Aucun retard.</p>
              )}
            </div>
          )}
        </header>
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
            {page === "team"
              ? action("Ajouter un membre", () => setModal({ type: "member" }))
              : page === "projects" || page === "dashboard"
                ? action("Nouveau projet", () => setModal({ type: "project" }))
                : action("Nouvelle tâche", addTask)}
          </div>
          {page === "dashboard" ? (
            <>
              <div className="metrics">
                {[
                  [
                    FolderOpen,
                    "Projets actifs",
                    projects.filter(
                      (p) =>
                        !tasks.some((t) => t.project === p.id) ||
                        tasks.some(
                          (t) => t.project === p.id && t.status !== "done",
                        ),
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
              {section("Projets en cours", "Tous les projets", () =>
                go("projects"),
              )}
              <div className="cards">
                {projects
                  .filter(
                    (p) =>
                      !tasks.some((t) => t.project === p.id) ||
                      tasks.some(
                        (t) => t.project === p.id && t.status !== "done",
                      ),
                  )
                  .slice(0, 3)
                  .map(card)}
              </div>
              {section("Tâches prioritaires", "Toutes les tâches", () =>
                go("alltasks"),
              )}
              {table(ordered.slice(0, 5))}
            </>
          ) : page === "projects" ? (
            <div className="cards">{projects.map(card)}</div>
          ) : page === "team" ? (
            <div className="cards">
              {people.map((p) => (
                <div className="person-card" key={p.id}>
                  <Avatar p={p} people={people} />
                  <h3>{p.name}</h3>
                  <small>
                    {
                      tasks.filter(
                        (t) => t.person === p.id && t.status !== "done",
                      ).length
                    }{" "}
                    tâches ouvertes
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="controls">
                <div>
                  <Search size={16} />
                  <input
                    aria-label="Rechercher une tâche"
                    placeholder="Rechercher une tâche…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filtrer par statut"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">Tous les statuts</option>
                  {Object.entries(statuses).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              {project ? (
                <div className="board">
                  {Object.entries(statuses).map(([v, n]) => (
                    <section key={v}>
                      <div className="column-head">
                        <span className={"pill " + v}>
                          <i />
                          {n}
                        </span>
                        <small>
                          {rows.filter((t) => t.status === v).length}
                        </small>
                      </div>
                      {rows
                        .filter((t) => t.status === v)
                        .map((t) => (
                          <button
                            className="ticket"
                            key={t.id}
                            onClick={() => edit(t)}
                          >
                            <b>{t.name}</b>
                            <span>
                              <ListTodo size={14} />
                              {t.steps.filter((s) => s.done).length}/
                              {t.steps.length} étapes
                            </span>
                            <div>
                              <Avatar
                                p={people.find((p) => p.id === t.person)}
                                people={people}
                              />
                              <small className={due(t)}>
                                {due(t) === "late" ? "En retard · " : ""}
                                {fmt(parse(t.date), {
                                  day: "numeric",
                                  month: "short",
                                })}
                              </small>
                            </div>
                          </button>
                        ))}
                    </section>
                  ))}
                </div>
              ) : (
                table(rows)
              )}
            </>
          )}
        </main>
      </div>
      {modal && (
        <Dialog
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
      )}
    </div>
  );
}
function Dialog({ modal, db, me, close, pick, saved }) {
  const { type, item } = modal,
    [form, setForm] = useState(
      item || { name: "", category: "Design", color: "coral" },
    ),
    [step, setStep] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  const field = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const addStep = () => {
    if (step.trim()) {
      field("steps", [...form.steps, { name: step.trim(), done: false }]);
      setStep("");
    }
  };
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const data =
        type === "task" && step.trim()
          ? {
              ...form,
              steps: [...form.steps, { name: step.trim(), done: false }],
            }
          : form;
      const url =
        type === "task"
          ? "tasks" + (item.id ? "/" + item.id : "")
          : type === "project"
            ? "projects"
            : "people";
      const res = await fetch("/api/" + url, {
        method: item?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok)
        throw Error((await res.json()).error || "Échec de l’enregistrement.");
      await saved();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-title">
          <h2>
            {type === "profile"
              ? "Choisir mon profil"
              : type === "member"
                ? "Ajouter un membre"
                : type === "project"
                  ? "Nouveau projet"
                  : item.id
                    ? "Modifier la tâche"
                    : "Nouvelle tâche"}
          </h2>
          <button aria-label="Fermer" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {type === "profile" ? (
          <div className="profiles">
            {db.people.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  pick(p.id);
                  close();
                }}
              >
                <Avatar p={p} people={db.people} />
                {p.name}
                {p.id === me.id && <Check size={16} />}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              {type === "member"
                ? "Nom du membre"
                : type === "project"
                  ? "Nom du projet"
                  : "Nom de la tâche"}
              <input
                autoFocus
                required
                maxLength={type === "member" ? 60 : 120}
                value={form.name}
                onChange={(e) => field("name", e.target.value)}
              />
            </label>
            {type === "project" && (
              <>
                <label>
                  Catégorie
                  <input
                    required
                    maxLength={30}
                    value={form.category}
                    onChange={(e) => field("category", e.target.value)}
                  />
                </label>
                <label>
                  Couleur
                  <select
                    aria-label="Couleur"
                    value={form.color}
                    onChange={(e) => field("color", e.target.value)}
                  >
                    <option value="coral">Corail</option>
                    <option value="mint">Sauge</option>
                    <option value="violet">Lavande</option>
                  </select>
                </label>
              </>
            )}
            {type === "task" && (
              <>
                <label>
                  Projet
                  <select
                    aria-label="Projet"
                    value={form.project}
                    onChange={(e) => field("project", e.target.value)}
                  >
                    {db.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="form-grid">
                  <label>
                    Assignée à
                    <select
                      aria-label="Assignée à"
                      value={form.person}
                      onChange={(e) => field("person", e.target.value)}
                    >
                      <option value="">Non assignée</option>
                      {db.people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Échéance
                    <input
                      required
                      type="date"
                      value={form.date}
                      onChange={(e) => field("date", e.target.value)}
                    />
                  </label>
                </div>
                {form.person !== me.id && (
                  <button
                    type="button"
                    className="assign"
                    onClick={() => field("person", me.id)}
                  >
                    Me l’assigner
                  </button>
                )}
                <label>
                  Statut
                  <select
                    aria-label="Statut"
                    value={form.status}
                    onChange={(e) => field("status", e.target.value)}
                  >
                    {Object.entries(statuses).map(([v, n]) => (
                      <option key={v} value={v}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="step-list">
                  <b>Étapes</b>
                  {form.steps.map((s, i) => (
                    <div key={i}>
                      <label>
                        <input
                          type="checkbox"
                          checked={s.done}
                          onChange={() =>
                            field(
                              "steps",
                              form.steps.map((v, j) =>
                                j === i ? { ...v, done: !v.done } : v,
                              ),
                            )
                          }
                        />
                        {s.name}
                      </label>
                      <button
                        aria-label={"Supprimer l’étape " + s.name}
                        type="button"
                        onClick={() =>
                          field(
                            "steps",
                            form.steps.filter((_, j) => i !== j),
                          )
                        }
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                  <div>
                    <input
                      aria-label="Nouvelle étape"
                      placeholder="Ajouter une étape…"
                      maxLength={120}
                      value={step}
                      onChange={(e) => setStep(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addStep();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={addStep}
                      aria-label="Ajouter l’étape"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
              </>
            )}
            {err && <p role="alert">{err}</p>}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={close}>
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
createRoot(document.getElementById("root")).render(<App />);
