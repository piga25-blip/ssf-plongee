// Vérifie le calcul d'aide au mélange et les règles des bouteilles et gaz (SSF 090)
const assert = require('assert');
const { calculer, nomMelange } = require('../app/js/melange');
const { etatInitial, appliquer, blocUtilisable, completerEtat } = require('../serveur/actions');

let n = 0;
const ok = (nom, fn) => { fn(); n++; console.log('  ✓ ' + nom); };
const refuse = (fn, motif) => assert.throws(fn, e => e.refus && (!motif || e.message.includes(motif)));
const T = (h) => `2026-12-18T${h}:00.000Z`;
const proche = (a, b) => assert.ok(Math.abs(a - b) <= 0.15, `${a} ≠ ${b}`);

console.log('verif-gaz');
ok('noms usuels des mélanges', () => {
    assert.deepStrictEqual([nomMelange(21, 0), nomMelange(32, 0), nomMelange(18, 45), nomMelange(100, 0), nomMelange(21, 79)],
        ['Air', 'Nitrox 32', 'Trimix 18/45', 'O2', 'Héliox 21/79']);
});

ok('trimix 18/45 dans un bloc vide : O2, puis hélium, puis air', () => {
    const r = calculer({ pression: 0, o2: 21, he: 0 }, { pression: 200, o2: 18, he: 45 });
    proche(r.ajout.he, 90); proche(r.ajout.air, 93.7); proche(r.ajout.o2, 16.3);
    // le mélange obtenu est bien celui demandé
    const o2 = r.ajout.o2 + 0.21 * r.ajout.air, he = r.ajout.he;
    proche(o2 / 2, 18); proche(he / 2, 45);
    assert.strictEqual(r.lectures.apresHe, 106.3);
});

ok('nitrox 32 sur 100 b d\'air restant', () => {
    const r = calculer({ pression: 100, o2: 21, he: 0 }, { pression: 200, o2: 32, he: 0 });
    proche(r.ajout.o2, 27.8); assert.strictEqual(r.ajout.he, 0); proche(r.ajout.air, 72.2);
    assert.strictEqual(r.vidangeJusqua, null);
});

ok('reste incompatible : vider le bloc jusqu\'à une pression indiquée', () => {
    const r = calculer({ pression: 150, o2: 32, he: 0 }, { pression: 200, o2: 18, he: 45 });
    assert.ok(r.vidangeJusqua < 150);
    assert.ok(r.ajout.o2 >= 0 && r.ajout.he >= 0 && r.ajout.air >= 0);
});

ok('mélanges impossibles ou saisies fausses refusés', () => {
    assert.ok(calculer({ pression: 0, o2: 21, he: 0 }, { pression: 200, o2: 10, he: 0 }).erreur.includes('impossible'));
    assert.ok(calculer({ pression: 0, o2: 21, he: 0 }, { pression: 200, o2: 60, he: 50 }).erreur.includes('100 %'));
    assert.ok(calculer({ pression: 250, o2: 21, he: 0 }, { pression: 200, o2: 32, he: 0 }).erreur.includes('videz'));
});

let e = etatInitial({ nom: 'Essai', gestionnaire: 'Jean' }, T('08:00'));
ok('un secours d\'avant le lot 2 reçoit un registre vide', () => {
    const ancien = { ...e }; delete ancien.blocs; delete ancien.fabrications;
    assert.deepStrictEqual(completerEtat(ancien).blocs, []);
});

ok('bloc ajouté : à analyser, donc pas utilisable', () => {
    e = appliquer(e, { type: 'bloc-ajouter', champs: { numero: '7', volume: '12', proprietaire: 'SSF 25', pression: '50' } }, T('08:10'));
    assert.strictEqual(e.blocs[0].etat, 'a-analyser');
    assert.strictEqual(blocUtilisable(e, 'B1').ok, false);
    refuse(() => appliquer(e, { type: 'bloc-ajouter', champs: { numero: '7' } }, T('08:11')), 'déjà');
    refuse(() => appliquer(e, { type: 'bloc-ajouter', champs: { numero: '' } }, T('08:11')), 'obligatoire');
});

ok('analyse simple : prêt et ligne Gaz à envoyer', () => {
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: 'B1', o2: 21, he: 0, verificateur: 'Anne', trsp: 'Marc' }, T('08:20')), 'gestionnaire');
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: 'B1', o2: 21, he: 0, par: 'Jean', trsp: 'Marc' }, T('08:20')), 'vérificateur');
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: 'B1', o2: 21, he: 0, par: 'Jean', verificateur: 'Anne' }, T('08:20')), 'TRSP');
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: 'B1', o2: 70, he: 40, par: 'Jean' }, T('08:20')), '100 %');
    const a = appliquer(e, { type: 'bloc-analyser', id: 'B1', o2: '20,9', he: 0, par: 'Jean', verificateur: 'Anne', trsp: 'Marc' }, T('08:20'));
    assert.ok(a.mainCourante.lignes.at(-1).texte.endsWith('(gestionnaire Jean, vérificateur Anne, TRSP Marc)'));
    assert.strictEqual(a.blocs[0].etat, 'pret');
    assert.strictEqual(a.blocs[0].o2, 20.9);
    assert.strictEqual(blocUtilisable(a, 'B1').ok, true);
    const l = a.mainCourante.lignes.at(-1);
    assert.strictEqual(l.categorie, 'Gaz'); assert.strictEqual(l.envoi, 'a-envoyer');
    assert.ok(l.texte.includes('Bloc 7 analysé Air'));
});

ok('fiche SSF 090 : bloc en fabrication, inutilisable, une seule fiche à la fois', () => {
    e = appliquer(e, { type: 'fabrication-creer', blocId: 'B1', champs: { utilisateur: 'Luc MARTIN', cible: { pression: 200, o2: 18, he: 45 } } }, T('09:00'));
    assert.strictEqual(e.blocs[0].etat, 'en-fabrication');
    assert.strictEqual(e.fabrications[0].initial.pression, '50');
    refuse(() => appliquer(e, { type: 'fabrication-creer', blocId: 'B1' }, T('09:01')), 'déjà en cours');
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: 'B1', o2: 18, he: 45, par: 'x' }, T('09:01')), 'en fabrication');
    refuse(() => appliquer(e, { type: 'bloc-retirer', id: 'B1', motif: 'x' }, T('09:01')), 'abandonnez');
});

const etapesOui = { remplissageO2: { ok: true, bars: '62' }, verifO2: { ok: true }, remplissageHe: { ok: true, bars: '130' }, verifO2He: { ok: true }, remplissageAir: { ok: true, bars: '200' }, verifFinale: { ok: true, bars: '198' } };
ok('validation refusée sans les étapes, ou si les deux analyses diffèrent', () => {
    refuse(() => appliquer(e, { type: 'fabrication-valider', id: 'G1' }, T('10:00')), 'Étapes non confirmées');
    e = appliquer(e, { type: 'fabrication-modifier', id: 'G1', champs: { etapes: etapesOui, analyse1: { heure: '10:00', o2: '18.2', he: '44' }, analyse2: { heure: '10:30', o2: '19.6', he: '44' } } }, T('10:31'));
    refuse(() => appliquer(e, { type: 'fabrication-valider', id: 'G1', champs: { responsable: 'Paul' } }, T('10:31')), 'diffèrent');
    refuse(() => appliquer(e, { type: 'fabrication-valider', id: 'G1', champs: { analyse2: { o2: '18.4' } } }, T('10:32')), 'responsable');
    refuse(() => appliquer(e, { type: 'fabrication-valider', id: 'G1', champs: { analyse2: { o2: '18.4', he: '44.5' }, responsable: 'Paul', gestionnaire: 'Jean' } }, T('10:33')), 'TRSP');
});

ok('fiche validée : bloc prêt avec la 2nde analyse, ligne Gaz, fiche figée', () => {
    e = appliquer(e, { type: 'fabrication-valider', id: 'G1', champs: { analyse2: { o2: '18.4', he: '44.5' }, responsable: 'Paul', gestionnaire: 'Jean', verificateur: 'Anne', trsp: 'Marc' } }, T('10:35'));
    assert.strictEqual(e.blocs[0].derniereAnalyse.trsp, 'Marc');
    const b = e.blocs[0];
    assert.deepStrictEqual([b.etat, b.o2, b.he, b.pression], ['pret', 18.4, 44.5, 198]);
    assert.strictEqual(e.fabrications[0].statut, 'validee');
    assert.ok(e.mainCourante.lignes.at(-1).texte.includes('Trimix 18/45 fabriqué pour Luc MARTIN'));
    refuse(() => appliquer(e, { type: 'fabrication-modifier', id: 'G1', champs: { utilisateur: 'x' } }, T('10:40')), 'terminée');
});

ok('abandon : bloc à analyser, ligne Incident', () => {
    e = appliquer(e, { type: 'fabrication-creer', blocId: 'B1' }, T('11:00'));
    assert.strictEqual(e.fabrications[1].initial.o2, '18.4');
    refuse(() => appliquer(e, { type: 'fabrication-abandonner', id: 'G2' }, T('11:01')), 'pourquoi');
    e = appliquer(e, { type: 'fabrication-abandonner', id: 'G2', motif: 'fuite robinet' }, T('11:02'));
    assert.strictEqual(e.blocs[0].etat, 'a-analyser');
    assert.strictEqual(e.mainCourante.lignes.at(-1).categorie, 'Incident');
});

ok('plusieurs blocs d\'un plongeur en une fois, tout ou rien', () => {
    e = appliquer(e, { type: 'participant-ajouter', role: 'plongeur', fiche: { nom: 'Martin', prenom: 'Luc' } }, T('11:10'));
    const avant = e.blocs.length;
    refuse(() => appliquer(e, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ numero: 'L1' }, { numero: '7' }] }, T('11:11')), 'Ligne 2');
    refuse(() => appliquer(e, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ numero: '', volume: '' }] }, T('11:11')), 'au moins un');
    refuse(() => appliquer(e, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ volume: '12' }] }, T('11:11')), 'Ligne 1');
    e = appliquer(e, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ numero: 'L1', volume: '12' }, { numero: 'L2', volume: '7', pression: '230' }, {}] }, T('11:12'));
    assert.strictEqual(e.blocs.length, avant + 2);
    assert.deepStrictEqual(e.blocs.slice(-2).map(b => [b.participantId, b.proprietaire, b.etat]), [['P1', 'Luc MARTIN', 'a-analyser'], ['P1', 'Luc MARTIN', 'a-analyser']]);
    e = appliquer(e, { type: 'blocs-ajouter', proprietaire: 'SSF 25', blocs: [{ numero: 'C1' }] }, T('11:13'));
    assert.deepStrictEqual([e.blocs.at(-1).participantId, e.blocs.at(-1).proprietaire], [null, 'SSF 25']);
    const g = appliquer(e, { type: 'fabrication-creer', blocId: e.blocs.at(-2).id }, T('11:15'));
    assert.strictEqual(g.fabrications.at(-1).utilisateur, 'Luc MARTIN');
    refuse(() => appliquer(e, { type: 'blocs-ajouter', participantId: 'P9', blocs: [{ numero: 'X' }] }, T('11:14')), 'plus dans la liste');
});

ok('blocs d\'air : à tester à l\'arrivée, puis regonflages prêts sans nouveau test', () => {
    const n0 = e.mainCourante.lignes.length;
    e = appliquer(e, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ numero: 'A1', contenu: 'air', pression: '230' }, { numero: 'A2', contenu: 'air' }, { numero: 'M1', contenu: 'melange' }, { contenu: 'air' }] }, T('11:20'));
    const [a1, a2, m1] = e.blocs.slice(-3);
    assert.deepStrictEqual([a1.etat, a1.o2, a1.he, a1.pression, a2.etat, m1.etat, !!m1.gonflageAir], ['a-analyser', 21, 0, 230, 'a-analyser', 'a-analyser', false]);
    assert.strictEqual(blocUtilisable(e, a1.id).ok, false);
    assert.strictEqual(e.mainCourante.lignes.length, n0);
    // test de l'air : O2 hors de 20,5-21,5 % refusé
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: a1.id, o2: '19.8', he: 0, par: 'Jean', controle: 'air', responsable: 'Paul' }, T('11:25')), 'non conforme');
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: a1.id, o2: '20,9', he: 0, par: 'Jean', controle: 'air' }, T('11:25')), 'responsable gonflage');
    refuse(() => appliquer(e, { type: 'bloc-analyser', id: a1.id, o2: '20,9', he: 0, controle: 'air', responsable: 'Paul' }, T('11:25')), 'fait le test');
    e = appliquer(e, { type: 'bloc-analyser', id: a1.id, o2: '20,9', he: 0, par: 'Jean', controle: 'air', responsable: 'Paul' }, T('11:25'));
    assert.deepStrictEqual([e.blocs.find(b => b.id === a1.id).derniereAnalyse.type, e.blocs.find(b => b.id === a1.id).derniereAnalyse.responsable], ['air', 'Paul']);
    const t = e.blocs.find(b => b.id === a1.id);
    assert.deepStrictEqual([t.etat, t.o2, !!t.gonflageAir], ['pret', 20.9, true]);
    assert.strictEqual(e.mainCourante.lignes.at(-1).texte, 'Bloc A1 de Luc MARTIN : air testé (O2 20.9 %), 230 b par Jean : prêt (responsable gonflage Paul)');
    // regonflage d'un bloc testé : prêt ; d'un bloc jamais testé : à tester
    e = appliquer(e, { type: 'bloc-gonfler-air', id: a1.id, pression: '220' }, T('14:00'));
    assert.deepStrictEqual([e.blocs.find(b => b.id === a1.id).etat, e.blocs.find(b => b.id === a1.id).pression], ['pret', 220]);
    e = appliquer(e, { type: 'bloc-gonfler-air', id: m1.id, pression: '200' }, T('14:05'));
    assert.strictEqual(e.blocs.at(-1).etat, 'a-analyser');
    assert.ok(e.mainCourante.lignes.at(-1).texte.endsWith('à tester'));
});

ok('suppression d\'un bloc saisi par erreur, refusée s\'il a une fiche SSF 090', () => {
    const id = e.blocs.at(-1).id;
    e = appliquer(e, { type: 'bloc-supprimer', id }, T('11:40'));
    assert.ok(!e.blocs.some(b => b.id === id));
    refuse(() => appliquer(e, { type: 'bloc-supprimer', id: 'B1' }, T('11:41')), 'Hors service');
});

ok('retrait puis remise en service : à analyser de nouveau', () => {
    e = appliquer(e, { type: 'bloc-retirer', id: 'B1', motif: 'épreuve dépassée' }, T('12:00'));
    refuse(() => appliquer(e, { type: 'fabrication-creer', blocId: 'B1' }, T('12:01')), 'hors service');
    e = appliquer(e, { type: 'bloc-remettre', id: 'B1' }, T('12:05'));
    assert.strictEqual(e.blocs[0].etat, 'a-analyser');
});

console.log(`✅ verif-gaz : ${n} vérifications`);
