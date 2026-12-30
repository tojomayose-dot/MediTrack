# Historique des modifications — MediTrack

## 1.0.0 — Livraison intermédiaire (30 décembre 2026)

Version source destinée au binôme, interface originale conservée.

### Corrections fonctionnelles
- Planification des rappels selon la période de traitement et préparation de la réconciliation au démarrage.
- Migration SQLite V2, suppression logique des traitements, conservation du nom et du dosage des prises enregistrées.
- Ajustement de la génération des prises manquées pour limiter les incohérences rétroactives.
- Validation centralisée des formulaires et contrôles dans les repositories.
- Renforcement de la protection contre les soumissions multiples, gestion des confirmations web et de la persistance des images.
- Séparation des erreurs de programmation des rappels et des erreurs d'enregistrement métier.

### Vérifications
- TypeScript et ESLint : aucune erreur signalée.
- Expo Doctor : 20/20.
- Export web : réussi.
- Recette fonctionnelle web : confirmée par le développeur.

### Limites et travaux reportés
- Validation Android/iOS des notifications ; erreur de création du canal Android dans Expo Go.
- Renouvellement au premier plan, capacité et détection des échecs partiels des notifications.
- Trois alertes npm modérées ; aucune rétrogradation forcée d'Expo.
- Tests natifs et validation de sécurité complète non réalisés.

### Références Git
- `b057969` : feat: fiabiliser les traitements, l'historique et la validation des formulaires
- `f2738cd` : chore: initialiser la version de référence de MediTrack

La refonte Medical Mint a été abandonnée ; aucun changement graphique n'est inclus.
