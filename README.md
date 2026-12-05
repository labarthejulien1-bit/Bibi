# Bibi

PWA ultra simple de suivi d'allaitement :

- **Page Tétée** : deux boutons, sein gauche / sein droit. Un appui note la tétée à l'heure actuelle (annulable quelques secondes). En dessous, le sein à proposer la prochaine fois.
- **Tétée oubliée** : bouton « Ajouter une tétée oubliée » pour choisir le sein et l'heure (raccourcis « il y a 15 min … 3 h »).
- **Rappel** : notification si aucune tétée depuis 5 h (délai réglable, ou désactivé), via le bouton « Modifier » sous les boutons.
- **Page Semaine** : nombre de tétées par jour sur 7 jours, puis la répartition par sein.

Fichiers statiques sans dépendance (`index.html`, `app.js`, `styles.css`, `sw.js`). Données stockées sur l'appareil (localStorage), fonctionne hors ligne.

En ligne : https://labarthejulien1-bit.github.io/Bibi/
