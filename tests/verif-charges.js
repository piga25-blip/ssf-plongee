// Vérifie les règles des charges (SSF 086)
const assert = require('assert');
const { etatInitial, appliquer, chargeDuBloc, etapeCharge } = require('../serveur/actions');

let n = 0;
const ok = (nom, fn) => { fn(); n++; console.log('  ✓ ' + nom); };
const refuse = (fn, motif) => assert.throws(fn, e => e.refus && (!motif || e.message.includes(motif)));
const T = (h) => `2026-12-18T${h}:00.000Z`;

console.log('verif-charges');
let e = etatInitial({ nom: 'Essai', gestionnaire: 'Jean' }, T('08:00'));
e = appliquer(e, { type: 'blocs-ajouter', proprietaire: 'SSF 25', blocs: [{ numero: '1', contenu: 'air' }, { numero: '2', contenu: 'air' }, { numero: '3', contenu: 'air' }] }, T('08:05'));
e = appliquer(e, { type: 'bloc-analyser', id: 'B1', o2: 21, he: 0, par: 'Jean', controle: 'air', responsable: 'Paul' }, T('08:10'));
e = appliquer(e, { type: 'bloc-analyser', id: 'B2', o2: 21, he: 0, par: 'Jean', controle: 'air', responsable: 'Paul' }, T('08:11'));

ok('charge préparée avec des blocs prêts, ligne Charges à envoyer au PC', () => {
    refuse(() => appliquer(e, { type: 'charge-ajouter', champs: { description: '' } }, T('09:00')), 'Décrivez');
    refuse(() => appliquer(e, { type: 'charge-ajouter', champs: { description: 'Relais', blocIds: ['B3'] } }, T('09:00')), 'analyse validée');
    e = appliquer(e, { type: 'charge-ajouter', champs: { description: 'Relais S1', destination: 'Siphon 1', action: 'Déposer', blocIds: ['B1', 'B2'] } }, T('09:00'));
    const c = e.charges[0];
    assert.deepStrictEqual([c.id, c.numero, etapeCharge(c)], ['C1', 1, 'preparee']);
    const l = e.mainCourante.lignes.at(-1);
    assert.deepStrictEqual([l.categorie, l.envoi], ['Charges', 'a-envoyer']);
    assert.strictEqual(l.texte, 'Charge 1 préparée : Relais S1 (blocs 1, 2) → Siphon 1, Déposer');
});

ok('un bloc ne va pas dans deux charges et ne se modifie plus tant qu\'il y est', () => {
    refuse(() => appliquer(e, { type: 'charge-ajouter', champs: { description: 'Autre', blocIds: ['B1'] } }, T('09:05')), 'déjà dans la charge 1');
    refuse(() => appliquer(e, { type: 'bloc-retirer', id: 'B1', motif: 'x' }, T('09:05')), 'dans la charge 1');
    refuse(() => appliquer(e, { type: 'fabrication-creer', blocId: 'B2' }, T('09:05')), 'dans la charge 1');
    refuse(() => appliquer(e, { type: 'bloc-supprimer', id: 'B2' }, T('09:05')), 'dans la charge 1');
    assert.strictEqual(chargeDuBloc(e, 'B1').id, 'C1');
});

ok('étapes dans l\'ordre : entrée, sur objectif, sortie', () => {
    refuse(() => appliquer(e, { type: 'charge-etape', id: 'C1', etape: 'objectif' }, T('09:10')), 'entrée');
    e = appliquer(e, { type: 'charge-etape', id: 'C1', etape: 'entree', heure: T('09:10') }, T('09:12'));
    refuse(() => appliquer(e, { type: 'charge-modifier', id: 'C1', champs: { blocIds: ['B1'] } }, T('09:13')), 'déjà entrée');
    e = appliquer(e, { type: 'charge-modifier', id: 'C1', champs: { destination: 'Siphon 2' } }, T('09:14'));
    assert.strictEqual(e.charges[0].destination, 'Siphon 2');
    refuse(() => appliquer(e, { type: 'charge-etape', id: 'C1', etape: 'objectif', heure: T('09:00') }, T('09:20')), 'antérieure');
    e = appliquer(e, { type: 'charge-etape', id: 'C1', etape: 'objectif', heure: T('09:40') }, T('09:41'));
    assert.strictEqual(e.mainCourante.lignes.at(-1).texte.startsWith('Charge 1 sur objectif à '), true);
    refuse(() => appliquer(e, { type: 'charge-supprimer', id: 'C1' }, T('09:42')), 'déjà entrée');
});

ok('annulation de la dernière étape saisie par erreur', () => {
    e = appliquer(e, { type: 'charge-annuler-etape', id: 'C1' }, T('09:45'));
    assert.strictEqual(e.charges[0].objectif, null);
    assert.ok(e.mainCourante.lignes.at(-1).texte.includes('annulée'));
    e = appliquer(e, { type: 'charge-etape', id: 'C1', etape: 'objectif' }, T('09:50'));
});

ok('sortie : les blocs sont libérés', () => {
    e = appliquer(e, { type: 'charge-etape', id: 'C1', etape: 'sortie' }, T('11:00'));
    assert.strictEqual(etapeCharge(e.charges[0]), 'sortie');
    assert.strictEqual(chargeDuBloc(e, 'B1'), undefined);
    refuse(() => appliquer(e, { type: 'charge-etape', id: 'C1', etape: 'sortie' }, T('11:01')), 'déjà sortie');
    refuse(() => appliquer(e, { type: 'charge-modifier', id: 'C1', champs: { action: 'x' } }, T('11:01')), 'sortie');
    e = appliquer(e, { type: 'charge-ajouter', champs: { description: 'Retour', blocIds: ['B1'] } }, T('11:05'));
    // la sortie de C1 ne peut plus être annulée : son bloc est reparti
    refuse(() => appliquer(e, { type: 'charge-annuler-etape', id: 'C1' }, T('11:06')), 'autre charge');
});

ok('charge préparée supprimée, numéros suivants continus', () => {
    e = appliquer(e, { type: 'charge-supprimer', id: 'C2' }, T('11:10'));
    assert.strictEqual(chargeDuBloc(e, 'B1'), undefined);
    e = appliquer(e, { type: 'charge-ajouter', champs: { description: 'Sac de matériel' } }, T('11:15'));
    assert.strictEqual(e.charges.at(-1).numero, 3);
});

console.log(`✅ verif-charges : ${n} vérifications`);
