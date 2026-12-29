import { groupProjects } from "../../shared/projects";
import ThemeToggle from "./ThemeToggle";
import React, { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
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
  preferences,
}) {
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("hug-sidebar-collapsed") === "true",
  );
  React.useEffect(() => {
    document.documentElement.classList.toggle("sidebar-collapsed", collapsed);
    localStorage.setItem("hug-sidebar-collapsed", String(collapsed));
    return () => document.documentElement.classList.remove("sidebar-collapsed");
  }, [collapsed]);
  return (
    <aside className={mobile ? "open" : ""}>
      <button className="brand" onClick={() => go("dashboard")}>
        <img src="/mark.svg" alt="" />
        Hugorganize
      </button>
      <button
        className="collapse-menu"
        title={collapsed ? "Développer le menu" : "Réduire le menu"}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Développer le menu" : "Réduire le menu"}
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? (
          <ChevronRight size={16} aria-hidden="true" />
        ) : (
          <ChevronLeft size={16} aria-hidden="true" />
        )}
      </button>
      <div className="side-scroll">
        <div className="side-label">ESPACE DE TRAVAIL</div>
        <nav>
          {nav
            .filter(
              ([id]) =>
                (!["safety", "admin"].includes(id) || me.role === "admin") &&
                !preferences.hiddenMenu.includes(id),
            )
            .map(([id, text, I]) => (
              <button
                key={id}
                title={text}
                className={page === id ? "active" : ""}
                onClick={() => go(id)}
              >
                <I size={18} />
                <span>{text}</span>
              </button>
            ))}
        </nav>
        {preferences.showProjects && (
          <>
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
              {groupProjects(projects.filter((p) => !p.archivedAt)).map(
                (group) => (
                  <React.Fragment key={group.category}>
                    <h3
                      className="project-category-label"
                      title={group.category}
                    >
                      {group.category}
                    </h3>
                    {group.projects.map((p) => (
                      <button
                        className={page === p.id ? "chosen" : ""}
                        key={p.id}
                        title={p.category + " · " + p.name}
                        onClick={() => go(p.id)}
                      >
                        <i className={"dot " + p.color} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </React.Fragment>
                ),
              )}
            </nav>
          </>
        )}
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
