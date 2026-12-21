// Notice de SSF Plongée (Word), avec les captures des essais à l'écran (tests/sortie/, noms fictifs).
// node outils/notice.js  →  docs/Notice_SSF_Plongee_<version>.docx (le PDF est fait ensuite avec LibreOffice)
const fs = require('fs');
const path = require('path');
const {
    Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType, LevelFormat,
    Footer, PageNumber, TableOfContents, PageBreak, BorderStyle,
} = require('docx');

const racine = path.join(__dirname, '..');
const version = require('../package.json').version;
const captures = path.join(racine, 'tests', 'sortie');
const POLICE = 'Calibri';

const runs = (texte) => {
    // **gras** dans le texte
    return texte.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(t => t.startsWith('**') ? new TextRun({ text: t.slice(2, -2), bold: true }) : new TextRun(t));
};
const p = (texte, opts = {}) => new Paragraph({ children: runs(texte), spacing: { after: 120 }, ...opts });
const h1 = (texte) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(texte)] });
const h2 = (texte) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(texte)] });
const puce = (texte) => new Paragraph({ numbering: { reference: 'puces', level: 0 }, children: runs(texte), spacing: { after: 60 } });
const etape = (texte, ref = 'etapes') => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(texte), spacing: { after: 60 } });
const attention = (texte) => new Paragraph({
    children: [new TextRun({ text: '⚠ ', bold: true }), ...runs(texte)], spacing: { before: 80, after: 160 },
    shading: { type: 'clear', fill: 'FDECEA', color: 'auto' }, border: { left: { style: BorderStyle.SINGLE, size: 6, color: 'FDECEA', space: 6 } },
});
const image = (fichier, legende, largeur = 600) => {
    const f = path.join(captures, fichier);
    const hauteur = Math.round(largeur * 820 / 1280);
    return [
        new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 40 },
            children: [new ImageRun({ type: 'png', data: fs.readFileSync(f), transformation: { width: largeur, height: hauteur },
                altText: { title: legende, description: legende, name: fichier } })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: legende, italics: true, size: 18, color: '555555' })] }),
    ];
};

let compteurEtapes = 0;
const etapes = (lignes) => { const ref = `etapes${++compteurEtapes}`; return lignes.map(l => etape(l, ref)); };

const contenu = [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 2400, after: 200 }, children: [new TextRun({ text: 'SSF Plongée', bold: true, size: 64, color: '1E3A8A' })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, children: [new TextRun({ text: 'Notice du gestionnaire plongée', size: 36 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: `Version ${version}`, size: 26 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: 'Préparation et contrôle des plongeurs, des gaz, des charges et du matériel', size: 24, color: '555555' })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1600 }, children: [new TextRun({ text: 'Imprimés SSF 079, 086, 087, 088, 090 et 092 — liaison avec l\'Application SSF', size: 22, color: '555555' })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Spéléo Secours Français', size: 22 })] }),
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: 'Sommaire', bold: true, size: 32, color: '1E3A8A' })] }),
    new TableOfContents('Sommaire', { hyperlink: true, headingStyleRange: '1-2' }),
    p('Dans Word : clic droit sur le sommaire, puis « Mettre à jour les champs » pour afficher les numéros de page.', { children: [new TextRun({ text: 'Dans Word : clic droit sur le sommaire, puis « Mettre à jour les champs », pour afficher les numéros de page.', italics: true, size: 18, color: '777777' })] }),
    new Paragraph({ children: [new PageBreak()] }),

    h1('1. À quoi sert SSF Plongée'),
    p('SSF Plongée est le programme du **gestionnaire plongée** sur un secours. Il remplace les imprimés papier de la partie plongée : registre des plongeurs et porteurs, bouteilles et gaz (SSF 090), charges (SSF 086), équipes plongée (SSF 087), matériel commun (SSF 088), caissons hyperbares (SSF 079) et main courante plongée (SSF 092).'),
    p('C\'est un programme **à part** de l\'Application SSF du PC. Il fonctionne seul, sans réseau, sur le PC portable du gestionnaire plongée. Quand le réseau du PC est disponible, il s\'y connecte comme un poste de saisie et envoie automatiquement ses lignes dans la main courante du PC (catégorie « 🤿 Plongée »).'),
    attention('SSF Plongée ne fait **aucun calcul de décompression**. Les durées et profils restent sous la responsabilité des plongeurs et du TRSP.'),
    h2('Qui note quoi'),
    puce('**Au PC (Application SSF)** : l\'arrivée et le départ des sauveteurs, l\'entrée en cavité, les passages aux points phone, la sortie de cavité.'),
    puce('**Au poste plongée (SSF Plongée)** : le début et la fin de plongée, les bouteilles et les gaz, les charges, le matériel plongée, les incidents de plongée, les appels aux caissons.'),
    p('Les lignes envoyées par SSF Plongée n\'apparaissent pas dans la « Progression des équipes » du PC : elles complètent la main courante sans la contredire.'),

    h1('2. Installation et mise à jour'),
    h2('Installer sur un PC Windows'),
    ...etapes([
        `Télécharger **SSF-Plongee-Setup-${version}.exe** depuis la page des versions : github.com/piga25-blip/ssf-plongee/releases.`,
        'Le lancer. Windows peut afficher « Windows a protégé votre ordinateur » (programme non signé) : cliquer sur **Informations complémentaires**, puis **Exécuter quand même**.',
        'Choisir le dossier d\'installation (celui proposé convient), puis terminer. Une icône **SSF Plongée** est posée sur le bureau.',
    ]),
    p('L\'antivirus peut demander une confirmation au premier lancement, comme pour l\'Application SSF : autoriser le programme.'),
    h2('Installer sur un Mac'),
    p('Il faut macOS 11 ou plus récent, puce Apple ou Intel, et Internet.'),
    ...etapes([
        'Télécharger **SSF-Plongee-Installation-Mac.zip** depuis la même page, puis l\'ouvrir : **Installer SSF Plongée** apparaît à côté.',
        'Double-cliquer dessus. La première fois, macOS refuse, car le programme n\'est pas signé par Apple. **macOS 14 ou plus ancien** : clic droit, **Ouvrir**, puis encore **Ouvrir**. **macOS 15 ou plus récent** : cliquer sur **Terminé**, ouvrir **Réglages Système**, **Confidentialité et sécurité**, puis tout en bas **Ouvrir quand même**.',
        'Cliquer sur **Installer**. La version adaptée à la puce du Mac est choisie et installée dans le dossier Applications, sous le nom **SSF Plongee** (sans accent).',
        'Si macOS demande l\'accès au **réseau local**, accepter : la liaison avec le PC en a besoin.',
    ]),
    p('Garder **Installer SSF Plongée** : il sert aussi aux mises à jour.'),
    h2('Mise à jour automatique'),
    p('À chaque démarrage, si Internet est disponible, SSF Plongée vérifie s\'il existe une nouvelle version. Elle se télécharge en arrière-plan (petit cadre en haut à droite). Quand elle est prête, le cadre affiche **« Version x prête — Installer et redémarrer »**.'),
    p('Rien n\'est installé sans votre clic : pendant une préparation de plongée, laissez le cadre et installez plus tard. Le programme se ferme puis redémarre ; les données sont gardées.'),
    p('**Sur un Mac**, le cadre annonce seulement la nouvelle version : quitter SSF Plongée, puis relancer **Installer SSF Plongée**. Les données sont gardées.'),
    h2('Où sont les données'),
    p('Les données restent sur le poste, dans le dossier %APPDATA%\\SSF Plongée\\donnees (sur un Mac : Bibliothèque/Application Support/SSF Plongée/donnees, dans le dossier de l\'utilisateur) : le fichier permanent des plongeurs, un dossier par secours (avec ses sauvegardes), l\'annuaire des caissons et la liste type du matériel. Les données médicales (certificat, personne à prévenir) ne quittent jamais le poste et ne sont jamais envoyées au PC.'),

    h1('3. L\'accueil'),
    ...image('19-choix-mode.png', 'Au lancement : Opérationnel ou Exercice'),
    p('Au lancement, le programme demande ce que l\'on ouvre : **🚨 Opérationnel** (secours réels) ou **🎓 Exercice** (entraînements, formations, essais). Les deux sont rangés à part ; un bandeau en haut de l\'accueil rappelle le mode, et **Changer** permet de passer de l\'un à l\'autre. Un exercice est marqué **🎓 EXERCICE** sur toutes ses pages, ses impressions et dans sa main courante. Le fichier des plongeurs et l\'annuaire des caissons sont communs aux deux.'),
    ...image('05-accueil.png', 'L\'accueil : secours en cours, fichier des plongeurs, caissons'),
    puce('**+ Nouveau secours** (ou **+ Nouvel exercice**) : nom de la cavité, commune, date et nom du gestionnaire plongée.'),
    puce('**🗑** sur la carte d\'un secours : le supprimer. Un exercice demande une confirmation. Un secours réel en demande deux : une mise en garde (clôturé ou non, penser à l\'exporter), puis le **nom de la cavité à taper**. Un secours relié au PC ne peut pas être supprimé : arrêtez d\'abord la liaison. Le secours supprimé part dans le dossier **corbeille** des données : rien n\'est effacé du disque, il se récupère à la main.'),
    puce('**Fichier des plongeurs** : les fiches gardées d\'un secours à l\'autre (voir chapitre 4).'),
    puce('**Caissons hyperbares** : l\'annuaire SSF 079 (voir chapitre 10).'),
    puce('**Importer un secours** : reprendre un secours exporté depuis un autre poste.'),
    p('En haut de chaque secours : **📡 PC** (liaison), **Sauvegarder** et **Sauvegardes**, **Exporter**, **Imprimer**, et **Clôturer** à la fin du secours (le secours passe alors en lecture seule).'),
    p('Les onglets du secours sont rangés en trois parties, chacune de sa couleur : **Contrôle** (orange : 🤿 Plongeurs et porteurs, 🧪 Bouteilles et gaz, 🧰 Matériel), ce qu\'on vérifie avant d\'engager ; **Opérationnel** (bleu-vert : 🌊 Équipes plongée, ⏱ Temps des plongeurs, 📦 Charges), ce qu\'on suit pendant le secours ; **Informations** (violet : 📋 Main courante, 🏥 Caissons), ce qu\'on consigne ou consulte. Un secours avec une équipe en plongée ou dans l\'exondé s\'ouvre directement sur les équipes.'),

    h1('4. Fichier des plongeurs'),
    p('Le fichier permanent garde la fiche de chaque plongeur : identité, club ou département, niveau et qualifications (air, nitrox, trimix, recycleur…), date du certificat médical, personne à prévenir. Il évite de tout ressaisir à chaque secours.'),
    ...image('02-fichier-plongeurs.png', 'Le fichier des plongeurs'),
    ...image('01-fiche-plongeur.png', 'La fiche d\'un plongeur'),
    p('Le matériel (recycleur, détendeurs, éclairage, ordinateur, combinaison…) se choisit dans des **listes déroulantes**. On peut toujours taper autre chose ; **« + Ajouter … à la liste »** garde ce choix sur le poste. Le matériel commun et le kit des équipes utilisent les mêmes listes.'),
    p('Un certificat médical de plus d\'un an est signalé en rouge dans le secours.'),
    p('**🗑** au bout d\'une ligne retire ce plongeur du fichier (après confirmation). **🗑 Vider le fichier** retire tout le monde : une confirmation, puis le mot **SUPPRIMER** à taper. Une copie du fichier d\'avant est gardée dans le dossier des données. Les secours gardent toujours les fiches de leurs participants.'),

    h1('5. Plongeurs et porteurs du secours'),
    p('Onglet **🤿 Plongeurs et porteurs** : la liste des personnes présentes au poste plongée, avec leur rôle, leurs qualifications, leur certificat, l\'heure d\'arrivée et l\'**intervalle de surface** (depuis la dernière sortie de l\'eau enregistrée).'),
    ...image('03-plongeurs-et-porteurs.png', 'Plongeurs et porteurs présents'),
    p('**+ Ajouter un plongeur ou un porteur** ouvre une fenêtre à trois onglets :'),
    puce('**📡 Arrivés au PC** (quand la liaison est connectée) : la liste des sauveteurs arrivés sur site au PC et pas repartis. La case **« Plongeurs seulement »** ne garde que ceux qui ont la spécialité « Plongeur » au PC. On coche une ou plusieurs personnes, on choisit le rôle (plongeur ou porteur), puis **Ajouter au secours**.'),
    puce('**📇 Depuis le fichier des plongeurs** : choisir une fiche existante.'),
    puce('**+ Nouvelle personne** : saisir une fiche, gardée dans le fichier si la case est cochée.'),
    ...image('16-arrives-au-pc.png', 'Inscription directe des sauveteurs arrivés au PC'),
    p('Une personne arrivée au PC qui est déjà dans le fichier des plongeurs (même nom et prénom) est reconnue : sa fiche complète est reprise. Une personne déjà inscrite n\'est plus proposée.'),
    attention('La spécialité « Plongeur » vient de la liste des sauveteurs du PC (import de la base nationale). Un sauveteur saisi à la main au PC sans cette spécialité n\'apparaît pas avec « Plongeurs seulement » : décocher la case.'),
    p('Boutons de chaque ligne : **Fiche**, **Blocs** (ses bouteilles), **Sortie de l\'eau** (relance l\'intervalle de surface), **Départ**.'),

    h1('6. Bouteilles et gaz (SSF 090)'),
    p('Onglet **🧪 Bouteilles et gaz** : le registre de tous les blocs du secours, avec leur propriétaire, leur mélange, leur pression et leur état. **Seul un bloc « prêt » peut être donné à un plongeur ou mis dans une charge.**'),
    ...image('07-bouteilles-et-gaz.png', 'Le registre des blocs et les fiches de fabrication'),
    h2('Ajouter des blocs'),
    p('**+ Ajouter des blocs** : numéro, volume, propriétaire (plongeur ou SSF), mélange annoncé. Plusieurs blocs peuvent être saisis d\'un coup.'),
    ...image('06a-ajout-blocs.png', 'Ajout de blocs'),
    p('L\'**usage** de chaque bloc est à indiquer : principal, relais / déco, bail-out, **diluant recycleur** ou **O2 recycleur**.'),
    h2('Bloc d\'air'),
    p('**Air** : à l\'arrivée, le bloc est testé (O2 lu à l\'analyseur, testé par, responsable du gonflage), puis noté « air, compresseur » à chaque regonflage.'),
    h2('Mélange : fiche de fabrication'),
    p('**Fabriquer** ouvre la fiche SSF 090 : mélange à obtenir et pression, lectures, calcul d\'aide des pressions partielles, suivi des six étapes (remplissage et vérification O2, He, air), puis la réalisation et les deux analyses.'),
    ...image('06-fiche-090.png', 'Fiche de fabrication SSF 090'),
    p('**Valider : bloc prêt** n\'est accepté que si les six étapes sont à OUI, si les deux analyses concordent (écart d\'au plus 1 point d\'O2 et 2 points d\'hélium), et si le responsable du gonflage, le gestionnaire, le vérificateur et le TRSP sont renseignés. Le bloc prend alors la seconde analyse et devient « prêt ». La fiche peut être imprimée.'),

    h1('7. Charges (SSF 086)'),
    p('Onglet **📦 Charges** : chaque charge (kit, relais, bouteilles) a un numéro, une description, une destination et une action (déposer, récupérer…). On note ensuite **Entrée**, **Sur objectif**, puis **Sortie** ; chaque étape part dans la main courante.'),
    ...image('08-nouvelle-charge.png', 'Nouvelle charge'),
    ...image('09-charges.png', 'Suivi des charges'),
    p('Seuls les blocs prêts peuvent être mis dans une charge ; ils y restent bloqués jusqu\'à la sortie de la charge.'),

    h1('8. Équipes plongée (SSF 087)'),
    p('Onglet **🌊 Équipes plongée** : composition de l\'équipe, chef d\'équipe, blocs et kits de chacun, contrôle du matériel, check-liste de départ, puis le **parcours siphon par siphon** jusqu\'à la **fin de plongée**.'),
    h2('Numéro d\'équipe'),
    p('Le numéro d\'une équipe plongée est **celui de l\'équipe au PC**, précédé de « PL » : l\'« Équipe 2 » du PC devient ici l\'**« Équipe PL 2 »**. Quand la liaison est connectée, le numéro se choisit dans la liste des équipes du PC ; sinon on le saisit (« Autre n°… »). Le numéro ne peut plus changer après le début de plongée.'),
    ...image('10-fiche-087.png', 'Fiche d\'équipe SSF 087'),
    ...image('13-equipe-du-pc.png', 'Choix de l\'équipe du PC (liaison connectée)'),
    h2('Plongeur en recycleur'),
    p('Dans la fiche d\'équipe, la ligne « kit » d\'un plongeur en recycleur reprend l\'appareil de sa fiche et se relie à ses deux bouteilles, **Diluant** et **O2** : seuls les blocs notés avec cet usage sont proposés. Leur pression et leur mélange s\'affichent, ils comptent pour le feu vert et sont réservés à l\'équipe. Un bloc O2 recycleur analysé à moins de 98 % est signalé.'),
    ...image('22-recycleur.png', 'Plongeur en recycleur : diluant et O2 reliés à sa ligne'),
    h2('Check-liste de départ'),
    p('Tant que l\'équipe est préparée, sa carte montre une check-liste : pour l\'équipe (au moins un plongeur, un chef d\'équipe et un seul, objectif renseigné) et pour chaque plongeur (bouteille ou kit, blocs analysés et validés, contrôle du matériel fait). Chaque point fait est rayé. Quand tout est fait, le feu passe au vert : **🟢 Équipe prête pour le départ**. Le feu est une aide.'),
    p('Sous la liste, « À regarder » rappelle, sans changer le feu, un temps estimé supérieur à l\'autonomie (s\'ils sont renseignés) ou une sortie de l\'eau récente. Le bouton **☑ Points à cocher (facultatif)** ouvre des points à cocher à la main si on le souhaite : briefing, communications, consignes au PC, porteurs, équipement personnel, plongeur apte ce jour.'),
    p('On n\'est pas limité à cette liste : **+ Ajouter un point à la check-liste** (dans la même fenêtre) ajoute votre propre contrôle, pour l\'équipe ou pour chaque plongeur. Coché **« Compte pour le feu vert »**, il s\'ajoute aux points vérifiés : le feu reste orange tant qu\'il n\'est pas coché, directement dans la liste. Le point vaut pour toutes les équipes du secours ; avec **« Le garder aussi pour les prochains secours »**, chaque nouveau secours le reprend. **✕** le retire.'),
    ...image('18-check-liste-orange.png', 'Check-liste de départ : feu orange, un point restant'),
    ...image('20-ajout-point.png', 'Points à cocher et ajout d\'un point à la check-liste'),
    h2('Parcours siphon par siphon'),
    p('La carte de l\'équipe montre son parcours (Départ ═ S1 ═ exondé ═ S2 …) et l\'endroit où elle se trouve. Seuls les boutons possibles à ce moment sont proposés : **🤿 Plonge le S1 (aller)** pour partir ; dans un siphon à l\'aller, **⛰ Sort de l\'eau après le S1** ou, en demi-tour, **🏁 Ressort au départ** ; dans l\'exondé, **🤿 Replonge le S1 (retour)** ou **🤿 Plonge le S2 (aller)** ; au retour, **⛰ Ressort entre le S1 et le S2**, puis **🏁 Ressort au départ (fin de plongée)**.'),
    p('Chaque plongée a sa fin estimée. Chaque sortie dans l\'exondé démarre l\'intervalle de surface des plongeurs et peut fixer l\'**heure limite du premier appel** (laissez le temps d\'installer la communication) : passé cette heure sans appel, l\'équipe est signalée **« sans nouvelles »**. Avec la liaison, le dernier appel de l\'équipe depuis un point phone, noté au PC, s\'affiche sur sa carte et éteint l\'alerte. Sinon, quand on a des nouvelles de l\'équipe, on clique **📞 Nouvelles reçues** : l\'alerte s\'éteint, et on peut fixer l\'heure du prochain appel attendu.'),
    p('Les siphons s\'appellent S1, S2, S3 ; un nom facultatif (par exemple « Siphon de la Doux ») peut être donné en plongeant le siphon, il est retenu pour tout le secours. **↶** annule la dernière étape.'),
    ...image('17-exonde.png', 'Équipe dans l\'exondé après le S1, alerte « sans nouvelles »'),
    ...image('17-nouvelles.png', 'Nouvelles reçues : l\'alerte s\'éteint'),
    h2('Retard'),
    p('Dès que l\'heure de fin estimée est dépassée, un bandeau rouge s\'affiche sur tous les onglets : **« Équipe PL 2 en retard de 10 min »**. Il disparaît dès que l\'équipe sort de l\'eau (dans l\'exondé ou au départ).'),
    ...image('11-equipes.png', 'Équipe en plongée et alerte de retard'),
    h2('Profondeurs'),
    p('En plongeant un siphon, on peut indiquer sa **profondeur maximale connue** (« Profondeur max du S1 », facultative) : elle est retenue pour tout le secours et reprise pour chaque passage. À chaque sortie de l\'eau (dans l\'exondé ou au départ), la fenêtre propose aussi, pour chaque plongeur, la **profondeur maximale et la durée lues sur son ordinateur** (facultatives) : elles remplacent alors la profondeur du siphon pour cette plongée.'),
    h2('Temps des plongeurs'),
    p('Onglet **⏱ Temps des plongeurs** (partie Opérationnel) : une ligne par plongeur, avec où il est, le nombre de plongées, le **temps passé dans l\'eau**, le **temps passé dans l\'exondé** entre deux plongées, la **profondeur maximale** et l\'heure de sa dernière sortie de l\'eau. Sous chaque ligne, une **frise de la journée** : en bleu les plongées (siphon et profondeur), en brun l\'exondé, en gris la surface.'),
    p('**Détail** liste chaque plongée et chaque passage dans l\'exondé, avec ses heures, sa durée et sa profondeur (« lue » ou « siphon »). **Profondeur lue** permet de noter ou corriger après coup la profondeur et la durée lues sur l\'ordinateur ; **Note** indique ce que l\'équipe a fait dans l\'exondé (par exemple « équipement du S2 »). En bas, le tableau **Siphons de la cavité** donne le nom et la profondeur maximale connue de chaque siphon, modifiables. Aucun calcul de décompression n\'est fait.'),
    ...image('21-temps-plongeurs.png', 'Temps des plongeurs : plongées, exondé, profondeurs et frise de la journée'),

    h1('9. Matériel commun (SSF 088)'),
    p('Onglet **🧰 Matériel** : la liste du matériel plongée commun, modifiable directement dans le tableau : ✔ vérifié, matériel, quantité, au PC (o/n), sur site (o/n), commentaire.'),
    ...image('14-materiel.png', 'Matériel commun'),
    puce('**📤 Enregistrer comme liste type** : garde la liste (par exemple le contenu de la malle plongée) sur le poste.'),
    puce('**📥 Reprendre la liste type** : la recopie dans un nouveau secours, sans doublon.'),

    h1('10. Caissons hyperbares (SSF 079)'),
    p('Depuis l\'accueil ou l\'onglet **🏥 Caissons** : l\'annuaire des caissons, classés par région, avec une recherche. Au départ, il reprend la liste SSF 079 du 09/12/2017 : chaque caisson est marqué **« à vérifier »** tant que ses coordonnées n\'ont pas été contrôlées.'),
    ...image('15-caissons.png', 'Annuaire des caissons hyperbares'),
    puce('**✓ Vérifié** : note la date et votre nom. Un caisson vérifié il y a plus d\'un an est de nouveau signalé.'),
    puce('**Modifier**, **+ Ajouter**, **✕** : votre nom est demandé et gardé.'),
    puce('**📞 Noter un appel** (dans un secours) : écrit une ligne Incident dans la main courante, envoyée au PC.'),
    attention('En cas d\'accident de plongée, alerter d\'abord le **15 (SAMU)** : c\'est lui qui oriente vers le caisson.'),

    h1('11. Main courante plongée (SSF 092)'),
    p('Onglet **📋 Main courante** : toutes les lignes du poste plongée, numérotées PLG-001, PLG-002…, avec leur catégorie (Plongeurs, Équipes, Gaz, Charges, Incident, Divers). La plupart sont écrites automatiquement ; on peut aussi en ajouter à la main. Une ligne corrigée garde son ancien texte.'),
    ...image('04-main-courante.png', 'Main courante plongée'),
    p('Les lignes Équipes, Gaz, Charges et Incident sont envoyées au PC quand la liaison est active ; la colonne d\'envoi indique si elles sont en attente ou reçues par le PC.'),

    h1('12. Liaison avec le PC'),
    p('La liaison relie SSF Plongée à l\'**Application SSF du PC (version 14.3.1 ou plus récente)** par le réseau local du secours.'),
    h2('Au PC'),
    ...etapes([
        'Ouvrir le secours et activer **🌐 Mode réseau**. Noter l\'adresse affichée (par exemple 192.168.1.20:8080) et le **code de session** à 6 chiffres.',
        'Quand le poste « SSF Plongée » apparaît dans la liste des postes, cliquer sur **Autoriser la saisie**.',
    ]),
    h2('Dans SSF Plongée'),
    ...etapes([
        'Dans le secours, cliquer sur **📡 PC** en haut à gauche.',
        'Saisir l\'adresse du PC et le code de session, puis **Se connecter**.',
        'Le badge passe à **« PC : connecté »**. La fenêtre affiche le secours ouvert au PC et ses équipes.',
    ]),
    ...image('12-liaison.png', 'Fenêtre de liaison avec le PC'),
    h2('Ce qui passe'),
    puce('**Vers le PC** : les lignes Équipes, Gaz, Charges et Incident, une à une et dans l\'ordre, dans la catégorie « 🤿 Plongée » (secrétaire « SSF Plongée », texte « PLG-007 (16:06) · … »). Les incidents arrivent comme messages importants. Les corrections suivent.'),
    puce('**Depuis le PC** : la liste des équipes (pour le numéro PL) et celle des sauveteurs arrivés sur site (pour l\'inscription directe).'),
    p('**Exercice ou secours réel** : un exercice de SSF Plongée se relie à un exercice ouvert au PC, un secours réel à un secours réel. Si les deux ne correspondent pas, **rien n\'est envoyé** : le badge 📡 et un bandeau rouge le signalent (« Le PC est sur un SECOURS RÉEL, ce poste sur un EXERCICE »). Les lignes attendent et partent dès que le bon dossier est ouvert au PC.'),
    puce('**Jamais** : les données médicales des plongeurs.'),
    h2('Coupure du réseau'),
    p('Si le PC n\'est plus joignable, le badge l\'indique et les lignes **attendent** (« n lignes en attente »). Elles partent toutes seules, dans l\'ordre, dès le retour du réseau. Une ligne reçue deux fois n\'est gardée qu\'une fois au PC.'),
    p('Si le PC refuse la saisie (poste resté en consultation), le badge le signale : autoriser la saisie au PC.'),

    h1('13. Sauvegardes, export et clôture'),
    puce('**Sauvegarder** : instantané du secours, à tout moment ; **Sauvegardes** pour revenir à un instantané.'),
    puce('**Exporter** : un fichier du secours, à ouvrir sur un autre poste par **Importer un secours**.'),
    puce('**Imprimer** : la page affichée (onglet en cours), pour le dossier papier ; la fiche SSF 090 s\'imprime depuis sa fenêtre.'),
    puce('**Clôturer** : à la fin du secours ; il reste consultable, mais plus modifiable.'),

    h1('14. En cas de problème'),
    puce('**La liaison ne se connecte pas** : vérifier que les deux ordinateurs sont sur le même réseau, que le mode réseau est actif au PC, l\'adresse et le code (le code change à chaque activation du mode réseau).'),
    puce('**« Arrivés au PC » est vide** : les sauveteurs n\'ont pas encore été pointés « arrivés » au PC, ou ils sont déjà inscrits ici. Bouton **↻ Actualiser la liste**.'),
    puce('**Un bloc ne peut pas être choisi** : il n\'est pas « prêt » (test ou fiche de fabrication non validés), ou il est déjà dans une charge non sortie.'),
    puce('**La mise à jour ne vient pas** : elle demande Internet au démarrage ; sinon, installer la nouvelle version par-dessus l\'ancienne, les données sont gardées.'),
];

const doc = new Document({
    creator: 'Spéléo Secours Français',
    title: `SSF Plongée ${version} — Notice`,
    styles: {
        default: { document: { run: { font: POLICE, size: 22 } } },
        paragraphStyles: [
            { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
                run: { font: POLICE, size: 32, bold: true, color: '1E3A8A' }, paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
            { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
                run: { font: POLICE, size: 26, bold: true, color: '1E3A8A' }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
        ],
    },
    numbering: {
        config: [
            { reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
            ...Array.from({ length: 20 }, (_, i) => ({ reference: `etapes${i + 1}`, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] })),
        ],
    },
    features: { updateFields: true },
    sections: [{
        properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: `SSF Plongée ${version} — Notice — page `, size: 16, color: '777777' }),
            new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '777777' })] })] }) },
        children: contenu,
    }],
});

const sortie = path.join(racine, 'docs', `Notice_SSF_Plongee_${version}.docx`);
fs.mkdirSync(path.dirname(sortie), { recursive: true });
Packer.toBuffer(doc).then(b => { fs.writeFileSync(sortie, b); console.log('✅', sortie); });
