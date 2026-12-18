// Vérifie le stockage en fichiers (fichier permanent, secours, sauvegardes)
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { creerStockage, MAX_SAUVEGARDES } = require('../serveur/stockage');
const { etatInitial, appliquer } = require('../serveur/actions');

let n = 0;
const ok = (nom, fn) => { fn(); n++; console.log('  ✓ ' + nom); };
const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-plongee-'));
const st = creerStockage(racine);

console.log('verif-stockage');
ok('fichier permanent : ajout, tri, modification, copie de la version précédente, suppression', () => {
    const b = st.enregistrerPlongeur(null, { nom: 'Martin', prenom: 'Luc' });
    const a = st.enregistrerPlongeur(null, { nom: 'Arnaud', prenom: 'Zoé', certificatMedical: '2026-03-01' });
    assert.deepStrictEqual(st.lireFichier().plongeurs.map(p => p.nom), ['ARNAUD', 'MARTIN']);
    st.enregistrerPlongeur(b.id, { nom: 'Martin', prenom: 'Luc', niveau: 'Moniteur' });
    assert.strictEqual(st.lireFichier().plongeurs.find(p => p.id === b.id).niveau, 'Moniteur');
    assert.ok(fs.existsSync(path.join(racine, 'fichier-plongeurs.bak')));
    st.supprimerPlongeur(a.id);
    assert.strictEqual(st.lireFichier().plongeurs.length, 1);
    assert.throws(() => st.enregistrerPlongeur('F99', { nom: 'x' }), e => e.refus);
    assert.throws(() => st.enregistrerPlongeur(null, { nom: '' }), e => e.refus);
});

ok('secours : écriture, lecture, liste, identifiant libre', () => {
    const e = etatInitial({ id: 'essai', nom: 'Essai', gestionnaire: 'Jean' }, new Date().toISOString());
    st.ecrireSecours('essai', e);
    assert.strictEqual(st.lireSecours('essai').secours.nom, 'Essai');
    assert.strictEqual(st.identifiantLibre('essai'), 'essai-2');
    assert.strictEqual(st.listerSecours()[0].nbLignes, 1);
    assert.throws(() => st.lireSecours('../x'), e => e.refus);
    assert.throws(() => st.lireSecours('absent'), e => e.refus);
});

ok('journal dans l\'ordre', () => {
    st.ajouterJournal('essai', { action: { type: 'a' } });
    st.ajouterJournal('essai', { action: { type: 'b' } });
    assert.deepStrictEqual(st.lireJournal('essai').map(x => x.action.type), ['a', 'b']);
});

ok(`sauvegardes : les ${MAX_SAUVEGARDES} plus récentes gardées, restauration`, () => {
    const premier = st.sauvegarder('essai');
    let e = st.lireSecours('essai');
    e = appliquer(e, { type: 'mc-ajouter', texte: 'ligne ajoutée' }, new Date().toISOString());
    st.ecrireSecours('essai', e);
    for (let i = 0; i < MAX_SAUVEGARDES + 3; i++) { const t = Date.now(); while (Date.now() === t) { /* une sauvegarde par milliseconde */ } st.sauvegarder('essai'); }
    assert.strictEqual(st.listerSauvegardes('essai').length, MAX_SAUVEGARDES);
    assert.ok(!st.listerSauvegardes('essai').includes(premier));
    const ancienne = st.listerSauvegardes('essai').at(-1);
    const remis = st.restaurer('essai', ancienne);
    assert.strictEqual(remis.mainCourante.lignes.length, 2);
    assert.throws(() => st.restaurer('essai', '../secours.json'), e => e.refus);
});

fs.rmSync(racine, { recursive: true, force: true });
console.log(`✅ verif-stockage : ${n} vérifications`);
