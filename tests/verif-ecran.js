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
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('status of 400')) erreurs.push(m.text()); }); // 400 = refus attendu, affiché à l'utilisateur
    // Aucune boîte du système : sous Windows elles privent ensuite les cases de saisie du clavier
    page.on('dialog', d => { erreurs.push('boîte du système : ' + d.message()); d.dismiss(); });
    const repondre = (bouton) => page.getByRole('alertdialog').getByRole('button', { name: bouton, exact: true }).click();
    const photo = (nom) => page.screenshot({ path: path.join(SORTIE, nom + '.png') });
    const fenetre = () => page.locator('.fenetre');

    try {
        await page.setViewportSize({ width: 1280, height: 820 });
        await ok('accueil', async () => {
            await page.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();
            await page.getByRole('button', { name: /Exercice/ }).waitFor();
            await photo('19-choix-mode');
            await page.getByRole('button', { name: /Opérationnel/ }).click();
            await page.getByText('🚨 OPÉRATIONNEL — secours réels').waitFor();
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
            // matériel : choix dans la liste prédéfinie, puis un choix ajouté à la liste du poste
            const recycleur = fenetre().getByLabel('Recycleur', { exact: true }).nth(1);
            await recycleur.fill('jj');
            await fenetre().getByRole('option', { name: 'JJ-CCR' }).click();
            assert.strictEqual(await recycleur.inputValue(), 'JJ-CCR');
            const detendeurs = fenetre().getByLabel('Détendeurs', { exact: true });
            await detendeurs.fill('Apeks XL4');
            await fenetre().getByRole('option', { name: '+ Ajouter « Apeks XL4 » à la liste' }).click();
            await detendeurs.fill('xl4');
            await fenetre().locator('li.choix-liste-groupe', { hasText: 'Ajoutés sur ce poste' }).waitFor();
            await fenetre().getByRole('option').filter({ hasText: 'Apeks XL4' }).click();
            await fenetre().getByLabel('Éclairage', { exact: true }).fill('');
            await fenetre().getByLabel('Éclairage', { exact: true }).press('ArrowDown');
            assert.ok(await fenetre().getByRole('option').count() > 5, 'liste ouverte au clavier');
            await photo('01-fiche-plongeur');
            await fenetre().getByLabel('Éclairage', { exact: true }).press('Escape');
            assert.strictEqual(await fenetre().getByRole('option').count(), 0, 'Échap ferme la liste, pas la fiche');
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
            await page.getByRole('tab', { name: '📋 Main courante' }).click();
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

        await ok('bouteilles et gaz : bloc ajouté puis analysé', async () => {
            await page.getByRole('tab', { name: '🧪 Bouteilles et gaz' }).click();
            await page.getByText('Aucun bloc dans le registre').waitFor();
            // blocs du plongeur, depuis sa ligne : plusieurs blocs dans une seule fenêtre
            await page.getByRole('tab', { name: '🤿 Plongeurs et porteurs' }).click();
            await page.locator('tr', { hasText: 'MARTIN' }).getByRole('button', { name: 'Blocs' }).click();
            assert.ok((await fenetre().getByLabel('Propriétaire').locator('option:checked').innerText()).includes('Luc MARTIN'));
            await fenetre().getByLabel('N° du bloc, ligne 1').fill('7');
            await fenetre().getByLabel('Volume, ligne 1').fill('12');
            await fenetre().getByLabel('Pression actuelle, ligne 1').fill('50');
            await fenetre().getByLabel('Contenu, ligne 1').selectOption('melange');
            await fenetre().getByLabel('N° du bloc, ligne 2').fill('L2');
            await fenetre().getByLabel('Pression actuelle, ligne 2').fill('230');
            await fenetre().getByLabel('Volume, ligne 2').fill('7');
            await fenetre().getByLabel('N° du bloc, ligne 3').fill('L3');
            await fenetre().getByLabel('N° du bloc, ligne 4').waitFor();
            await photo('06a-ajout-blocs');
            await fenetre().getByRole('button', { name: 'Enregistrer 3 blocs' }).click();
            await page.locator('tr', { hasText: 'MARTIN' }).getByRole('button', { name: 'Blocs (3)' }).waitFor();
            await page.getByRole('tab', { name: '🧪 Bouteilles et gaz' }).click();
            assert.strictEqual(await page.locator('tr', { hasText: 'Luc MARTIN' }).count(), 3);
            // L2 et L3 : air du compresseur, prêts tout de suite ; 7 : mélange, à analyser
            const l2 = page.locator('table.blocs tr', { hasText: 'L2' });
            await l2.getByText('À tester').waitFor();
            await l2.getByRole('button', { name: 'Tester' }).click();
            await fenetre().getByLabel('O2 mesuré (%)').fill('19,5');
            await fenetre().getByRole('button', { name: 'Air conforme : bloc prêt' }).click();
            await page.getByText(/Air non conforme/).waitFor();
            await fenetre().getByLabel('O2 mesuré (%)').fill('20,9');
            assert.strictEqual(await fenetre().getByLabel('Fait par').inputValue(), 'Jean Dupont');
            await fenetre().getByLabel('Responsable gonflage').fill('Paul Martin');
            await fenetre().getByRole('button', { name: 'Air conforme : bloc prêt' }).click();
            await l2.getByText('Prêt').waitFor();
            assert.ok((await l2.innerText()).includes('testé O2 20.9 %'));
            assert.ok((await l2.innerText()).includes('testé par Jean Dupont, resp. gonflage Paul Martin'));
            await page.locator('table.blocs tr', { hasText: 'L3' }).getByRole('button', { name: 'Supprimer le bloc L3' }).click();
            await repondre('Supprimer');
            await page.locator('table.blocs tr', { hasText: 'L3' }).waitFor({ state: 'detached' });
            // après une question, la saisie au clavier doit marcher (défaut signalé le 18/12/2026)
            await page.locator('table.blocs tr', { hasText: 'L2' }).getByRole('button', { name: 'Air' }).click();
            await fenetre().getByLabel('Pression après gonflage (b)').click();
            await page.keyboard.press('ControlOrMeta+A');
            await page.keyboard.type('220');
            assert.strictEqual(await fenetre().getByLabel('Pression après gonflage (b)').inputValue(), '220');
            await fenetre().getByRole('button', { name: 'Enregistrer : bloc prêt' }).click();
            await page.locator('table.blocs tr', { hasText: '220 b' }).waitFor();
            // bloc d'un autre propriétaire
            await page.getByRole('button', { name: '+ Ajouter des blocs' }).click();
            await fenetre().getByLabel('Propriétaire').selectOption({ label: 'Autre (club, SSF, prêt…)' });
            await fenetre().getByLabel('Nom du propriétaire').fill('SSF 25');
            await fenetre().getByLabel('N° du bloc, ligne 1').fill('S40-2');
            await fenetre().getByLabel('Contenu, ligne 1').selectOption('melange');
            await fenetre().getByRole('button', { name: 'Enregistrer 1 bloc' }).click();
            await page.locator('tr', { hasText: 'S40-2' }).getByRole('button', { name: 'Analyser' }).click();
            await fenetre().getByLabel('O2 (%)').fill('50');
            await fenetre().getByLabel('Pression (b)').fill('200');
            await fenetre().getByText('Nitrox 50').waitFor();
            await fenetre().getByLabel('Vérificateur').fill('Anne Durand');
            await fenetre().getByLabel('TRSP').fill('Marc Petit');
            await fenetre().getByRole('button', { name: 'Enregistrer : bloc prêt' }).click();
            await page.locator('tr', { hasText: 'S40-2' }).getByText('Prêt').waitFor();
        });

        await ok('fiche SSF 090 : calcul d\'aide, étapes, deux analyses, bloc prêt', async () => {
            await page.locator('table.blocs tr', { has: page.locator('td strong', { hasText: /^7$/ }) }).getByRole('button', { name: 'Fabriquer' }).click();
            const f = fenetre();
            await f.getByLabel('Nom utilisateur').fill('Luc MARTIN');
            await f.getByLabel('O2 (%)').first().fill('21');
            await f.getByLabel('He (%)').first().fill('0');
            await f.getByLabel('Pression finale (b)').fill('200');
            await f.getByLabel('O2 (%)').nth(1).fill('18');
            await f.getByLabel('He (%)').nth(1).fill('45');
            await f.getByText(/Trimix 18\/45 — .*He \+ 90 b/).waitFor();
            await f.getByRole('button', { name: 'Reprendre ces pressions' }).click();
            assert.strictEqual(await f.getByLabel('He (b)', { exact: true }).inputValue(), '90');
            await f.getByRole('button', { name: 'Valider : bloc prêt' }).click();
            await page.getByText(/Étapes non confirmées/).waitFor();
            for (const etape of ['Remplissage O2', 'Vérification O2', 'Remplissage He', 'Vérification O2 + He', 'Remplissage air', 'Vérification O2 + He + air']) {
                await f.getByRole('group', { name: etape, exact: true }).getByRole('button', { name: 'OUI' }).click();
            }
            await f.getByLabel('Vérification O2 + He + air (b)').fill('198');
            await f.getByLabel('Heure de 1re analyse').fill('10:00');
            await f.getByLabel('1re analyse O2 (%)').fill('18,2');
            await f.getByLabel('1re analyse He (%)').fill('44');
            await f.getByLabel('Heure de 2nde analyse').fill('10:30');
            await f.getByLabel('2nde analyse O2 (%)').fill('18,4');
            await f.getByLabel('2nde analyse He (%)').fill('44,5');
            await f.getByLabel('Responsable gonflage').fill('Paul');
            assert.strictEqual(await f.getByLabel('Gestionnaire').inputValue(), 'Jean Dupont');
            assert.strictEqual(await f.getByLabel('TRSP').inputValue(), 'Marc Petit'); // repris de l'analyse précédente
            assert.strictEqual(await f.getByLabel('Vérificateur').inputValue(), 'Anne Durand');
            await photo('06-fiche-090');
            await f.getByRole('button', { name: 'Valider : bloc prêt' }).click();
            await fenetre().waitFor({ state: 'detached' });
            const ligne = page.locator('table.blocs tr', { has: page.locator('td strong', { hasText: /^7$/ }) });
            assert.ok((await ligne.innerText()).includes('Trimix 18/45'));
            assert.ok((await ligne.innerText()).includes('198 b'));
            await ligne.getByText('Prêt').waitFor();
            await page.locator('tr', { hasText: 'G1' }).getByText('Validée').waitFor();
            await photo('07-bouteilles-et-gaz');
            await page.getByRole('tab', { name: '📋 Main courante' }).click();
            await page.locator('td', { hasText: 'Bloc 7 : Trimix 18/45 fabriqué pour Luc MARTIN' }).waitFor();
        });

        await ok('charges (SSF 086) : blocs prêts, entrée, sur objectif, sortie', async () => {
            await page.getByRole('tab', { name: '📦 Charges' }).click();
            await page.getByText('Aucune charge').waitFor();
            await page.getByRole('button', { name: '+ Nouvelle charge' }).click();
            await fenetre().getByLabel('Description').fill('Relais S1');
            await fenetre().getByLabel('Destination').fill('Siphon 1');
            await fenetre().getByLabel('Action').fill('Déposer');
            await fenetre().locator('label.case', { hasText: 'Trimix 18/45' }).getByRole('checkbox').check();
            await fenetre().locator('label.case', { hasText: 'L2' }).getByRole('checkbox').check();
            await photo('08-nouvelle-charge');
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            const ligne = page.locator('table.charges tr', { hasText: 'Relais S1' });
            await ligne.getByText('Préparée').waitFor();
            await ligne.getByRole('button', { name: 'Entrée' }).click();
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await ligne.getByRole('button', { name: 'Sur objectif' }).waitFor();
            await photo('09-charges');
            // les blocs de la charge sont signalés et bloqués dans le registre
            await page.getByRole('tab', { name: '🧪 Bouteilles et gaz' }).click();
            await page.locator('table.blocs tr', { hasText: 'L2' }).getByText('📦 charge 1 : bloc réservé').waitFor();
            assert.strictEqual(await page.locator('table.blocs tr', { hasText: 'L2' }).getByRole('button', { name: 'Air' }).count(), 0);
            await page.getByRole('tab', { name: '📦 Charges' }).click();
            await ligne.getByRole('button', { name: 'Sur objectif' }).click();
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await ligne.getByRole('button', { name: 'Sortie' }).click();
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await ligne.locator('.badge', { hasText: 'Sortie' }).waitFor();
            await page.getByRole('tab', { name: '📋 Main courante' }).click();
            await page.locator('td', { hasText: /^Charge 1 sortie à \d\d:\d\d : Relais S1 \(blocs 7, L2\) → Siphon 1, Déposer$/ }).waitFor();
        });

        await ok('équipe (SSF 087) : composition, contrôle, entrée, retard, sortie', async () => {
            const champHeure = (d) => { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
            await page.getByRole('tab', { name: '🌊 Équipes plongée' }).click();
            await page.getByText('Aucune équipe plongée').waitFor();
            await page.getByRole('button', { name: '+ Nouvelle équipe plongée' }).click();
            const f = fenetre();
            await f.getByLabel('N° d\'équipe').fill('2'); // le même que l'Équipe 2 du PC
            await f.getByLabel('Objectif').fill('Équiper le S2');
            await f.getByLabel('Ajouter un plongeur à l\'équipe').selectOption({ label: 'Luc MARTIN' });
            // ses deux blocs prêts sont proposés d'office ; il est chef d'équipe
            await f.getByText('MARTIN Luc — chef d\'équipe').waitFor();
            assert.strictEqual(await f.getByLabel('Bouteille ou kit 2 de Luc MARTIN').locator('option:checked').innerText(), 'Bloc L2 · 7 L');
            await f.getByLabel('Autonomie 1 de Luc MARTIN').fill('60');
            await f.getByLabel('Temps estimé 1 de Luc MARTIN').fill('45');
            await f.getByLabel('Contrôle 1 de Luc MARTIN', { exact: true }).check();
            await photo('10-fiche-087');
            await f.getByRole('button', { name: 'Enregistrer' }).click();
            const carte = page.locator('.carte-equipe', { hasText: 'Équipe PL 2' });
            await carte.getByText('contrôle à faire').waitFor();
            // check-liste : feu orange, contrôle du matériel non rayé
            await carte.locator('.check-liste .feu', { hasText: /🟠 1 point restant · 5 \/ 6/ }).waitFor();
            assert.strictEqual(await carte.locator('.check-colonnes li:not(.fait)').allTextContents().then(t => t.join('|')), '○ Contrôle du matériel fait');
            await photo('18-check-liste-orange');
            // entrée refusée tant qu'un contrôle manque
            await carte.getByRole('button', { name: '🤿 Plonge le S1 (aller)' }).click();
            await fenetre().getByRole('button', { name: 'Enregistrer le début' }).click();
            await page.getByText(/Contrôle du matériel non fait : Luc MARTIN, bloc L2/).waitFor();
            await fenetre().getByRole('button', { name: 'Annuler' }).click();
            await carte.getByRole('button', { name: 'Fiche 087' }).click();
            await fenetre().getByLabel('Contrôle 2 de Luc MARTIN', { exact: true }).check();
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await carte.getByText('contrôle à faire').waitFor({ state: 'detached' });
            await carte.locator('.check-liste.prete .feu', { hasText: '🟢 Équipe prête pour le départ' }).waitFor();
            // points facultatifs cochés à la main : sans effet sur le feu
            await carte.getByRole('button', { name: /☑ Points à cocher/ }).click();
            // case pilotée par l'état du serveur : cochée au retour de l'action
            await fenetre().getByLabel('Briefing fait (objectif, consignes, conduite à tenir)').click();
            await fenetre().locator('label', { hasText: 'Briefing fait' }).locator('input:checked').waitFor();
            await fenetre().locator('fieldset', { hasText: 'Luc MARTIN' }).getByLabel('Apte et en forme ce jour').click();
            await fenetre().locator('fieldset', { hasText: 'Luc MARTIN' }).locator('label', { hasText: 'Apte' }).locator('input:checked').waitFor();
            await photo('18-check-liste');
            await fenetre().getByRole('button', { name: 'Terminé' }).click();
            await carte.getByRole('button', { name: '☑ Points à cocher (facultatif) · 2 / 6' }).waitFor();
            // point ajouté pour chaque plongeur, compté pour le feu vert : orange jusqu'à ce qu'il soit coché
            await carte.getByRole('button', { name: /☑ Points à cocher/ }).click();
            await fenetre().getByRole('button', { name: '+ Ajouter un point à la check-liste' }).click();
            await fenetre().getByLabel('Point à vérifier').fill('Fil d\'Ariane vérifié jusqu\'au S1');
            await fenetre().getByRole('button', { name: 'Pour chaque plongeur' }).click();
            await fenetre().getByLabel('Compte pour le feu vert « équipe prête »').check();
            await photo('20-ajout-point');
            await fenetre().getByRole('button', { name: 'Ajouter le point' }).click();
            await fenetre().locator('.point-ajoute', { hasText: 'Fil d\'Ariane vérifié jusqu\'au S1' }).waitFor();
            await fenetre().getByRole('button', { name: 'Terminé' }).click();
            await carte.locator('.check-liste .feu', { hasText: /🟠 1 point restant/ }).waitFor();
            await carte.locator('.check-colonnes').getByLabel('Fil d\'Ariane vérifié jusqu\'au S1').click();
            await carte.locator('.check-liste.prete .feu', { hasText: '🟢 Équipe prête pour le départ' }).waitFor();
            // entrée il y a une heure, sortie estimée il y a 10 minutes : équipe en retard
            await carte.getByRole('button', { name: '🤿 Plonge le S1 (aller)' }).click();
            await fenetre().getByLabel('Heure de début de plongée').fill(champHeure(new Date(Date.now() - 60 * 60000)));
            await fenetre().getByLabel('Fin de plongée estimée').fill(champHeure(new Date(Date.now() - 10 * 60000)));
            await fenetre().getByLabel('Nom du S1 (facultatif)').fill('Siphon de la Doux');
            await fenetre().getByLabel('Profondeur max du S1 (m, facultatif)').fill('25');
            await fenetre().getByRole('button', { name: 'Enregistrer le début' }).click();
            await carte.getByText('🌊 Dans le S1 (Siphon de la Doux), à l\'aller').waitFor();
            await carte.getByText(/⚠ En retard de \d+ min/).waitFor();
            await photo('11-equipes');
            await page.getByRole('tab', { name: '🤿 Plongeurs et porteurs' }).click();
            await page.locator('tr', { hasText: 'MARTIN' }).getByText('🌊 en plongée · équipe PL 2').waitFor();
            await page.locator('.bandeau-retard', { hasText: /Équipe PL 2 en retard de \d+ min/ }).waitFor(); // visible sur tous les onglets
            await page.getByRole('tab', { name: '🌊 Équipes plongée' }).click();
            // passage du S1 : sortie de l'eau après le S1 (plus de retard), premier appel dépassé (sans nouvelles), retour par le S1
            await carte.getByRole('button', { name: '⛰ Sort de l\'eau après le S1' }).click();
            await fenetre().getByLabel('Heure de sortie de l\'eau').fill(champHeure(new Date(Date.now() - 30 * 60000)));
            await fenetre().getByLabel('Premier appel attendu avant (facultatif)').fill(champHeure(new Date(Date.now() - 5 * 60000)));
            await fenetre().getByLabel('Profondeur max de Luc MARTIN').fill('27');
            await fenetre().getByRole('button', { name: 'Enregistrer la sortie de l\'eau' }).click();
            await carte.locator('.badge', { hasText: 'Dans l\'exondé' }).waitFor();
            await carte.getByText(/⛰ Dans l'exondé après le S1 \(Siphon de la Doux\) depuis \d\d:\d\d · premier appel attendu avant \d\d:\d\d/).waitFor();
            await carte.locator('.parcours-case.ici', { hasText: 'exondé' }).waitFor();
            await page.locator('.bandeau-retard', { hasText: /Équipe PL 2 sans nouvelles depuis la sortie de l'eau de \d\d:\d\d \(après le S1\), premier appel attendu avant \d\d:\d\d/ }).waitFor();
            assert.strictEqual(await page.locator('.bandeau-retard', { hasText: 'en retard' }).count(), 0);
            assert.deepStrictEqual(await carte.locator('.boutons button').allTextContents(), ['Fiche 087', '📞 Nouvelles reçues', '🤿 Replonge le S1 (retour)', '🤿 Plonge le S2 (aller)', '↶']);
            await photo('17-exonde');
            await page.getByRole('tab', { name: '🤿 Plongeurs et porteurs' }).click();
            await page.locator('tr', { hasText: 'MARTIN' }).getByText('⛰ dans l\'exondé · équipe PL 2').waitFor();
            await page.getByRole('tab', { name: '🌊 Équipes plongée' }).click();
            // nouvelles reçues : l'alerte s'éteint
            await carte.getByRole('button', { name: '📞 Nouvelles reçues' }).click();
            await fenetre().getByLabel('Nouvelles (facultatif)').fill('appel du point phone C, tout va bien');
            await fenetre().getByRole('button', { name: 'Enregistrer les nouvelles' }).click();
            await carte.getByText(/📞 Nouvelles reçues à \d\d:\d\d : appel du point phone C, tout va bien/).waitFor();
            assert.strictEqual(await page.locator('.bandeau-retard').count(), 0);
            assert.strictEqual(await carte.locator('.alerte-retard').count(), 0);
            await photo('17-nouvelles');
            await carte.getByRole('button', { name: '🤿 Replonge le S1 (retour)' }).click();
            await fenetre().getByLabel('Nom du S1 (facultatif)').waitFor();
            await fenetre().getByLabel('Fin de plongée estimée').fill(champHeure(new Date(Date.now() + 40 * 60000)));
            await fenetre().getByRole('button', { name: 'Enregistrer la plongée' }).click();
            await carte.getByText('🌊 Dans le S1 (Siphon de la Doux), au retour').waitFor();
            assert.strictEqual(await page.locator('.bandeau-retard').count(), 0);
            await carte.getByRole('button', { name: '🏁 Ressort au départ (fin de plongée)' }).click();
            await fenetre().getByLabel('Conclusion').fill('S2 équipé');
            await fenetre().getByRole('button', { name: 'Enregistrer la fin' }).click();
            await carte.locator('.badge', { hasText: 'Plongée finie' }).waitFor();
            assert.strictEqual(await page.locator('.bandeau-retard').count(), 0);
            // temps des plongeurs : deux plongées (S1 aller, 27 m lus ; S1 retour, 25 m du siphon), le temps dans l'exondé
            await page.getByRole('tab', { name: '⏱ Temps des plongeurs' }).click();
            const ligneTemps = page.locator('table.temps > tbody > tr', { hasText: 'MARTIN' }).first();
            assert.deepStrictEqual((await ligneTemps.locator('td').allInnerTexts()).slice(1, 6).map(t => t.trim()), ['✓ au départ', '2', '30 min', '30 min', '27 m']);
            await page.locator('.frise-bloc.eau').first().waitFor();
            await ligneTemps.getByRole('button', { name: 'Détail' }).click();
            await page.locator('.detail-temps td', { hasText: '27 m (lue)' }).waitFor();
            await page.locator('.detail-temps td', { hasText: '25 m (siphon)' }).waitFor();
            await page.locator('.detail-temps tr.exonde').getByRole('button', { name: 'Note' }).click();
            await fenetre().getByLabel('Ce que fait l\'équipe dans l\'exondé (facultatif)').fill('Équipement du S2');
            await fenetre().getByRole('button', { name: 'Enregistrer' }).click();
            await page.locator('.detail-temps', { hasText: 'Équipement du S2' }).waitFor();
            await page.locator('table.siphons tr', { hasText: 'Siphon de la Doux' }).getByText('25 m').waitFor();
            await photo('21-temps-plongeurs');
            await page.getByRole('tab', { name: '🌊 Équipes plongée' }).click();
            await page.getByRole('tab', { name: '📋 Main courante' }).click();
            await page.locator('td', { hasText: /^Équipe PL 2 : ressortie au départ, fin de plongée à \d\d:\d\d — Luc MARTIN \(chef\) : S2 équipé$/ }).waitFor();
        });

        await ok('recycleur : usage des blocs, diluant et O2 reliés à la ligne de l\'équipe, avertissement O2', async () => {
            await page.getByRole('tab', { name: '🤿 Plongeurs et porteurs' }).click();
            await page.locator('tr', { hasText: 'MARTIN' }).getByRole('button', { name: 'Blocs' }).click();
            await fenetre().getByLabel('N° du bloc, ligne 1').fill('D21');
            await fenetre().getByLabel('Usage, ligne 1').selectOption('diluant');
            assert.strictEqual(await fenetre().getByLabel('Contenu, ligne 1').inputValue(), 'melange', 'bouteille de recycleur : à analyser');
            await fenetre().getByLabel('Volume, ligne 1').fill('3');
            await fenetre().getByLabel('N° du bloc, ligne 2').fill('O22');
            await fenetre().getByLabel('Usage, ligne 2').selectOption('o2');
            await fenetre().getByLabel('Volume, ligne 2').fill('3');
            await fenetre().getByRole('button', { name: 'Enregistrer 2 blocs' }).click();
            await page.getByRole('tab', { name: '🧪 Bouteilles et gaz' }).click();
            const analyser = async (numero, o2, he, pression) => {
                await page.locator('table.blocs tr', { hasText: numero }).getByRole('button', { name: 'Analyser' }).click();
                await fenetre().getByLabel('O2 (%)').fill(o2);
                await fenetre().getByLabel('He (%)').fill(he);
                await fenetre().getByLabel('Pression (b)').fill(pression);
                await fenetre().getByLabel('Vérificateur').fill('Anne Durand');
                await fenetre().getByLabel('TRSP').fill('Marc Petit');
            };
            await page.locator('table.blocs tr', { hasText: 'O22' }).getByText('O2 recycleur').waitFor();
            await analyser('O22', '96', '0', '190');
            await fenetre().getByRole('alert').filter({ hasText: 'moins de 98 % attendus' }).waitFor();
            await fenetre().getByLabel('O2 (%)').fill('99');
            assert.strictEqual(await fenetre().getByRole('alert').filter({ hasText: 'moins de 98' }).count(), 0);
            await fenetre().getByRole('button', { name: 'Enregistrer : bloc prêt' }).click();
            await analyser('D21', '10', '50', '200');
            await fenetre().getByRole('button', { name: 'Enregistrer : bloc prêt' }).click();
            await page.locator('table.blocs tr', { hasText: 'D21' }).getByText('Prêt').waitFor();
            // équipe : la ligne recycleur reprend le JJ-CCR de sa fiche et ses deux bouteilles
            await page.getByRole('tab', { name: '🌊 Équipes plongée' }).click();
            await page.getByRole('button', { name: '+ Nouvelle équipe plongée' }).click();
            const f = fenetre();
            await f.getByLabel('N° d\'équipe').fill('3');
            await f.getByLabel('Ajouter un plongeur à l\'équipe').selectOption({ label: 'Luc MARTIN' });
            assert.strictEqual(await f.getByLabel('Kit 1 de Luc MARTIN', { exact: true }).inputValue(), 'JJ-CCR');
            assert.strictEqual(await f.getByLabel('Diluant 1 de Luc MARTIN', { exact: true }).locator('option:checked').innerText(), 'Bloc D21 · 3 L');
            assert.strictEqual(await f.getByLabel('O2 1 de Luc MARTIN', { exact: true }).locator('option:checked').innerText(), 'Bloc O22 · 3 L');
            await f.locator('table.lignes-087 tr', { hasText: 'Dil. Trimix 10/50 · O2 99 %' }).getByText('200 / 190 b').waitFor();
            const options = await f.getByLabel('Bouteille ou kit 2 de Luc MARTIN').locator('option').allInnerTexts();
            assert.ok(!options.some(o => o.includes('D21') || o.includes('O22')), 'diluant et O2 pas proposés comme bloc seul');
            await photo('22-recycleur');
            await f.getByRole('button', { name: 'Enregistrer' }).click();
            const carte = page.locator('.carte-equipe', { hasText: 'Équipe PL 3' });
            await carte.getByText('JJ-CCR (Dil. Trimix 10/50 · O2 99 %)', { exact: false }).waitFor();
            await page.getByRole('tab', { name: '🧪 Bouteilles et gaz' }).click();
            await page.locator('table.blocs tr', { hasText: 'D21' }).getByText('équipe PL 3').first().waitFor();
            await page.getByRole('tab', { name: '🌊 Équipes plongée' }).click();
            await carte.getByRole('button', { name: 'Supprimer l\'équipe PL 3' }).click();
            await repondre('Supprimer');
            await page.locator('.carte-equipe', { hasText: 'Équipe PL 3' }).waitFor({ state: 'detached' });
        });

        await ok('matériel (SSF 088) : saisie, cases, liste type', async () => {
            await page.getByRole('tab', { name: '🧰 Matériel' }).click();
            await page.getByLabel('Nouveau matériel', { exact: true }).fill('analy');
            await page.getByRole('option', { name: 'Analyseur O2 / He' }).click();
            assert.strictEqual(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Quantité du nouveau matériel', 'liste choisie : on passe à la quantité');
            await page.keyboard.press('Enter');
            await page.getByLabel('Analyseur O2 / He vérifié', { exact: true }).waitFor();
            await page.getByLabel('Nouveau matériel', { exact: true }).fill('Dévidoir 50 m');
            await page.getByLabel('Quantité du nouveau matériel').fill('3');
            await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
            await page.getByLabel('Nouveau matériel', { exact: true }).fill('Kit de secours');
            await page.getByLabel('Nouveau matériel', { exact: true }).press('Enter');
            await page.getByLabel('Kit de secours vérifié', { exact: true }).waitFor();
            // Le curseur revient dans la case « Nouveau matériel » : on peut enchaîner au clavier
            assert.strictEqual(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Nouveau matériel');
            await page.getByRole('group', { name: 'Dévidoir 50 m au PC' }).getByRole('button', { name: 'o' }).click();
            await page.getByRole('group', { name: 'Dévidoir 50 m au PC' }).getByRole('button', { name: 'o', pressed: true }).waitFor();
            await page.getByLabel('Dévidoir 50 m vérifié', { exact: true }).check();
            await page.getByLabel('Quantité de Dévidoir 50 m').fill('4');
            await page.getByLabel('Commentaire sur Dévidoir 50 m').click(); // quitter la case enregistre
            await page.getByText(/3.*matériels · .*1.*vérifié · .*1.*au PC/).waitFor();
            await page.getByRole('button', { name: '📤 Enregistrer comme liste type' }).click();
            await repondre('Enregistrer la liste type');
            await page.getByRole('button', { name: '📥 Reprendre la liste type (3)' }).click();
            await page.getByText('Toute la liste type est déjà sur la fiche.').waitFor();
            await photo('14-materiel');
            const t = JSON.parse(fs.readFileSync(path.join(donnees, 'materiel-type.json'), 'utf8'));
            assert.deepStrictEqual(t.articles.map(x => [x.materiel, x.quantite]), [['Analyseur O2 / He', ''], ['Dévidoir 50 m', '4'], ['Kit de secours', '']]);
        });

        await ok('caissons (SSF 079) : annuaire, appel noté dans la main courante, vérification', async () => {
            await page.getByRole('tab', { name: '🏥 Caissons' }).click();
            await page.getByText(/17 caissons sur 17 à vérifier/).waitFor();
            assert.strictEqual(await page.locator('.carte-caisson').count(), 17);
            await page.getByLabel('Chercher un caisson').fill('besan');
            assert.strictEqual(await page.locator('.carte-caisson').count(), 1);
            const carte = page.locator('.carte-caisson', { hasText: 'BESANÇON' });
            await carte.getByRole('button', { name: '📞 Noter un appel' }).click();
            await page.getByRole('alertdialog').getByLabel('Ce qui a été dit (réponse, place, délai…)').fill('caisson disponible, arrivée prévue 18h');
            await repondre('Noter dans la main courante');
            await carte.getByRole('button', { name: '✓ Vérifié' }).click();
            assert.strictEqual(await page.getByRole('alertdialog').getByLabel('Votre nom').inputValue(), 'Jean Dupont');
            await repondre('Vérifié');
            await carte.getByText(/Vérifié le .* par Jean Dupont/).waitFor();
            await page.getByLabel('Chercher un caisson').fill('');
            await page.getByText(/16 caissons sur 17 à vérifier/).waitFor();
            await photo('15-caissons');
            await page.getByRole('tab', { name: '📋 Main courante' }).click();
            const ligne = page.locator('tr', { hasText: 'Appel au caisson hyperbare de BESANÇON (C.H.R.U. Jean Minjoz) : caisson disponible, arrivée prévue 18h' });
            assert.ok((await ligne.innerText()).includes('À envoyer au PC'));
        });

        await ok('clôture puis réouverture', async () => {
            await page.getByRole('button', { name: 'Clôturer' }).click();
            await repondre('Clôturer');
            await page.getByText(/🔒 Clôturé le/).waitFor();
            assert.strictEqual(await page.getByPlaceholder('Ce qui se passe…').count(), 0);
            await page.getByRole('button', { name: 'Rouvrir' }).click();
            await page.getByPlaceholder('Ce qui se passe…').waitFor();
        });

        await ok('les données survivent au rechargement et la liste des secours est à jour', async () => {
            await page.reload();
            await page.getByRole('heading', { name: /Gouffre du Soit/ }).waitFor();
            await page.getByRole('button', { name: '← Accueil' }).click();
            await page.getByRole('button', { name: /^Gouffre du Soit/ }).waitFor();
            assert.ok((await page.getByRole('button', { name: /^Gouffre du Soit/ }).innerText()).includes('2 présents'));
            await photo('05-accueil');
            const fichier = JSON.parse(fs.readFileSync(path.join(donnees, 'fichier-plongeurs.json'), 'utf8'));
            assert.deepStrictEqual(fichier.plongeurs.map(p => p.nom), ['DURAND', 'MARTIN']);
        });

        await ok('exercice : rangé à part, repris avec les points ajoutés, supprimé après une confirmation', async () => {
            await page.getByRole('button', { name: 'Changer' }).click();
            await page.getByRole('button', { name: /Exercice/ }).click();
            await page.getByText('Aucun exercice sur ce poste').waitFor();
            await page.getByText('1 secours réel aussi sur ce poste').waitFor();
            await page.getByRole('button', { name: '+ Nouvel exercice' }).click();
            await fenetre().getByLabel('Cavité').fill('Source du Lison');
            await fenetre().getByLabel('Gestionnaire plongée').fill('Jean Dupont');
            await fenetre().getByRole('button', { name: 'Ouvrir le poste plongée' }).click();
            await page.locator('.marque-exercice', { hasText: '🎓 EXERCICE' }).waitFor();
            const id = fs.readdirSync(path.join(donnees, 'secours')).find(d => d.includes('source-du-lison'));
            const etat = JSON.parse(fs.readFileSync(path.join(donnees, 'secours', id, 'secours.json'), 'utf8'));
            assert.strictEqual(etat.secours.exercice, true);
            assert.deepStrictEqual(etat.pointsAjoutes.map(x => x.texte), ['Fil d\'Ariane vérifié jusqu\'au S1']);
            await page.getByRole('button', { name: '← Accueil' }).click();
            await page.getByRole('button', { name: 'Supprimer Source du Lison' }).click();
            await repondre('Supprimer');
            await page.getByText('Aucun exercice sur ce poste').waitFor();
            assert.ok(fs.readdirSync(path.join(donnees, 'corbeille')).some(d => d.startsWith(id)), 'exercice mis à la corbeille');
        });

        await ok('secours réel : supprimé seulement après le nom de la cavité tapé', async () => {
            await page.getByRole('button', { name: 'Changer' }).click();
            await page.getByRole('button', { name: /Opérationnel/ }).click();
            await page.getByRole('button', { name: 'Supprimer Gouffre du Soit' }).click();
            await page.getByRole('alertdialog').getByText(/SECOURS RÉEL/).waitFor();
            await repondre('Continuer');
            await page.getByRole('alertdialog').getByLabel('Nom de la cavité').fill('Gouffre');
            await repondre('Supprimer définitivement');
            await page.getByText(/tapez le nom de la cavité/).waitFor();
            await page.getByRole('button', { name: /^Gouffre du Soit/ }).waitFor();
            await page.getByRole('button', { name: 'Supprimer Gouffre du Soit' }).click();
            await repondre('Continuer');
            await page.getByRole('alertdialog').getByLabel('Nom de la cavité').fill('gouffre du soit');
            await repondre('Supprimer définitivement');
            await page.getByText('Aucun secours sur ce poste').waitFor();
        });

        await ok('fichier des plongeurs : un par un, puis vidé après SUPPRIMER tapé', async () => {
            await page.getByRole('button', { name: '📇 Fichier des plongeurs' }).click();
            await page.getByRole('button', { name: 'Supprimer Anne DURAND' }).click();
            await repondre('Supprimer');
            await page.locator('td', { hasText: 'DURAND' }).waitFor({ state: 'detached' });
            await page.getByRole('button', { name: '🗑 Vider le fichier' }).click();
            await repondre('Continuer');
            await page.getByRole('alertdialog').getByLabel('Tapez SUPPRIMER').fill('supprimer');
            await repondre('Vider le fichier');
            await page.getByText('Le fichier est vide.', { exact: false }).waitFor();
            assert.ok(fs.readdirSync(donnees).some(f => f.startsWith('fichier-plongeurs-vide-le-')), 'copie du fichier gardée');
        });

        await ok('sur Mac : nouvelle version annoncée, sans bouton d\'installation', async () => {
            await page.route('**/api/mise-a-jour', r => r.fulfill({ json: { statut: 'manuelle', version: '9.9.9', pourcent: 0 } }));
            await page.reload();
            await page.getByText('Version 9.9.9 disponible', { exact: false }).waitFor();
            await page.getByRole('link', { name: 'Page de téléchargement' }).waitFor();
            assert.strictEqual(await page.getByRole('button', { name: 'Installer et redémarrer' }).count(), 0);
            await page.unroute('**/api/mise-a-jour');
        });

        assert.deepStrictEqual(erreurs, [], 'erreurs dans la page');
    } catch (e) {
        await photo('echec').catch(() => {});
        if (erreurs.length) console.error('Erreurs de la page :', erreurs);
        throw e;
    } finally {
        await app.close();
        fs.rmSync(donnees, { recursive: true, force: true });
    }
    console.log(`✅ verif-ecran : ${n} vérifications (captures dans tests/sortie/)`);
})().catch(e => { console.error('❌', e.message); process.exit(1); });
