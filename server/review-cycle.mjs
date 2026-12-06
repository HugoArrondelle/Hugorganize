import { createReviewState, reviewRounds } from "../shared/dcr.js";

export function changeCycle(previous, next, actor) {
  const before = previous?.reviewCycle || (previous?.dcr ? "full" : "none");
  const after = next.reviewCycle || "none";
  if (previous && before === after) {
    if (previous.dcr) {
      next.dcr = previous.dcr;
      next.status = previous.status;
    }
    if (previous.reviewHistory) next.reviewHistory = previous.reviewHistory;
    return next;
  }
  const history = [
    ...(previous?.dcr?.history || previous?.reviewHistory || []),
  ];
  const completed = new Set();
  if (previous?.dcr) {
    reviewRounds(before)
      .filter((r) => previous.status === "done" || r < previous.dcr.round)
      .forEach((r) => completed.add(r));
  }
  for (const event of history) {
    if (["restart", "progress"].includes(event.action)) {
      completed.clear();
      (event.completedRounds || []).forEach((r) => completed.add(r));
    }
    if (["approve", "close", "resolve"].includes(event.action))
      completed.add(event.round);
    if (event.action === "move" && event.from > 0)
      completed.add(event.from - 1);
  }
  history.push({
    action: "cycle",
    fromCycle: before,
    toCycle: after,
    actor,
    at: new Date().toISOString(),
  });
  if (after === "none") {
    delete next.dcr;
    next.reviewHistory = history;
    next.status = previous?.status === "review" ? "doing" : next.status;
    return next;
  }
  const d = createReviewState(after, previous?.dcr?.manager || actor);
  const pending = reviewRounds(after).find((r) => !completed.has(r));
  d.history = history;
  d.sentAt = previous?.dcr?.sentAt || null;
  if (pending === undefined) {
    next.status = "done";
    d.round = reviewRounds(after).at(-1);
  } else {
    d.round = pending;
    if (
      previous?.dcr ||
      previous?.status === "done" ||
      previous?.reviewHistory?.length
    ) {
      next.status = "review";
      d.phase = "ready";
    } else if (next.status === "review") d.phase = "reading";
  }
  next.dcr = d;
  delete next.reviewHistory;
  return next;
}
