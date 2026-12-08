import React from "react";
import { parse, statuses } from "../../tasks";
import { reviews } from "../../../shared/dcr";
import ProjectBadge from "../ProjectBadge";
import { deadline, upcoming } from "./utils";
export default function WeekPanel({
  dates,
  weekTasks,
  week,
  setWeek,
  projects,
  go,
  people,
  capacity,
  setCapacity,
  me,
  isBlocked,
}) {
  return (
    <>
      <section className="surface feature-section">
        <h2>Planning de la semaine</h2>
        <label>
          Semaine du
          <input
            type="date"
            value={week}
            onChange={(e) => e.target.value && setWeek(e.target.value)}
          />
        </label>
        <div className="week-grid">
          {dates.map((date) => (
            <section key={date}>
              <h3>
                {parse(date).toLocaleDateString("fr-FR", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </h3>
              {weekTasks
                .filter((t) => deadline(t) === date)
                .map((t) => (
                  <button
                    key={t.id}
                    className={
                      isBlocked(t) ? "plan-task task-overdue" : "plan-task"
                    }
                    onClick={() => go("task/" + t.id)}
                  >
                    <b>{t.name}</b>
                    <ProjectBadge id={t.project} projects={projects} />
                    <small>
                      {t.details?.estimate || 0} h ·{" "}
                      {people.find((p) => p.id === t.person)?.name ||
                        "Non assignée"}
                    </small>
                  </button>
                ))}
            </section>
          ))}
        </div>
      </section>
      <section className="surface feature-section">
        <h2>Charge prévisionnelle par personne</h2>
        <p className="muted">
          Somme des heures estimées des tâches ouvertes dont l’échéance tombe
          cette semaine. Ce calcul ne répartit pas leur durée sur plusieurs
          semaines. Les tâches sans estimation sont signalées.
        </p>
        <label>
          Capacité indicative par semaine (h)
          <input
            type="number"
            min="1"
            max="168"
            value={capacity}
            onChange={(e) => {
              const n = Math.min(168, Math.max(1, Number(e.target.value)));
              setCapacity(n);
              localStorage.setItem("hug-capacity-" + me.id, JSON.stringify(n));
            }}
          />
        </label>
        {[...people, { id: "", name: "Non assignées" }].map((p) => {
          const mine = weekTasks.filter((t) => t.person === p.id),
            hours = mine.reduce(
              (sum, t) => sum + (t.details?.estimate || 0),
              0,
            );
          return (
            <div
              className={
                hours > capacity ? "feature-row task-overdue" : "feature-row"
              }
              key={p.id}
            >
              <b>{p.name}</b>
              <span>
                {mine.length} tâches · {hours} h / {capacity} h ·{" "}
                {mine.filter((t) => !t.details?.estimate).length} sans
                estimation
              </span>
              <meter
                min="0"
                max={Math.max(capacity, hours, 1)}
                value={hours}
                aria-label={"Charge de " + p.name}
              />
              {hours > capacity && <strong>Surcharge</strong>}
            </div>
          );
        })}
      </section>
    </>
  );
}
