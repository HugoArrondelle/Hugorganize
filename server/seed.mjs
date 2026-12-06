import { list, put, transaction } from "./database.mjs";
const date = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export function seedWorkspace() {
  if (list("people").length) return;
  transaction(() => {
    ["Hugo Arrondelle", "Léa Martin", "Thomas Bernard", "Emma Petit"].forEach(
      (name, i) => put("people", { id: "u" + i, name }),
    );
    const projects = [
      ["Refonte du site web", "Design", "coral"],
      ["Application mobile", "Produit", "mint"],
      ["Campagne de lancement", "Marketing", "violet"],
    ];
    const titles = [
      [
        "Valider les maquettes",
        "Intégrer la page d’accueil",
        "Tester la navigation",
        "Préparer les visuels",
        "Définir la palette",
      ],
      [
        "Finaliser le prototype",
        "Tester le parcours utilisateur",
        "Créer les composants",
        "Dessiner les écrans",
        "Définir le périmètre",
      ],
      [
        "Préparer le calendrier éditorial",
        "Rédiger la newsletter",
        "Programmer les publications",
        "Choisir les canaux",
      ],
    ];
    projects.forEach(([name, category, color], i) => {
      put("projects", { id: "p" + i, name, category, color });
      titles[i].forEach((name, j) => {
        const status = j >= [3, 2, 3][i] ? "done" : j === 0 ? "doing" : "todo";
        put("tasks", {
          id: "t" + i + j,
          project: "p" + i,
          name,
          person: "u" + ((i + j) % 4),
          date: date(j === 0 ? [-1, 0, 2][i] : j * 3 + i),
          status,
          steps: [
            { name: "Préparer les éléments", done: status !== "todo" },
            { name: "Faire valider par l’équipe", done: status === "done" },
          ],
          revision: 1,
        });
      });
    });
  });
}
