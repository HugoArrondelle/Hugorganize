import { canModifyTask } from "../../shared/permissions";
import React, { useEffect, useRef, useState } from "react";
import {
  reviewCycles,
  stages,
  actions,
  reviews,
  labels,
  nextAction,
  historyLabel,
} from "../../shared/dcr";
import { postDcr } from "../api";
import { key } from "../tasks";
export function ModalFrame({ title, close, children, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} className={className}>
      <div className="dialog-inner">
        <div className="dialog-title">
          <h2>{title}</h2>
          <button aria-label="Fermer" onClick={close}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function MemberOptions({ people }) {
  return people.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name}
    </option>
  ));
}
function DetailFrame({ inline, title, close, children, embedded }) {
  if (embedded)
    return (
      <section className="surface review-editor">
        <h2>Action suivante</h2>
        {children}
      </section>
    );
  if (inline)
    return (
      <section className="task-detail">
        <button className="link" onClick={close}>
          ← Retour au projet
        </button>
        {children}
      </section>
    );
  return (
    <ModalFrame title={title} close={close}>
      {children}
    </ModalFrame>
  );
}
export default function DcrDialog({
  task,
  project,
  people,
  me,
  close,
  saved,
  initialAction,
  inline = false,
  embedded = false,
}) {
  const [items, setItems] = useState(
      stages.map(() => ({
        person: me.id,
        date: project?.deadline || "",
        reviewCycle: "full",
      })),
    ),
    [manager, setManager] = useState(me.id);
  const options =
    task && canModifyTask(me, task)
      ? actions(task).filter(
          (a) =>
            a !== "close" ||
            me.role === "admin" ||
            [task.dcr.manager, task.person].includes(me.id),
        )
      : [];
  const [action, setAction] = useState(initialAction || options[0]),
    [reviewer, setReviewer] = useState(task?.dcr.round < 2 ? me.id : ""),
    [note, setNote] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const person = (id) => people.find((p) => p.id === id)?.name || id;
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (task)
        await postDcr("tasks/" + task.id + "/review", {
          action,
          revision: task.revision,
          actor: me.id,
          reviewer,
          note,
        });
      else await postDcr("projects/" + project.id + "/dcr", { manager, items });
      await saved();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  function change(i, k, v) {
    setItems(items.map((item, j) => (j === i ? { ...item, [k]: v } : item)));
  }
  return (
    <DetailFrame
      embedded={embedded}
      inline={inline}
      title={task ? task.name : "Nouvelle DCR"}
      close={close}
    >
      <form onSubmit={submit}>
        {!task ? (
          <>
            <label>
              Responsable DCR
              <select
                value={manager}
                onChange={(e) => setManager(e.target.value)}
              >
                <MemberOptions people={people} />
              </select>
            </label>
            {stages.map((s, i) => (
              <fieldset key={s}>
                <legend>{s}</legend>
                <label>
                  Cycle de relecture
                  <select
                    value={items[i].reviewCycle}
                    onChange={(e) => change(i, "reviewCycle", e.target.value)}
                  >
                    {Object.entries(reviewCycles).map(([v, n]) => (
                      <option value={v} key={v}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Rédacteur
                  <select
                    value={items[i].person}
                    onChange={(e) => change(i, "person", e.target.value)}
                  >
                    <MemberOptions people={people} />
                  </select>
                </label>
                <label>
                  Échéance d’envoi au client
                  <input
                    type="date"
                    required
                    value={items[i].date}
                    onChange={(e) => change(i, "date", e.target.value)}
                  />
                </label>
              </fieldset>
            ))}
          </>
        ) : (
          <>
            <p>
              {nextAction(task)}
              {task.dcr.phase === "reading" && task.status !== "done"
                ? " · " + (person(task.dcr.reviewer) || "Relecteur à désigner")
                : ""}
            </p>
            <small>
              Cycle · {reviewCycles[task.reviewCycle || "full"]}
              <br />
              Rédacteur · {person(task.person)}
              <br />
              Responsable · {person(task.dcr.manager)}
              <br />
              Envoi prévu · {task.date}
              {task.dcr.sentAt && (
                <>
                  <br />
                  Mail envoyé ·{" "}
                  {new Date(task.dcr.sentAt).toLocaleString("fr-FR")} ·{" "}
                  {key(new Date(task.dcr.sentAt)) > task.date
                    ? "Envoi en retard"
                    : "Envoi dans les délais"}
                </>
              )}
            </small>
            {options.length > 0 && (
              <div className="review-actions" role="group" aria-label="Action">
                {options.map((a) => (
                  <button
                    type="button"
                    className="secondary"
                    aria-pressed={a === action}
                    key={a}
                    onClick={() => setAction(a)}
                  >
                    {labels[a]}
                  </button>
                ))}
              </div>
            )}
            {["submit", "send"].includes(action) && (
              <>
                <label>
                  Relecteur · {reviews[task.dcr.round]}
                  {task.dcr.round < 2 ? (
                    <select
                      value={reviewer}
                      onChange={(e) => setReviewer(e.target.value)}
                    >
                      <MemberOptions people={people} />
                    </select>
                  ) : (
                    <input
                      required
                      maxLength={120}
                      value={reviewer}
                      onChange={(e) => setReviewer(e.target.value)}
                    />
                  )}
                </label>
              </>
            )}
            {["remarks", "resolve"].includes(action) && (
              <label>
                {action === "remarks" ? "Remarques" : "Corrections validées"}
                <textarea
                  required
                  maxLength={2000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
            )}
            {task.dcr.history.length > 0 && (
              <details>
                <summary>Historique ({task.dcr.history.length})</summary>
                <ol>
                  {task.dcr.history.map((v, i) => (
                    <li key={i}>
                      <b>{historyLabel(v)}</b> · {person(v.actor)}
                      <br />
                      {new Date(v.at).toLocaleString("fr-FR")}
                      {v.reviewer && (
                        <>
                          {" "}
                          · {reviews[v.round]} · {person(v.reviewer)}
                        </>
                      )}
                      {v.note && <p>{v.note}</p>}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </>
        )}
        {err && <p role="alert">{err}</p>}
        {(!task || options.length > 0) && (
          <button disabled={busy} className="primary">
            {task ? "Enregistrer" : "Créer les quatre étapes"}
          </button>
        )}
      </form>
    </DetailFrame>
  );
}
