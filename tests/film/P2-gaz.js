// Film P2 : bouteilles et gaz (SSF 090) — blocs d'un plongeur, test d'un bloc d'air, regonflage,
// analyse d'un mélange, fiche de fabrication d'un trimix jusqu'au bloc prêt.
const { executer } = require('./outils');
const P = require('./preparation');

executer('P2-gaz', 'Bouteilles et gaz (fiche SSF 090)', async (t) => {
    const p = t.page;
    const fenetre = () => p.locator('.fenetre');
    const bloc = (n) => p.locator('table.blocs tr', { has: p.locator('td strong', { hasText: new RegExp(`^${n}$`) }) });
    await p.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();
    await P.mode(t);
    await P.nouveauSecours(t);
    await P.personne(t, 'Martin', 'Luc');
    await t.debutFilm();

    await t.chapitre('Le principe');
    await t.viser(p.getByRole('tab', { name: '🧪 Bouteilles et gaz' }));
    await t.dire('L\'onglet « Bouteilles et gaz » tient le registre de tous les blocs du secours : propriétaire, mélange, pression et état.',
        'Seul un bloc « prêt » peut être donné à un plongeur ou mis dans une charge : un bloc non analysé ne peut pas partir sous terre par erreur.');

    await t.chapitre('Enregistrer les blocs d\'un plongeur');
    await t.dire('Depuis la ligne du plongeur, le bouton « Blocs » ouvre la saisie de ses bouteilles, plusieurs d\'un coup.');
    await t.clic(p.locator('tr', { hasText: 'MARTIN' }).getByRole('button', { name: 'Blocs' }));
    await t.saisir(fenetre().getByLabel('N° du bloc, ligne 1'), '7');
    await t.saisir(fenetre().getByLabel('Volume, ligne 1'), '12');
    await t.saisir(fenetre().getByLabel('Pression actuelle, ligne 1'), '50');
    await t.choisir(fenetre().getByLabel('Contenu, ligne 1'), 'melange');
    await t.dire('Le bloc 7 recevra un mélange. Une nouvelle ligne s\'ajoute dès que l\'on remplit la précédente.');
    await t.saisir(fenetre().getByLabel('N° du bloc, ligne 2'), 'L2');
    await t.saisir(fenetre().getByLabel('Volume, ligne 2'), '7');
    await t.saisir(fenetre().getByLabel('Pression actuelle, ligne 2'), '230');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer 2 blocs' }));
    await t.clic(p.getByRole('tab', { name: '🧪 Bouteilles et gaz' }));
    await t.viser(p.locator('table.blocs'));
    await t.dire('Les deux blocs sont au registre, « à tester » pour l\'air et « à analyser » pour le mélange.');

    await t.chapitre('Tester un bloc d\'air');
    await t.clic(bloc('L2').getByRole('button', { name: 'Tester' }));
    await t.dire('À son arrivée, un bloc d\'air est testé à l\'analyseur. Essayons une mesure trop basse.');
    await t.saisir(fenetre().getByLabel('O2 mesuré (%)'), '19,5');
    await t.clic(fenetre().getByRole('button', { name: 'Air conforme : bloc prêt' }));
    await t.dire('Le programme refuse : l\'air n\'est pas conforme. Le bloc ne peut pas être déclaré prêt.');
    await t.saisir(fenetre().getByLabel('O2 mesuré (%)'), '20,9');
    await t.dire('Avec 20,9 % d\'oxygène, l\'air est conforme. Le testeur est déjà rempli avec le nom du gestionnaire ; on indique le responsable du gonflage.');
    await t.saisir(fenetre().getByLabel('Responsable gonflage'), 'Paul Petit');
    await t.clic(fenetre().getByRole('button', { name: 'Air conforme : bloc prêt' }));
    await t.viser(bloc('L2'));
    await t.dire('Le bloc L2 est prêt.');
    await t.clic(bloc('L2').getByRole('button', { name: 'Air' }));
    await t.dire('À chaque regonflage au compresseur, le bouton « Air » note la nouvelle pression.');
    await t.saisir(fenetre().getByLabel('Pression après gonflage (b)'), '220');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer : bloc prêt' }));

    await t.chapitre('Analyser un mélange déjà fait');
    await t.clic(p.getByRole('button', { name: '+ Ajouter des blocs' }));
    await t.dire('Un bloc du stock de la spéléo secours, déjà gonflé en nitrox : son propriétaire est « Autre ».');
    await t.choisir(fenetre().getByLabel('Propriétaire'), { label: 'Autre (club, SSF, prêt…)' });
    await t.saisir(fenetre().getByLabel('Nom du propriétaire'), 'SSF 25');
    await t.saisir(fenetre().getByLabel('N° du bloc, ligne 1'), 'S40-2');
    await t.choisir(fenetre().getByLabel('Contenu, ligne 1'), 'melange');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer 1 bloc' }));
    await t.clic(p.locator('tr', { hasText: 'S40-2' }).getByRole('button', { name: 'Analyser' }));
    await t.saisir(fenetre().getByLabel('O2 (%)'), '50');
    await t.saisir(fenetre().getByLabel('Pression (b)'), '200');
    await t.viser(fenetre().getByText('Nitrox 50'));
    await t.dire('Le programme nomme le mélange : nitrox 50. L\'analyse est signée par le vérificateur et le TRSP.');
    await t.saisir(fenetre().getByLabel('Vérificateur'), 'Anne Durand');
    await t.saisir(fenetre().getByLabel('TRSP'), 'Marc Petit');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer : bloc prêt' }));

    await t.chapitre('Fabriquer un trimix : la fiche SSF 090');
    await t.clic(bloc('7').getByRole('button', { name: 'Fabriquer' }));
    await t.dire('« Fabriquer » ouvre la fiche de fabrication SSF 090. On indique pour qui, ce que contient le bloc, et le mélange à obtenir.');
    const f = fenetre();
    await t.saisir(f.getByLabel('Nom utilisateur'), 'Luc Martin');
    await t.saisir(f.getByLabel('O2 (%)').first(), '21');
    await t.saisir(f.getByLabel('He (%)').first(), '0');
    await t.saisir(f.getByLabel('Pression finale (b)'), '200');
    await t.saisir(f.getByLabel('O2 (%)').nth(1), '18');
    await t.saisir(f.getByLabel('He (%)').nth(1), '45');
    await t.viser(f.getByText(/Trimix 18\/45 — /));
    await t.dire('Le calcul d\'aide donne les pressions à ajouter : hélium, oxygène, puis air.', 'C\'est une aide : le gonfleur garde la main, et seules les analyses font foi.');
    await t.clic(f.getByRole('button', { name: 'Reprendre ces pressions' }));
    await t.clic(f.getByRole('button', { name: 'Valider : bloc prêt' }));
    await t.dire('Valider tout de suite est refusé : les six étapes du gonflage ne sont pas confirmées.');
    await t.dire('Au fil du gonflage, on note la pression lue au manomètre et on passe chaque étape à « oui ».');
    for (const etape of ['Remplissage O2', 'Vérification O2', 'Remplissage He', 'Vérification O2 + He', 'Remplissage air', 'Vérification O2 + He + air']) {
        await t.vite(() => t.clic(f.getByRole('group', { name: etape, exact: true }).getByRole('button', { name: 'OUI' })));
    }
    await t.saisir(f.getByLabel('Vérification O2 + He + air (b)'), '198');
    await t.dire('Puis les deux analyses, avec leur heure.', 'Elles doivent concorder : au plus un point d\'écart sur l\'oxygène et deux sur l\'hélium.');
    await t.saisir(f.getByLabel('Heure de 1re analyse'), '10:00');
    await t.saisir(f.getByLabel('1re analyse O2 (%)'), '18,2');
    await t.saisir(f.getByLabel('1re analyse He (%)'), '44');
    await t.saisir(f.getByLabel('Heure de 2nde analyse'), '10:30');
    await t.saisir(f.getByLabel('2nde analyse O2 (%)'), '18,4');
    await t.saisir(f.getByLabel('2nde analyse He (%)'), '44,5');
    await t.saisir(f.getByLabel('Responsable gonflage'), 'Paul Petit');
    await t.viser(f.getByLabel('TRSP'));
    await t.dire('Le gestionnaire, le vérificateur et le TRSP sont repris de l\'analyse précédente.');
    await t.clic(f.getByRole('button', { name: 'Valider : bloc prêt' }));
    await t.viser(bloc('7'));
    await t.dire('Le bloc 7 est prêt : trimix 18/45 à 198 bars, avec la seconde analyse. La fiche reste consultable et imprimable dans « Fiches de fabrication ».');

    await t.chapitre('Dans la main courante');
    await t.clic(p.getByRole('tab', { name: '📋 Main courante' }));
    await t.viser(p.locator('tr', { hasText: 'Trimix 18/45 fabriqué' }));
    await t.dire('Chaque test, analyse et fabrication a écrit sa ligne Gaz, qui partira vers le PC quand la liaison sera active.');
});
