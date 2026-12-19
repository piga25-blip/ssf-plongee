// Vérifie les règles des équipes (SSF 087)
const assert = require('assert');
const { etatInitial, appliquer, equipeDuBloc, equipeDuParticipant, positionEquipe } = require('../serveur/actions');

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
    assert.ok(l.texte.startsWith('Équipe PL 2 : début de plongée dans le S1 à '), l.texte);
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

ok('parcours siphon par siphon : S1 aller, exondé, S2 aller et retour, retour par le S1, annulations', () => {
    e = appliquer(e, { type: 'equipe-ajouter', champs: { numero: '3', objectif: 'Au-delà du S2', membres: membres(true) } }, T('12:00'));
    const id = e.equipes[0].id;
    const ou = () => positionEquipe(e.equipes[0]);
    const derniere = () => e.mainCourante.lignes.at(-1).texte;
    refuse(() => appliquer(e, { type: 'equipe-sort', id, cote: 'apres', heure: T('12:20') }, T('12:20')), 'pas dans l\'eau');
    e = appliquer(e, { type: 'equipe-entree', id, heure: T('12:05'), heureSortieEstimee: T('12:30'), nomSiphon: 'Siphon de la Doux' }, T('12:05'));
    assert.deepStrictEqual(ou(), { ou: 'eau', siphon: 1, sens: 'aller' });
    assert.ok(derniere().startsWith('Équipe PL 3 : début de plongée dans le S1 (Siphon de la Doux) à '), derniere());
    const avant = e.participants.slice(0, 2).map(p => p.derniereSortie);
    refuse(() => appliquer(e, { type: 'equipe-sort', id, cote: 'avant', heure: T('12:20') }, T('12:20')), 'fin de plongée');
    refuse(() => appliquer(e, { type: 'equipe-sort', id, cote: 'apres', heure: T('12:00') }, T('12:20')), 'avant la dernière étape');
    refuse(() => appliquer(e, { type: 'equipe-sort', id, cote: 'apres', heure: T('12:20'), contactAvant: T('12:10') }, T('12:20')), 'premier appel');
    e = appliquer(e, { type: 'equipe-sort', id, cote: 'apres', heure: T('12:20'), contactAvant: T('13:30') }, T('12:21'));
    assert.strictEqual(ou().ou, 'exonde'); assert.strictEqual(ou().apres, 1);
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), [T('12:20'), T('12:20')], 'intervalle de surface démarré');
    assert.ok(/^Équipe PL 3 : sortie de l'eau après le S1 \(Siphon de la Doux\) à \d\d:\d\d, dans l'exondé \(premier appel attendu avant \d\d:\d\d\)$/.test(derniere()), derniere());
    assert.strictEqual(e.mainCourante.lignes.at(-1).envoi, 'a-envoyer');
    refuse(() => appliquer(e, { type: 'equipe-sortie', id, heure: T('12:40') }, T('12:40')), 'pas dans le S1');
    // annuler la sortie de l'eau : intervalle de surface remis
    e = appliquer(e, { type: 'equipe-annuler-etape', id }, T('12:22'));
    assert.deepStrictEqual(ou(), { ou: 'eau', siphon: 1, sens: 'aller' });
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), avant);
    e = appliquer(e, { type: 'equipe-sort', id, cote: 'apres', heure: T('12:20') }, T('12:23'));
    // nouvelles reçues : alerte éteinte, prochain appel attendu
    refuse(() => appliquer(e, { type: 'equipe-nouvelles', id, heure: T('12:10') }, T('12:30')), 'avant la sortie');
    refuse(() => appliquer(e, { type: 'equipe-nouvelles', id, heure: T('12:40'), prochainAvant: T('12:30') }, T('12:40')), 'prochain appel');
    e = appliquer(e, { type: 'equipe-nouvelles', id, heure: T('12:40'), texte: 'tout va bien', prochainAvant: T('14:00') }, T('12:40'));
    assert.strictEqual(ou().repere, T('12:40')); assert.strictEqual(ou().contactAvant, T('14:00'));
    assert.ok(derniere().startsWith('Équipe PL 3 : nouvelles reçues à ') && derniere().includes(': tout va bien (prochain appel attendu avant '), derniere());
        // S2 à l'aller, demi-tour : ressort entre le S1 et le S2
    refuse(() => appliquer(e, { type: 'equipe-plonge', id, sens: 'aller', heure: T('13:00') }, T('13:00')), 'fin de plongée estimée');
    e = appliquer(e, { type: 'equipe-plonge', id, sens: 'aller', heure: T('13:00'), heureSortieEstimee: T('13:30') }, T('13:00'));
    assert.deepStrictEqual(ou(), { ou: 'eau', siphon: 2, sens: 'aller' });
    assert.strictEqual(e.equipes[0].heureSortieEstimee, T('13:30'));
    assert.ok(derniere().startsWith('Équipe PL 3 : plonge le S2 (aller) à '), derniere());
    e = appliquer(e, { type: 'equipe-sort', id, cote: 'avant', heure: T('13:10') }, T('13:10'));
    assert.strictEqual(ou().apres, 1);
    assert.ok(derniere().startsWith('Équipe PL 3 : ressortie entre le S1 (Siphon de la Doux) et le S2 à '), derniere());
    // S2 de nouveau, sortie après, puis retour par le S2 et le S1
    e = appliquer(e, { type: 'equipe-plonge', id, sens: 'aller', heure: T('13:20'), heureSortieEstimee: T('13:50'), nomSiphon: 'Voûte mouillante' }, T('13:20'));
    assert.strictEqual(e.siphons[2], 'Voûte mouillante');
    e = appliquer(e, { type: 'equipe-sort', id, cote: 'apres', heure: T('13:40') }, T('13:40'));
    assert.strictEqual(ou().apres, 2);
    e = appliquer(e, { type: 'equipe-plonge', id, sens: 'retour', heure: T('15:00'), heureSortieEstimee: T('15:20') }, T('15:00'));
    assert.deepStrictEqual(ou(), { ou: 'eau', siphon: 2, sens: 'retour' });
    assert.ok(derniere().startsWith('Équipe PL 3 : replonge le S2 (Voûte mouillante) (retour) à '), derniere());
    refuse(() => appliquer(e, { type: 'equipe-sort', id, cote: 'apres', heure: T('15:10') }, T('15:10')), 'Au retour');
    e = appliquer(e, { type: 'equipe-sort', id, cote: 'avant', heure: T('15:15') }, T('15:15'));
    e = appliquer(e, { type: 'equipe-plonge', id, sens: 'retour', heure: T('15:30'), heureSortieEstimee: T('16:00') }, T('15:30'));
    // annuler la replongée : fin estimée d'avant remise
    e = appliquer(e, { type: 'equipe-annuler-etape', id }, T('15:31'));
    assert.strictEqual(e.equipes[0].heureSortieEstimee, T('15:20'));
    e = appliquer(e, { type: 'equipe-plonge', id, sens: 'retour', heure: T('15:30'), heureSortieEstimee: T('16:00') }, T('15:32'));
    assert.deepStrictEqual(ou(), { ou: 'eau', siphon: 1, sens: 'retour' });
    refuse(() => appliquer(e, { type: 'equipe-sortie', id, heure: T('15:00') }, T('15:55')), 'dernière étape');
    e = appliquer(e, { type: 'equipe-sortie', id, heure: T('15:55') }, T('15:55'));
    assert.ok(derniere().startsWith('Équipe PL 3 : ressortie au départ, fin de plongée à '), derniere());
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), [T('15:55'), T('15:55')]);
    // annuler la fin de plongée : de nouveau dans le S1 au retour
    e = appliquer(e, { type: 'equipe-annuler-etape', id }, T('15:56'));
    assert.deepStrictEqual(ou(), { ou: 'eau', siphon: 1, sens: 'retour' });
    assert.deepStrictEqual(e.participants.slice(0, 2).map(p => p.derniereSortie), [T('15:15'), T('15:15')]);
});

ok('équipes d\'avant le parcours par siphon reprises au chargement (sans étape, émersion, replongée)', () => {
    const { completerEtat } = require('../serveur/actions');
    const ancienne = { id: 'E9', numero: 9, entree: T('14:47'), sortie: null, heureSortieEstimee: T('14:55'), membres: [] };
    const sans = completerEtat({ equipes: [ancienne] }).equipes[0];
    assert.deepStrictEqual(positionEquipe(sans), { ou: 'eau', siphon: 1, sens: 'aller' });
    const emergee = completerEtat({ equipes: [{ ...ancienne, etapes: [{ type: 'emersion', heure: T('14:50'), lieu: '', contactAvant: T('14:51'), avant: { P2: null } }] }] }).equipes[0];
    assert.deepStrictEqual(positionEquipe(emergee), { ou: 'exonde', apres: 1, depuis: T('14:50'), contactAvant: T('14:51'), repere: T('14:50'), nouvelles: null });
    assert.strictEqual(emergee.etapes.length, 2);
    const revenue = completerEtat({ equipes: [{ ...ancienne, etapes: [{ type: 'emersion', heure: T('14:50') }, { type: 'replongee', heure: T('15:30'), heureSortieEstimee: T('16:00'), avant: T('14:55') }] }] }).equipes[0];
    assert.deepStrictEqual(positionEquipe(revenue), { ou: 'eau', siphon: 1, sens: 'retour' });
    assert.deepStrictEqual(completerEtat({ equipes: [revenue] }).equipes[0].etapes, revenue.etapes, 'déjà au nouveau format : inchangée');
});

ok('profondeurs : siphon (entrée, plongée, onglet), lues sur l\'ordinateur à la sortie de l\'eau ou ensuite ; note sur l\'exondé', () => {
    let s = etatInitial({ nom: 'Prof', gestionnaire: 'Jean' }, T('08:00'));
    s = appliquer(s, { type: 'participant-ajouter', role: 'plongeur', fiche: { nom: 'Martin' } }, T('08:01'));
    s = appliquer(s, { type: 'participant-ajouter', role: 'plongeur', fiche: { nom: 'Robert' } }, T('08:01'));
    s = appliquer(s, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ numero: '1', contenu: 'air' }] }, T('08:02'));
    s = appliquer(s, { type: 'blocs-ajouter', participantId: 'P2', blocs: [{ numero: '2', contenu: 'air' }] }, T('08:02'));
    ['B1', 'B2'].forEach(b => { s = appliquer(s, { type: 'bloc-analyser', id: b, o2: 21, he: 0, par: 'Jean', controle: 'air', responsable: 'Paul' }, T('08:03')); });
    s = appliquer(s, { type: 'equipe-ajouter', champs: { numero: '4', objectif: 'x', membres: [
        { participantId: 'P1', role: 'chef', lignes: [{ blocId: 'B1', controle: true }] }, { participantId: 'P2', role: 'equipier', lignes: [{ blocId: 'B2', controle: true }] }] } }, T('09:00'));
    const id = s.equipes[0].id;
    refuse(() => appliquer(s, { type: 'equipe-entree', id, heure: T('09:05'), heureSortieEstimee: T('09:40'), profondeurSiphon: 'profond' }, T('09:05')), 'mètres');
    s = appliquer(s, { type: 'equipe-entree', id, heure: T('09:05'), heureSortieEstimee: T('09:40'), profondeurSiphon: '-25' }, T('09:05'));
    assert.deepStrictEqual(s.profondeurs, { 1: 25 });
    refuse(() => appliquer(s, { type: 'equipe-sort', id, cote: 'apres', heure: T('09:30'), mesures: { P3: { profondeur: '20' } } }, T('09:30')), 'pas dans l\'équipe');
    s = appliquer(s, { type: 'equipe-sort', id, cote: 'apres', heure: T('09:30'), mesures: { P1: { profondeur: '27,5', duree: '24' }, P2: { profondeur: '', duree: '' } } }, T('09:30'));
    assert.deepStrictEqual(s.equipes[0].etapes[0].mesures, { P1: { profondeur: 27.5, duree: 24 } });
    s = appliquer(s, { type: 'equipe-note-exonde', id, index: 1, note: 'Équipement du S2' }, T('09:40'));
    assert.strictEqual(s.equipes[0].etapes[1].note, 'Équipement du S2');
    refuse(() => appliquer(s, { type: 'equipe-note-exonde', id, index: 0, note: 'x' }, T('09:40')), 'exondé');
    s = appliquer(s, { type: 'equipe-plonge', id, sens: 'retour', heure: T('10:00'), heureSortieEstimee: T('10:30'), profondeurSiphon: '' }, T('10:00'));
    assert.deepStrictEqual(s.profondeurs, {}, 'champ vide : profondeur du siphon effacée');
    s = appliquer(s, { type: 'equipe-sortie', id, heure: T('10:20'), mesures: { P2: { profondeur: '26' } } }, T('10:20'));
    assert.deepStrictEqual(s.equipes[0].etapes[2].mesures, { P2: { profondeur: 26, duree: null } });
    s = appliquer(s, { type: 'equipe-mesures', id, index: 2, mesures: { P1: { profondeur: '25', duree: '19' } } }, T('10:30'));
    assert.deepStrictEqual(s.equipes[0].etapes[2].mesures, { P2: { profondeur: 26, duree: null }, P1: { profondeur: 25, duree: 19 } });
    refuse(() => appliquer(s, { type: 'equipe-mesures', id, index: 1, mesures: {} }, T('10:30')), 'introuvable');
    s = appliquer(s, { type: 'siphon-modifier', numero: 2, nom: 'Laminoir', profondeur: '12' }, T('10:31'));
    assert.deepStrictEqual([s.siphons[2], s.profondeurs[2]], ['Laminoir', 12]);
    refuse(() => appliquer(s, { type: 'siphon-modifier', numero: 0 }, T('10:31')), 'invalide');
});

ok('points ajoutés à la check-liste : repris à la création, cochés, retirés, sans doublon', () => {
    let s = etatInitial({ nom: 'Essai', gestionnaire: 'Jean', exercice: true, points: [{ texte: ' Fil  vérifié ', pour: 'plongeur', feu: true }, { texte: '' }] }, T('08:00'));
    assert.strictEqual(s.secours.exercice, true);
    assert.ok(s.mainCourante.lignes[0].texte.includes('(EXERCICE)'));
    assert.deepStrictEqual(s.pointsAjoutes, [{ texte: 'Fil vérifié', pour: 'plongeur', feu: true, id: 'A1' }]);
    s = appliquer(s, { type: 'point-ajouter', texte: 'Topo à jour', pour: 'equipe' }, T('08:01'));
    assert.deepStrictEqual(s.pointsAjoutes[1], { texte: 'Topo à jour', pour: 'equipe', feu: false, id: 'A2' });
    refuse(() => appliquer(s, { type: 'point-ajouter', texte: 'topo à jour', pour: 'equipe' }, T('08:02')), 'déjà');
    refuse(() => appliquer(s, { type: 'point-ajouter', texte: '  ' }, T('08:02')), 'Écrivez');
    s = appliquer(s, { type: 'participant-ajouter', role: 'plongeur', fiche: { nom: 'Martin' } }, T('08:03'));
    s = appliquer(s, { type: 'equipe-ajouter', champs: { numero: '1', objectif: 'x', membres: [{ participantId: 'P1', role: 'chef', lignes: [] }] } }, T('08:04'));
    s = appliquer(s, { type: 'equipe-verifier', id: 'E1', cle: 'A2', fait: true }, T('08:05'));
    s = appliquer(s, { type: 'equipe-verifier', id: 'E1', cle: 'P1:A1', fait: true }, T('08:05'));
    assert.deepStrictEqual(Object.keys(s.equipes[0].verifs), ['A2', 'P1:A1']);
    s = appliquer(s, { type: 'point-retirer', id: 'A2' }, T('08:06'));
    assert.deepStrictEqual(s.pointsAjoutes.map(x => x.id), ['A1']);
    refuse(() => appliquer(s, { type: 'point-retirer', id: 'A2' }, T('08:07')), 'plus');
    assert.strictEqual(etatInitial({ nom: 'Réel', gestionnaire: 'Jean' }, T('08:00')).secours.exercice, false);
});

ok('recycleur : usage des blocs, diluant et O2 reliés à la ligne, pressions et mélanges figés, blocs occupés, alerte O2 < 98 %', () => {
    let s = etatInitial({ nom: 'CCR', gestionnaire: 'Jean' }, T('08:00'));
    s = appliquer(s, { type: 'participant-ajouter', role: 'plongeur', fiche: { nom: 'Martin', prenom: 'Luc' } }, T('08:01'));
    refuse(() => appliquer(s, { type: 'blocs-ajouter', participantId: 'P1', blocs: [{ numero: '9', usage: 'nitrogène' }] }, T('08:02')), 'inconnu');
    s = appliquer(s, { type: 'blocs-ajouter', participantId: 'P1', blocs: [
        { numero: '12', contenu: 'melange', usage: 'diluant', volume: '3', pression: '200' },
        { numero: '13', contenu: 'melange', usage: 'o2', volume: '3', pression: '190' },
        { numero: '14', contenu: 'melange', usage: 'bail-out', volume: '7' }] }, T('08:02'));
    assert.deepStrictEqual(s.blocs.map(b => b.usage), ['diluant', 'o2', 'bail-out']);
    const analyser = (id, o2, he) => { s = appliquer(s, { type: 'bloc-analyser', id, o2, he, par: 'Jean', verificateur: 'Paul', trsp: 'Marc' }, T('08:10')); };
    analyser('B1', 10, 50);
    assert.ok(s.mainCourante.lignes.at(-1).texte.startsWith('Bloc 12 (diluant recycleur) analysé Trimix 10/50'), s.mainCourante.lignes.at(-1).texte);
    analyser('B2', 96, 0);
    assert.ok(s.mainCourante.lignes.at(-1).texte.endsWith('— ⚠ O2 à 96 % pour un bloc O2 recycleur (attendu au moins 98 %)'), 'avertissement, pas de refus');
    assert.strictEqual(s.blocs[1].etat, 'pret');
    analyser('B2', 99, 0);
    analyser('B3', 32, 0);
    const ligne = { kit: 'JJ-CCR', diluantId: 'B1', o2Id: 'B2', controle: true };
    const equipe = (lignes) => ({ type: 'equipe-ajouter', champs: { numero: '5', objectif: 'x', membres: [{ participantId: 'P1', role: 'chef', lignes }] } });
    refuse(() => appliquer(s, equipe([{ ...ligne, diluantId: 'B2', o2Id: 'B1' }]), T('09:00')), 'n\'est pas noté « diluant recycleur »');
    s = appliquer(s, equipe([ligne, { blocId: 'B3', controle: true }]), T('09:00'));
    const id = s.equipes[0].id;
    assert.deepStrictEqual([s.equipes[0].membres[0].lignes[0].diluantId, s.equipes[0].membres[0].lignes[0].o2Id], ['B1', 'B2']);
    refuse(() => appliquer(s, { type: 'bloc-analyser', id: 'B1', o2: 10, he: 50, par: 'Jean', verificateur: 'Paul', trsp: 'Marc' }, T('09:01')), 'équipe PL 5');
    s = appliquer(s, { type: 'equipe-entree', id, heure: T('09:05'), heureSortieEstimee: T('09:50') }, T('09:05'));
    const l = s.equipes[0].membres[0].lignes[0];
    assert.deepStrictEqual([l.pression, l.melange], ['200 / 190', 'Dil. Trimix 10/50 · O2 99 %']);
    assert.ok(s.mainCourante.lignes.at(-1).texte.endsWith('; Luc MARTIN : JJ-CCR (Dil. Trimix 10/50 · O2 99 %)'), s.mainCourante.lignes.at(-1).texte);
});

console.log(`✅ verif-equipes : ${n} vérifications`);
