// Essai à l'écran de la liaison avec le PC (lot 5) : le vrai programme SSF Plongée (Electron) et le
// vrai serveur de l'application SSF (sans fenêtre, dossier voisin ..\SSF ou SSF_APPLI).
// 1. bouton « 📡 PC : pas de liaison », fenêtre de liaison, connexion avec adresse et code ;
// 2. ligne Gaz saisie → « Envoyée au PC » et présente dans la main courante du PC ;
// 3. fiche 087 : le n° d'équipe se choisit dans la liste des équipes du PC ;
// 4. PC arrêté → « PC : hors de portée ».
// Captures dans tests/sortie/ (12-liaison, 13-equipe-du-pc).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');
const { _electron: electron } = require('playwright-core');

const SORTIE = path.join(__dirname, 'sortie');
const APPLI_SSF = process.env.SSF_APPLI || path.join(__dirname, '..', '..', 'SSF');
if (!fs.existsSync(path.join(APPLI_SSF, 'serveur', 'canal.js'))) {
    console.log(`⚠ verif-liaison-ecran : application SSF introuvable (${APPLI_SSF}), vérification sautée`);
    process.exit(0);
}
const ssfServeur = require(path.join(APPLI_SSF, 'serveur', 'serveur'));
const { creerMoteur } = require(path.join(APPLI_SSF, 'serveur', 'moteur'));
const { creerCanal } = require(path.join(APPLI_SSF, 'serveur', 'canal'));
const CODE = '135790';

(async () => {
    console.log('verif-liaison-ecran');
    fs.mkdirSync(SORTIE, { recursive: true });
    // ===== PC : serveur SSF, saisie autorisée, Équipe 2 « plongeur »
    const dossierPC = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-pc-ecran-'));
    const moteur = creerMoteur({ racineApp: APPLI_SSF, racineDonnees: dossierPC, delaiEcritureMs: 20 });
    const srv = await ssfServeur.demarrerServeur({ racine: APPLI_SSF, port: 0 });
    const canal = creerCanal({ serveurHttp: srv.serveur, moteur, jetonPrincipal: 'J', versionApp: 'test',
        saisie: { active: () => true, changer: () => {} },
        session: { code: () => CODE, codePartenaire: () => null, roleDe: () => undefined, definirRole: () => {}, changerCode: () => {} } });
    const principal = new WebSocket(`ws://127.0.0.1:${srv.port}/canal?jeton=J&poste=principal`);
    await new Promise((o, k) => { principal.on('open', o); principal.on('error', k); });
    principal.send(JSON.stringify({ type: 'ouvrir', rescueId: 'gouffre-ecran', donneesSiNouveau: { missionInfo: { nomCavite: 'Gouffre du Soit', commune: 'Montmahoux' } } }));
    await new Promise(r => setTimeout(r, 500));
    const h = new Date().toISOString();
    [['S1', 'VICTOR Christophe', 'CE évacuation, Plongeur'], ['S2', 'BRAVO Bob', 'Eq évacuation'], ['S3', 'MARTIN Luc', 'Plongeur']]
        .forEach(([sid, name, role]) => moteur.appliquer({ type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur: { id: sid, name, role, SSF: '25' } }));
    moteur.appliquer({ type: 'SAUVETEURS/ARRIVEE', ids: ['S1', 'S2', 'S3'], activites: {}, horodatage: new Date().toISOString(), idEvenement: 'ev-1' });
    moteur.appliquer({ type: 'EQUIPES/CREER', equipe: { id: 'T2', name: 'Équipe 2', mission: 'plongeur', members: [], createdAt: h, status: 'active', dissolvedAt: null, history: [] }, horodatage: h, evenements: [] });

    const donnees = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-plongee-liaison-ecran-'));
    const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..')], env: { ...process.env, SSF_PLONGEE_DONNEES: donnees } });
    let n = 0;
    const ok = async (nom, fn) => { await fn(); n++; console.log('  ✓ ' + nom); };
    const page = await app.firstWindow();
    const erreurs = [];
    page.on('pageerror', e => erreurs.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('status of 400')) erreurs.push(m.text()); });
    page.on('dialog', d => { erreurs.push('boîte du système : ' + d.message()); d.dismiss(); });
    const photo = (nom) => page.screenshot({ path: path.join(SORTIE, nom + '.png') });
    const fenetre = () => page.locator('.fenetre');
    const bouton = () => page.locator('button.liaison');
    try {
        await page.setViewportSize({ width: 1280, height: 820 });
        await page.getByRole('button', { name: /Opérationnel/ }).click();
        await page.getByRole('button', { name: '+ Nouveau secours' }).click();
        await fenetre().getByLabel('Cavité').fill('Gouffre du Soit');
        await fenetre().getByLabel('Commune').fill('Montmahoux');
        await fenetre().getByLabel('Gestionnaire plongée').fill('Jean Dupont');
        await fenetre().getByRole('button', { name: 'Ouvrir le poste plongée' }).click();
        await page.getByRole('heading', { name: /Gouffre du Soit/ }).waitFor();

        await ok('connexion au PC depuis la fenêtre de liaison', async () => {
            await bouton().filter({ hasText: 'PC : pas de liaison' }).waitFor();
            await bouton().click();
            await fenetre().getByLabel('Adresse du PC').fill(`localhost:${srv.port}`);
            await fenetre().getByLabel('Code de session').fill(CODE);
            await fenetre().getByRole('button', { name: 'Se connecter au PC' }).click();
            await fenetre().getByText('Gouffre du Soit — Montmahoux').waitFor({ timeout: 10000 });
            await fenetre().getByText(/Équipe 2.*plongeur/).waitFor();
            await photo('12-liaison');
            await fenetre().locator('.fenetre-pied').getByRole('button', { name: 'Fermer', exact: true }).click();
            await bouton().filter({ hasText: 'PC : connecté' }).waitFor();
        });

        await ok('inscription depuis la liste des arrivés au PC (plongeurs seulement, plusieurs à la fois)', async () => {
            await page.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }).click();
            await fenetre().getByRole('button', { name: '📡 Arrivés au PC (3)' }).waitFor();
            const noms = () => fenetre().locator('.liste-choix .choix strong').allInnerTexts();
            assert.deepStrictEqual(await noms(), ['MARTIN', 'VICTOR'], 'plongeurs seulement');
            await fenetre().getByLabel('Plongeurs seulement (spécialité « Plongeur » au PC)').uncheck();
            assert.deepStrictEqual(await noms(), ['BRAVO', 'MARTIN', 'VICTOR']);
            await fenetre().getByLabel('Plongeurs seulement (spécialité « Plongeur » au PC)').check();
            await fenetre().getByLabel('VICTOR Christophe').check();
            await fenetre().getByLabel('MARTIN Luc').check();
            await fenetre().getByText('2 personnes cochées, ajoutées comme plongeurs.').waitFor();
            await photo('16-arrives-au-pc');
            await fenetre().getByRole('button', { name: 'Ajouter au secours' }).click();
            await page.locator('td', { hasText: 'VICTOR' }).waitFor();
            await page.locator('td', { hasText: 'MARTIN' }).waitFor();
            // Porteur : la case « plongeurs seulement » se décoche ; les inscrits ne sont plus proposés
            await page.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }).click();
            await fenetre().getByRole('button', { name: '🎒 Porteur' }).click();
            assert.deepStrictEqual(await noms(), ['BRAVO']);
            await fenetre().getByLabel('BRAVO Bob').check();
            await fenetre().getByRole('button', { name: 'Ajouter au secours' }).click();
            await page.locator('tr', { hasText: 'BRAVO' }).filter({ hasText: '🎒 Porteur' }).waitFor();
            const f = JSON.parse(fs.readFileSync(path.join(donnees, 'fichier-plongeurs.json'), 'utf8'));
            assert.deepStrictEqual(f.plongeurs.map(p => [p.nom, p.prenom, p.club]), [['BRAVO', 'Bob', 'SSF 25'], ['MARTIN', 'Luc', 'SSF 25'], ['VICTOR', 'Christophe', 'SSF 25']]);
        });

        await ok('ligne Gaz envoyée au PC', async () => {
            await page.getByRole('tab', { name: '📋 Main courante' }).click();
            await page.getByLabel('Catégorie').selectOption('Gaz');
            await page.getByPlaceholder('Ce qui se passe…').fill('Bloc 7 analysé 18/45, prêt');
            await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
            await page.locator('tr', { hasText: 'Bloc 7 analysé' }).filter({ hasText: 'Envoyée au PC' }).waitFor({ timeout: 10000 });
            const recue = moteur.actif().donnees.events.find(e => e.categorie === 'plongee');
            assert.ok(recue && /^PLG-\d{3} \(\d\d:\d\d\) · Bloc 7 analysé 18\/45, prêt$/.test(recue.evenement), recue && recue.evenement);
        });

        await ok('n° d\'équipe choisi dans la liste des équipes du PC', async () => {
            await page.getByRole('tab', { name: '🌊 Équipes plongée' }).click();
            await page.getByRole('button', { name: '+ Nouvelle équipe plongée' }).click();
            const choix = fenetre().getByLabel('Équipe du PC');
            assert.deepStrictEqual(await choix.locator('option').allInnerTexts(), ['— équipe du PC —', '2 — Équipe 2 (plongeur)', 'Autre n°…']);
            await choix.selectOption('2');
            await fenetre().getByLabel('Objectif').fill('Équiper le S2');
            await photo('13-equipe-du-pc');
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await page.locator('.carte-equipe', { hasText: 'Équipe PL 2' }).waitFor();
        });

        await ok('PC arrêté : hors de portée', async () => {
            principal.terminate(); canal.fermer(); srv.serveur.close(); srv.serveur.closeAllConnections && srv.serveur.closeAllConnections();
            await bouton().filter({ hasText: 'PC : hors de portée' }).waitFor({ timeout: 10000 });
        });

        assert.deepStrictEqual(erreurs, [], 'erreurs dans la page');
    } finally {
        await app.close();
        moteur.fermer();
        try { srv.serveur.close(); } catch (e) { /* déjà fermé */ }
        fs.rmSync(donnees, { recursive: true, force: true });
    }
    console.log(`✅ verif-liaison-ecran : ${n} vérifications (captures dans tests/sortie/)`);
    process.exit(0);
})().catch(e => { console.error('❌', e.message); process.exit(1); });
