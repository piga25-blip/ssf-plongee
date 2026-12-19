// Film P3 : charges (SSF 086) et équipes plongée (SSF 087) — charge avec des blocs prêts, entrée,
// sur objectif, sortie ; équipe PL, check-liste de départ (points ajoutés), plongée du S1, alerte de
// retard, fin de plongée. Le passage des siphons suivants est dans le film P5.
const { executer } = require('./outils');
const P = require('./preparation');

const champHeure = (d) => { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const heure = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

executer('P3-equipes-charges', 'Équipes plongée et charges', async (t) => {
    const p = t.page;
    const fenetre = () => p.locator('.fenetre');
    await p.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();
    await P.mode(t);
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

    await t.chapitre('La check-liste de départ');
    await t.viser(carte.locator('.check-liste'));
    await t.dire('Sous l\'équipe, la check-liste de départ. Le programme vérifie lui-même chaque point : un chef d\'équipe, l\'objectif, les bouteilles, les blocs analysés, le contrôle du matériel.',
        'Les points faits sont rayés. Le feu reste orange tant qu\'il en manque un : ici, le contrôle du matériel.');
    await t.clic(carte.getByRole('button', { name: 'Fiche 087' }));
    await t.cocher(fenetre().getByLabel('Contrôle 1 de Luc MARTIN', { exact: true }));
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await carte.locator('.check-liste.prete').waitFor();
    await t.viser(carte.locator('.check-liste .feu'));
    await t.dire('Le contrôle est fait : le feu passe au vert, « Équipe prête pour le départ ».');
    await t.clic(carte.getByRole('button', { name: /☑ Points à cocher/ }));
    await t.dire('« Points à cocher » propose des points que l\'on coche à la main si on le souhaite : briefing, communications, consignes au PC, équipement, plongeur apte ce jour.');
    await t.clic(fenetre().getByLabel('Briefing fait (objectif, consignes, conduite à tenir)'));
    await t.dire('On n\'est pas limité à cette liste : on peut ajouter son propre contrôle.');
    await t.clic(fenetre().getByRole('button', { name: '+ Ajouter un point à la check-liste' }));
    await t.saisir(fenetre().getByLabel('Point à vérifier'), 'Fil d\'Ariane vérifié jusqu\'au S1');
    await t.cocher(fenetre().getByLabel('Compte pour le feu vert « équipe prête »'));
    await t.viser(fenetre().getByLabel('Le garder aussi pour les prochains secours'));
    await t.dire('Ce point vaut pour toute l\'équipe, ou pour chaque plongeur. Coché « compte pour le feu vert », il devient obligatoire pour le feu vert.',
        'Il vaut pour toutes les équipes du secours ; gardé pour les prochains secours, chaque nouveau secours le reprend.');
    await t.clic(fenetre().getByRole('button', { name: 'Ajouter le point' }));
    await fenetre().locator('.point-ajoute', { hasText: 'Fil d\'Ariane' }).waitFor();
    await t.clic(fenetre().getByRole('button', { name: 'Terminé' }));
    await t.viser(carte.locator('.check-liste .feu'));
    await t.dire('Le nouveau point n\'est pas encore coché : le feu repasse à l\'orange. On le coche directement dans la check-liste.');
    await t.clic(carte.locator('.check-colonnes').getByLabel('Fil d\'Ariane vérifié jusqu\'au S1'));
    await carte.locator('.check-liste.prete').waitFor();
    await t.viser(carte.locator('.check-liste .feu'));
    await t.dire('Tout est vu : l\'équipe est prête. Le feu est une aide ; il ne bloque pas le départ à lui seul.');

    await t.chapitre('Départ : l\'équipe plonge le S1');
    await t.viser(carte.getByRole('button', { name: '🤿 Plonge le S1 (aller)' }));
    await t.dire('L\'équipe part : elle plonge le premier siphon, le S1.');
    await t.clic(carte.getByRole('button', { name: '🤿 Plonge le S1 (aller)' }));
    const debut = new Date(Date.now() - 60 * 60000), fin = new Date(Date.now() - 10 * 60000);
    await t.dire(`Pour le film, on fait comme si la plongée avait commencé il y a une heure : début à ${heure(debut)}, fin estimée à ${heure(fin)}.`);
    await t.saisir(fenetre().getByLabel('Heure de début de plongée'), heure(debut), { iso: champHeure(debut) });
    await t.saisir(fenetre().getByLabel('Fin de plongée estimée'), heure(fin), { iso: champHeure(fin) });
    await t.saisir(fenetre().getByLabel('Nom du S1 (facultatif)'), 'Siphon de la Doux');
    await t.dire('Le nom du siphon est facultatif ; il est retenu pour tout le secours.');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer le début' }));
    await t.viser(carte.locator('.parcours'));
    await t.dire('Le schéma montre le parcours de l\'équipe, siphon par siphon : départ, S1, puis exondé, S2, et ainsi de suite. L\'équipe est dans le S1, à l\'aller.',
        'Seuls les boutons possibles à cet endroit sont proposés.');

    await t.chapitre('L\'alerte de retard');
    await p.locator('.bandeau-retard').waitFor({ timeout: 20000 });
    await t.viser(p.locator('.bandeau-retard'));
    await t.dire('La fin estimée est dépassée : un bandeau rouge annonce le retard de l\'équipe PL 2.',
        'Le bandeau reste affiché sur tous les onglets tant que l\'équipe n\'est pas sortie de l\'eau.');
    await t.clic(p.getByRole('tab', { name: '🤿 Plongeurs et porteurs' }));
    await t.viser(p.locator('tr', { hasText: 'MARTIN' }).getByText(/en plongée/));
    await t.dire('Dans la liste des plongeurs, Luc Martin est indiqué en plongée avec son équipe.');
    await t.clic(p.getByRole('tab', { name: '🌊 Équipes plongée' }));

    await t.chapitre('Fin de plongée');
    await t.viser(carte.getByRole('button', { name: /Sort de l'eau après le S1/ }));
    await t.dire('Si l\'équipe passe le S1, on note sa sortie de l\'eau de l\'autre côté : c\'est le sujet du film suivant sur les siphons.',
        'Ici, l\'équipe ressort au départ : c\'est la fin de plongée.');
    await t.clic(carte.getByRole('button', { name: '🏁 Ressort au départ (fin de plongée)' }));
    await t.saisir(fenetre().getByLabel('Conclusion'), 'Fil posé jusqu\'au S1, S2 à équiper');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer la fin' }));
    await carte.locator('.badge', { hasText: 'Plongée finie' }).waitFor();
    await t.viser(carte);
    await t.dire('L\'équipe a fini sa plongée, le bandeau disparaît, et l\'intervalle de surface de Luc Martin commence.');
    await t.clic(p.getByRole('tab', { name: '📋 Main courante' }));
    await t.viser(p.locator('tr', { hasText: 'fin de plongée' }).first());
    await t.dire('La main courante garde chaque étape de la plongée, avec la composition de l\'équipe et sa conclusion.');
});
