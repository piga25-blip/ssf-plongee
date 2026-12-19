// Accès au serveur intégré. Une erreur renvoyée par le serveur devient une exception avec son message.
const appel = async (methode, adresse, corps) => {
    let reponse;
    try {
        reponse = await fetch('/api/' + adresse, {
            method: methode,
            headers: corps !== undefined ? { 'Content-Type': 'application/json' } : {},
            body: corps !== undefined ? JSON.stringify(corps) : undefined,
        });
    } catch (e) {
        throw new Error('Le programme ne répond pas. Fermez-le et relancez-le.');
    }
    const donnees = await reponse.json().catch(() => ({}));
    if (!reponse.ok) throw new Error(donnees.erreur || `Erreur ${reponse.status}`);
    return donnees;
};

const api = {
    etat: () => appel('GET', 'etat'),
    plongeurs: () => appel('GET', 'plongeurs'),
    enregistrerPlongeur: (id, fiche) => appel('POST', 'plongeurs', { id, fiche }),
    supprimerPlongeur: (id) => appel('DELETE', 'plongeurs/' + encodeURIComponent(id)),
    viderFichier: () => appel('DELETE', 'plongeurs', { confirmation: 'SUPPRIMER' }),
    listeSecours: () => appel('GET', 'secours'),
    creerSecours: (infos) => appel('POST', 'secours', infos),
    secours: (id) => appel('GET', 'secours/' + encodeURIComponent(id)),
    supprimerSecours: (id, confirmation) => appel('DELETE', 'secours/' + encodeURIComponent(id), { confirmation }),
    action: (id, action) => appel('POST', `secours/${encodeURIComponent(id)}/action`, action),
    sauvegarder: (id) => appel('POST', `secours/${encodeURIComponent(id)}/sauvegarder`, {}),
    sauvegardes: (id) => appel('GET', `secours/${encodeURIComponent(id)}/sauvegardes`),
    restaurer: (id, nom) => appel('POST', `secours/${encodeURIComponent(id)}/restaurer`, { nom }),
    importer: (contenu) => appel('POST', 'secours/importer', contenu),
    caissons: () => appel('GET', 'caissons'),
    enregistrerCaisson: (id, champs, par) => appel('POST', 'caissons', { id, champs, par }),
    verifierCaisson: (id, par) => appel('POST', `caissons/${encodeURIComponent(id)}/verifier`, { par }),
    supprimerCaisson: (id, par) => appel('POST', `caissons/${encodeURIComponent(id)}/supprimer`, { par }),
    materielType: () => appel('GET', 'materiel-type'),
    enregistrerMaterielType: (articles) => appel('POST', 'materiel-type', { articles }),
    listesChoix: () => appel('GET', 'listes'),
    modifierListeChoix: (liste, valeur, retirer) => appel('POST', 'listes', { liste, valeur, retirer: !!retirer }),
    pointsType: () => appel('GET', 'points-type'),
    enregistrerPointsType: (points) => appel('POST', 'points-type', { points }),
    miseAJour: () => appel('GET', 'mise-a-jour'),
    installerMiseAJour: () => appel('POST', 'mise-a-jour/installer', {}),
    liaison: () => appel('GET', 'liaison'),
    connecterLiaison: (reglages) => appel('POST', 'liaison', reglages),
    arreterLiaison: () => appel('POST', 'liaison/arreter', {}),
    reessayerLiaison: () => appel('POST', 'liaison/reessayer', {}),
    actualiserLiaison: () => appel('POST', 'liaison/actualiser', {}),
    adresseExport: (id) => `/api/secours/${encodeURIComponent(id)}/export`,
};
