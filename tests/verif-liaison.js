// ============================================
// VÉRIFICATION : liaison avec le PC (lot 5), avec le VRAI serveur de l'application SSF
// ============================================
// L'application SSF (dossier voisin ..\SSF, ou SSF_APPLI) tourne ici sans fenêtre : moteur, serveur
// et canal réseau, avec un code de session. SSF Plongée s'y connecte et :
// 1. mauvais code → « code », rien n'est envoyé ;
// 2. poste en consultation au PC → rien n'est envoyé ; passage en saisie → les lignes partent ;
// 3. seules les lignes Équipes / Gaz / Charges / Incident partent, catégorie « plongee », sans équipe
//    ni point phone, numérotées par le PC, Incident = important ; « envoyée » dans SSF Plongée ;
// 4. correction → la ligne reçue est corrigée au PC (ancien texte gardé), pas de nouvelle ligne ;
// 5. une ligne reçue deux fois n'est gardée qu'une fois au PC ;
// 6. équipes du PC connues de SSF Plongée, y compris une équipe créée pendant la liaison ;
// 7. PC hors de portée → la ligne attend, puis part au retour du PC ;
// 8. sauveteurs sur site au PC (arrivés, pas repartis) avec leur spécialité, suivis en direct.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const WebSocket = require('ws');
const { demarrerServeur } = require('../serveur/serveur');

const APPLI_SSF = process.env.SSF_APPLI || path.join(__dirname, '..', '..', 'SSF');
if (!fs.existsSync(path.join(APPLI_SSF, 'serveur', 'canal.js'))) {
    console.log(`⚠ verif-liaison : application SSF introuvable (${APPLI_SSF}), vérification sautée`);
    process.exit(0);
}
const ssfServeur = require(path.join(APPLI_SSF, 'serveur', 'serveur'));
const { creerMoteur } = require(path.join(APPLI_SSF, 'serveur', 'moteur'));
const { creerCanal } = require(path.join(APPLI_SSF, 'serveur', 'canal'));

const JETON = 'jeton-principal';
const CODE = '246810';
const attendre = (ms) => new Promise(r => setTimeout(r, ms));
const jusqua = async (condition, quoi, ms = 8000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) { if (await condition()) return; await attendre(100); }
    throw new Error('Délai dépassé : ' + quoi);
};

const requete = (base, methode, chemin, corps) => new Promise((ok, ko) => {
    const u = new URL(chemin, base);
    const donnees = corps === undefined ? null : Buffer.from(JSON.stringify(corps));
    const req = http.request(u, { method: methode, headers: donnees ? { 'Content-Type': 'application/json', 'Content-Length': donnees.length } : {} }, (res) => {
        let t = ''; res.setEncoding('utf8'); res.on('data', c => { t += c; });
        res.on('end', () => { const j = t ? JSON.parse(t) : null; if (res.statusCode >= 400) ko(new Error(j && j.erreur)); else ok(j); });
    });
    req.on('error', ko);
    if (donnees) req.write(donnees);
    req.end();
});

(async () => {
    const dossierPC = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-pc-'));
    const dossierPL = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-plongee-liaison-'));
    let n = 0;
    const ok = (libelle) => { n++; console.log('  ✔ ' + libelle); };
    let pc = null, plongee = null, principal = null;
    const saisie = { actif: false, active: () => saisie.actif, changer: (a) => { saisie.actif = a; } };
    const session = { code: () => CODE, codePartenaire: () => null, roleDe: () => undefined, definirRole: () => {}, changerCode: () => {} };
    const moteur = creerMoteur({ racineApp: APPLI_SSF, racineDonnees: dossierPC, delaiEcritureMs: 20 });

    // Démarre (ou redémarre, même port) le serveur et le canal du PC, avec le poste principal connecté
    const demarrerPC = async (port = 0) => {
        const srv = await ssfServeur.demarrerServeur({ racine: APPLI_SSF, port, essais: 0 });
        const canal = creerCanal({ serveurHttp: srv.serveur, moteur, jetonPrincipal: JETON, versionApp: 'test', saisie, session });
        const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/canal?jeton=${JETON}&poste=principal`);
        await new Promise((o, k) => { ws.on('open', o); ws.on('error', k); });
        ws.on('message', () => {});
        return { srv, canal, ws, port: srv.port };
    };
    const arreterPC = async () => {
        pc.ws.terminate(); pc.canal.fermer();
        await new Promise(o => { pc.srv.serveur.close(() => o()); pc.srv.serveur.closeAllConnections && pc.srv.serveur.closeAllConnections(); });
    };
    const lignesPC = () => moteur.actif().donnees.events.filter(e => e.categorie === 'plongee');

    try {
        // ===== PC : secours ouvert, Équipe 2 « plongeur »
        pc = await demarrerPC();
        principal = pc.ws;
        principal.send(JSON.stringify({ type: 'ouvrir', rescueId: 'gouffre-liaison', donneesSiNouveau: { missionInfo: { nomCavite: 'Gouffre du Soit', commune: 'Montmahoux' } } }));
        await jusqua(() => moteur.actif() && moteur.actif().rescueId === 'gouffre-liaison', 'secours ouvert au PC');
        const h = new Date().toISOString();
        const equipe = (num, mission) => ({ id: `T${num}`, name: `Équipe ${num}`, mission, ordreMission: '', typeMission: mission, lieu: 'souterre', members: [], createdAt: h, status: 'active', dissolvedAt: null, history: [] });
        moteur.appliquer({ type: 'EQUIPES/CREER', equipe: equipe(2, 'plongeur'), horodatage: h, evenements: [] });
        let idEv = 0;
        const ligne = () => ({ horodatage: new Date().toISOString(), idEvenement: `ev-${++idEv}` });
        [['S1', 'VICTOR Christophe', 'CE évacuation, Plongeur'], ['S2', 'BRAVO Bob', 'Eq évacuation'], ['S3', 'LE GALL Anne-Marie', 'Plongeur'], ['S4', 'ABSENT Paul', 'Plongeur']]
            .forEach(([id, name, role]) => moteur.appliquer({ type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur: { id, name, role, SSF: '25' } }));
        moteur.appliquer({ type: 'SAUVETEURS/ARRIVEE', ids: ['S1', 'S2', 'S3'], activites: {}, ...ligne() });
        moteur.appliquer({ type: 'SAUVETEURS/DEPART', ids: ['S3'], ...ligne() });
        // Appel de l'équipe 2 depuis un point phone, déjà noté au PC avant la connexion
        const appel = (n, point, iso) => ({ id: `appel-${n}-${iso}`, numero: '#AUTO', isoTimestamp: iso, equipe: `Équipe ${n}`, pointPhone: point, evenement: 'Appel', categorie: 'communication' });
        moteur.appliquer({ type: 'MC/AJOUTER', evenement: appel(2, 'B - Puits P40', '2026-12-18T10:00:00.000Z') });

        // ===== SSF Plongée : secours, lignes
        plongee = await demarrerServeur({ racine: dossierPL, delaiReconnexionMs: 300 });
        const base = plongee.url;
        const s = await requete(base, 'POST', '/api/secours', { nom: 'Gouffre du Soit', commune: 'Montmahoux', gestionnaire: 'Jean Dupont' });
        const id = s.secours.id;
        const action = (a) => requete(base, 'POST', `/api/secours/${id}/action`, a);
        await action({ type: 'mc-ajouter', categorie: 'Gaz', texte: 'Bloc 7 analysé : Trimix 18/45' });
        await action({ type: 'mc-ajouter', categorie: 'Divers', texte: 'Café au poste plongée' });
        await action({ type: 'mc-ajouter', categorie: 'Incident', texte: 'Fuite détendeur sur le bloc 4' });
        const liaison = () => requete(base, 'GET', '/api/liaison');
        assert.strictEqual((await liaison()).statut, 'arretee');

        // 1. Mauvais code
        await assert.rejects(requete(base, 'POST', '/api/liaison', { adresse: `127.0.0.1:${pc.port}`, code: '12', secoursId: id }), /6 chiffres/);
        await requete(base, 'POST', '/api/liaison', { adresse: `http://127.0.0.1:${pc.port}/?code=111111`, secoursId: id });
        await jusqua(async () => (await liaison()).statut === 'code', 'mauvais code signalé');
        assert.strictEqual(lignesPC().length, 0);
        ok('mauvais code (pris dans l\'adresse du code QR) : refusé, rien n\'est envoyé');

        // 2. Bon code, poste en consultation, puis en saisie
        await requete(base, 'POST', '/api/liaison', { adresse: `127.0.0.1:${pc.port}`, code: CODE, secoursId: id });
        await jusqua(async () => (await liaison()).statut === 'connectee', 'connecté');
        let l = await liaison();
        assert.strictEqual(l.role, 'consultation');
        assert.strictEqual(l.enAttente, 2);
        assert.strictEqual(l.secoursPC, 'Gouffre du Soit — Montmahoux');
        await attendre(400);
        assert.strictEqual(lignesPC().length, 0);
        principal.send(JSON.stringify({ type: 'saisieDistante', actif: true }));
        await jusqua(() => lignesPC().length === 2, 'lignes reçues au PC');
        ok('poste en consultation : rien ne part ; en saisie : les lignes partent');

        // 3. Forme des lignes reçues
        const [gaz, incident] = lignesPC();
        assert.match(gaz.evenement, /^PLG-002 \(\d\d:\d\d\) · Bloc 7 analysé : Trimix 18\/45$/);
        assert.match(incident.evenement, /^PLG-004 \(\d\d:\d\d\) · Fuite détendeur/);
        assert.strictEqual(gaz.secretaire, 'SSF Plongée');
        assert.ok(gaz.poste.startsWith('SSF Plongée'), gaz.poste);
        assert.ok(!gaz.equipe && !gaz.pointPhone, 'ni équipe ni point phone');
        assert.ok(/^\d{3}$/.test(gaz.numero) && /^\d{3}$/.test(incident.numero), `numéros du PC : ${gaz.numero}, ${incident.numero}`);
        assert.deepStrictEqual([gaz.messageImportant, incident.messageImportant], [false, true]);
        assert.ok(!moteur.actif().donnees.events.some(e => /Café/.test(e.evenement)), 'ligne Divers restée au poste plongée');
        await jusqua(async () => (await liaison()).enAttente === 0, 'plus rien en attente');
        let etat = await requete(base, 'GET', `/api/secours/${id}`);
        assert.deepStrictEqual(etat.mainCourante.lignes.map(x => x.envoi), ['local', 'envoyee', 'local', 'envoyee']);
        ok('catégorie Plongée, n° du PC, sans équipe ni point phone, Incident important, Divers non envoyé');

        // 4. Correction
        await action({ type: 'mc-corriger', numero: 'PLG-002', texte: 'Bloc 7 analysé : Trimix 18/40' });
        await jusqua(() => /18\/40$/.test(lignesPC()[0].evenement), 'correction reçue');
        const corrigee = lignesPC()[0];
        assert.strictEqual(lignesPC().length, 2);
        assert.strictEqual(corrigee.corrections.length, 1);
        assert.ok(/18\/45$/.test(corrigee.corrections[0].avant.evenement));
        ok('correction : ligne du PC corrigée, ancien texte gardé, pas de nouvelle ligne');

        // 5. Ligne reçue deux fois
        const avant = moteur.actif().donnees.events.length;
        moteur.appliquer({ type: 'MC/AJOUTER', evenement: { ...gaz, evenement: 'doublon' } });
        assert.strictEqual(moteur.actif().donnees.events.length, avant);
        ok('ligne déjà reçue : ignorée par le PC');

        // 6. Équipes du PC (dont une créée pendant la liaison, par le poste principal)
        l = await liaison();
        assert.deepStrictEqual(l.equipesPC.map(t => [t.numero, t.mission, t.active]), [[2, 'plongeur', true]]);
        principal.send(JSON.stringify({ type: 'action', ref: 'x', action: { type: 'EQUIPES/CREER', equipe: equipe(5, 'Plongée S2'), horodatage: h, evenements: [] } }));
        await jusqua(async () => (await liaison()).equipesPC.some(t => t.numero === 5), 'équipe 5 connue');
        ok('équipes du PC connues de SSF Plongée (Équipe 2, puis Équipe 5 créée pendant la liaison)');

        // 8. Sauveteurs sur site
        const surSite = async () => (await liaison()).sauveteursPC.map(s => [s.id, s.nom, s.prenom, s.plongeur, s.ssf]);
        assert.deepStrictEqual(await surSite(), [['S2', 'BRAVO', 'Bob', false, '25'], ['S1', 'VICTOR', 'Christophe', true, '25']]);
        principal.send(JSON.stringify({ type: 'action', ref: 'a1', action: { type: 'SAUVETEURS/ARRIVEE', ids: ['S3', 'S4'], activites: {}, ...ligne() } }));
        principal.send(JSON.stringify({ type: 'action', ref: 'a2', action: { type: 'SAUVETEURS/DEPART', ids: ['S2'], ...ligne() } }));
        principal.send(JSON.stringify({ type: 'action', ref: 'a3', action: { type: 'SAUVETEURS/LISTE_MODIFIER', id: 'S4', name: 'ABSENT Paul', role: 'Logistique', SSF: '39' } }));
        await jusqua(async () => (await liaison()).sauveteursPC.length === 3 && (await liaison()).sauveteursPC.some(s => s.id === 'S4' && !s.plongeur), 'arrivées et départs suivis');
        assert.deepStrictEqual(await surSite(), [['S4', 'ABSENT', 'Paul', false, '39'], ['S3', 'LE GALL', 'Anne-Marie', true, '25'], ['S1', 'VICTOR', 'Christophe', true, '25']]);
        // 9. Appels des équipes depuis un point phone (dernier contact noté au PC)
        assert.deepStrictEqual((await liaison()).contactsPC, { 2: { heure: '2026-12-18T10:00:00.000Z', point: 'B - Puits P40' } });
        principal.send(JSON.stringify({ type: 'action', ref: 'p1', action: { type: 'MC/AJOUTER', evenement: appel(2, 'C - Après S1', '2026-12-18T11:30:00.000Z') } }));
        principal.send(JSON.stringify({ type: 'action', ref: 'p2', action: { type: 'MC/AJOUTER', evenement: { ...appel(2, 'A - Entrée', '2026-12-18T09:00:00.000Z'), id: 'ancien' } } }));
        await jusqua(async () => ((await liaison()).contactsPC[2] || {}).point === 'C - Après S1', 'appel suivi en direct');
        assert.strictEqual((await liaison()).contactsPC[2].heure, '2026-12-18T11:30:00.000Z', 'un appel plus ancien ne remplace pas le dernier');
        ok('sauveteurs sur site au PC (départs exclus), spécialité « Plongeur », suivis en direct (arrivée, départ, modification) ; dernier appel de chaque équipe depuis un point phone');

        // 7. PC hors de portée puis de retour
        const port = pc.port;
        await arreterPC();
        await jusqua(async () => (await liaison()).statut === 'hors-portee', 'hors de portée');
        await action({ type: 'mc-ajouter', categorie: 'Charges', texte: 'Charge C1 déposée au S1' });
        assert.strictEqual((await liaison()).enAttente, 1);
        pc = await demarrerPC(port);
        principal = pc.ws;
        await jusqua(() => lignesPC().some(e => /Charge C1/.test(e.evenement)), 'ligne partie au retour du PC');
        await jusqua(async () => (await liaison()).enAttente === 0, 'plus rien en attente');
        ok('PC hors de portée : la ligne attend, puis part au retour du PC');

        // 8. Dossier du PC passé en exercice, secours réel ici : rien ne part, puis tout part une fois revenu en secours
        l = await liaison();
        assert.strictEqual(l.typePC, 'reel');
        assert.strictEqual(l.discordance, false);
        const infos = (typeSecours) => principal.send(JSON.stringify({ type: 'action', ref: 'i', action: { type: 'SECOURS/DEFINIR_INFOS', missionInfo: { typeSecours, nomCavite: 'Gouffre du Soit', commune: 'Montmahoux' } } }));
        infos('exercice');
        await jusqua(async () => (await liaison()).discordance, 'discordance signalée');
        await action({ type: 'mc-ajouter', categorie: 'Incident', texte: 'Ligne en attente de discordance' });
        await attendre(500);
        l = await liaison();
        assert.deepStrictEqual([l.typePC, l.typeIci, l.enAttente], ['exercice', 'reel', 1]);
        assert.ok(!lignesPC().some(e => /discordance/.test(e.evenement)), 'rien envoyé au dossier d\'exercice');
        infos('secours');
        await jusqua(() => lignesPC().some(e => /discordance/.test(e.evenement)), 'ligne partie une fois les types identiques');
        assert.strictEqual((await liaison()).discordance, false);
        ok('exercice d\'un côté, secours réel de l\'autre : rien ne part, les lignes attendent');

        // Arrêt de la liaison
        await requete(base, 'POST', '/api/liaison/arreter');
        assert.strictEqual((await liaison()).statut, 'arretee');

        console.log(`✅ verif-liaison : ${n} vérifications (avec l'application SSF de ${APPLI_SSF})`);
    } catch (e) {
        console.error('❌ verif-liaison :', e);
        process.exitCode = 1;
    } finally {
        if (plongee) await plongee.fermer();
        if (pc) { try { await arreterPC(); } catch (e) { /* déjà arrêté */ } }
        moteur.fermer();
        setTimeout(() => process.exit(), 200);
    }
})();
