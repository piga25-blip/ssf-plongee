# SSF Plongée

Programme séparé de l'Application SSF, pour le gestionnaire plongée : préparation et contrôle des plongeurs,
des gaz et des charges, d'après les imprimés SSF 079, 086, 087, 088, 090 et 092.
SSF Plongée se connecte à l'Application SSF du PC comme un poste du réseau (adresse + code de session) : voir « Liaison avec le PC » ci-dessous. Côté Application SSF, il faut la catégorie « 🤿 Plongée » et le refus des lignes déjà reçues (version 14.3.1).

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
| 5 | Liaison avec le PC (lignes Plongée, équipes du PC) | fait |
| 6 | Matériel commun (SSF 088), caissons (SSF 079) | fait |
| 7 | Essais avec l'Application SSF, installateur, mise à jour (1.0.0 publiée), notice, films de formation P1 à P5 | fait |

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
- `npm run build` : installateur Windows (`dist/SSF-Plongee-Setup-<version>.exe`).
- `node outils/notice.js` : notice Word (`docs/Notice_SSF_Plongee_<version>.docx`) avec les captures de `tests/sortie/` (lancer `npm test` avant) ; PDF et sommaire par Word.
- Films de formation (`tests/film/`, liste dans `liste.js`) : `node tests/film/tourner.js [id ...]`, puis `node tests/film/monter.js`, puis `node tests/film/voix.js neurale` (voix Denise, Internet, `python -m pip install edge-tts truststore`). Résultat dans `tests/sortie/films/films-voix/`, à recopier dans `Films/` (hors du dépôt). Mise au point sans pauses : `FILM_RAPIDE=1 node tests/film/<id>.js`. P4 lance aussi l'Application SSF du dossier voisin `..\SSF`, sur un exercice des deux côtés.

## Publier une version

1. Numéro dans `package.json` (1.0.1 correctif, 1.1.0 nouveautés), `npm test`, commit et push.
2. Essai de la version Mac, sans rien publier : `gh workflow run version-mac.yml --repo piga25-blip/ssf-plongee` (après le push).
3. PowerShell : `$env:NODE_TLS_REJECT_UNAUTHORIZED="0"; npm run build`.
4. `gh release create v<version> dist/SSF-Plongee-Setup-<version>.exe dist/SSF-Plongee-Setup-<version>.exe.blockmap dist/latest.yml --repo piga25-blip/ssf-plongee` (dépôt public, sans licence). Les postes installés se mettent à jour au démarrage suivant (bandeau « Installer et redémarrer »).
5. La version Mac se fabrique et se joint toute seule à la version publiée (GitHub Actions, `version-mac.yml`, environ 10 minutes) : vérifier que `latest-mac.yml` et `SSF-Plongee-Installation-Mac.zip` y sont.

## Version Mac

- Même principe que l'Application SSF : `.dmg` puce Apple (`arm64`) et Intel (`x64`), non signés par Apple, et un petit programme d'installation (`installateur-mac/`) qui choisit le bon et lève le blocage de macOS.
- `outils/signer-mac.js` pose une signature locale : sans elle, une puce Apple annonce un programme « endommagé ».
- Fichier « SSF Plongee.app », sans accent (`-c.productName` dans `version-mac.yml`) : avec l'accent, Electron plante au démarrage sur Mac.
- Mise à jour : un programme non signé par Apple ne peut pas se remplacer lui-même. Le bandeau annonce la nouvelle version (statut `manuelle`) ; l'utilisateur relance « Installer SSF Plongée ».
- GitHub Actions passe les essais sur un vrai Mac (puce Apple), installe le programme et l'ouvre avant de joindre les fichiers. La version Intel est ouverte par Rosetta s'il est présent. Si aucun Mac à puce Apple n'est libre (« job was not acquired »), relancer à la main : `gh workflow run version-mac.yml -f machine=macos-15-intel -f tag=v<version>`. Ne sont pas essayés là : un vrai Mac Intel, la liaison avec le PC et les fenêtres de macOS au premier lancement.

## Liaison avec le PC (lot 5)

- Bouton « 📡 PC » en haut d'un secours : adresse du PC (affichée dans « 🌐 Mode réseau » de l'Application SSF, ex. 192.168.1.20:8080) et code de session à 6 chiffres. Au PC, le poste « SSF Plongée » doit être en **Saisie**.
- Partent automatiquement, une à une et dans l'ordre : les lignes Équipes, Gaz, Charges et Incident. Au PC : catégorie « 🤿 Plongée », secrétaire « SSF Plongée », texte « PLG-007 (16:06) · … », Incident = message important, ni équipe ni point phone (rien dans la progression des équipes).
- Identifiant fixe `plongee-<secours>-<PLG-nnn>` : une ligne reçue deux fois n'est gardée qu'une fois ; une correction corrige la ligne reçue (MC/MODIFIER, ancien texte gardé).
- Hors de portée : les lignes attendent (« n lignes en attente ») et partent au retour du PC.
- Exercice ou secours réel : le type du dossier du PC (`missionInfo.typeSecours`, « exercice » ou non, suivi aussi par `SECOURS/DEFINIR_INFOS`) doit être celui du secours de SSF Plongée (`secours.exercice`). Sinon rien ne part (`discordance` dans l'état de la liaison) : badge 📡 et bandeau rouge ; les lignes attendent.
- Les équipes du PC sont reçues : le n° d'équipe PL de la fiche 087 se choisit dans leur liste.
- Les sauveteurs **sur site** au PC (arrivés et pas repartis) sont reçus avec leurs spécialités : onglet « 📡 Arrivés au PC » de la fenêtre « Ajouter un plongeur ou un porteur », case « Plongeurs seulement » (spécialité « Plongeur », venue de la base nationale), plusieurs personnes cochées d'un coup. Une personne déjà au fichier des plongeurs (même nom et prénom) y est reprise avec sa fiche ; l'identifiant du PC est gardé (idPC) pour ne pas l'inscrire deux fois.
- Code : `serveur/liaison.js` (réglages dans `liaison.json` du dossier des données), écran `src/Liaison.jsx`.
- Essais : `tests/verif-liaison.js` et `tests/verif-liaison-ecran.js` font tourner le vrai serveur de l'Application SSF (dossier voisin `..\SSF`, ou `SSF_APPLI`).
- Essai à la main sur un seul ordinateur : `Essai liaison - Application SSF.cmd` lance l'Application SSF du dossier E:\Projets\SSF avec ses propres données (`essai-pc`), à côté de la version installée.

## Check-liste de départ (19/12/2026)

- Sur la carte d'une équipe préparée : points vérifiés par l'application (équipe : un plongeur au moins, un chef et un seul, objectif ; chaque plongeur : bouteille ou kit, blocs analysés et validés, contrôle du matériel), rayés une fois faits, et feu 🟠 / 🟢 « Équipe prête pour le départ ». Le feu est une aide : il ne bloque rien de plus que les règles de départ existantes.
- « À regarder », sans effet sur le feu : temps estimé supérieur à l'autonomie (seulement s'ils sont connus), sortie de l'eau récente.
- Fenêtre facultative « ☑ Points à cocher » (briefing, communications, consignes au PC, porteurs ; équipement personnel, apte ce jour), action `equipe-verifier`, gardée dans `verifs` de l'équipe, sans ligne de main courante.
- Le certificat médical n'est plus rappelé au départ : il est vu à l'inscription, le TRSP valide le plongeur.

## Parcours siphon par siphon (19/12/2026)

- La carte de l'équipe montre le parcours (Départ ═ S1 ═ exondé ═ S2 …), la position de l'équipe et seulement les boutons possibles :
  - préparée : « 🤿 Plonge le S1 (aller) » (début de plongée) ;
  - dans le Sk à l'aller : « ⛰ Sort de l'eau après le Sk », et « 🏁 Ressort au départ (fin de plongée) » pour le S1 ou « ↩ Ressort avant le Sk (demi-tour) » ;
  - dans l'exondé après le Sk : « 🤿 Replonge le Sk (retour) », « 🤿 Plonge le Sk+1 (aller) » ;
  - dans le Sk au retour : « ⛰ Ressort entre le Sk-1 et le Sk », ou « 🏁 Ressort au départ (fin de plongée) » pour le S1.
- Chaque plongée a sa fin estimée (alerte « en retard ») ; chaque sortie dans l'exondé démarre l'intervalle de surface et peut fixer l'heure limite du premier appel (alerte « sans nouvelles »).
- Les siphons s'appellent S1, S2…, avec un nom facultatif retenu pour tout le secours (`siphons`).
- Liaison : le dernier appel de chaque équipe depuis un point phone, noté au PC, s'affiche sur la carte et éteint « sans nouvelles ».
- Sans liaison (ou nouvelles venues autrement) : « 📞 Nouvelles reçues » dans l'exondé (heure, texte, prochain appel attendu facultatif ; action `equipe-nouvelles`, ligne Équipes) éteint l'alerte ; elle reprend si le prochain appel n'arrive pas à temps.
- « ↶ » annule la dernière étape. Chaque étape écrit sa ligne Équipes, envoyée au PC.

## Onglets en trois parties (19/12/2026)

- Les onglets du secours sont regroupés (`GROUPES_ONGLETS` de `src/Secours.jsx`), chaque partie de sa couleur : **Contrôle** (orange : Plongeurs et porteurs, Bouteilles et gaz, Matériel), **Opérationnel** (bleu-vert : Équipes plongée, Charges), **Informations** (violet : Main courante, Caissons).
- « Main courante plongée » devient « Main courante ».
- Un secours avec une équipe en plongée ou dans l'exondé s'ouvre sur les équipes ; sinon sur les plongeurs et porteurs.

## Opérationnel ou exercice, suppressions, points de check-liste ajoutés (19/12/2026)

- Au lancement, choix **Opérationnel** (secours réels) ou **Exercice** (`sessionStorage` `ssf_plongee_mode`, redemandé à chaque lancement). L'accueil ne montre que les secours du mode choisi, bandeau du mode et bouton « Changer ». `secours.exercice` (absent = réel) ; un exercice est marqué « 🎓 EXERCICE » (page, impression, ligne d'ouverture de la main courante).
- Suppression d'un secours (`DELETE /api/secours/:id`) : exercice après une confirmation ; secours réel après une mise en garde puis le nom de la cavité tapé (vérifié aussi par le serveur, sans accents ni casse). Refusée pour le secours relié au PC. Le dossier part dans `corbeille/<id>-<date>` des données.
- Fichier des plongeurs : 🗑 par ligne ; « Vider le fichier » après confirmation puis SUPPRIMER tapé (`DELETE /api/plongeurs`), copie `fichier-plongeurs-vide-le-<date>.json` gardée.
- Check-liste : « + Ajouter un point » (fenêtre Points à cocher), pour l'équipe ou chaque plongeur, « compte pour le feu vert » facultatif (coché alors directement dans la liste). Gardé dans `pointsAjoutes` du secours (actions `point-ajouter`, `point-retirer`, clés `A1` / `P2:A1` dans `verifs`) ; « garder pour les prochains secours » l'écrit dans `points-type.json` du poste, repris à la création d'un secours.

## Temps des plongeurs et profondeurs (19/12/2026)

- Onglet « ⏱ Temps des plongeurs » (partie Opérationnel, `src/Temps.jsx`) : par plongeur, plongées, temps dans l'eau (durée lue si notée, sinon entre les étapes), temps dans l'exondé, profondeur max, dernière sortie ; frise de la journée (eau / exondé / surface) ; détail par plongée. Calculé à partir des étapes des équipes, rien n'est stocké en plus. Aucun calcul de décompression.
- Profondeur max connue de chaque siphon (`profondeurs` du secours) : saisie en plongeant le siphon (`profondeurSiphon` des actions `equipe-entree` et `equipe-plonge`) ou dans le tableau « Siphons de la cavité » (action `siphon-modifier`).
- Profondeur et durée lues sur l'ordinateur de chaque plongeur : à la sortie de l'eau (`mesures` des actions `equipe-sort` et `equipe-sortie`, posées sur la plongée qui se termine) ou ensuite (`equipe-mesures`) ; gardées dans `mesures` de l'étape « plonge ».
- Note sur ce que fait l'équipe dans l'exondé : `note` de l'étape « sort » (action `equipe-note-exonde`).

## Matériel commun et caissons (lot 6)

- Onglet « 🧰 Matériel » (fiche SSF 088) : ✔, matériel, quantité, au PC (o/n), sur site (o/n), commentaire, modifiables sur place. La **liste type** (la malle plongée) est gardée sur le poste (`materiel-type.json`) : « 📤 Enregistrer comme liste type », puis « 📥 Reprendre la liste type » dans un autre secours (sans doublon).
- « 🏥 Caissons » (SSF 079), depuis l'accueil ou dans un secours : annuaire gardé sur le poste (`caissons.json`). Au départ, la liste SSF 079 du 09/12/2017 (`serveur/caissons-2017.json`, 17 caissons, sans les noms des médecins ni leurs mails personnels), chaque caisson « non vérifié ». « ✓ Vérifié », « Modifier », « + Ajouter » et « ✕ » gardent la date et le nom ; un caisson vérifié il y a plus d'un an est de nouveau signalé « à vérifier ».
- Dans un secours, « 📞 Noter un appel » écrit une ligne Incident (« Appel au caisson hyperbare de … : … »), envoyée au PC.
- Rappel affiché : en cas d'accident, alerter le 15 (SAMU), qui oriente vers le caisson.
