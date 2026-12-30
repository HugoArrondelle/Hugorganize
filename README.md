# Hugorganize

Application React pour suivre les projets d’équipes, assigner les tâches, gérer leurs étapes et tracer les relectures.

## Installation et premier compte

Installer Node.js 24 LTS, récupérer le dépôt, puis ouvrir un terminal dans le dossier contenant package.json.

```bash
npm ci
npm run dev
```

Ouvrir http://localhost:3000. Au premier lancement de cette version, créer le compte administrateur avec son nom, son e-mail et son mot de passe de 10 caractères minimum. Le premier compte reprend le profil administrateur existant et ses tâches. Cette initialisation se fait une seule fois par base.

Les projets, tâches et profils existants sont conservés dans SQLite et rattachés à « Équipe principale ». Les profils users se choisissent directement sans mot de passe. Dans la page Équipe, l’admin peut configurer l’e-mail et un mot de passe des autres profils admins.

Les mots de passe des admins sont hachés avec scrypt. Les sessions sont stockées côté serveur et utilisent un cookie HttpOnly.

## Choisir un profil

À l’ouverture, choisir un profil user donne accès directement à son espace. Le sélecteur reste accessible en bas à gauche. Un clic sur un profil admin demande son e-mail et son mot de passe, ou une connexion Google/Microsoft configurée. « Mon profil » dans le sélecteur permet de modifier le profil actif.

Changer de profil ferme la session précédente. Une session user ne reçoit pas de droits admin si le rôle du profil est modifié ensuite. Une authentification admin est alors nécessaire.

Ce fonctionnement permet à toute personne ayant accès à l’application de sélectionner n’importe quel profil user. Les permissions serveur s’appliquent aux tâches et équipes du profil choisi. L’identité de la personne qui sélectionne un user est déclarative.

La gestion des identifiants, de l’e-mail et des associations Google/Microsoft exige une authentification. Les users en accès direct peuvent modifier leur nom et leur avatar.

## Livraisons fonctionnelles

### Cycles de relecture

Une tâche propose Aucune relecture, Interne uniquement, Client uniquement ou Interne puis client. Son cycle reste modifiable depuis sa fiche.

Les validations et changements de cycle sont conservés dans l’historique. Ajouter une relecture après une clôture rouvre la tâche à la première validation manquante. Retirer les relectures ramène une tâche en relecture au développement pour pouvoir la clore directement.

Dans un projet, l’onglet Liste des tâches propose deux icônes pour basculer entre liste et mosaïque. Le choix reste mémorisé par profil.

Le récapitulatif permet de cocher les étapes et de changer le statut directement. Mes tâches propose aussi un choix de statut détaillé, tout en conservant l’ouverture de la fiche au clic sur son nom. Choisir une relecture valide les relectures précédentes du cycle.

Remettre une tâche en développement depuis le tableau ou le choix de statut réinitialise son cycle de relecture et sa date d’envoi au client. L’historique conserve la trace de cette reprise. Les validations de l’ancien cycle ne sont pas réutilisées lors d’un changement ultérieur de cycle.

### Projets terminés et archives

Un projet contenant au moins une tâche passe automatiquement à Terminé quand toutes ses tâches sont closes. Une tâche rouverte ou ajoutée le remet en cours.

Dans Projets, les onglets En cours, Terminés et Archives permettent de retrouver les projets. Un admin peut archiver un projet terminé ou tous les projets terminés en une fois. Les archives conservent les tâches et leur historique, restent consultables par les membres de l’équipe, et quittent les tableaux et listes de travail courants.

La restauration est accessible aux admins. Un projet archivé est en lecture seule jusqu’à sa restauration. Restaurer un projet le remet dans la liste des projets terminés. Rouvrir ensuite une tâche le remet en cours.

Un admin peut copier un projet depuis sa fiche ou depuis la liste, y compris les archives. La copie reprend les tâches, étapes, cycles de relecture et la DCR éventuelle. Elle repart avec de nouveaux identifiants, toutes les tâches à faire, les étapes décochées et des relectures sans historique ni validation. Une date de départ décale les échéances en conservant leurs écarts. Les responsables peuvent être conservés quand ils ont accès à l’équipe choisie.

Le tableau des relectures regroupe les documents par cycle. Un cycle interne affiche uniquement les relectures Sopra, un cycle client affiche uniquement Airbus, et le cycle complet affiche les quatre relectures. Le glisser-déposer permet de revenir en arrière, y compris depuis Clos. Le statut sur chaque carte permet aussi une correction directe. Revenir à Préparation réinitialise les relectures et conserve la trace dans l’historique.

### Profils et équipes

Chaque profil contient un nom, un e-mail, un avatar et un rôle. Une galerie de 12 portraits SVG locaux permet de choisir son avatar, avec une option pour conserver seulement ses initiales. L’import de photos n’est plus proposé. Les anciennes photos restent conservées tant qu’un autre avatar n’est pas choisi.

L’admin crée plusieurs équipes, rattache les personnes à une ou plusieurs équipes et choisit l’équipe de chaque projet dans son dashboard. Le tableau global peut être filtré par équipe.

### Permissions

- Un admin gère toutes les équipes, tous les profils et toutes les tâches.
- Un user consulte les projets et tâches de ses équipes, modifie ses propres tâches et peut prendre une tâche libre.
- Un user peut modifier son nom et son avatar sans mot de passe. Les équipes, l’e-mail et le rôle sont gérés par un admin.
- Un profil user fonctionne sans mot de passe et peut être créé sans e-mail. Un profil admin nécessite un e-mail et des identifiants de connexion.
- Le serveur vérifie les permissions à chaque requête. Changer les données envoyées par le navigateur ne permet pas de choisir une autre identité.
- Le dernier admin disposant d’un compte actif doit conserver son rôle.

## Activer Google et Microsoft

La connexion admin par e-mail et mot de passe fonctionne dès l’initialisation. Pour activer les fournisseurs externes, copier .env.example vers .env et renseigner les identifiants dans ce fichier local. Les scripts npm chargent ce fichier au démarrage. Il est ignoré par Git.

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

Redémarrer le serveur après configuration. Chaque admin se connecte une première fois avec son mot de passe, puis clique sur « Associer mon compte » dans Mon profil. Il pourra ensuite utiliser Google ou Microsoft sur l’écran de connexion. Une même personne peut associer les deux fournisseurs.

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

## Protection des données et pilotage

Les admins disposent de **Données et historique** :

- La suppression d’une tâche ou d’un projet le déplace dans la corbeille. Un projet y conserve ses tâches, sa DCR et ses relectures. Restaurer une tâche nécessite que son projet existe. Si l’équipe d’un projet à restaurer a disparu, choisir une autre équipe dans la corbeille. Les profils supprimés ne sont pas recréés et leurs anciennes tâches sont désassignées. Il n’y a pas de purge automatique.
- Télécharger une sauvegarde JSON exporte toutes les données persistantes, les comptes (mots de passe hachés), les associations OAuth, l’historique, les modèles et la corbeille. Les sessions et les états de connexion temporaires sont exclus. Le fichier est confidentiel ; le conserver dans un emplacement privé. Cette sauvegarde est manuelle.
- Restaurer le fichier vérifie son intégrité et ses références, crée une copie préalable dans `.data/backups` (ou `HUGORGANIZE_DATA/backups`), remplace les données dans une transaction et déconnecte les sessions. Un message confirme le nombre de projets, tâches et profils restaurés. Après le retour à la sélection des profils, sélectionner un profil de la sauvegarde ; pour un admin, se reconnecter avec les identifiants présents dans la sauvegarde. Les secrets OAuth de `.env` ne sont pas exportés et doivent être configurés séparément sur une nouvelle machine.
- L’historique est enregistré côté serveur, à partir de cette version. Il n’est pas reconstitué pour les modifications antérieures. Les 500 derniers événements autorisés sont affichés, avec auteur, date, champs modifiés et avant/après des champs principaux. La fiche de tâche donne accès à son propre historique.

Le suivi avancé conservé dans les données comprend : motif de blocage, dépendances sans boucle dans le même projet, estimation en heures, responsable et retour attendu pour chaque relecture du cycle. Un contact client peut être renseigné pour les étapes Airbus. Les blocages empêchent les transitions d’avancement côté serveur. Les tâches peuvent revenir à faire et leur suivi peut être modifié pour lever le blocage. Une dépendance supprimée reste bloquante jusqu’à sa restauration ou son retrait de la liste des dépendances. Les commentaires texte sont conservés dans la fiche. Leur auteur ou un admin peut les modifier ou les supprimer sur un projet actif, avec contrôle de révision et journalisation. La suppression demande confirmation. Les liens documentaires ne sont plus proposés ni affichés ; les anciennes données de liens restent conservées dans les sauvegardes.

**Pilotage** regroupe :

- Une recherche sur tous les projets accessibles, les noms de tâches, étapes et responsables ; des filtres par projet, personne, statut, relecture, blocage et retard. Les filtres nommés sont conservés par profil dans le navigateur.
- Des actions groupées avec confirmation sur 100 tâches maximum : échéance pour ses propres tâches, réassignation et déplacement pour les admins. Le déplacement respecte les équipes et refuse les tâches DCR ou liées par une dépendance. Chaque lot est atomique et vérifie les révisions pour éviter d’écraser une modification concurrente.
- Un export CSV UTF-8 avec BOM et séparateur point-virgule, compatible Excel. Il reprend les résultats filtrés et neutralise les valeurs pouvant être interprétées comme des formules.
- Un planning hebdomadaire des échéances et une charge indicative. La charge additionne les estimations des tâches ouvertes dont l’échéance est dans la semaine ; elle n’est pas un calcul de temps passé ou de répartition de la durée. Les tâches non estimées et les surcharges sont signalées ; la capacité indicative est réglable.
- Des rappels dans l’application ouverte, à J−1, J−3, J−7 ou le jour même, pour ses tâches et ses relectures assignées. Un bandeau sur le dashboard donne accès aux rappels. Ils sont désactivables ; les retards gardent leur alerte distincte. Préférences conservées dans le navigateur, sans mail ni notification système.
- Des modèles admins de projet, DCR et tâche, créés depuis l’existant. Les copies repartent à faire et sans responsable/commentaire ; les échéances gardent leur décalage. Les dépendances internes sont remappées et un projet ne peut recevoir qu’une DCR.

Les accès directs des utilisateurs simples restent inchangés : l’auteur d’une modification correspond au profil sélectionné. Les admins restent authentifiés. Les sauvegardes ne remplacent pas une politique de sauvegarde hors du serveur.


## Lancer sur Windows avec un double-clic

1. Installer **Node.js 24 LTS** (ou plus récent) depuis https://nodejs.org, avec npm inclus.
2. Télécharger ou cloner le projet complet. Pour un ZIP GitHub, extraire le dossier avant de lancer l’application.
3. Double-cliquer sur **Lancer Hugorganize.cmd** à la racine du dossier.

Le premier lancement installe automatiquement les dépendances (Internet nécessaire). Les lancements suivants réutilisent cette installation, sauf après une modification des dépendances ou un changement de plateforme/version majeure de Node.js. Le lanceur compile l’interface, démarre le serveur et ouvre le navigateur lorsque l’application répond, sur `http://localhost:3000` par défaut. Si une instance de Hugorganize tourne déjà sur ce port, il reconstruit l’interface avant de l’ouvrir afin de reprendre les dernières modifications visuelles. Les mises à jour du serveur nécessitent d’arrêter la fenêtre d’origine avec Ctrl + C puis de relancer. Le lanceur signale si une autre application occupe le port. Le port peut être configuré avec la variable d’environnement `PORT`.

Conserver la fenêtre du lanceur ouverte ; **Ctrl + C** arrête le serveur. Fermer seulement l’onglet du navigateur n’arrête pas l’application. Les données restent dans `.data/workspace.sqlite` (ou `HUGORGANIZE_DATA` si configuré). Un raccourci Windows vers le fichier `.cmd` peut être placé sur le Bureau ; le projet complet doit rester dans son dossier. Ce lanceur utilise une adresse locale même si `.env` contient un `APP_URL` d’hébergement.

Ce fichier de lancement ne contient pas l’application à lui seul et n’est pas un installateur Windows autonome.

## Personnaliser l’affichage

L’icône d’engrenage en haut à droite ouvre **Paramètres de l’application**. Chaque profil peut afficher ou masquer les rubriques du menu gauche, la liste « Mes projets » et la date dans la barre du haut. Les changements sont immédiats et mémorisés dans ce navigateur pour le profil sélectionné. **Réinitialiser l’affichage** remet les réglages par défaut. Les paramètres restent accessibles même si toutes les rubriques sont masquées ; le logo ramène au tableau de bord. Ces réglages personnalisent la navigation et ne modifient pas les droits d’accès aux données.

## Navigation dans un projet

La page projet utilise quatre onglets : **Vue d’ensemble**, **Récapitulatif**, **Tableau des tâches** et **Tableau des relectures**. Cliquer sur chacun des deux tableaux ouvre directement son board. Le récapitulatif dispose de son propre onglet pour un accès direct. Dans Tableau des tâches, le sélecteur d’affichage donne accès au tableau, à la liste et à la mosaïque. Le dernier affichage choisi est conservé au rechargement, par profil dans le navigateur. Les anciennes préférences d’affichage sont reprises.

La recherche et le filtre de statut apparaissent dans Tâches et Relectures. **Ajouter** regroupe la création d’une tâche et, pour les admins lorsqu’elle est disponible, d’une DCR. Les admins retrouvent renommer, couleur, copier, archiver/restaurer et supprimer dans le menu **⋯** à côté du titre. L’archivage reste réservé aux projets terminés et les projets archivés restent consultables sans création de tâches.

## Fiche tâche et échéance projet

La fiche tâche affiche les informations principales, le parcours de relecture et les commentaires. **Organisation et blocages** et **Historique des modifications** ont été retirés de cette vue ; les données et le journal serveur restent conservés. Les commentaires et l’historique des relectures restent repliables. La case **Plusieurs étapes**, dans la création et la modification des tâches, affiche la zone des étapes à la demande ; la décocher ne supprime pas les étapes enregistrées.

Une échéance facultative peut être définie à la création d’un projet ou modifiée par un admin depuis **⋯ → Dates du projet** (hors archives). Elle apparaît sur les cartes projet, sous le titre du projet et dans la fiche de ses tâches. Cette date reste indépendante des échéances des tâches et des relectures. Une date dépassée est mise en évidence pour un projet actif, sans changer automatiquement son statut. Le champ peut être vidé pour retirer l’échéance. Lors d’une copie ou de l’utilisation d’un modèle de projet, elle suit le même décalage que les tâches.


## Catégories, progression et alertes projet

Les admins modifient la catégorie et le délai d’alerte depuis **⋯ → Catégorie et alertes**. Ces paramètres sont également disponibles à la création. Le menu gauche et la page Projets regroupent les projets par catégorie : les catégories contenant le plus de projets affichés viennent en premier, puis leur nom départage les égalités. Les projets sont triés par nom dans chaque catégorie, avec un tri français sans distinction de casse.

La création d’une tâche reprend l’échéance du projet sélectionné ; sans date de projet, elle propose le jour courant. Changer de projet dans le formulaire reprend sa date. Les étapes d’une nouvelle DCR reprennent aussi cette échéance lorsqu’elle existe.

La progression est une estimation à poids égal par tâche : à faire = 0 %, développement = 20 % avec une part liée aux étapes terminées (jusqu’à 60 % avant relectures, ou 90 % sans cycle), relecture = 60 % puis une progression selon les étapes du cycle validées, clôture = 100 %. Le projet affiche la moyenne ; 100 % exige que toutes les tâches soient closes. Le calcul est commun aux cartes et à la vue d’ensemble.

Le délai d’alerte se règle de 0 à 365 jours, avec 3 jours par défaut. Les tâches ouvertes à l’approche de leur échéance deviennent orange, puis rouges après la date. Une échéance de retour de relecture remplace la date d’envoi pour cette alerte lorsqu’elle est renseignée. Les tâches closes ne déclenchent plus d’alerte. La vue d’ensemble rassemble tous les commentaires des tâches du projet, du plus récent au plus ancien, avec un lien vers la tâche concernée.

Les bannières utilisent la palette commune des couleurs de projet (y compris turquoise, bleu, rose, ambre et indigo). La page HTML de production est servie sans mise en cache pour retrouver les nouveaux fichiers compilés après une mise à jour.


## Catalogue des catégories

L’onglet **Catégorie**, réservé aux admins, permet de créer, renommer et supprimer les catégories de projets. Les noms sont uniques sans distinction de casse ni espaces en début/fin, avec 30 caractères maximum. Les catégories sont proposées dans un menu déroulant à la création d’un projet et dans **⋯ → Catégorie et alertes**. Une catégorie peut être préparée sans aucun projet et reste enregistrée dans SQLite et dans les sauvegardes.

Les catégories déjà utilisées (projets, modèles et projets de la corbeille) sont reprises automatiquement au démarrage et après restauration d’une ancienne sauvegarde. Aucun projet n’est renommé ou réaffecté pendant cette reprise.


Renommer une catégorie met à jour son nom dans tous les projets (archives comprises), modèles et projets de la corbeille, dans une seule transaction. Les noms en doublon sont refusés. Supprimer une catégorie inutilisée demande confirmation ; pour une catégorie utilisée, choisir une autre catégorie de remplacement. Ses projets, modèles et éléments de la corbeille sont réaffectés sans être supprimés. Les formulaires vérifient que le nom n’a pas changé entre l’ouverture et la confirmation.


## Sous-menu Paramètres

Le menu gauche regroupe **Équipe**, **Catégorie**, **Données et historique** et **Pilotage** sous **Paramètres**. Le bouton déplie ou replie les liens ; arriver directement sur l’une de ces pages ouvre automatiquement le sous-menu. Les catégories et les données restent réservées aux admins. Les préférences individuelles d’affichage de chaque rubrique sont conservées. Le sous-menu fonctionne également avec le menu réduit et sur mobile. L’engrenage en haut à droite conserve les réglages de personnalisation de l’affichage.


## Réunions quotidiennes

Le menu **Réunions quotidiennes** ouvre un compte rendu par équipe et par date. Chaque membre de l’équipe dispose de sa section, même sans tâche prévue. Le bouton **Ajouter une tâche** permet de noter plusieurs tâches pour une même personne le même jour. Le bouton **Activité et blocage** ouvre les champs facultatifs, repliés par défaut ; un indicateur signale les notes ou blocages déjà renseignés sans les effacer. Les anciens participants restent visibles lorsqu’ils figurent dans un compte rendu. Les admins organisent les activités de toute l’équipe et les notes collectives ; chaque utilisateur peut modifier ses propres activités. Cliquez sur **Enregistrer la réunion** pour conserver les modifications.

Les flèches, le calendrier, le bouton **Aujourd’hui** et la liste **Jours enregistrés** permettent de parcourir les journées. Les noms des participants, des tâches et des projets sont conservés dans le compte rendu pour garder un historique lisible après renommage ou suppression. Ce suivi quotidien ne réassigne pas les tâches et ne change pas leur statut. Une modification concurrente demande de recharger avant de pouvoir enregistrer.

Les réunions sont enregistrées dans SQLite et incluses dans les sauvegardes/restaurations. Une équipe possédant un historique de réunions ne peut pas être supprimée, afin de préserver ces comptes rendus.

Sous les jours enregistrés, **Tâches prioritaires** rappelle les six tâches ouvertes des projets actifs de l’équipe aux échéances les plus proches (échéance de retour de relecture lorsqu’elle existe). Le retard apparaît en rouge et les échéances proches en orange. Ce panneau reflète la situation actuelle, y compris lors de la consultation d’une ancienne réunion ; il ne fait pas partie du compte rendu sauvegardé. Chaque tâche permet d’ouvrir sa fiche.


## Vacances datées et planning annuel des congés

Dans les réunions quotidiennes, **🌴 Vacances** et **De retour** concernent uniquement la date sélectionnée. Cliquez sur **Enregistrer la réunion** pour conserver les absences du jour, même sans tâche ni note. Le compte rendu garde le nom des personnes absentes. Le classement conserve les personnes avec des tâches en premier et les personnes en vacances en bas avec leur palmier. Les tâches ne sont pas supprimées. Les anciennes réunions sans liste d’absences restent consultables ; l’ancien statut global de disponibilité ne permet pas de reconstituer des jours de vacances passés et n’est plus utilisé dans cette vue.

La page **Réunion V1** utilise toute la largeur, sans colonne droite ni champ de décisions. La vue **Projets** présente chaque projet sur une ligne compacte avec sa progression, ses tâches closes, ses relectures et ses retards ; le détail des tâches se déplie à la demande. L’onglet **Congés de l’équipe** donne accès au planning annuel sans encombrer la vue des projets. Les projets sont regroupés par catégorie, selon le même ordre que la page Projets : nombre de projets décroissant puis nom. Le calendrier ramène toute date au lundi de sa semaine ; les flèches et le menu **Semaines enregistrées**, en haut, donnent accès à l’historique. **Enregistrer le résumé** conserve l’état actuel des projets pour cette semaine ; enregistrer de nouveau remplace ce résumé. Les anciennes notes sont conservées dans les données sans être affichées ou effacées par cette nouvelle interface. Les utilisateurs simples consultent les résumés ; leur enregistrement reste réservé aux admins.

**Congés dans l’année** permet de choisir une année et de poser des périodes avec une personne, un début et une fin incluse. Les tuiles des mois filtrent les congés ; les périodes qui traversent un changement d’année figurent dans les deux années. Les congés peuvent être modifiés ou supprimés. Les dates invalides, les chevauchements pour une même personne dans l’équipe et les modifications concurrentes sont refusés. Un admin gère les congés de l’équipe, un utilisateur uniquement les siens. Il s’agit d’un planning déclaratif, sans circuit de validation.

Pour une nouvelle réunion quotidienne, les congés prévus à cette date sont proposés automatiquement. Enregistrer la réunion conserve cette liste pour ce jour ; modifier ou supprimer ensuite un congé du planning ne réécrit pas les absences déjà enregistrées. La section repliable **Vacances enregistrées dans les réunions** permet de retrouver ces jours par personne dans l’année, séparément des périodes prévues. Le planning reste actuel lorsqu’on consulte une ancienne réunion V1 ; il possède son propre sélecteur d’année.

Les résumés hebdomadaires, les vacances de chaque réunion et les périodes de congés sont conservés dans SQLite et dans les sauvegardes/restaurations. Une équipe ayant des réunions ou des congés ne peut pas être supprimée. Les retards du résumé V1 sont évalués à la date d’enregistrement, selon la date locale du serveur.


## Couleurs des catégories dans les réunions

Dans **Paramètres → Catégorie**, un admin peut choisir une couleur à la création ou avec le bouton **Couleur** d’une catégorie existante. Six teintes discrètes et un sélecteur libre sont proposés ; **Enregistrer la couleur** applique le choix aux pastilles, libellés et fines bordures de **Réunion V1** et **Réunions quotidiennes**. Le style sobre des autres pages et les couleurs propres aux projets restent indépendants.

La couleur est partagée avec toute l’équipe, conservée après renommage et incluse dans les sauvegardes/restaurations. Les catégories anciennes sans couleur explicite gardent leur teinte automatique jusqu’à leur personnalisation. Un formulaire ouvert avant une modification concurrente demande de rouvrir le choix de couleur.


## Décalage de planning d’un projet

Le bouton **Décalage planning**, à côté des actions du projet, est réservé aux admins pour les projets non archivés. Le formulaire propose un décalage positif ou négatif de 1 à 365 jours **calendaires**, avec un motif obligatoire et un aperçu de toutes les dates avant/après. Une nouvelle échéance peut aussi être saisie pour calculer le nombre de jours lorsque le projet possède déjà une date.

Le périmètre est au choix : échéance du projet, tâches et étapes datées non terminées, relectures non terminées. Les tâches closes, les étapes validées et les relectures antérieures à la position actuelle conservent leurs dates. Les relectures concernées doivent appartenir au cycle de la tâche et posséder une échéance. Aucun statut ni responsable n’est changé. L’opération est atomique : une date invalide ou une modification concurrente du planning ou des tâches empêche tout enregistrement ; **Recharger l’aperçu** reprend les données actuelles avant une nouvelle confirmation.

La vue d’ensemble conserve ses quatre compteurs **Tâches**, **En relecture**, **Closes**, **En retard**, le bouton **Ajouter**, l’avancement et l’équipe. Le tableau **Prochaines échéances** affiche les tâches ouvertes avec le responsable, le statut et l’échéance effective (retour de relecture lorsqu’il est défini). Les retards restent rouges et les échéances proches orange.

Après **Commentaires du projet**, **Historique des décalages** conserve la date, l’auteur, le motif, le périmètre et chaque ancienne/nouvelle échéance. Le résumé en haut de la vue d’ensemble donne accès à cet historique et affiche le cumul des décalages appliqués à l’échéance du projet. Les utilisateurs de l’équipe peuvent le consulter. Les modifications directes d’une échéance via les autres formulaires restent dans le journal général ; cet historique dédié concerne les opérations effectuées avec **Décalage planning**.

L’historique est conservé dans SQLite, les sauvegardes/restaurations et la corbeille du projet. Une copie ou un nouveau projet créé depuis un modèle repart sans l’historique de décalage de sa source.


## Équipes dans la vue d’ensemble du projet

La vue d’ensemble affiche **Équipes et participants** : toutes les équipes disponibles pour le profil sont présentées, y compris celles sans personne assignée au projet. Les personnes assignées aux tâches sont regroupées par équipe avec leur nombre de tâches ouvertes ; une personne appartenant à plusieurs équipes apparaît dans chacune. Les participants sans équipe disposent d’un groupe distinct. Le sélecteur d’affectation du projet a été retiré de cette vue. Cet affichage ne modifie ni l’équipe de rattachement enregistrée ni les droits d’accès et d’assignation.


## Planning multi-projets du tableau de bord

Tout en bas du tableau de bord, **Planning des projets en cours** présente tous les projets actifs accessibles au profil, sans limite aux trois premières cartes. Les projets terminés et archivés sont exclus. Chaque ligne reprend la couleur du projet, sa catégorie et les personnes assignées. Un clic sur le nom, la barre ou le repère d’échéance ouvre le projet.

Lorsque le projet possède une date de début et une échéance, la barre représente cette **période du projet**. Une date manquante est estimée à partir des échéances des tâches, étapes et relectures ; le libellé **Début à renseigner** ou **Fin à renseigner** indique les dates encore manquantes. Un losange repère l’échéance propre au projet ; il devient rouge si cette date est dépassée. Un projet ayant une seule date exploitable est représenté par un jalon court ; sans date, il reste visible avec **Dates à renseigner**.

L’échelle automatique choisit les mois, trimestres ou années selon la plage couverte. Le sélecteur permet de changer de niveau de détail. Les noms restent visibles lors du défilement horizontal et une ligne orange indique aujourd’hui lorsque cette date se trouve dans la période affichée. Les modifications d’échéances, y compris les décalages de planning, sont reprises lors du rafraîchissement des données.


## Date de début du projet

Un admin peut définir une **Date de début du projet** facultative à la création, puis modifier ou retirer le début et la fin depuis **⋯ → Dates du projet** (hors archives). Le début apparaît dans l’en-tête du projet et sert de point de départ à sa barre sur le planning du tableau de bord. Lorsqu’une fin est également définie, elle doit être postérieure ou égale au début. Les dates des tâches restent indépendantes et ne sont pas modifiées par ce formulaire.

Ces dates sont conservées dans SQLite et dans les sauvegardes. Une copie ou un modèle de projet possédant un début est recalé sur ce début : la date de départ choisie devient le début du nouveau projet et les autres dates gardent leur décalage en jours. Les anciennes copies sans début explicite gardent leur recalage sur la première échéance. Le décalage de planning existant agit sur l’échéance du projet sélectionnée ; il conserve le début et refuse de placer la fin avant ce début.
