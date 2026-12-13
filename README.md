# Bibi

PWA ultra simple de suivi d'allaitement :

- **Page Tétée** : deux boutons, sein gauche / sein droit. Un appui note la tétée à l'heure actuelle (annulable quelques secondes). En dessous, le sein à proposer la prochaine fois.
- **Bibi** : bouton au-dessus des seins pour noter un biberon, maintenant ou passé, avec la quantité en ml (facultatif). Il compte comme un repas pour le rappel.
- **Tétée oubliée** : bouton « Ajouter une tétée oubliée » pour choisir le sein et l'heure (raccourcis « il y a 15 min … 3 h »).
- **Rappel** : notification si aucune tétée depuis un délai réglable, différent le jour (3 h par défaut) et la nuit (5 h par défaut, nuit de 22 h à 9 h, plage réglable), via « Modifier ».
- **Page Semaine** (glisser le doigt ou flèches ‹ › pour changer de semaine) : nombre de tétées par jour sur 7 jours, puis la répartition par sein.
- **Page Historique** : chaque journée (aujourd'hui, hier, jours précédents) avec une frise 0 h → 24 h et la liste des heures, l'écart avec le repas précédent, et la suppression d'une saisie.
- **Page Croissance** : poids et taille saisis à la date du jour ou passée, courbe depuis la naissance sur une semaine, un mois ou un an, avec la bande 3e–97e percentile et la médiane (standards OMS 0–2 ans, fichier `growth.js`).

Fichiers statiques sans dépendance (`index.html`, `app.js`, `styles.css`, `sw.js`). Données stockées sur l'appareil (localStorage), fonctionne hors ligne.

En ligne : https://labarthejulien1-bit.github.io/Bibi/

## Mises à jour

L'app vérifie s'il existe une nouvelle version à l'ouverture, au retour dans l'app et toutes les 30 min, puis se recharge seule (après une saisie en cours) et affiche « Bibi a été mise à jour ». Penser à changer le nom du cache dans `sw.js` à chaque publication.
