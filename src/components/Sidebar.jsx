import ThemeToggle from "./ThemeToggle";
import React from "react";
import { ChevronDown, Plus } from "lucide-react";
import Avatar from "./Avatar";
import { nav } from "../navigation";
export default function Sidebar({
  mobile,
  switchProfile,
  go,
  page,
  setModal,
  setMobile,
  projects,
  people,
  me,
}) {
  return (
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
          {me.role === "admin" && (
            <button
              title="Nouveau projet"
              onClick={() => setModal({ type: "project" })}
            >
              <Plus size={15} />
            </button>
          )}
        </div>
        <nav className="project-nav">
          {projects
            .filter((p) => !p.archivedAt)
            .map((p) => (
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
      <ThemeToggle />
      <button
        className="profile"
        onClick={() => {
          setMobile(false);
          switchProfile();
        }}
      >
        <Avatar p={me} people={people} />
        <span>
          <b>{me.name}</b>
          <small>
            {me.role === "admin" ? "Admin · toutes les équipes" : "Mon profil"}
          </small>
        </span>
        <ChevronDown size={16} />
      </button>
    </aside>
  );
}
