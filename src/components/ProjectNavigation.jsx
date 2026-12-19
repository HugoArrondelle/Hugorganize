import React from "react";
import { Plus, ChevronDown, Search } from "lucide-react";
import ActionDropdown from "./ActionDropdown";
import { statuses } from "../tasks";
export default function ProjectNavigation({
  view,
  layout,
  chooseView,
  chooseDisplay,
  query,
  setQuery,
  filter,
  setFilter,
  canCreateDcr,
  archived,
  newTask,
  newDcr,
}) {
  const section =
    view === "overview"
      ? "overview"
      : view === "reviews"
        ? "reviews"
        : view === "recap"
          ? "recap"
          : "tasks";
  function selectSection(next) {
    setQuery("");
    setFilter("all");
    chooseView(next === "tasks" ? "board" : next);
  }
  const add = !archived && (
    <ActionDropdown
      label="Ajouter au projet"
      primary
      summary={
        <>
          <Plus size={16} />
          Ajouter
          <ChevronDown size={14} />
        </>
      }
      className="project-add"
    >
      <button
        onClick={(event) => {
          event.currentTarget.closest("details").removeAttribute("open");
          newTask();
        }}
      >
        Nouvelle tâche
      </button>
      {canCreateDcr && (
        <button
          onClick={(event) => {
            event.currentTarget.closest("details").removeAttribute("open");
            newDcr();
          }}
        >
          Nouvelle DCR
        </button>
      )}
    </ActionDropdown>
  );
  return (
    <>
      <div className="project-navigation-row">
        <nav
          className="view-tabs project-tabs"
          aria-label="Navigation du projet"
        >
          {[
            ["overview", "Vue d’ensemble"],
            ["recap", "Récapitulatif"],
            ["tasks", "Tableau des tâches"],
            ["reviews", "Tableau des relectures"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={section === value}
              onClick={() => selectSection(value)}
            >
              {label}
            </button>
          ))}
        </nav>
        {section === "overview" && add}
      </div>
      {section !== "overview" && (
        <div className="project-task-toolbar">
          <label className="project-search">
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Rechercher une tâche"
              placeholder="Rechercher une tâche…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <select
            aria-label="Filtrer par statut"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">Tous les statuts</option>
            {Object.entries(statuses).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
          {section === "tasks" && (
            <select
              aria-label="Affichage des tâches"
              value={view === "list" && layout === "mosaic" ? "mosaic" : view}
              onChange={(event) => chooseDisplay(event.target.value)}
            >
              <option value="board">Tableau</option>
              <option value="list">Liste</option>
              <option value="mosaic">Mosaïque</option>
            </select>
          )}
          {add}
        </div>
      )}
    </>
  );
}
