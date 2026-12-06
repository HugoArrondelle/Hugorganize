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
  return ["remarks", d.round === 3 ? "close" : "approve"];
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
  if (event.action !== "move") return labels[event.action];
  const columns = ["Préparation", ...reviews, "Clos"];
  return columns[event.from] + " → " + columns[event.to];
}

export const reviewCycles = {
  none: "Aucune relecture",
  full: "Interne puis client",
  client: "Client uniquement",
};
export function firstReview(task) {
  return task.reviewCycle === "client" ? 2 : 0;
}
export function nextReviewPosition(task) {
  if (task.status === "done") return null;
  return task.status === "review" ? task.dcr.round + 2 : firstReview(task) + 1;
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
