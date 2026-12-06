# Hugorganize

Application React pour suivre les projets d’une équipe, assigner les tâches, gérer leurs étapes et repérer les échéances et retards.

## Tester sur son ordinateur

Installer Node.js 24 LTS, télécharger le dépôt avec **Code → Download ZIP**, puis extraire l’archive et ouvrir un terminal dans le dossier contenant `package.json`.

```bash
npm ci
npm run dev
```

Ouvrir http://localhost:3000 et garder le terminal ouvert pendant l’utilisation.

Trois projets d’exemple sont créés au premier démarrage. Le profil en bas à gauche permet de choisir un membre. Les données sont enregistrées dans `.data/workspace.sqlite` et partagées entre les navigateurs connectés au même serveur.

Cette première version utilise des profils sélectionnables sans authentification. Les alertes de retard sont affichées dans l’application. Le lien du dépôt GitHub donne accès au code source. L’utilisation en ligne nécessite un hébergement Node.js avec un stockage persistant pour SQLite.

## Compilation

```bash
npm run build
npm start
```
