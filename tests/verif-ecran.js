// Essai à l'écran : le vrai programme est lancé (Electron) et piloté comme par un utilisateur.
// Captures dans tests/sortie/.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron } = require('playwright-core');

const SORTIE = path.join(__dirname, 'sortie');

(async () => {
    console.log('verif-ecran');
    fs.mkdirSync(SORTIE, { recursive: true });
    const donnees = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-plongee-ecran-'));
    const app = await electron.launch({
        executablePath: require('electron'),
        args: [path.join(__dirname, '..')],
        env: { ...process.env, SSF_PLONGEE_DONNEES: donnees },
    });
    let n = 0;
    const ok = async (nom, fn) => { await fn(); n++; console.log('  ✓ ' + nom); };
    const page = await app.firstWindow();
    const erreurs = [];
    page.on('pageerror', e => erreurs.push(e.message));
    page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
    page.on('dialog', d => d.accept());
    const photo = (nom) => page.screenshot({ path: path.join(SORTIE, nom + '.png') });
    const fenetre = () => page.locator('.fenetre');

    try {
        await page.setViewportSize({ width: 1280, height: 820 });
        await ok('accueil', async () => {
            await page.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();
            await page.getByText('Aucun secours sur ce poste').waitFor();
        });

        await ok('fichier des plongeurs : nouveau plongeur', async () => {
            await page.getByRole('button', { name: '📇 Fichier des plongeurs' }).click();
            await page.getByRole('button', { name: '+ Nouveau plongeur' }).click();
            await fenetre().getByLabel('Nom', { exact: true }).fill('Martin');
            await fenetre().getByLabel('Prénom').fill('Luc');
            await fenetre().getByLabel('Club ou département').fill('SSF 25');
            await fenetre().getByLabel('Trimix').check();
            await fenetre().getByLabel('Date du certificat médical').fill('2025-01-10');
            await fenetre().getByLabel('Recycleur', { exact: true }).nth(1).fill('JJ-CCR');
            await photo('01-fiche-plongeur');
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await page.locator('td', { hasText: 'MARTIN' }).waitFor();
            assert.ok(await page.getByText('⚠').count() > 0, 'certificat de plus d\'un an signalé');
            await photo('02-fichier-plongeurs');
            await page.getByRole('button', { name: '← Accueil' }).click();
        });

        await ok('nouveau secours', async () => {
            await page.getByRole('button', { name: '+ Nouveau secours' }).click();
            await fenetre().getByLabel('Cavité').fill('Gouffre du Soit');
            await fenetre().getByLabel('Commune').fill('Montmahoux');
            await fenetre().getByLabel('Gestionnaire plongée').fill('Jean Dupont');
            await fenetre().getByRole('button', { name: 'Ouvrir le poste plongée' }).click();
            await page.getByRole('heading', { name: /Gouffre du Soit/ }).waitFor();
        });

        await ok('plongeur repris du fichier', async () => {
            await page.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }).click();
            await fenetre().getByRole('button', { name: /MARTIN/ }).click();
            await fenetre().getByRole('button', { name: 'Ajouter au secours' }).click();
            await page.locator('td', { hasText: 'MARTIN' }).waitFor();
        });

        await ok('porteur nouveau, enregistré aussi dans le fichier', async () => {
            await page.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }).click();
            await fenetre().getByRole('button', { name: '+ Nouvelle personne' }).click();
            await fenetre().getByRole('button', { name: '🎒 Porteur' }).click();
            await fenetre().getByLabel('Nom', { exact: true }).fill('Durand');
            await fenetre().getByLabel('Prénom').fill('Anne');
            await fenetre().getByRole('button', { name: 'Ajouter au secours' }).click();
            await page.locator('td', { hasText: 'DURAND' }).waitFor();
        });

        await ok('sortie de l\'eau : intervalle de surface affiché', async () => {
            await page.getByRole('button', { name: "Sortie de l'eau" }).click();
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await page.getByText(/^depuis \d\d:\d\d$/).waitFor();
            await photo('03-plongeurs-et-porteurs');
        });

        await ok('main courante plongée : ligne Gaz à envoyer au PC', async () => {
            await page.getByRole('tab', { name: '📋 Main courante plongée' }).click();
            await page.getByLabel('Catégorie').selectOption('Gaz');
            await page.getByPlaceholder('Ce qui se passe…').fill('Bloc 7 analysé 18/45, prêt');
            await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
            await page.locator('td', { hasText: 'Bloc 7 analysé 18/45, prêt' }).waitFor();
            const ligne = page.locator('tr', { hasText: 'Bloc 7 analysé' });
            assert.ok((await ligne.innerText()).includes('À envoyer au PC'));
            assert.ok((await page.locator('tr', { hasText: 'Arrivée de Luc MARTIN' }).innerText()).includes('Ce poste'));
            const numeros = await page.locator('td.numero').allInnerTexts();
            assert.deepStrictEqual(numeros, ['PLG-005', 'PLG-004', 'PLG-003', 'PLG-002', 'PLG-001']);
            await photo('04-main-courante');
        });

        await ok('clôture puis réouverture', async () => {
            await page.getByRole('button', { name: 'Clôturer' }).click();
            await page.getByText(/🔒 Clôturé le/).waitFor();
            assert.strictEqual(await page.getByPlaceholder('Ce qui se passe…').count(), 0);
            await page.getByRole('button', { name: 'Rouvrir' }).click();
            await page.getByPlaceholder('Ce qui se passe…').waitFor();
        });

        await ok('les données survivent au rechargement et la liste des secours est à jour', async () => {
            await page.reload();
            await page.getByRole('heading', { name: /Gouffre du Soit/ }).waitFor();
            await page.getByRole('button', { name: '← Accueil' }).click();
            await page.getByRole('button', { name: /Gouffre du Soit/ }).waitFor();
            assert.ok((await page.getByRole('button', { name: /Gouffre du Soit/ }).innerText()).includes('2 présents'));
            await photo('05-accueil');
            const fichier = JSON.parse(fs.readFileSync(path.join(donnees, 'fichier-plongeurs.json'), 'utf8'));
            assert.deepStrictEqual(fichier.plongeurs.map(p => p.nom), ['DURAND', 'MARTIN']);
        });

        assert.deepStrictEqual(erreurs, [], 'erreurs dans la page');
    } finally {
        await app.close();
        fs.rmSync(donnees, { recursive: true, force: true });
    }
    console.log(`✅ verif-ecran : ${n} vérifications (captures dans tests/sortie/)`);
})().catch(e => { console.error('❌', e.message); process.exit(1); });
