# MediTrack

Application mobile React Native (Expo) de suivi médical personnel : gestion des traitements et des prises de médicaments, rappels locaux, rendez-vous médicaux et ordonnances photographiées. Toutes les données restent stockées localement sur l'appareil (SQLite + fichiers), aucune connexion réseau n'est nécessaire.

## Fonctionnalités

- **Aujourd'hui** : prises du jour avec validation en un geste, signalement des prises manquées, progression de la journée et prochains rendez-vous.
- **Traitements** : ajout, modification, archivage/réactivation et suppression de traitements avec plusieurs horaires de prise par jour. Un rappel local quotidien est programmé pour chaque horaire.
- **Historique** : journal des prises effectuées et manquées, groupé par jour, avec statistiques et filtres. Les prises passées non renseignées sont automatiquement marquées comme manquées.
- **Rendez-vous** : planification des consultations avec médecin, spécialité, lieu, notes et rappel configurable (15 min, 30 min, 1 h, 1 jour avant).
- **Ordonnances** : galerie locale d'images d'ordonnances prises avec l'appareil photo ou choisies dans la galerie, avec titre, prescripteur, date et notes.

## Architecture

```
MediTrack/
├── App.tsx                     # Point d'entrée (initialisation DB + Notifications + Navigation)
├── app.json                    # Config Expo (permissions caméra, notifications)
├── package.json
├── README.md
└── src/
    ├── constants/
    │   └── theme.ts                      # Palette de couleurs, espacements, typographie
    ├── types/
    │   └── modeles.ts                    # Interfaces TypeScript (Treatment, IntakeLog, Appointment, Prescription)
    ├── database/
    │   ├── baseDeDonnees.ts              # Connexion SQLite et création des tables
    │   ├── traitementRepo.ts             # CRUD traitements & horaires
    │   ├── priseRepo.ts                  # Enregistrement des prises & historique
    │   ├── rendezVousRepo.ts             # CRUD rendez-vous médicaux
    │   └── ordonnanceRepo.ts             # CRUD ordonnances
    ├── services/
    │   ├── serviceNotification.ts        # Programmation/annulation des notifications locales
    │   └── serviceFichier.ts             # Sauvegarde/suppression des images d'ordonnances en local
    ├── navigation/
    │   └── NavigateurApp.tsx             # Barre d'onglets + écrans modaux/détails
    ├── components/
    │   ├── common/                       # Boutons, cartes, champs de formulaire réutilisables
    │   ├── CarteTraitement.tsx
    │   ├── CartePriseTraitement.tsx
    │   └── CarteRendezVous.tsx
    ├── screens/
    │   ├── EcranAujourdhui.tsx           # Vue du jour : prises à faire + prochains RDV
    │   ├── EcranTraitements.tsx          # Liste et gestion des traitements
    │   ├── EcranFormulaireTraitement.tsx # Ajout / modification d'un traitement
    │   ├── EcranHistorique.tsx           # Historique des prises effectuées/manquées
    │   ├── EcranRendezVous.tsx           # Liste et gestion des consultations
    │   └── EcranOrdonnances.tsx          # Galerie locale des ordonnances
    └── utils/
        └── utilitairesDate.ts            # Formatage des heures et dates en français
```

## Prérequis

- Node.js (LTS) et npm
- Expo Go sur un appareil iOS/Android, ou un development build (`npx expo run:ios` / `npx expo run:android`)
- Pour tester la caméra et les notifications de manière fiable : un appareil physique

## Installation

```bash
npm install
npx expo start
```

Puis scanner le QR code avec Expo Go, ou lancer :

```bash
npm run android
npm run ios
```

## Vérifications

```bash
npm run typecheck   # npx tsc --noEmit
npm run lint        # npx expo lint
```

## Stockage local

- Base SQLite `meditrack.db` (schéma versionné via `PRAGMA user_version`) contenant les tables `treatments`, `treatment_times`, `intake_logs`, `appointments` et `prescriptions`.
- Images d'ordonnances copiées dans le dossier documents de l'application (`prescriptions/`) via `expo-file-system`.

## Notes techniques

- **Notifications** : programmées localement avec `expo-notifications` (rappels quotidiens `DAILY` pour les traitements, rappels ponctuels `DATE` pour les rendez-vous). La permission est demandée au démarrage et lors de la première programmation. Sur Android, un canal `medications` est créé et la permission `SCHEDULE_EXACT_ALARM` est déclarée dans `app.json`.
- **Caméra / galerie** : `expo-image-picker` avec messages de permission en français configurés dans `app.json`.
- **Web** : l'application est pensée mobile-first. `expo-sqlite` et `expo-file-system` nécessitent une configuration supplémentaire pour le web ; les notifications locales ne sont pas disponibles sur cette plateforme.
