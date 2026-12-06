export const stages = [
  "Voie A Marcel développement",
  "Voie B Marcel développement",
  "Checklist",
  "Document FDL",
];
export const reviews = [
  "Technique interne",
  "Qualité interne",
  "Technique client",
  "Qualité client",
];
export const labels = {
  cycle: "Modification du cycle",
  move: "Déplacement de relecture",
  start: "Commencer le développement",
  reset: "Replacer à faire",
  submit: "Démarrer la relecture",
  send: "Enregistrer l’envoi du mail au client",
  remarks: "Consigner les remarques",
  resolve: "Valider les corrections",
  approve: "Valider la relecture",
  close: "Enregistrer l’accord final et clore",
};
export function actions(task) {
  const d = task.dcr;
  if (task.status === "todo") return ["start"];
  if (task.status === "doing")
    return ["reset", d.round === 2 && !d.sentAt ? "send" : "submit"];
  if (task.status === "done") return [];
  if (d.phase === "corrections") return ["resolve"];
  if (d.phase === "ready")
    return [d.round === 2 && !d.sentAt ? "send" : "submit"];
  return ["remarks", d.round === lastReview(task) ? "close" : "approve"];
}
export function nextAction(t) {
  if (!t.dcr) return t.name;
  const d = t.dcr;
  if (t.status === "done") return "Clos";
  if (t.status !== "review") return "Préparer le document";
  if (d.phase === "corrections")
    return "Traiter les remarques · " + reviews[d.round];
  if (d.phase === "ready")
    return d.round === 2 && !d.sentAt
      ? "Prêt à envoyer au client"
      : "Démarrer la relecture · " + reviews[d.round];
  return "Relecture · " + reviews[d.round];
}

export function historyLabel(event) {
  if (event.action === "restart")
    return "Reprise du développement · relectures réinitialisées";
  if (event.action === "progress")
    return (
      "Statut · " +
      (event.value?.startsWith("review:")
        ? reviews[Number(event.value.split(":")[1])]
        : { todo: "À faire", doing: "En développement", done: "Clos" }[
            event.value
          ])
    );
  if (event.action === "cycle")
    return reviewCycles[event.fromCycle] + " → " + reviewCycles[event.toCycle];
  if (event.action !== "move") return labels[event.action];
  const columns = ["Préparation", ...reviews, "Clos"];
  return columns[event.from] + " → " + columns[event.to];
}

export const reviewCycles = {
  none: "Aucune relecture",
  full: "Interne puis client",
  client: "Client uniquement",
  internal: "Interne uniquement",
};
export function firstReview(task) {
  return task.reviewCycle === "client" ? 2 : 0;
}
export function nextReviewPosition(task) {
  if (task.status === "done") return null;
  return task.status === "review"
    ? task.dcr.round === lastReview(task)
      ? 5
      : task.dcr.round + 2
    : firstReview(task) + 1;
}
export function createReviewState(cycle, manager) {
  return {
    manager,
    round: cycle === "client" ? 2 : 0,
    phase: "ready",
    reviewer: "",
    sentAt: null,
    history: [],
  };
}

export function lastReview(task) {
  return task.reviewCycle === "internal" ? 1 : 3;
}
export function reviewRounds(cycle) {
  return cycle === "none"
    ? []
    : cycle === "client"
      ? [2, 3]
      : cycle === "internal"
        ? [0, 1]
        : [0, 1, 2, 3];
}

export function progressOptions(task) {
  const cycle = task.reviewCycle || (task.dcr ? "full" : "none");
  return [
    ["todo", "À faire"],
    ["doing", "En développement"],
    ...reviewRounds(cycle).map((r) => [
      "review:" + r,
      "Relecture " + reviews[r].toLowerCase(),
    ]),
    ["done", "Clos"],
  ];
}
export const progressValue = (task) =>
  task.status === "review" && task.dcr
    ? "review:" + task.dcr.round
    : task.status;
