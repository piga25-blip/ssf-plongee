// Films de formation de SSF Plongée : fichier du tutoriel (sans .js), titre, résumé du carton
// d'ouverture, groupe. Même format que les films de l'Application SSF (monter.js et voix.js repris).
const GROUPES = [
    { id: 'plongee', serie: 'formation du gestionnaire plongée', prefixe: 'P', filmComplet: 'Film complet - SSF Plongée' },
];

const TUTORIELS = [
    ['P1-demarrer', 'Installer et préparer un secours', "Installer le programme, tenir le fichier permanent des plongeurs, ouvrir le poste plongée d'un secours, inscrire les plongeurs et les porteurs, et suivre la main courante plongée.", 'plongee'],
    ['P2-gaz', 'Bouteilles et gaz (fiche SSF 090)', "Enregistrer les blocs d'un plongeur, tester un bloc d'air, analyser un mélange, puis fabriquer un trimix avec la fiche SSF 090 : calcul d'aide, six étapes, deux analyses et signatures avant que le bloc soit prêt.", 'plongee'],
    ['P3-equipes-charges', 'Équipes plongée et charges', "Préparer une charge avec des blocs prêts et suivre son entrée, son arrivée sur objectif et sa sortie ; composer une équipe plongée (fiche SSF 087), contrôler le matériel, noter le début et la fin de plongée, et voir l'alerte de retard.", 'plongee'],
    ['P4-liaison', 'Liaison avec le PC et arrivés sur site', "Connecter SSF Plongée à l'Application SSF du PC, inscrire directement les sauveteurs arrivés sur site, reprendre le numéro d'équipe du PC, voir les lignes arriver dans la main courante du PC, et ce qui se passe quand le réseau est coupé.", 'plongee'],
];

const numeroFilm = (id) => {
    const film = TUTORIELS.find(t => t[0] === id);
    if (film[4] !== undefined) return film[4];
    return TUTORIELS.filter(t => t[3] === film[3] && t[4] === undefined).findIndex(t => t[0] === id) + 1;
};

module.exports = { TUTORIELS, GROUPES, numeroFilm };
