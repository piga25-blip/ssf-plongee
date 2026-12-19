// Préparation (non filmée) : secours ouvert, plongeurs et blocs, pour que chaque film commence
// directement sur son sujet. Noms fictifs uniquement.
const fenetre = (t) => t.page.locator('.fenetre');

// Choix du lancement : Opérationnel (secours réels) ou Exercice
const mode = async (t, quoi = 'Opérationnel') => {
    await t.clic(t.page.getByRole('button', { name: new RegExp(quoi) }));
    await t.page.getByRole('button', { name: '📇 Fichier des plongeurs' }).waitFor();
};

const nouveauSecours = async (t) => {
    const p = t.page;
    await t.clic(p.getByRole('button', { name: /^\+ Nouve(au secours|l exercice)$/ }));
    await t.saisir(fenetre(t).getByLabel('Cavité'), 'Gouffre du Soit');
    await t.saisir(fenetre(t).getByLabel('Commune'), 'Montmahoux');
    await t.saisir(fenetre(t).getByLabel('Gestionnaire plongée'), 'Jean Dupont');
    await t.clic(fenetre(t).getByRole('button', { name: 'Ouvrir le poste plongée' }));
    await p.getByRole('heading', { name: /Gouffre du Soit/ }).waitFor();
};

// Nouvelle personne inscrite sur le secours (et gardée dans le fichier)
const personne = async (t, nom, prenom, role = 'plongeur') => {
    const p = t.page;
    await t.clic(p.getByRole('button', { name: '+ Ajouter un plongeur ou un porteur' }));
    await t.clic(fenetre(t).getByRole('button', { name: '+ Nouvelle personne' }));
    if (role === 'porteur') await t.clic(fenetre(t).getByRole('button', { name: '🎒 Porteur' }));
    await t.saisir(fenetre(t).getByLabel('Nom', { exact: true }), nom);
    await t.saisir(fenetre(t).getByLabel('Prénom'), prenom);
    await t.clic(fenetre(t).getByRole('button', { name: 'Ajouter au secours' }));
    await p.locator('td', { hasText: nom.toUpperCase() }).first().waitFor();
};

// Bloc d'air testé, prêt : { numero, volume, proprietaire (« Luc MARTIN ») }
const blocAir = async (t, { numero, volume = '7', proprietaire }) => {
    const p = t.page;
    await t.clic(p.getByRole('tab', { name: '🧪 Bouteilles et gaz' }));
    await t.clic(p.getByRole('button', { name: '+ Ajouter des blocs' }));
    await t.choisir(fenetre(t).getByLabel('Propriétaire'), { label: '🤿 ' + proprietaire });
    await t.saisir(fenetre(t).getByLabel('N° du bloc, ligne 1'), numero);
    await t.saisir(fenetre(t).getByLabel('Volume, ligne 1'), volume);
    await t.saisir(fenetre(t).getByLabel('Pression actuelle, ligne 1'), '220');
    await t.clic(fenetre(t).getByRole('button', { name: 'Enregistrer 1 bloc' }));
    const l = p.locator('table.blocs tr', { has: p.locator('td strong', { hasText: new RegExp(`^${numero}$`) }) });
    await t.clic(l.getByRole('button', { name: 'Tester' }));
    await t.saisir(fenetre(t).getByLabel('O2 mesuré (%)'), '20,9');
    await t.saisir(fenetre(t).getByLabel('Responsable gonflage'), 'Paul Petit');
    await t.clic(fenetre(t).getByRole('button', { name: 'Air conforme : bloc prêt' }));
    await l.getByText('Prêt').waitFor();
};

// Équipe PL n préparée, matériel contrôlé : { numero, objectif, plongeur (« Luc MARTIN »), autonomie, temps }
const equipe = async (t, { numero = '2', objectif, plongeur, autonomie = '60', temps = '45' }) => {
    const p = t.page;
    await t.clic(p.getByRole('tab', { name: '🌊 Équipes plongée' }));
    await t.clic(p.getByRole('button', { name: '+ Nouvelle équipe plongée' }));
    await t.saisir(fenetre(t).getByLabel('N° d\'équipe'), numero);
    await t.saisir(fenetre(t).getByLabel('Objectif'), objectif);
    await t.choisir(fenetre(t).getByLabel('Ajouter un plongeur à l\'équipe'), { label: plongeur });
    await t.saisir(fenetre(t).getByLabel(`Autonomie 1 de ${plongeur}`), autonomie);
    await t.saisir(fenetre(t).getByLabel(`Temps estimé 1 de ${plongeur}`), temps);
    await t.cocher(fenetre(t).getByLabel(`Contrôle 1 de ${plongeur}`, { exact: true }));
    await t.clic(fenetre(t).getByRole('button', { name: 'Enregistrer' }));
    await p.locator('.carte-equipe', { hasText: `Équipe PL ${numero}` }).waitFor();
};

module.exports = { mode, nouveauSecours, personne, blocAir, equipe };
