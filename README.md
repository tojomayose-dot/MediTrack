# MediTrack

Application académique de suivi médical personnel, réalisée en binôme avec React Native, Expo et TypeScript. Les données sont conservées localement, sans serveur distant ni compte utilisateur. Cette version intermédiaire conserve l'interface graphique originale.

## Fonctionnalités

- Aujourd'hui : prises prévues, validation des prises, signalement des prises manquées, progression et prochains rendez-vous.
- Traitements : création, modification, horaires multiples, archivage, réactivation et suppression logique.
- Historique : prises effectuées et manquées, filtres et statistiques d'observance. Les prises enregistrées conservent leur nom et dosage historiques après modification ou suppression du traitement.
- Rendez-vous : création, modification, suppression, consultation des rendez-vous passés et à venir, choix d'un délai de rappel.
- Ordonnances : import de photos, appareil photo ou galerie selon la plateforme, titre, prescripteur, date et notes.
- Rappels locaux : planification tenant compte des dates de traitement et synchronisation au démarrage sur les plateformes natives (validation native reportée).

## Environnement

Versions utilisées pour les vérifications : Node.js 24.13.0, npm 11.6.2, Ubuntu 24.04.
Dépendances déclarées : Expo ~58.1.5, React Native 0.88.2, React 19.3.0, TypeScript ~6.0.3, React Navigation 7, expo-sqlite, expo-notifications, expo-image-picker et expo-file-system.

## Installation et lancement

Extraire l'archive et ouvrir un terminal dans le dossier `MediTrack` contenant `package.json`.

```bash
npm ci
npm run web
```

Ouvrir l'adresse locale affichée par Expo. Le port peut varier. Une connexion Internet est normalement nécessaire pour installer les dépendances, mais aucune API distante n'est utilisée pour la gestion des données médicales.

Pour essayer l'application sur smartphone :

```bash
npm start
```

Scanner le QR code avec une version compatible d'Expo Go, sur le même réseau que l'ordinateur. Pour les notifications et les fonctionnalités natives, des tests sur appareil physique et éventuellement un development build seront nécessaires. Ne pas considérer ce ZIP comme un APK installable.

## Vérifications

```bash
npm run typecheck
npm run lint
npx expo-doctor
npx expo export --platform web --output-dir /tmp/meditrack-web-validation
npm audit
```

Résultats observés avant livraison : TypeScript et ESLint sans erreur, Expo Doctor 20/20, export web réussi. Les essais fonctionnels web ont été confirmés par le développeur. Ces vérifications ne constituent pas une validation complète Android/iOS ni une suite exhaustive de tests automatisés.

Pour vérifier la version exportée, utiliser un serveur HTTP adapté à Expo SQLite Web (notamment les en-têtes d'isolation COOP/COEP nécessaires à son fonctionnement). Le lancement avec `npm run web` est recommandé pour cette livraison.

## Architecture

```text
MediTrack/
├── App.tsx                 # Initialisation SQLite, notifications et navigation
├── app.json                # Configuration Expo et permissions
├── metro.config.js         # Configuration Metro
├── package.json
├── package-lock.json
├── LICENSE
├── README.md
├── CHANGELOG.md
├── assets/
└── src/
    ├── components/         # Cartes et composants UI partagés
    ├── constants/          # Thème original
    ├── database/           # SQLite, repositories et historiquePrises.ts
    ├── navigation/         # Navigation par onglets et écrans
    ├── screens/            # Aujourd'hui, traitements, historique, RDV, ordonnances
    ├── services/           # Fichiers, notifications et synchronisation des rappels
    ├── types/              # Modèles TypeScript
    └── utils/              # Dates, planificationRappels.ts, validationFormulaires.ts
```

## Stockage et historique

La base `meditrack.db` contient les tables `treatments`, `treatment_times`, `intake_logs`, `appointments` et `prescriptions`. La migration du schéma V1 vers V2 est effectuée au démarrage. Elle préserve les prises existantes, ajoute les informations historiques et permet la suppression logique des traitements.

Les anciennes informations déjà écrasées avant migration ne peuvent pas être reconstituées. Le suivi automatique des prises manquées utilise une borne historique afin de ne pas recréer artificiellement des prises avec des horaires modifiés. Les images sont conservées localement selon la plateforme ; la limite d'import est de 10 Mo par image.

Les données restent propres à l'installation ou au navigateur. Changer de navigateur, d'origine web ou passer d'Expo Go à une application native indépendante ne transfère pas automatiquement les données. Ne pas effacer le stockage si les données doivent être conservées.

## Recette rapide avec des données fictives

1. Créer un traitement avec un horaire du jour, puis marquer une prise comme effectuée.
2. Modifier son nom, dosage et horaire ; vérifier que l'ancienne prise conserve ses informations.
3. Archiver, réactiver et supprimer le traitement ; vérifier que l'historique reste disponible.
4. Tester les dates invalides, horaires en double et champs obligatoires.
5. Créer, modifier et supprimer un rendez-vous.
6. Importer une image fictive d'ordonnance, enregistrer puis recharger la page pour vérifier sa persistance.
7. Vérifier les filtres de l'historique et la navigation.

## Limitations connues

- Notifications : indisponibles sur le web. Lors de l'essai Android avec Expo Go, la création du canal `medications` a échoué avec une exception native `NullPointerException`. La livraison ne garantit donc pas l'envoi des rappels Android/iOS.
- Les traitements temporaires ou débutant dans le futur utilisent un horizon de planification de 30 jours. Le renouvellement au démarrage est prévu ; la synchronisation au premier plan, les limites de capacité et les échecs partiels restent à traiter. Ne pas dépendre de MediTrack comme unique moyen de rappel médical.
- `npm audit` a signalé trois vulnérabilités modérées liées à `minimatch`, via `@expo/fingerprint` et Expo. La correction forcée proposée rétrograde Expo vers 52.0.49 : ne pas lancer `npm audit fix --force` sans étude de compatibilité. Réévaluer lors d'une future mise à jour.
- Les tests sur appareil physique (caméra, permissions, notifications, fonctionnement hors connexion) et la validation de sécurité complète restent à effectuer.
- Stockage local sans synchronisation distante, sauvegarde centralisée ou mécanisme de chiffrement applicatif attesté. Utiliser des données fictives pour les démonstrations ; cette version académique n'est pas destinée à un usage clinique réel.

## Livraison

Le ZIP source est destiné au développement en binôme. Il ne contient ni dépendances installées, ni historique Git, ni données personnelles. Installer les dépendances avec `npm ci`. Consulter `CHANGELOG.md` pour les corrections et `LICENSE` pour les conditions de licence existantes.
