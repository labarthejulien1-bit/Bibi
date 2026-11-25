# Bibi

PWA de suivi d'allaitement : tétées chronométrées (gauche/droite), rappel intelligent de la prochaine tétée selon l'âge et le rythme de bébé, couches, sommeil, biberons, tire-lait, poids, température, médicaments et hydratation de maman.

- Aucune dépendance, aucun build : fichiers statiques (`index.html`, `app.js`, `styles.css`, `sw.js`).
- Données stockées uniquement sur l'appareil (localStorage), export/import JSON et CSV.
- Fonctionne hors ligne une fois chargée.

## Lancer en local

    python3 -m http.server 8000

## Installer sur le téléphone

Publier le dossier en HTTPS (par ex. GitHub Pages : Settings → Pages → déployer la branche), ouvrir l'adresse sur le téléphone puis « Ajouter à l'écran d'accueil ».
