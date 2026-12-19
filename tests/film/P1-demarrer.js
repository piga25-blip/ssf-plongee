// Film P1 : le programme, opérationnel ou exercice, le fichier des plongeurs, ouvrir le poste plongée
// d'un secours, les onglets en trois parties, inscrire plongeurs et porteurs, sortie de l'eau, main
// courante plongée, sauvegardes, clôture et suppression.
const { executer } = require('./outils');

executer('P1-demarrer', 'Installer et préparer un secours', async (t) => {
    const p = t.page;
    const fenetre = () => p.locator('.fenetre');
    const question = (bouton) => p.getByRole('alertdialog').getByRole('button', { name: bouton, exact: true });
    await p.getByRole('heading', { name: '🤿 SSF Plongée' }).waitFor();
    await t.debutFilm();

    await t.chapitre('Le programme');
    await t.dire('SSF Plongée est le programme du gestionnaire plongée. Il remplace les fiches papier de la partie plongée : plongeurs et porteurs, gaz, charges, équipes, matériel, caissons et main courante plongée.',
        'C\'est un programme à part de l\'Application SSF : il fonctionne seul sur le portable du gestionnaire plongée, sans réseau, et se relie au PC quand le réseau du secours est disponible.');
    await t.dire('On l\'installe une fois avec le fichier SSF-Plongee-Setup, depuis la page des versions du programme. Ensuite, il se met à jour tout seul au démarrage quand Internet est disponible.',
        'La nouvelle version se télécharge en arrière-plan ; elle ne s\'installe que lorsque l\'on clique sur « Installer et redémarrer », jamais au milieu d\'une préparation de plongée.');
    await t.dire('Aucun calcul de décompression n\'est fait par le programme.');

    await t.chapitre('Opérationnel ou exercice');
    await t.viser(p.getByRole('button', { name: /Opérationnel/ }));
    await t.dire('À chaque lancement, le programme demande ce que l\'on ouvre : « Opérationnel » pour les secours réels, ou « Exercice ».',
        'Les deux sont rangés à part : un exercice ne se mélange jamais avec un vrai secours. Le fichier des plongeurs et l\'annuaire des caissons sont communs aux deux.');
    await t.viser(p.getByRole('button', { name: /Exercice/ }));
    await t.dire('Un exercice est marqué « EXERCICE » sur toutes ses pages, sur ses impressions et dans sa main courante.');
    await t.clic(p.getByRole('button', { name: /Opérationnel/ }));
    await t.viser(p.locator('.bandeau-mode'));
    await t.dire('Le bandeau rappelle le mode choisi. « Changer » permet de passer de l\'un à l\'autre sans relancer le programme.');

    await t.chapitre('Le fichier des plongeurs');
    await t.clic(p.getByRole('button', { name: '📇 Fichier des plongeurs' }));
    await t.dire('Le fichier des plongeurs est gardé sur le poste d\'un secours à l\'autre : on ne ressaisit pas les mêmes personnes à chaque fois.');
    await t.clic(p.getByRole('button', { name: '+ Nouveau plongeur' }));
    await t.saisir(fenetre().getByLabel('Nom', { exact: true }), 'Martin');
    await t.saisir(fenetre().getByLabel('Prénom'), 'Luc');
    await t.saisir(fenetre().getByLabel('Club ou département'), 'SSF 25');
    await t.dire('On coche son niveau et ses qualifications, puis on indique la date de son certificat médical.');
    await t.cocher(fenetre().getByLabel('Trimix'));
    await t.saisir(fenetre().getByLabel('Date du certificat médical'), '10/01/2025', { iso: '2025-01-10' });
    await t.dire('La personne à prévenir et le certificat restent sur ce poste.', 'Les données médicales ne sont jamais envoyées au PC.');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await t.viser(p.locator('tr', { hasText: 'MARTIN' }));
    await t.dire('Luc Martin est dans le fichier. Son certificat a plus d\'un an : il est signalé en rouge.');
    await t.viser(p.getByRole('button', { name: 'Supprimer Luc MARTIN' }));
    await t.dire('La corbeille au bout de la ligne retire une personne du fichier, après confirmation.',
        '« Vider le fichier » retire tout le monde : il faut alors taper le mot SUPPRIMER, et une copie du fichier est gardée sur le poste.');
    await t.clic(p.getByRole('button', { name: '← Accueil' }));

    await t.chapitre('Ouvrir le poste plongée d\'un secours');
    await t.clic(p.getByRole('button', { name: '+ Nouveau secours' }));
    await t.saisir(fenetre().getByLabel('Cavité'), 'Gouffre du Soit');
    await t.saisir(fenetre().getByLabel('Commune'), 'Montmahoux');
    await t.saisir(fenetre().getByLabel('Gestionnaire plongée'), 'Jean Dupont');
    await t.dire('Le nom du gestionnaire plongée signe les lignes de la main courante plongée.');
    await t.clic(fenetre().getByRole('button', { name: 'Ouvrir le poste plongée' }));
    await p.getByRole('heading', { name: /Gouffre du Soit/ }).waitFor();
    await t.viser(p.locator('.onglets.groupes'));
    await t.dire('Le secours est ouvert. Chaque onglet correspond à une fiche ; ils sont rangés en trois parties, chacune de sa couleur.');
    await t.viser(p.locator('.groupe-onglets.controle'));
    await t.dire('En orange, « Contrôle » : ce que l\'on vérifie avant d\'engager. Plongeurs et porteurs, bouteilles et gaz, matériel.');
    await t.viser(p.locator('.groupe-onglets.operationnel'));
    await t.dire('En bleu-vert, « Opérationnel » : ce que l\'on suit pendant le secours. Équipes plongée, temps des plongeurs et charges.',
        'Un secours qui a une équipe sous terre s\'ouvre directement sur les équipes.');
    await t.viser(p.locator('.groupe-onglets.informations'));
    await t.dire('En violet, « Informations » : ce que l\'on consigne ou consulte. La main courante et l\'annuaire des caissons.');

    await t.chapitre('Inscrire les plongeurs et les porteurs');
    await t.clic(p.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }));
    await t.dire('Un plongeur du fichier : on le choisit dans la liste. Sa fiche complète est reprise.');
    await t.clic(fenetre().getByRole('button', { name: /MARTIN/ }));
    await t.clic(fenetre().getByRole('button', { name: 'Ajouter au secours' }));
    await p.locator('td', { hasText: 'MARTIN' }).waitFor();
    await t.clic(p.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }));
    await t.clic(fenetre().getByRole('button', { name: '+ Nouvelle personne' }));
    await t.dire('Une personne qui n\'est pas dans le fichier : on la saisit, ici comme porteur.');
    await t.clic(fenetre().getByRole('button', { name: '🎒 Porteur' }));
    await t.saisir(fenetre().getByLabel('Nom', { exact: true }), 'Durand');
    await t.saisir(fenetre().getByLabel('Prénom'), 'Anne');
    await t.viser(fenetre().locator('label.case').last());
    await t.dire('La case du bas l\'enregistre aussi dans le fichier des plongeurs, pour le prochain secours.');
    await t.clic(fenetre().getByRole('button', { name: 'Ajouter au secours' }));
    await p.locator('td', { hasText: 'DURAND' }).waitFor();
    await t.viser(p.locator('table').first());
    await t.dire('La liste montre le rôle, les qualifications, le certificat médical et l\'heure d\'arrivée de chacun.');

    await t.chapitre('Sortie de l\'eau et intervalle de surface');
    await t.clic(p.getByRole('button', { name: "Sortie de l'eau" }));
    await t.dire('Quand un plongeur sort de l\'eau, on note l\'heure.');
    await t.clic(fenetre().getByRole('button', { name: 'Enregistrer' }));
    await t.viser(p.getByText(/^depuis \d\d:\d\d$/));
    await t.dire('L\'intervalle de surface court depuis cette sortie.', 'Il aide à décider quand le plongeur peut repartir ; le programme ne fait aucun calcul de décompression.');

    await t.chapitre('La main courante plongée');
    await t.clic(p.getByRole('tab', { name: '📋 Main courante' }));
    await t.dire('Chaque action a écrit sa ligne, numérotée PLG-001, PLG-002, et ainsi de suite.');
    await t.dire('On peut aussi écrire une ligne à la main : on choisit la catégorie, puis on tape le texte.');
    await t.choisir(p.getByLabel('Catégorie'), 'Incident');
    await t.saisir(p.getByPlaceholder('Ce qui se passe…'), 'Montée des eaux signalée au siphon 1, plongée suspendue');
    await t.clic(p.getByRole('button', { name: 'Enregistrer', exact: true }));
    await t.viser(p.locator('tr', { hasText: 'Montée des eaux' }));
    await t.dire('Les lignes Équipes, Gaz, Charges et Incident sont marquées « À envoyer au PC » : elles partiront dans la main courante du PC quand la liaison sera active.',
        'La liaison avec le PC est montrée dans le film numéro 4.');

    await t.chapitre('Sauvegarder et clôturer');
    await t.clic(p.getByRole('button', { name: '💾 Sauvegarder' }));
    await t.dire('Sauvegarder garde une copie du secours à cet instant. Le bouton « Sauvegardes » permet de revenir à l\'une d\'elles.');
    await t.dire('Exporter crée un fichier du secours, que l\'on peut ouvrir sur un autre poste avec « Importer un secours ».');
    await t.clic(p.getByRole('button', { name: 'Clôturer' }));
    await t.dire('À la fin du secours, on le clôture. Le programme demande confirmation.');
    await t.clic(question('Clôturer'));
    await t.viser(p.getByText(/🔒 Clôturé le/));
    await t.dire('Le secours clôturé reste consultable, mais plus modifiable. « Rouvrir » le remet en service en cas de besoin.');
    await t.clic(p.getByRole('button', { name: 'Rouvrir' }));
    await t.clic(p.getByRole('button', { name: '← Accueil' }));
    await t.viser(p.getByRole('button', { name: /^Gouffre du Soit/ }));
    await t.dire('Sur l\'accueil, le secours en cours est là : un clic pour y revenir.');
    await t.viser(p.getByRole('button', { name: 'Supprimer Gouffre du Soit' }));
    await t.dire('La corbeille de la carte supprime un secours. Pour un exercice, une confirmation suffit. Pour un secours réel, le programme met en garde, puis demande de taper le nom de la cavité.',
        'Le secours supprimé n\'est pas effacé du disque : il part dans la corbeille du dossier des données. Un secours relié au PC ne peut pas être supprimé.');
});
