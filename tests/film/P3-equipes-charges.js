// Film P3 : charges (SSF 086) et équipes plongée (SSF 087) — charge avec des blocs prêts, entrée,
// sur objectif, sortie ; équipe PL, contrôle du matériel, début de plongée, alerte de retard, fin.
const { executer } = require('./outils');
const P = require('./preparation');

const champHeure = (d) => { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const heure = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

executer('P3-equipes-charges', 'Équipes plongée et charges', async (t) => {
    const p = t.page;
    const fenetre = () => p.locator('.fenetre');
    await p.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();
    await P.nouveauSecours(t);
    await P.personne(t, 'Martin', 'Luc');
    await P.personne(t, 'Durand', 'Anne');
    await P.blocAir(t, { numero: 'L2', proprietaire: 'Luc MARTIN' });
    await P.blocAir(t, { numero: 'D1', proprietaire: 'Anne DURAND' });
    await P.blocAir(t, { numero: 'D2', proprietaire: 'Anne DURAND' });
    await t.debutFilm();

    await t.chapitre('Préparer une charge');
    await t.clic(p.getByRole('tab', { name: '📦 Charges' }));
    await t.dire('L\'onglet « Charges » suit ce qui part sous terre : kits, relais, bouteilles, comme sur la fiche SSF 086.');
    await t.clic(p.getByRole('button', { name: '+ Nouvelle charge' }));
    await t.saisir(fenetre().getByLabel('Description'), 'Relais S1');
    await t.saisir(fenetre().getByLabel('Destination'), 'Siphon 1');
    await t.saisir(fenetre().getByLabel('Action'), 'Déposer');
    await t.dire('Seuls les blocs prêts sont proposés. On coche ceux qui partent dans la charge.');
    await t.cocher(fenetre().locator('label.case', { hasText: 'D1' }).getByRole('checkbox'));
    await t.cocher(fenetre().locator('label.case', { hasText: 'D2' }).getByRole('checkbox'));
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    const charge = p.locator('table.charges tr', { hasText: 'Relais S1' });

    await t.chapitre('Entrée, sur objectif, sortie');
    await t.clic(charge.getByRole('button', { name: 'Entrée' }));
    await t.dire('À chaque étape, on note l\'heure : entrée sous terre, puis arrivée sur objectif, puis sortie.');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await t.clic(p.getByRole('tab', { name: '🧪 Bouteilles et gaz' }));
    await t.viser(p.locator('table.blocs tr', { hasText: 'D1' }));
    await t.dire('Dans le registre, les blocs de la charge sont marqués et réservés : on ne peut ni les regonfler ni les donner à un plongeur tant que la charge n\'est pas sortie.');
    await t.clic(p.getByRole('tab', { name: '📦 Charges' }));
    await t.clic(charge.getByRole('button', { name: 'Sur objectif' }));
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await t.clic(charge.getByRole('button', { name: 'Sortie' }));
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await t.viser(charge);
    await t.dire('La charge est sortie : ses blocs sont libérés. Chaque étape a écrit sa ligne Charges dans la main courante.');

    await t.chapitre('Composer une équipe plongée (fiche SSF 087)');
    await t.clic(p.getByRole('tab', { name: '🌊 Équipes plongée' }));
    await t.clic(p.getByRole('button', { name: '+ Nouvelle équipe plongée' }));
    await t.dire('Le numéro d\'une équipe plongée est celui de l\'équipe au PC : l\'équipe 2 du PC devient ici l\'équipe PL 2.',
        'Avec le même numéro, on retrouve facilement la même équipe dans les deux programmes. Quand la liaison est active, on le choisit dans la liste des équipes du PC.');
    await t.saisir(fenetre().getByLabel('N° d\'équipe'), '2');
    await t.saisir(fenetre().getByLabel('Objectif'), 'Équiper le S2');
    await t.choisir(fenetre().getByLabel('Ajouter un plongeur à l\'équipe'), { label: 'Luc MARTIN' });
    await t.viser(fenetre().getByText(/MARTIN Luc — chef d'équipe/));
    await t.dire('Le premier plongeur est chef d\'équipe. Ses blocs prêts sont proposés d\'office ; on indique l\'autonomie et le temps estimé.');
    await t.saisir(fenetre().getByLabel('Autonomie 1 de Luc MARTIN'), '60');
    await t.saisir(fenetre().getByLabel('Temps estimé 1 de Luc MARTIN'), '45');
    await t.dire('La case « contrôle » se coche quand le matériel a été vérifié. Oublions-la pour l\'instant.');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    const carte = p.locator('.carte-equipe', { hasText: 'Équipe PL 2' });

    await t.chapitre('Début de plongée');
    await t.dire('L\'équipe est prête à partir : on clique sur « Début de plongée ».');
    await t.clic(carte.getByRole('button', { name: 'Début de plongée' }));
    await t.viser(fenetre().getByText(/certificat médical/));
    await t.dire('La fenêtre rappelle ce qui manque sur les plongeurs : ici, un certificat médical non renseigné.');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer le début' }));
    await t.dire('Le début est refusé : le contrôle du matériel n\'est pas fait. On le coche dans la fiche 087.');
    await t.vite(async () => {
        await t.clic(fenetre().getByRole('button', { name: 'Annuler' }));
        await t.clic(carte.getByRole('button', { name: 'Fiche 087' }));
        await t.cocher(fenetre().getByLabel('Contrôle 1 de Luc MARTIN', { exact: true }));
        await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
        await t.clic(carte.getByRole('button', { name: 'Début de plongée' }));
    });
    const debut = new Date(Date.now() - 60 * 60000), fin = new Date(Date.now() - 10 * 60000);
    await t.dire(`Pour le film, on fait comme si la plongée avait commencé il y a une heure : début à ${heure(debut)}, fin estimée à ${heure(fin)}.`);
    await t.saisir(fenetre().getByLabel('Heure de début de plongée'), heure(debut), { iso: champHeure(debut) });
    await t.saisir(fenetre().getByLabel('Fin de plongée estimée'), heure(fin), { iso: champHeure(fin) });
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer le début' }));

    await t.chapitre('L\'alerte de retard');
    await p.locator('.bandeau-retard').waitFor({ timeout: 20000 });
    await t.viser(p.locator('.bandeau-retard'));
    await t.dire('La fin estimée est dépassée : un bandeau rouge annonce le retard de l\'équipe PL 2.',
        'Le bandeau reste affiché sur tous les onglets tant que la fin de plongée n\'est pas notée.');
    await t.clic(p.getByRole('tab', { name: '🤿 Plongeurs et porteurs' }));
    await t.viser(p.locator('tr', { hasText: 'MARTIN' }).getByText(/en plongée/));
    await t.dire('Dans la liste des plongeurs, Luc Martin est indiqué en plongée avec son équipe.');
    await t.clic(p.getByRole('tab', { name: '🌊 Équipes plongée' }));

    await t.chapitre('Fin de plongée');
    await t.clic(carte.getByRole('button', { name: 'Fin de plongée' }));
    await t.saisir(fenetre().getByLabel('Conclusion'), 'S2 équipé');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer la fin' }));
    await t.viser(carte);
    await t.dire('L\'équipe a fini sa plongée, le bandeau disparaît, et l\'intervalle de surface de Luc Martin commence.');
    await t.clic(p.getByRole('tab', { name: '📋 Main courante plongée' }));
    await t.viser(p.locator('tr', { hasText: 'fin de plongée' }).first());
    await t.dire('La main courante garde le début et la fin de plongée, avec la composition de l\'équipe et sa conclusion.');
});
