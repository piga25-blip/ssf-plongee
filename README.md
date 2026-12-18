# SSF Plongée

Programme séparé de l'Application SSF, pour le gestionnaire plongée : préparation et contrôle des plongeurs,
des gaz et des charges, d'après les imprimés SSF 079, 086, 087, 088, 090 et 092.
L'Application SSF n'est pas modifiée : SSF Plongée s'y connectera comme un poste (lot 5).

Plan validé par l'utilisateur et le TRSP (feu vert le 18/12/2026) : https://claude.ai/artifact/KZLZdvbbZC1fUXMkamNDGS
Choix du 18/12/2026 : PC portable d'abord (consultation sur tablette plus tard, d'où le serveur intégré) ;
fichier permanent des plongeurs gardé d'un secours à l'autre.

## Lots

| Lot | Contenu | État |
|-----|---------|------|
| 1 | Programme, dossier du secours, fichier des plongeurs, plongeurs et porteurs, main courante plongée (PLG-001…), sauvegardes, export et import | fait |
| 2 | Bouteilles et gaz (SSF 090) : registre des blocs, analyses, fiche de fabrication avec calcul d'aide, bloc utilisable seulement s'il est prêt | fait |
| 3 | Charges (SSF 086) : n°, description, destination, action, entrée, sur objectif, sortie ; blocs prêts seulement, bloqués jusqu'à la sortie | fait |
| 4 | Équipes (SSF 087) : composition, chef d'équipe, bouteilles et kits, contrôle du matériel, entrée, sortie estimée et alerte de retard, sortie (intervalle de surface) | fait |
| 5 | Liaison avec le PC (lignes [Plongée], fichier PLG) | à faire |
| 6 | Matériel commun (SSF 088), caissons (SSF 079) | à faire |
| 7 | Essais avec l'Application SSF, installateur, mise à jour, notice, films | à faire |

## Organisation

- `main.js` : démarre le serveur intégré et ouvre la fenêtre.
- `serveur/actions.js` : règles d'un secours (toute modification est une action) ; même code pour le serveur et les essais.
- `serveur/stockage.js` : fichiers (`fichier-plongeurs.json`, un dossier par secours avec journal et sauvegardes).
- `serveur/serveur.js` : écrans et interface `/api/…` ; n'écoute que ce poste pour l'instant.
- `src/*.jsx` : écrans (React 17), construits dans `app/js/app.js` par `npm run construire` (fait aussi par `npm start` et `npm test`).

Données : `%APPDATA%\SSF Plongée\donnees` (variable `SSF_PLONGEE_DONNEES` pour les essais).
Les données médicales (certificat, personne à prévenir) restent sur ce poste et ne seront jamais envoyées au PC.
Aucun calcul de décompression.

## Commandes

- `npm start` : lancer le programme.
- `npm test` : essais (règles, stockage, serveur, puis le vrai programme piloté à l'écran ; captures dans `tests/sortie/`).
- `npm run build` : installateur Windows (publication et mise à jour automatique : lot 7).
