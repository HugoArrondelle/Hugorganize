import DashboardSectionHeader from "../DashboardSectionHeader";
import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { projectColors } from "../../../shared/colors";
import {
  projectTimelineRows,
  timelineAxis,
} from "../../../shared/project-timeline";
import { key, parse } from "../../tasks";
import Avatar from "../Avatar";
import "./project-timeline.css";
const dateLabel = (date) =>
  date
    ? parse(date).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Non renseignée";
export default function ProjectTimeline({ projects, tasks, people, go }) {
  const [scale, setScale] = useState("auto"),
    rows = projectTimelineRows(projects, tasks),
    axis = timelineAxis(rows, scale),
    today = key(new Date()),
    todayPosition = axis?.position(today),
    showToday = todayPosition >= 0 && todayPosition <= 100;
  return (
    <section
      className="dashboard-project-timeline"
      aria-label="Planning de tous les projets en cours"
    >
      <DashboardSectionHeader
        title="Planning des projets en cours"
        actionLabel="Tous les projets"
        onAction={() => go("projects")}
      />
      <div className="surface timeline-body">
        <div className="timeline-toolbar">
          <p className="muted">
            {rows.length} projet{rows.length > 1 ? "s" : ""} en cours
          </p>
          <label>
            Échelle
            <select
              aria-label="Échelle du planning"
              value={scale}
              onChange={(e) => setScale(e.target.value)}
            >
              <option value="auto">Automatique</option>
              <option value="months">Mois</option>
              <option value="quarters">Trimestres</option>
              <option value="years">Années</option>
            </select>
          </label>
        </div>
        {!rows.length ? (
          <p className="empty">Aucun projet en cours à afficher.</p>
        ) : (
          <>
            <p className="timeline-explanation muted">
              Les barres suivent les dates de début et de fin des projets. Une
              date manquante est estimée à partir des échéances disponibles.
            </p>
            <div className="timeline-legend">
              <span>
                <i className="timeline-key-bar" />
                Période du projet
              </span>
              <span>
                <i className="timeline-key-diamond" />
                Échéance du projet
              </span>
              {showToday && (
                <span>
                  <i className="timeline-key-today" />
                  Aujourd’hui
                </span>
              )}
            </div>
            <div
              className="timeline-scroll"
              tabIndex={0}
              role="region"
              aria-label="Frise chronologique des projets, défilement horizontal"
            >
              <div
                className="timeline-canvas"
                style={{
                  "--timeline-width":
                    Math.max(600, (axis?.ticks.length || 1) * 68) + "px",
                }}
              >
                <div className="timeline-grid-row timeline-axis">
                  <div className="timeline-label-head">
                    Projet / participants
                  </div>
                  <div className="timeline-track">
                    {axis ? (
                      axis.ticks.map((tick) => (
                        <div
                          className="timeline-tick"
                          key={tick.key}
                          style={{
                            left: tick.left + "%",
                            width: tick.width + "%",
                          }}
                        >
                          {tick.label}
                        </div>
                      ))
                    ) : (
                      <span className="timeline-no-dates">
                        Aucune échéance renseignée
                      </span>
                    )}
                    {showToday && (
                      <i
                        className="timeline-today"
                        style={{ left: todayPosition + "%" }}
                      />
                    )}
                  </div>
                </div>
                {rows.map((row) => {
                  const project = row.project,
                    color =
                      projectColors[project.color]?.[1] ||
                      projectColors.coral[1],
                    left = axis && row.start ? axis.position(row.start) : 0,
                    right = axis && row.end ? axis.position(row.end) : 0,
                    deadline =
                      axis && row.deadline ? axis.position(row.deadline) : null,
                    late = Boolean(row.deadline && row.deadline < today),
                    description =
                      project.name +
                      (row.explicitStart
                        ? " · Début du projet : "
                        : " · Première échéance (début non défini) : ") +
                      dateLabel(row.start) +
                      (row.explicitEnd
                        ? " · Fin prévue : " + dateLabel(row.end)
                        : row.endKnown
                          ? " · Dernière échéance disponible : " +
                            dateLabel(row.end)
                          : " · Fin à renseigner") +
                      " · Échéance projet : " +
                      dateLabel(row.deadline) +
                      " · Progression : " +
                      row.progress +
                      " %";
                  return (
                    <div
                      className="timeline-grid-row timeline-project-row"
                      key={project.id}
                      style={{ "--timeline-project-color": color }}
                    >
                      <div className="timeline-project-label">
                        <button
                          className="timeline-project-name"
                          onClick={() => go(project.id)}
                        >
                          <i />
                          {project.name}
                          <ArrowUpRight size={13} />
                        </button>
                        <div className="timeline-project-meta">
                          <span>{project.category}</span>
                          <div className="avatar-stack">
                            {row.people.slice(0, 3).map((id) => {
                              const person = people.find((p) => p.id === id);
                              return person ? (
                                <Avatar key={id} p={person} people={people} />
                              ) : null;
                            })}
                            {row.people.length > 3 && (
                              <small>+{row.people.length - 3}</small>
                            )}
                          </div>
                        </div>
                        {row.start && (!row.explicitStart || !row.endKnown) && (
                          <small className="timeline-estimated-label">
                            {!row.explicitStart
                              ? "Début à renseigner"
                              : "Fin à renseigner"}
                          </small>
                        )}
                        {late && (
                          <small className="timeline-late-label">
                            Échéance projet dépassée
                          </small>
                        )}
                      </div>
                      <div className="timeline-track">
                        {axis?.ticks.map((tick) => (
                          <i
                            className="timeline-gridline"
                            key={tick.key}
                            style={{ left: tick.left + "%" }}
                          />
                        ))}
                        {showToday && (
                          <i
                            className="timeline-today"
                            style={{ left: todayPosition + "%" }}
                          />
                        )}
                        {row.start && axis ? (
                          <>
                            <button
                              className={
                                "timeline-project-bar" +
                                (row.start === row.end
                                  ? " timeline-single-date"
                                  : "")
                              }
                              style={{
                                left: left + "%",
                                width: `max(12px, ${right - left}%)`,
                              }}
                              aria-label={description + ". Ouvrir le projet."}
                              title={description}
                              onClick={() => go(project.id)}
                            >
                              <span className="timeline-bar-start" />
                              <span className="timeline-bar-end" />
                            </button>
                            {deadline !== null && (
                              <button
                                className={
                                  "timeline-deadline" + (late ? " late" : "")
                                }
                                style={{ left: deadline + "%" }}
                                aria-label={
                                  "Échéance de " +
                                  project.name +
                                  " : " +
                                  dateLabel(row.deadline) +
                                  ". Ouvrir le projet."
                                }
                                title={
                                  "Échéance projet · " + dateLabel(row.deadline)
                                }
                                onClick={() => go(project.id)}
                              />
                            )}
                            <small
                              className="timeline-row-dates"
                              style={
                                left > 65
                                  ? { right: Math.max(0, 100 - right) + "%" }
                                  : { left: left + "%" }
                              }
                            >
                              {dateLabel(row.start)}
                              {row.start !== row.end
                                ? " → " + dateLabel(row.end)
                                : ""}
                            </small>
                          </>
                        ) : (
                          <span className="timeline-no-dates">
                            Dates à renseigner
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
