// Film P5 : passage des siphons — équipe dans le S1, sortie de l'eau dans l'exondé (premier appel
// attendu, profondeur lue sur l'ordinateur), alerte « sans nouvelles », nouvelles reçues, plongée du S2
// et demi-tour, retour par le S1, fin de plongée, temps des plongeurs, main courante.
const { executer } = require('./outils');
const P = require('./preparation');

const champHeure = (d) => { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const heure = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const dans = (minutes) => new Date(Date.now() + minutes * 60000);

executer('P5-siphons', 'Passage des siphons et alertes', async (t) => {
    const p = t.page;
    const fenetre = () => p.locator('.fenetre');
    await p.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();
    // Préparation : équipe PL 2 partie dans le S1 il y a 45 minutes
    await P.mode(t);
    await P.nouveauSecours(t);
    await P.personne(t, 'Martin', 'Luc');
    await P.blocAir(t, { numero: 'L2', proprietaire: 'Luc MARTIN' });
    await P.equipe(t, { numero: '2', objectif: 'Équiper le S2', plongeur: 'Luc MARTIN' });
    const carte = p.locator('.carte-equipe', { hasText: 'Équipe PL 2' });
    await t.clic(carte.getByRole('button', { name: '🤿 Plonge le S1 (aller)' }));
    await t.saisir(fenetre().getByLabel('Heure de début de plongée'), '', { iso: champHeure(dans(-45)) });
    await t.saisir(fenetre().getByLabel('Fin de plongée estimée'), '', { iso: champHeure(dans(15)) });
    await t.saisir(fenetre().getByLabel('Nom du S1 (facultatif)'), 'Siphon de la Doux');
    await t.saisir(fenetre().getByLabel('Profondeur max du S1 (m, facultatif)'), '25');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer le début' }));
    await carte.getByText(/Dans le S1/).waitFor();
    await t.debutFilm();

    await t.chapitre('Où est l\'équipe');
    await t.viser(carte.locator('.position-equipe'));
    await t.dire('L\'équipe PL 2 est partie il y a trois quarts d\'heure dans le S1, le siphon de la Doux. Le schéma montre où elle est : dans le S1, à l\'aller.',
        'Sa fin de plongée estimée est affichée ; passé cette heure, elle serait signalée en retard.');
    await t.viser(carte.locator('.boutons'));
    await t.dire('Les boutons suivent la position de l\'équipe : elle peut sortir de l\'eau de l\'autre côté du S1, ou ressortir au départ.');

    await t.chapitre('Sortie de l\'eau après le S1');
    await t.clic(carte.getByRole('button', { name: '⛰ Sort de l\'eau après le S1' }));
    const sortie = dans(-25), appel = dans(-3);
    await t.dire(`Le plongeur est sorti de l'eau dans l'exondé, après le S1. Pour le film, à ${heure(sortie)}.`);
    await t.saisir(fenetre().getByLabel('Heure de sortie de l\'eau'), heure(sortie), { iso: champHeure(sortie) });
    await t.dire('On peut fixer l\'heure limite du premier appel. Il faut laisser le temps d\'installer la communication depuis l\'exondé.',
        `Pour le film, on la met à ${heure(appel)} : elle est déjà passée.`);
    await t.saisir(fenetre().getByLabel('Premier appel attendu avant (facultatif)'), heure(appel), { iso: champHeure(appel) });
    await t.viser(fenetre().locator('.mesures-plongee'));
    await t.dire('Si on les connaît, on note la profondeur maximale et la durée lues sur l\'ordinateur de chaque plongeur. Sinon, la profondeur connue du siphon sera reprise.');
    await t.saisir(fenetre().getByLabel('Profondeur max de Luc MARTIN'), '27');
    await t.saisir(fenetre().getByLabel('Durée de plongée de Luc MARTIN'), '18');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer la sortie de l\'eau' }));
    await carte.locator('.badge', { hasText: 'Dans l\'exondé' }).waitFor();
    await t.viser(carte.locator('.parcours'));
    await t.dire('L\'équipe est dans l\'exondé après le S1. L\'alerte de retard de plongée s\'arrête, et l\'intervalle de surface du plongeur commence.');

    await t.chapitre('L\'alerte « sans nouvelles »');
    await p.locator('.bandeau-retard', { hasText: 'sans nouvelles' }).waitFor({ timeout: 20000 });
    await t.viser(p.locator('.bandeau-retard'));
    await t.dire('L\'heure du premier appel est passée sans appel de l\'équipe : un bandeau rouge la signale « sans nouvelles », sur tous les onglets.');
    await t.dire('Avec la liaison au PC, l\'appel de l\'équipe noté au PC depuis un point phone s\'affiche sur sa carte et éteint l\'alerte tout seul.');
    await t.clic(p.getByRole('tab', { name: '🤿 Plongeurs et porteurs' }));
    await t.viser(p.locator('tr', { hasText: 'MARTIN' }).getByText(/dans l'exondé/));
    await t.dire('Dans la liste des plongeurs, Luc Martin est indiqué dans l\'exondé avec son équipe.');
    await t.clic(p.getByRole('tab', { name: '🌊 Équipes plongée' }));

    await t.chapitre('Nouvelles reçues');
    await t.dire('Sans liaison, ou quand les nouvelles arrivent autrement, par exemple par un porteur, on clique « Nouvelles reçues ».');
    await t.clic(carte.getByRole('button', { name: '📞 Nouvelles reçues' }));
    await t.saisir(fenetre().getByLabel('Nouvelles (facultatif)'), 'appel du point phone C, tout va bien, poursuit vers le S2');
    const prochain = dans(30);
    await t.saisir(fenetre().getByLabel('Prochain appel attendu avant (facultatif)'), heure(prochain), { iso: champHeure(prochain) });
    await t.dire(`On peut fixer l'heure du prochain appel attendu, ici ${heure(prochain)} : s'il n'arrive pas à temps, l'alerte reprendra.`);
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer les nouvelles' }));
    await carte.locator('.contact-pc').waitFor();
    await t.viser(carte.locator('.contact-pc'));
    await t.dire('Les nouvelles sont notées sur la carte et dans la main courante. Le bandeau a disparu.');

    await t.chapitre('Le siphon suivant');
    await t.viser(carte.getByRole('button', { name: '🤿 Plonge le S2 (aller)' }));
    await t.dire('Depuis l\'exondé, l\'équipe peut replonger le S1 pour revenir, ou plonger le siphon suivant, le S2.');
    await t.clic(carte.getByRole('button', { name: '🤿 Plonge le S2 (aller)' }));
    const finS2 = dans(20);
    await t.saisir(fenetre().getByLabel('Fin de plongée estimée'), heure(finS2), { iso: champHeure(finS2) });
    await t.saisir(fenetre().getByLabel('Nom du S2 (facultatif)'), 'Laminoir');
    await t.saisir(fenetre().getByLabel('Profondeur max du S2 (m, facultatif)'), '12');
    await t.dire('Chaque plongée a sa propre fin estimée, et donc sa propre alerte de retard. La profondeur maximale connue du siphon est retenue pour tout le secours.');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer la plongée' }));
    await carte.getByText(/Dans le S2/).waitFor();
    await t.viser(carte.locator('.parcours'));
    await t.dire('Le parcours s\'allonge : départ, S1, exondé, puis S2. L\'équipe est dans le S2, à l\'aller.');
    await t.viser(carte.getByRole('button', { name: /Ressort avant le S2/ }));
    await t.dire('Le S2 est trop étroit : l\'équipe fait demi-tour et ressort avant le S2, dans l\'exondé qu\'elle vient de quitter.');
    await t.clic(carte.getByRole('button', { name: /Ressort avant le S2/ }));
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer la sortie de l\'eau' }));
    await carte.locator('.badge', { hasText: 'Dans l\'exondé' }).waitFor();
    await t.viser(carte.locator('.position-equipe'));
    await t.dire('L\'équipe est de nouveau dans l\'exondé après le S1. Chaque étape est listée sous le schéma, avec son heure.');

    await t.chapitre('Le retour par le S1');
    await t.clic(carte.getByRole('button', { name: '🤿 Replonge le S1 (retour)' }));
    const finRetour = dans(15);
    await t.saisir(fenetre().getByLabel('Fin de plongée estimée'), heure(finRetour), { iso: champHeure(finRetour) });
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer la plongée' }));
    await carte.getByText(/au retour/).waitFor();
    await t.viser(carte.locator('.parcours'));
    await t.dire('L\'équipe replonge le S1 pour revenir. Dans le S1 au retour, il ne reste qu\'un bouton : ressortir au départ.');
    await t.clic(carte.getByRole('button', { name: '🏁 Ressort au départ (fin de plongée)' }));
    await t.saisir(fenetre().getByLabel('Conclusion'), 'S2 trop étroit, demi-tour ; fil posé jusqu\'au S2');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer la fin' }));
    await carte.locator('.badge', { hasText: 'Plongée finie' }).waitFor();
    await t.viser(carte);
    await t.dire('La plongée est finie : l\'intervalle de surface du plongeur repart de cette sortie.');
    await t.viser(carte.getByRole('button', { name: '↶' }));
    await t.dire('Une étape saisie par erreur ? La flèche annule la dernière étape, et la main courante le note.');

    await t.chapitre('Le temps des plongeurs');
    await t.clic(p.getByRole('tab', { name: '⏱ Temps des plongeurs' }));
    const ligne = p.locator('table.temps > tbody > tr', { hasText: 'MARTIN' }).first();
    await t.viser(ligne);
    await t.dire('L\'onglet « Temps des plongeurs » fait le bilan de chaque plongeur : nombre de plongées, temps passé dans l\'eau, temps passé dans l\'exondé entre deux plongées, profondeur maximale et dernière sortie.',
        'Aucun calcul de décompression n\'est fait : ces chiffres aident le TRSP à décider quand un plongeur peut repartir.');
    await t.viser(p.locator('.frise').first());
    await t.dire('La frise montre sa journée : en bleu les plongées, avec le siphon et la profondeur ; en brun l\'exondé ; en gris la surface.');
    await t.clic(ligne.getByRole('button', { name: 'Détail' }));
    await t.viser(p.locator('.detail-temps'));
    await t.dire('Le détail reprend chaque plongée et chaque passage dans l\'exondé. La profondeur est « lue » quand elle vient de l\'ordinateur du plongeur, sinon c\'est celle du siphon.');
    await t.clic(p.locator('.detail-temps tr.exonde').first().getByRole('button', { name: 'Note' }));
    await t.saisir(fenetre().getByLabel('Ce que fait l\'équipe dans l\'exondé (facultatif)'), 'Équipement du S2');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await t.dire('On peut noter ce que l\'équipe a fait dans l\'exondé, et corriger après coup une profondeur lue.');
    await t.viser(p.locator('table.siphons'));
    await t.dire('En bas, les siphons de la cavité, avec leur nom et leur profondeur maximale connue, modifiables.');

    await t.chapitre('La main courante');
    await t.clic(p.getByRole('tab', { name: '📋 Main courante' }));
    await t.viser(p.locator('table').first());
    await t.dire('Chaque étape a écrit sa ligne Équipes : plongée de chaque siphon, sortie de l\'eau, nouvelles reçues, fin de plongée.',
        'Ces lignes partent dans la main courante du PC quand la liaison est active.');
});
