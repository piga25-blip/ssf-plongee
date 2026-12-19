// Film P4 : liaison avec l'Application SSF du PC (filmée à côté) — mode réseau au PC, connexion de
// SSF Plongée, saisie autorisée, inscription des sauveteurs arrivés au PC, n° d'équipe du PC,
// lignes reçues dans la main courante du PC, lignes en attente pendant une coupure.
const path = require('path');
const { executer } = require('./outils');
const P = require('./preparation');
const PC = require(path.join(process.env.SSF_APPLI || path.join(__dirname, '..', '..', '..', 'SSF'), 'tests', 'film', 'tutoriels', 'preparation'));

// Sauveteurs fictifs de la liste du PC : [id, NOM Prénom, spécialités, département]
const SAUVETEURS = [
    ['25-101', 'MOREL Hugo', 'Plongeur, Chef d\'équipe', '25'],
    ['39-102', 'ROBERT Emma', 'Plongeur', '39'],
    ['25-103', 'BERNARD Bruno', 'Secouriste', '25'],
    ['70-104', 'LAMBERT Léa', 'Plongeur', '70'],
];

executer('P4-liaison', 'Liaison avec le PC et arrivés sur site', async (t) => {
    const p = t.page;
    const fenetre = () => p.locator('.fenetre');
    const badge = () => p.locator('button.liaison');
    await p.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();

    // Préparation du PC : secours, liste des sauveteurs, trois arrivées, une équipe
    const pc = await t.ouvrirPC();
    await PC.creerDossier(pc, { cavite: 'Gouffre du Soit', commune: 'Montmahoux' });
    await pc.clic(pc.bouton('Liste des sauveteurs'));
    for (const [id, nom, role, ssf] of SAUVETEURS) {
        const [NOM, ...prenom] = nom.split(' ');
        await pc.saisir(pc.page.locator('input.bg-gray-100:visible').first(), id);
        await pc.saisir(pc.champ('NOM'), NOM);
        await pc.saisir(pc.champ('Prénom'), prenom.join(' '));
        await pc.saisir(pc.champ('Rôle'), role);
        await pc.saisir(pc.champ('SSF / Service'), ssf);
        await pc.clic(pc.bouton('+ Ajouter'));
    }
    await pc.clic(pc.bouton(/^Fermer$/, { dernier: true }));
    await PC.arrivees(pc, ['MOREL Hugo', 'ROBERT Emma', 'BERNARD Bruno']);
    await PC.creerEquipe(pc, { titre: 'Plongée siphon 1', membres: ['MOREL Hugo', 'ROBERT Emma'] });
    // Poste plongée : exercice ouvert (le dossier du PC est un exercice)
    await P.mode(t, 'Exercice');
    await P.nouveauSecours(t);
    await t.debutFilm();

    await t.chapitre('Le principe');
    await t.dire('À gauche, SSF Plongée sur le portable du gestionnaire plongée. À droite, l\'Application SSF du PC, sur le même secours.',
        'La liaison passe par le réseau local du secours, sans Internet. SSF Plongée se connecte au PC comme une tablette du mode réseau.');
    await t.dire('Au PC, trois sauveteurs sont arrivés et une équipe de plongée est créée.');

    await t.chapitre('Au PC : ouvrir le mode réseau');
    await pc.clic(pc.bouton('🌐 Mode réseau'));
    await pc.clic(pc.bouton('Activer le mode réseau'));
    await pc.page.waitForTimeout(1500);
    const adresse = (await pc.page.locator('span.font-mono.text-xl').first().innerText()).replace(/^https?:\/\//, '').replace(/\/$/, '');
    const code = await pc.page.locator('span.font-mono.text-2xl').first().innerText();
    await pc.viser(pc.page.locator('span.font-mono.text-2xl').first());
    await t.dire(`Le PC affiche son adresse (${adresse}) et le code de session à six chiffres.`);

    await t.chapitre('Dans SSF Plongée : se connecter');
    await t.clic(badge());
    await t.dire('Dans SSF Plongée, le bouton « PC » en haut de la page ouvre la fenêtre de liaison. On y tape l\'adresse et le code affichés par le PC.');
    await t.saisir(fenetre().getByLabel('Adresse du PC'), adresse);
    await t.saisir(fenetre().getByLabel('Code de session'), code);
    await t.clic(fenetre().getByRole('button', { name: 'Se connecter au PC' }));
    await fenetre().getByText('Gouffre du Soit').first().waitFor({ timeout: 15000 });
    await t.viser(fenetre().getByText(/secours ouvert au PC/));
    await t.dire('La liaison est établie : SSF Plongée affiche le secours ouvert au PC et la liste de ses équipes.');
    await t.clic(fenetre().locator('.fenetre-pied').getByRole('button', { name: 'Fermer', exact: true }));

    await t.chapitre('Au PC : autoriser la saisie');
    const ligne = pc.page.locator('tr:visible').filter({ has: pc.page.locator('select') }).last();
    await ligne.scrollIntoViewIfNeeded();
    await pc.viser(ligne);
    await t.dire('Au PC, SSF Plongée apparaît dans les postes connectés, en consultation. Pour qu\'il puisse écrire dans la main courante, on choisit « Saisie ».',
        'Par prudence, un poste qui se connecte ne peut rien modifier tant que le PC ne l\'a pas autorisé.');
    await pc.choisir(ligne.locator('select'), 'saisie');
    await pc.clic(pc.bouton(/^Fermer$/, { dernier: true }));
    await t.viser(badge());
    await t.dire('Le badge de SSF Plongée indique « PC : connecté ».');

    await t.chapitre('Inscrire les sauveteurs arrivés au PC');
    await t.clic(p.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }));
    await t.viser(fenetre().getByRole('button', { name: /📡 Arrivés au PC/ }));
    await t.dire('La fenêtre d\'ajout s\'ouvre sur l\'onglet « Arrivés au PC » : les sauveteurs pointés arrivés au PC, et pas encore repartis.');
    await t.viser(fenetre().locator('.liste-choix'));
    await t.dire('La case « Plongeurs seulement » ne garde que ceux qui ont la spécialité « Plongeur » au PC.',
        'Léa Lambert est plongeuse mais n\'est pas encore arrivée au PC : elle n\'est pas proposée.');
    await t.clic(fenetre().getByLabel('Plongeurs seulement (spécialité « Plongeur » au PC)'));
    await t.dire('En décochant la case, on voit tous les arrivés, par exemple pour inscrire un porteur.');
    await t.clic(fenetre().getByLabel('Plongeurs seulement (spécialité « Plongeur » au PC)'));
    await t.cocher(fenetre().getByLabel('MOREL Hugo'));
    await t.cocher(fenetre().getByLabel('ROBERT Emma'));
    await t.dire('On coche les deux plongeurs, puis on les ajoute ensemble.');
    await t.clic(fenetre().getByRole('button', { name: 'Ajouter au secours' }));
    await p.locator('td', { hasText: 'ROBERT' }).waitFor();
    await t.viser(p.locator('table').first());
    await t.dire('Hugo Morel et Emma Robert sont inscrits, sans rien ressaisir. Ils ne sont plus proposés dans la liste des arrivés.');

    await t.chapitre('Le numéro d\'équipe du PC');
    await t.clic(p.getByRole('tab', { name: '🌊 Équipes plongée' }));
    await t.clic(p.getByRole('button', { name: '+ Nouvelle équipe plongée' }));
    const choix = fenetre().getByLabel('Équipe du PC');
    const premiere = await choix.locator('option').nth(1).getAttribute('value');
    await t.dire('Le numéro d\'équipe se choisit maintenant dans la liste des équipes du PC.');
    await t.choisir(choix, premiere);
    await t.saisir(fenetre().getByLabel('Objectif'), 'Équiper le siphon 1');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await t.viser(p.locator('.carte-equipe').first());
    await t.dire(`L'équipe ${premiere} du PC devient ici l'équipe PL ${premiere} : le même numéro dans les deux programmes.`);

    await t.chapitre('Les lignes arrivent au PC');
    await t.clic(p.getByRole('tab', { name: '📋 Main courante' }));
    await t.choisir(p.getByLabel('Catégorie'), 'Incident');
    await t.saisir(p.getByPlaceholder('Ce qui se passe…'), 'Visibilité nulle au siphon 1, plongée retardée de 30 min');
    await t.clic(p.getByRole('button', { name: 'Enregistrer', exact: true }));
    const envoyee = p.locator('tr', { hasText: 'Visibilité nulle' }).filter({ hasText: 'Envoyée au PC' });
    await envoyee.waitFor({ timeout: 20000 });
    await t.viser(envoyee);
    await t.dire('La ligne est partie : elle est marquée « Envoyée au PC ».');
    await pc.vite(() => pc.clic(pc.bouton(/Main Courante/)));
    const recue = pc.page.locator('tbody tr:visible', { hasText: 'Visibilité nulle' }).first();
    await recue.waitFor({ timeout: 15000 });
    await pc.rythme(1);   // laisser voir la ligne arriver avant l'explication
    await pc.viser(recue);
    await t.dire('Au PC, elle arrive dans la main courante, catégorie « Plongée », avec son numéro et son heure. Un incident arrive comme message important.',
        'Partent ainsi les lignes Équipes, Gaz, Charges et Incident. L\'entrée en cavité et les points phone restent notés par le PC.');

    await t.chapitre('Coupure : les lignes attendent');
    await t.clic(badge());
    await t.dire('Simulons une coupure : on arrête la liaison, comme si le PC n\'était plus joignable.');
    await t.clic(fenetre().getByRole('button', { name: 'Arrêter la liaison' }));
    await fenetre().locator('.fenetre-pied').getByRole('button', { name: 'Fermer', exact: true }).click().catch(() => {});
    await t.choisir(p.getByLabel('Catégorie'), 'Incident');
    await t.saisir(p.getByPlaceholder('Ce qui se passe…'), 'Eau à nouveau claire, plongée de l\'équipe reprise');
    await t.clic(p.getByRole('button', { name: 'Enregistrer', exact: true }));
    await t.viser(p.locator('tr', { hasText: 'Eau à nouveau claire' }));
    await t.dire('La nouvelle ligne reste « À envoyer au PC ». Rien n\'est perdu : les lignes attendent dans l\'ordre.');
    await t.clic(badge());
    await t.clic(fenetre().getByRole('button', { name: /Se (re)?connecter/ }).last());
    await t.dire('Dès que le PC est de nouveau joignable, les lignes en attente partent toutes seules.');
    await fenetre().locator('.fenetre-pied').getByRole('button', { name: 'Fermer', exact: true }).click().catch(() => {});
    await p.locator('tr', { hasText: 'Eau à nouveau claire' }).filter({ hasText: 'Envoyée au PC' }).waitFor({ timeout: 20000 });
    const recue2 = pc.page.locator('tbody tr:visible', { hasText: 'Eau à nouveau claire' }).first();
    await recue2.waitFor({ timeout: 15000 });
    await pc.rythme(1);
    await pc.viser(recue2);
    await t.dire('La ligne est arrivée au PC. Une ligne reçue deux fois n\'y est jamais gardée en double.');

    await t.chapitre('Exercice ou secours réel');
    await pc.viser(pc.page.getByText('🎓 EXERCICE').first());
    await t.viser(p.locator('.marque-exercice'));
    await t.dire('Ici, un exercice de SSF Plongée est relié à un exercice ouvert au PC. Un secours réel se relie de la même façon à un secours réel.',
        'Si l\'un est un exercice et l\'autre un secours réel, rien n\'est envoyé : le bouton « PC » et un bandeau rouge le signalent. Les lignes attendent, et partent dès que le bon dossier est ouvert au PC.');
});
