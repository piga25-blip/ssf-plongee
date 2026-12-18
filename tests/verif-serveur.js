// Vérifie le serveur intégré : écrans servis, interface de données, export et import
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { demarrerServeur } = require('../serveur/serveur');

(async () => {
    console.log('verif-serveur');
    const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-plongee-srv-'));
    const srv = await demarrerServeur({ racine, version: '9.9.9' });
    const appel = async (methode, adresse, corps) => {
        const r = await fetch(srv.url + adresse.replace(/^\//, ''), { method: methode, headers: { 'Content-Type': 'application/json' }, body: corps === undefined ? undefined : JSON.stringify(corps) });
        return { code: r.status, donnees: await r.json().catch(() => null), entetes: r.headers };
    };
    let n = 0;
    const ok = async (nom, fn) => { await fn(); n++; console.log('  ✓ ' + nom); };
    try {
        await ok('écrans servis, chemins hors du dossier refusés', async () => {
            const r = await fetch(srv.url);
            assert.strictEqual(r.status, 200);
            assert.ok((await r.text()).includes('id="racine"'));
            assert.strictEqual((await fetch(srv.url + 'js/app.js')).status, 200);
            assert.notStrictEqual((await fetch(srv.url + '..%2Fmain.js')).status, 200);
            assert.strictEqual((await appel('GET', 'api/etat')).donnees.version, '9.9.9');
        });

        let id;
        await ok('nouveau secours, action, erreur lisible', async () => {
            const r = await appel('POST', 'api/secours', { nom: 'Source du Lison', gestionnaire: 'Jean', dateDebut: '2026-12-18' });
            id = r.donnees.secours.id;
            assert.strictEqual(id, '2026-12-18-source-du-lison');
            const r2 = await appel('POST', 'api/secours', { nom: 'Source du Lison', gestionnaire: 'Jean', dateDebut: '2026-12-18' });
            assert.strictEqual(r2.donnees.secours.id, '2026-12-18-source-du-lison-2');
            const a = await appel('POST', `api/secours/${id}/action`, { type: 'mc-ajouter', categorie: 'Incident', texte: 'Détendeur du bloc 9 défectueux' });
            assert.strictEqual(a.donnees.mainCourante.lignes.at(-1).envoi, 'a-envoyer');
            const e = await appel('POST', `api/secours/${id}/action`, { type: 'mc-ajouter', texte: '' });
            assert.strictEqual(e.code, 400);
            assert.ok(e.donnees.erreur.includes('vide'));
            assert.strictEqual((await appel('GET', 'api/secours')).donnees.length, 2);
            assert.strictEqual(srv.stockage.lireJournal(id).length, 2);
        });

        await ok('fichier des plongeurs', async () => {
            const p = (await appel('POST', 'api/plongeurs', { fiche: { nom: 'Martin', prenom: 'Luc' } })).donnees;
            assert.strictEqual(p.id, 'F1');
            assert.strictEqual((await appel('GET', 'api/plongeurs')).donnees.plongeurs.length, 1);
            assert.strictEqual((await appel('DELETE', 'api/plongeurs/F1')).code, 200);
            assert.strictEqual((await appel('DELETE', 'api/plongeurs/F1')).code, 400);
        });

        await ok('sauvegarde, export puis import sous un nouvel identifiant', async () => {
            assert.ok((await appel('POST', `api/secours/${id}/sauvegarder`, {})).donnees.nom);
            assert.strictEqual((await appel('GET', `api/secours/${id}/sauvegardes`)).donnees.length, 1);
            const ex = await appel('GET', `api/secours/${id}/export`);
            assert.ok(ex.entetes.get('content-disposition').includes('attachment'));
            assert.strictEqual(ex.donnees.format, 'ssf-plongee-secours');
            const im = await appel('POST', 'api/secours/importer', ex.donnees);
            assert.strictEqual(im.donnees.secours.id, '2026-12-18-source-du-lison-3');
            assert.strictEqual(im.donnees.mainCourante.lignes.length, 2);
            assert.strictEqual((await appel('POST', 'api/secours/importer', { autre: 1 })).code, 400);
        });

        await ok('adresse inconnue', async () => {
            assert.strictEqual((await appel('GET', 'api/rien')).code, 404);
            assert.strictEqual((await appel('GET', 'api/secours/absent')).code, 400);
        });
    } finally {
        await srv.fermer();
        fs.rmSync(racine, { recursive: true, force: true });
    }
    console.log(`✅ verif-serveur : ${n} vérifications`);
})().catch(e => { console.error('❌', e); process.exit(1); });
