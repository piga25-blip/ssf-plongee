// Vérifie les règles d'un secours plongée (serveur/actions.js)
const assert = require('assert');
const { etatInitial, appliquer, numeroMC, identifiantSecours } = require('../serveur/actions');

let n = 0;
const ok = (nom, fn) => { fn(); n++; console.log('  ✓ ' + nom); };
const refuse = (fn, motif) => assert.throws(fn, e => e.refus && (!motif || e.message.includes(motif)));
const T = (h) => `2026-12-18T${h}:00.000Z`;

console.log('verif-actions');
let e = etatInitial({ nom: 'Gouffre du Soit', commune: 'Montmahoux', dateDebut: '2026-12-18', gestionnaire: 'Jean' }, T('08:00'));

ok('identifiant, ouverture et première ligne PLG-001', () => {
    assert.strictEqual(e.secours.id, '2026-12-18-gouffre-du-soit');
    assert.strictEqual(identifiantSecours('2026-12-18', 'Grotte à l\'Œil !'), '2026-12-18-grotte-a-l-il');
    assert.strictEqual(e.mainCourante.lignes[0].numero, 'PLG-001');
    assert.strictEqual(numeroMC(12), 'PLG-012');
    refuse(() => etatInitial({ nom: '', gestionnaire: 'x' }, T('08:00')), 'cavité');
    refuse(() => etatInitial({ nom: 'x', gestionnaire: '' }, T('08:00')), 'gestionnaire');
});

ok('ajout d\'un plongeur : fiche nettoyée, ligne Plongeurs restée locale', () => {
    e = appliquer(e, { type: 'participant-ajouter', plongeurId: 'F1', role: 'plongeur', fiche: { nom: 'martin', prenom: 'Luc', qualifications: { trimix: true }, inconnu: 'x' } }, T('08:10'));
    const p = e.participants[0];
    assert.strictEqual(p.id, 'P1');
    assert.strictEqual(p.fiche.nom, 'MARTIN');
    assert.strictEqual(p.fiche.qualifications.trimix, true);
    assert.strictEqual(p.fiche.inconnu, undefined);
    const l = e.mainCourante.lignes.at(-1);
    assert.strictEqual(l.texte, 'Arrivée de Luc MARTIN (plongeur)');
    assert.strictEqual(l.envoi, 'local');
});

ok('même plongeur du fichier refusé deux fois', () => {
    refuse(() => appliquer(e, { type: 'participant-ajouter', plongeurId: 'F1', fiche: { nom: 'MARTIN' } }, T('08:11')), 'déjà présent');
});

ok('porteur sans intervalle de surface', () => {
    e = appliquer(e, { type: 'participant-ajouter', role: 'porteur', fiche: { nom: 'Durand' } }, T('08:12'));
    refuse(() => appliquer(e, { type: 'plongee-sortie', id: 'P2' }, T('09:00')), 'Seul un plongeur');
});

ok('sortie de l\'eau à une heure donnée', () => {
    e = appliquer(e, { type: 'plongee-sortie', id: 'P1', heure: T('10:30') }, T('10:40'));
    assert.strictEqual(e.participants[0].derniereSortie, T('10:30'));
    assert.ok(e.mainCourante.lignes.at(-1).texte.includes('intervalle de surface'));
});

ok('lignes Gaz, Charges, Incident à envoyer au PC ; les autres restent ici', () => {
    e = appliquer(e, { type: 'mc-ajouter', categorie: 'Gaz', texte: 'Bloc 7 analysé 18/45' }, T('11:00'));
    assert.strictEqual(e.mainCourante.lignes.at(-1).envoi, 'a-envoyer');
    e = appliquer(e, { type: 'mc-ajouter', categorie: 'Divers', texte: 'Café' }, T('11:01'));
    assert.strictEqual(e.mainCourante.lignes.at(-1).envoi, 'local');
    refuse(() => appliquer(e, { type: 'mc-ajouter', categorie: 'Gaz', texte: '  ' }, T('11:02')), 'vide');
});

ok('correction gardée dans l\'historique, ligne envoyée remise à envoyer', () => {
    const num = e.mainCourante.lignes.find(l => l.categorie === 'Gaz').numero;
    e = { ...e, mainCourante: { ...e.mainCourante, lignes: e.mainCourante.lignes.map(l => (l.numero === num ? { ...l, envoi: 'envoyee' } : l)) } };
    e = appliquer(e, { type: 'mc-corriger', numero: num, texte: 'Bloc 7 analysé 18/40' }, T('11:05'));
    const l = e.mainCourante.lignes.find(x => x.numero === num);
    assert.strictEqual(l.corrections[0].ancien, 'Bloc 7 analysé 18/45');
    assert.strictEqual(l.envoi, 'a-envoyer');
});

ok('relève du gestionnaire notée', () => {
    e = appliquer(e, { type: 'secours-modifier', champs: { gestionnaire: 'Paul' } }, T('12:00'));
    assert.ok(e.mainCourante.lignes.at(-1).texte.includes('relève de Jean'));
    assert.strictEqual(e.mainCourante.lignes.at(-1).auteur, 'Paul');
});

ok('départ, retour, retrait', () => {
    e = appliquer(e, { type: 'participant-depart', id: 'P2' }, T('12:10'));
    refuse(() => appliquer(e, { type: 'participant-depart', id: 'P2' }, T('12:11')), 'déjà parti');
    e = appliquer(e, { type: 'participant-retour', id: 'P2' }, T('12:20'));
    e = appliquer(e, { type: 'participant-retirer', id: 'P2' }, T('12:30'));
    assert.strictEqual(e.participants.length, 1);
});

ok('un plongeur parti peut être réinscrit', () => {
    e = appliquer(e, { type: 'participant-depart', id: 'P1' }, T('13:00'));
    e = appliquer(e, { type: 'participant-ajouter', plongeurId: 'F1', fiche: { nom: 'MARTIN' } }, T('14:00'));
    assert.strictEqual(e.participants.length, 2);
});

ok('clôture : tout est refusé sauf la réouverture', () => {
    e = appliquer(e, { type: 'cloturer' }, T('18:00'));
    assert.strictEqual(e.secours.cloture.par, 'Paul');
    refuse(() => appliquer(e, { type: 'mc-ajouter', texte: 'x' }, T('18:01')), 'clôturé');
    e = appliquer(e, { type: 'rouvrir' }, T('18:05'));
    assert.strictEqual(e.secours.cloture, null);
    refuse(() => appliquer(e, { type: 'rouvrir' }, T('18:06')), 'pas clôturé');
});

ok('numéros de main courante continus', () => {
    e.mainCourante.lignes.forEach((l, i) => assert.strictEqual(l.numero, numeroMC(i + 1)));
});

console.log(`✅ verif-actions : ${n} vérifications`);
