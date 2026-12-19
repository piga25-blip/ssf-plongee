// Films de formation de SSF Plongée : fichier du tutoriel (sans .js), titre, résumé du carton
// d'ouverture, groupe. Même format que les films de l'Application SSF (monter.js et voix.js repris).
const GROUPES = [
    { id: 'plongee', serie: 'formation du gestionnaire plongée', prefixe: 'P', filmComplet: 'Film complet - SSF Plongée' },
];

const TUTORIELS = [
    ['P1-demarrer', 'Installer et préparer un secours', "Installer le programme, choisir Opérationnel ou Exercice, tenir le fichier permanent des plongeurs, ouvrir le poste plongée d'un secours et ses onglets en trois parties, inscrire les plongeurs et les porteurs, suivre la main courante plongée, clôturer ou supprimer un secours.", 'plongee'],
    ['P2-gaz', 'Bouteilles et gaz (fiche SSF 090)', "Enregistrer les blocs d'un plongeur, tester un bloc d'air, analyser un mélange, puis fabriquer un trimix avec la fiche SSF 090 : calcul d'aide, six étapes, deux analyses et signatures avant que le bloc soit prêt.", 'plongee'],
    ['P3-equipes-charges', 'Équipes plongée et charges', "Préparer une charge avec des blocs prêts et suivre son entrée, son arrivée sur objectif et sa sortie ; composer une équipe plongée (fiche SSF 087), suivre sa check-liste de départ et y ajouter son propre contrôle, la faire plonger dans le S1, voir l'alerte de retard et noter la fin de plongée.", 'plongee'],
    ['P4-liaison', 'Liaison avec le PC et arrivés sur site', "Connecter SSF Plongée à l'Application SSF du PC, inscrire directement les sauveteurs arrivés sur site, reprendre le numéro d'équipe du PC, voir les lignes arriver dans la main courante du PC, et ce qui se passe quand le réseau est coupé ; exercice ou secours réel.", 'plongee'],
    ['P5-siphons', 'Passage des siphons et alertes', "Suivre une équipe siphon par siphon : sortie de l'eau dans l'exondé avec l'heure du premier appel et la profondeur lue sur l'ordinateur, alerte « sans nouvelles », nouvelles reçues, plongée du siphon suivant et demi-tour, retour et fin de plongée ; puis le temps des plongeurs (temps dans l'eau et dans l'exondé, profondeurs, frise de la journée).", 'plongee'],
];

const numeroFilm = (id) => {
    const film = TUTORIELS.find(t => t[0] === id);
    if (film[4] !== undefined) return film[4];
    return TUTORIELS.filter(t => t[3] === film[3] && t[4] === undefined).findIndex(t => t[0] === id) + 1;
};

module.exports = { TUTORIELS, GROUPES, numeroFilm };
