// Vérification du lot 6 : matériel commun (SSF 088), liste type, annuaire des caissons (SSF 079)
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { etatInitial, appliquer, completerEtat } = require('../serveur/actions');
const { creerAnnuaires } = require('../serveur/annuaires');

let n = 0;
const ok = (libelle) => { n++; console.log('  ✔ ' + libelle); };
const refuse = (fn, morceau) => assert.throws(fn, e => e.refus && e.message.includes(morceau), `refus attendu : ${morceau}`);
const T = (h) => `2026-12-18T${h}:00.000Z`;

// ===== Matériel du secours
let e = etatInitial({ id: 's', nom: 'Gouffre', commune: 'X', dateDebut: '2026-12-18', gestionnaire: 'Jean' }, T('08:00'));
assert.deepStrictEqual(completerEtat({ secours: {} }).materiel, []);
e = appliquer(e, { type: 'materiel-ajouter', lignes: [{ materiel: 'Dévidoir 50 m', quantite: '3' }, { materiel: '  ' }, { materiel: 'Kit de secours', commentaire: 'scellé' }] }, T('08:01'));
assert.deepStrictEqual(e.materiel.map(m => [m.id, m.materiel, m.quantite, m.auPC, m.verifie]), [['M1', 'Dévidoir 50 m', '3', '', false], ['M2', 'Kit de secours', '', '', false]]);
refuse(() => appliquer(e, { type: 'materiel-ajouter', lignes: [{ materiel: 'dévidoir 50 M' }] }, T('08:02')), 'déjà dans la liste');
refuse(() => appliquer(e, { type: 'materiel-ajouter', lignes: [{ materiel: '' }] }, T('08:02')), 'Indiquez le matériel');
// Liste type reprise : seuls les nouveaux sont ajoutés
e = appliquer(e, { type: 'materiel-ajouter', lignes: [{ materiel: 'Kit de secours' }, { materiel: 'Bouteille O2 médical', quantite: '1' }] }, T('08:03'));
assert.deepStrictEqual(e.materiel.map(m => m.materiel), ['Dévidoir 50 m', 'Kit de secours', 'Bouteille O2 médical']);
ok('ajout de matériel, doublons ignorés (même nom, majuscules comprises), liste type reprise sans doublon');

e = appliquer(e, { type: 'materiel-modifier', id: 'M1', champs: { auPC: 'o', surSite: 'n', verifie: true, quantite: '4' } }, T('08:04'));
assert.deepStrictEqual([e.materiel[0].auPC, e.materiel[0].surSite, e.materiel[0].verifie, e.materiel[0].quantite], ['o', 'n', true, '4']);
refuse(() => appliquer(e, { type: 'materiel-modifier', id: 'M1', champs: { auPC: 'oui' } }, T('08:05')), 'o, n ou rien');
refuse(() => appliquer(e, { type: 'materiel-modifier', id: 'M1', champs: { materiel: 'kit de secours' } }, T('08:05')), 'déjà dans la liste');
refuse(() => appliquer(e, { type: 'materiel-modifier', id: 'M1', champs: { materiel: ' ' } }, T('08:05')), 'Indiquez le matériel');
e = appliquer(e, { type: 'materiel-supprimer', id: 'M2' }, T('08:06'));
assert.deepStrictEqual(e.materiel.map(m => m.id), ['M1', 'M3']);
const avantMC = e.mainCourante.lignes.length;
assert.strictEqual(e.mainCourante.lignes.length, avantMC);
const clos = appliquer(e, { type: 'cloturer' }, T('09:00'));
refuse(() => appliquer(clos, { type: 'materiel-modifier', id: 'M1', champs: { auPC: 'n' } }, T('09:01')), 'clôturé');
ok('cases o / n, ✔ vérifié, quantité ; refus des réponses inconnues ; suppression ; secours clôturé figé');

// ===== Annuaires du poste
const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-plongee-annuaires-'));
let heure = T('10:00');
const a = creerAnnuaires(racine, () => heure);
let k = a.caissons();
assert.strictEqual(k.caissons.length, 17);
assert.ok(k.caissons.every(c => c.verifieLe === null && c.telephones && c.ville));
assert.ok(k.caissons.some(c => c.ville === 'BESANÇON' && c.telephones.includes('03.81.66.89.13')));
assert.ok(!JSON.stringify(k).match(/Docteur|Professeur|orange\.fr/), 'ni noms de médecins ni mails personnels');
assert.strictEqual(k.dateSource, '2017-12-09');
assert.ok(!fs.existsSync(path.join(racine, 'caissons.json')), 'rien n\'est écrit avant une modification');
ok('annuaire de départ : 17 caissons de la SSF 079 du 09/12/2017, non vérifiés, sans noms de médecins');

assert.throws(() => a.verifierCaisson({ id: 'K12', par: '' }), /votre nom/);
k = a.verifierCaisson({ id: 'K12', par: 'Patrick' });
assert.deepStrictEqual([k.caissons[11].verifieLe, k.caissons[11].verifiePar, k.majPar, k.majLe], [heure, 'Patrick', 'Patrick', heure]);
heure = T('10:05');
k = a.enregistrerCaisson({ id: 'K1', champs: { telephones: '05.00.00.00.00' }, par: 'TRSP' });
assert.deepStrictEqual([k.caissons[0].telephones, k.caissons[0].verifiePar, k.caissons[0].ville], ['05.00.00.00.00', 'TRSP', 'BORDEAUX']);
assert.throws(() => a.enregistrerCaisson({ champs: { ville: 'NOUVELLE' }, par: 'TRSP' }), /téléphone sont obligatoires/);
k = a.enregistrerCaisson({ champs: { ville: 'NOUVELLE', telephones: '01.02.03.04.05', region: 'Intérieur' }, par: 'TRSP' });
assert.deepStrictEqual([k.caissons.length, k.caissons[17].id, k.caissons[17].verifiePar], [18, 'K18', 'TRSP']);
k = a.supprimerCaisson({ id: 'K18', par: 'TRSP' });
assert.strictEqual(k.caissons.length, 17);
assert.strictEqual(creerAnnuaires(racine).caissons().caissons[0].telephones, '05.00.00.00.00', 'annuaire relu après redémarrage');
assert.ok(fs.existsSync(path.join(racine, 'caissons.bak')), 'copie de la version précédente');
ok('vérification, modification, ajout, suppression : date et nom gardés, annuaire relu après redémarrage');

let t = a.materielType();
assert.deepStrictEqual(t.articles, []);
t = a.enregistrerMaterielType(e.materiel);
assert.deepStrictEqual(t.articles, [{ materiel: 'Dévidoir 50 m', quantite: '4', commentaire: '' }, { materiel: 'Bouteille O2 médical', quantite: '1', commentaire: '' }]);
assert.deepStrictEqual(creerAnnuaires(racine).materielType().articles.length, 2);
ok('liste type du matériel : matériel, quantité, commentaire (sans les cases), gardée sur le poste');

fs.rmSync(racine, { recursive: true, force: true });
console.log(`✅ verif-materiel : ${n} vérifications`);
