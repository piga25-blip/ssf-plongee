// Vérifie les règles des équipes (SSF 087)
const assert = require('assert');
const { etatInitial, appliquer, equipeDuBloc, equipeDuParticipant } = require('../serveur/actions');

let n = 0;
const ok = (nom, fn) => { fn(); n++; console.log('  ✓ ' + nom); };
const refuse = (fn, motif) => assert.throws(fn, e => e.refus && (!motif || e.message.includes(motif)));
const T = (h) => `2026-12-18T${h}:00.000Z`;

console.log('verif-equipes');
let e = etatInitial({ nom: 'Essai', gestionnaire: 'Jean' }, T('08:00'));
e = appliquer(e, { type: 'participant-ajouter', role: 'plongeur', fiche: { nom: 'Martin', prenom: 'Luc' } }, T('08:01'));   // P1
e = appliquer(e, { type: 'participant-ajouter', role: 'plongeur', fiche: { nom: 'Victor', prenom: 'Christophe' } }, T('08:02')); // P2
e = appliquer(e, { type: 'participant-ajouter', role: 'porteur', fiche: { nom: 'Durand' } }, T('08:03'));                    // P3
e = appliquer(e, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ numero: '1', contenu: 'air', volume: '7', pression: '230' }, { numero: '2', contenu: 'air' }] }, T('08:05'));
e = appliquer(e, { type: 'blocs-ajouter', participantId: 'P2', blocs: [{ numero: '3', contenu: 'air' }] }, T('08:06'));
['B1', 'B2'].forEach(id => { e = appliquer(e, { type: 'bloc-analyser', id, o2: 21, he: 0, par: 'Jean', controle: 'air', responsable: 'Paul' }, T('08:10')); });

const membres = (controle) => [
    { participantId: 'P1', role: 'chef', lignes: [{ blocId: 'B1', equipement: 'détendeur', autonomie: '90', tempsEstime: '60', controle }, { blocId: 'B2', controle }] },
    { participantId: 'P2', role: 'equipier', lignes: [{ kit: 'Recycleur JJ', pression: '200', melange: 'Trimix 18/45', controle }] },
];

ok('équipe préparée : plongeurs présents, blocs prêts et libres, kit hors registre', () => {
    refuse(() => appliquer(e, { type: 'equipe-ajouter', champs: { numero: 2, membres: [{ participantId: 'P3', lignes: [] }] } }, T('09:00')), 'pas inscrit comme plongeur');
    refuse(() => appliquer(e, { type: 'equipe-ajouter', champs: { numero: 2, membres: [{ participantId: 'P2', lignes: [{ blocId: 'B3' }] }] } }, T('09:00')), 'analyse validée');
    refuse(() => appliquer(e, { type: 'equipe-ajouter', champs: { numero: 2, membres: [{ participantId: 'P1', lignes: [{ blocId: 'B1' }, { blocId: 'B1' }] }] } }, T('09:00')), 'deux fois');
    refuse(() => appliquer(e, { type: 'equipe-ajouter', champs: { objectif: 'x', membres: membres(false) } }, T('09:00')), 'le même que dans l\'application SSF');
    e = appliquer(e, { type: 'equipe-ajouter', champs: { numero: '2', objectif: 'Explorer le S2', membres: membres(false) } }, T('09:00'));
    assert.strictEqual(e.equipes[0].numero, 2);
    refuse(() => appliquer(e, { type: 'equipe-ajouter', champs: { numero: 2 } }, T('09:00')), 'PL 2 existe déjà');
    assert.deepStrictEqual([e.equipes[0].id, e.equipes[0].membres[1].lignes[0].kit], ['E1', 'Recycleur JJ']);
    assert.strictEqual(equipeDuBloc(e, 'B1').id, 'E1');
    refuse(() => appliquer(e, { type: 'equipe-ajouter', champs: { numero: 5, membres: [{ participantId: 'P1', lignes: [] }] } }, T('09:01')), 'déjà dans l\'équipe PL 2');
    refuse(() => appliquer(e, { type: 'charge-ajouter', champs: { description: 'x', blocIds: ['B1'] } }, T('09:01')), 'équipe PL 2');
    refuse(() => appliquer(e, { type: 'bloc-gonfler-air', id: 'B1' }, T('09:01')), 'équipe PL 2');
    refuse(() => appliquer(e, { type: 'participant-depart', id: 'P1' }, T('09:01')), 'équipe PL 2');
});

ok('entrée refusée sans contrôle du matériel, sans un seul chef, sans sortie estimée', () => {
    refuse(() => appliquer(e, { type: 'equipe-entree', id: 'E1', heureSortieEstimee: T('11:00') }, T('09:30')), 'Contrôle du matériel non fait : Luc MARTIN, bloc 1 7 L');
    e = appliquer(e, { type: 'equipe-modifier', id: 'E1', champs: { membres: membres(true).map(m => ({ ...m, role: 'equipier' })) } }, T('09:31'));
    refuse(() => appliquer(e, { type: 'equipe-entree', id: 'E1', heureSortieEstimee: T('11:00') }, T('09:32')), 'un seul');
    e = appliquer(e, { type: 'equipe-modifier', id: 'E1', champs: { membres: membres(true) } }, T('09:33'));
    refuse(() => appliquer(e, { type: 'equipe-entree', id: 'E1' }, T('09:34')), 'fin de plongée estimée');
    refuse(() => appliquer(e, { type: 'equipe-entree', id: 'E1', heure: T('09:40'), heureSortieEstimee: T('09:30') }, T('09:41')), 'après le début');
});

ok('entrée : ligne Équipes à envoyer au PC, pression et mélange figés, composition figée', () => {
    e = appliquer(e, { type: 'equipe-entree', id: 'E1', heure: T('09:40'), heureSortieEstimee: T('11:10') }, T('09:41'));
    const l = e.mainCourante.lignes.at(-1);
    assert.deepStrictEqual([l.categorie, l.envoi], ['Équipes', 'a-envoyer']);
    assert.ok(l.texte.startsWith('Équipe PL 2 : début de plongée à '), l.texte);
    refuse(() => appliquer(e, { type: 'equipe-modifier', id: 'E1', champs: { numero: 3 } }, T('09:42')), 'numéro ne change plus');
    assert.ok(l.texte.includes('Explorer le S2 — Luc MARTIN (chef), Christophe VICTOR'));
    assert.deepStrictEqual([e.equipes[0].membres[0].lignes[0].pression, e.equipes[0].membres[0].lignes[0].melange], ['230', 'Air']);
    refuse(() => appliquer(e, { type: 'equipe-modifier', id: 'E1', champs: { membres: membres(true) } }, T('09:50')), 'composition');
    e = appliquer(e, { type: 'equipe-modifier', id: 'E1', champs: { informations: 'visibilité 2 m' } }, T('09:51'));
});

ok('sortie : intervalle de surface des plongeurs démarré, blocs et plongeurs libérés', () => {
    refuse(() => appliquer(e, { type: 'equipe-sortie', id: 'E1', heure: T('09:00') }, T('10:55')), 'avant le début');
    e = appliquer(e, { type: 'equipe-sortie', id: 'E1', heure: T('10:50'), conclusion: 'S2 reconnu' }, T('10:55'));
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), [T('10:50'), T('10:50')]);
    assert.strictEqual(e.equipes[0].conclusion, 'S2 reconnu');
    assert.strictEqual(equipeDuBloc(e, 'B1'), undefined);
    assert.strictEqual(equipeDuParticipant(e, 'P1'), undefined);
    assert.ok(e.mainCourante.lignes.at(-1).texte.endsWith(': S2 reconnu'));
    refuse(() => appliquer(e, { type: 'equipe-modifier', id: 'E1', champs: { objectif: 'x' } }, T('11:00')), 'seules les informations');
});

ok('annulation de la sortie puis de l\'entrée ; suppression d\'une équipe préparée', () => {
    e = appliquer(e, { type: 'equipe-annuler-etape', id: 'E1' }, T('11:00'));
    assert.strictEqual(e.equipes[0].sortie, null);
    e = appliquer(e, { type: 'equipe-annuler-etape', id: 'E1' }, T('11:01'));
    assert.strictEqual(e.equipes[0].entree, null);
    e = appliquer(e, { type: 'equipe-supprimer', id: 'E1' }, T('11:02'));
    assert.strictEqual(e.equipes.length, 0);
    assert.strictEqual(equipeDuBloc(e, 'B1'), undefined);
});

ok('passage d\'un siphon : émersion (exondé), replongée, annulation, fin de plongée', () => {
    e = appliquer(e, { type: 'equipe-ajouter', champs: { numero: '3', objectif: 'Au-delà du S1', membres: membres(true) } }, T('12:00'));
    const id = e.equipes[0].id;
    refuse(() => appliquer(e, { type: 'equipe-emersion', id, heure: T('12:20') }, T('12:20')), 'pas en plongée');
    e = appliquer(e, { type: 'equipe-entree', id, heure: T('12:05'), heureSortieEstimee: T('12:30') }, T('12:05'));
    const avant = e.participants.slice(0, 2).map(p => p.derniereSortie);
    refuse(() => appliquer(e, { type: 'equipe-emersion', id, heure: T('12:00') }, T('12:20')), 'avant la dernière étape');
    refuse(() => appliquer(e, { type: 'equipe-emersion', id, heure: T('12:20'), contactAvant: T('12:10') }, T('12:20')), 'premier contact');
    e = appliquer(e, { type: 'equipe-emersion', id, heure: T('12:20'), lieu: 'S1', contactAvant: T('13:30') }, T('12:21'));
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), [T('12:20'), T('12:20')], 'intervalle de surface démarré à l\'émersion');
    assert.ok(/^Équipe PL 3 : émersion après S1 à \d\d:\d\d, poursuit dans l'exondé \(premier contact attendu avant \d\d:\d\d\)/.test(e.mainCourante.lignes.at(-1).texte), e.mainCourante.lignes.at(-1).texte);
    assert.strictEqual(e.mainCourante.lignes.at(-1).envoi, 'a-envoyer');
    assert.ok(equipeDuParticipant(e, 'P1'), 'toujours en mission');
    refuse(() => appliquer(e, { type: 'equipe-emersion', id, heure: T('12:40') }, T('12:40')), 'déjà sortie de l\'eau');
    refuse(() => appliquer(e, { type: 'equipe-replongee', id, heure: T('15:00') }, T('15:00')), 'fin de plongée estimée');
    // annuler l'émersion : intervalle de surface remis comme avant
    e = appliquer(e, { type: 'equipe-annuler-etape', id }, T('12:22'));
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), avant);
    e = appliquer(e, { type: 'equipe-emersion', id, heure: T('12:20'), lieu: 'S1' }, T('12:23'));
    e = appliquer(e, { type: 'equipe-replongee', id, heure: T('15:00'), lieu: 'retour par le S1', heureSortieEstimee: T('15:40') }, T('15:00'));
    assert.strictEqual(e.equipes[0].heureSortieEstimee, T('15:40'));
    assert.ok(e.mainCourante.lignes.at(-1).texte.startsWith('Équipe PL 3 : replongée (retour par le S1) à '));
    e = appliquer(e, { type: 'equipe-annuler-etape', id }, T('15:01'));
    assert.strictEqual(e.equipes[0].heureSortieEstimee, T('12:30'), 'fin estimée d\'avant la replongée');
    e = appliquer(e, { type: 'equipe-replongee', id, heure: T('15:00'), heureSortieEstimee: T('15:40') }, T('15:02'));
    refuse(() => appliquer(e, { type: 'equipe-sortie', id, heure: T('14:00') }, T('15:35')), 'dernière étape');
    e = appliquer(e, { type: 'equipe-sortie', id, heure: T('15:35') }, T('15:35'));
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), [T('15:35'), T('15:35')]);
    assert.deepStrictEqual(e.equipes[0].etapes.map(x => x.type), ['emersion', 'replongee']);
});

console.log(`✅ verif-equipes : ${n} vérifications`);
