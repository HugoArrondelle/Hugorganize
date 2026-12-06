# Hugorganize

Application React pour suivre les projets d’équipes, assigner les tâches, gérer leurs étapes et tracer les relectures.

## Installation et premier compte

Installer Node.js 24 LTS, récupérer le dépôt, puis ouvrir un terminal dans le dossier contenant package.json.

```bash
npm ci
npm run dev
```

Ouvrir http://localhost:3000. Au premier lancement de cette version, créer le compte administrateur avec son nom, son e-mail et son mot de passe de 10 caractères minimum. Le premier compte reprend le profil administrateur existant et ses tâches. Cette initialisation se fait une seule fois par base.

Les projets, tâches et profils existants sont conservés dans SQLite et rattachés à « Équipe principale ». Dans la page Équipe, l’admin peut renseigner l’e-mail et un mot de passe initial des anciens profils pour activer leurs connexions.

Les mots de passe sont hachés avec scrypt. Les sessions sont stockées côté serveur et utilisent un cookie HttpOnly. La page Mon profil permet de changer son mot de passe et de se déconnecter.

## Livraisons fonctionnelles

### Cycles de relecture

Une tâche propose Aucune relecture, Interne uniquement, Client uniquement ou Interne puis client. Son cycle reste modifiable depuis sa fiche.

Les validations et changements de cycle sont conservés dans l’historique. Ajouter une relecture après une clôture rouvre la tâche à la première validation manquante. Retirer les relectures ramène une tâche en relecture au développement pour pouvoir la clore directement.

### Profils et équipes

Chaque profil contient un nom, un e-mail, une photo et un rôle. Les photos JPEG, PNG et WebP sont recadrées et redimensionnées dans le navigateur, puis stockées dans la base.

L’admin crée plusieurs équipes, rattache les personnes à une ou plusieurs équipes et choisit l’équipe de chaque projet dans son dashboard. Le tableau global peut être filtré par équipe.

### Permissions

- Un admin gère toutes les équipes, tous les profils et toutes les tâches.
- Un user consulte les projets et tâches de ses équipes, modifie ses propres tâches et peut prendre une tâche libre.
- Un user peut modifier son profil et son mot de passe. Les équipes et le rôle sont gérés par un admin.
- L’admin peut créer un membre avec un mot de passe initial. Un profil sans mot de passe reste à activer.
- Le serveur vérifie les permissions à chaque requête. Changer les données envoyées par le navigateur ne permet pas de choisir une autre identité.
- Le dernier admin disposant d’un compte actif doit conserver son rôle.

## Activer Google et Microsoft

La connexion e-mail et mot de passe fonctionne dès l’initialisation. Pour activer les fournisseurs externes, copier .env.example vers .env et renseigner les identifiants dans ce fichier local. Les scripts npm chargent ce fichier au démarrage. Il est ignoré par Git.

`APP_URL` est l’adresse du serveur vue par le navigateur. Utiliser une adresse HTTPS lors d’un hébergement en ligne. Elle détermine aussi les redirections OAuth et l’utilisation d’un cookie sécurisé.

### Google

Dans Google Cloud / Google Auth Platform, configurer l’écran de consentement et créer un client OAuth de type Application Web. Ajouter l’adresse de redirection suivante pour le développement local.

```text
http://localhost:3000/api/auth/oauth/google/callback
```

Renseigner GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET. Si l’application Google est en mode test, ajouter les comptes concernés aux utilisateurs de test.

### Microsoft

Dans Microsoft Entra ID, inscrire une application pour le tenant de l’organisation. Ajouter une plateforme Web avec cette redirection locale.

```text
http://localhost:3000/api/auth/oauth/microsoft/callback
```

Renseigner MICROSOFT_TENANT_ID, MICROSOFT_CLIENT_ID et MICROSOFT_CLIENT_SECRET. Utiliser l’identifiant du tenant de l’organisation. En hébergement, remplacer localhost:3000 dans les redirections des deux consoles par la valeur de APP_URL.

Redémarrer le serveur après configuration. Chaque membre se connecte une première fois avec son mot de passe, puis clique sur « Associer mon compte » dans Mon profil. Il pourra ensuite utiliser Google ou Microsoft sur l’écran de connexion. Une même personne peut associer les deux fournisseurs.

Les associations utilisent l’émetteur et l’identifiant vérifié du fournisseur. Les échanges OAuth emploient PKCE, un état lié au navigateur et la validation des jetons. Les boutons restent désactivés tant que les identifiants nécessaires sont absents.

## Données et exécution

Les données sont enregistrées dans .data/workspace.sqlite et partagées entre les navigateurs connectés au même serveur. Conserver ce répertoire lors des mises à jour et sauvegardes. Une installation sur un autre ordinateur possède sa propre base.

```bash
npm run build
npm start
```

Pour partager l’application avec l’équipe, utiliser un hébergement Node.js avec un stockage persistant pour SQLite, une adresse HTTPS et APP_URL configurée.

## Vérification

```bash
npm test
npm run build
```

Les tests d’intégration couvrent les permissions serveur, les équipes, les comptes et les changements de cycle. Les tests OAuth utilisent des fournisseurs simulés avec des jetons signés. Les connexions réelles Google et Microsoft nécessitent les identifiants de vos applications.
