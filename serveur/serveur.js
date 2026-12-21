// ============================================
// SERVEUR INTÉGRÉ
// ============================================
// Sert les écrans (dossier app/) et l'interface de données (/api/…). Au lot 1, il n'écoute que ce
// poste (127.0.0.1) ; la consultation depuis une tablette viendra plus tard, sur le même modèle.
//
// GET    /api/etat                         version du programme, dossier des données
// GET    /api/plongeurs                    fichier permanent
// POST   /api/plongeurs                    { id?, fiche } → ajoute ou met à jour
// DELETE /api/plongeurs/:id
// DELETE /api/plongeurs                 { confirmation: 'SUPPRIMER' } → vide le fichier (copie datée gardée)
// GET    /api/secours                      liste des secours de ce poste
// POST   /api/secours                      { nom, commune, dateDebut, gestionnaire, exercice } → nouveau secours
// GET    /api/secours/:id                  état complet
// DELETE /api/secours/:id                  { confirmation } → secours mis à la corbeille (secours réel : confirmation = nom de la cavité)
// POST   /api/secours/:id/action           { type, … } → état après l'action
// POST   /api/secours/:id/sauvegarder
// GET    /api/secours/:id/sauvegardes
// POST   /api/secours/:id/restaurer        { nom }
// GET    /api/secours/:id/export           fichier d'export complet (à garder ou à reprendre sur un autre poste)
// POST   /api/secours/importer             contenu d'un fichier d'export → secours ajouté
// GET    /api/liaison                      liaison avec le PC (lot 5) : état, lignes en attente, équipes du PC
// POST   /api/liaison                      { adresse, code, secoursId } → connexion au PC
// POST   /api/liaison/arreter | /api/liaison/reessayer
// GET    /api/caissons                     annuaire des caissons hyperbares (SSF 079, lot 6)
// POST   /api/caissons                     { id?, champs, par } → ajoute ou modifie un caisson
// POST   /api/caissons/:id/verifier        { par } ; POST /api/caissons/:id/supprimer { par }
// GET    /api/mise-a-jour                  { statut: aucune | telechargement | prete | manuelle (Mac), version, pourcent } ; POST /api/mise-a-jour/installer
// GET    /api/materiel-type                liste type du matériel commun (SSF 088)
// POST   /api/materiel-type                { articles }
// GET    /api/listes                       choix ajoutés aux listes déroulantes du matériel
// POST   /api/listes                       { liste, valeur, retirer? }
// GET    /api/points-type                  points ajoutés à la check-liste, repris par les nouveaux secours
// POST   /api/points-type                  { points }

const http = require('http');
const fs = require('fs');
const path = require('path');
const { creerStockage } = require('./stockage');
const { etatInitial, appliquer, identifiantSecours, refus } = require('./actions');
const { creerLiaison } = require('./liaison');
const { creerAnnuaires } = require('./annuaires');

const FORMAT_EXPORT = 'ssf-plongee-secours';
const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8',
};
const AUTOSAUVEGARDE_MS = 5 * 60 * 1000;

const lireCorps = (req) => new Promise((ok, ko) => {
    const morceaux = [];
    let taille = 0;
    req.on('data', c => {
        taille += c.length;
        if (taille > 50 * 1024 * 1024) { ko(refus('Fichier trop volumineux.')); req.destroy(); return; }
        morceaux.push(c);
    });
    req.on('end', () => {
        const texte = Buffer.concat(morceaux).toString('utf8');
        if (!texte) return ok({});
        try { ok(JSON.parse(texte)); } catch (e) { ko(refus('Données illisibles.')); }
    });
    req.on('error', ko);
});

const envoyerJSON = (res, code, objet, entetes = {}) => {
    res.writeHead(code, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store', ...entetes });
    res.end(JSON.stringify(objet));
};

const demarrerServeur = ({ racine, dossierApp = path.join(__dirname, '..', 'app'), hote = '127.0.0.1', port = 0, version = '0.0.0', horloge = () => new Date().toISOString(), delaiReconnexionMs, miseAJour = null }) => {
    const stockage = creerStockage(racine);
    const modifies = new Set(); // secours modifiés depuis leur dernière sauvegarde automatique

    const enregistrer = (id, etat, action) => {
        stockage.ajouterJournal(id, { le: horloge(), action });
        stockage.ecrireSecours(id, etat);
        modifies.add(id);
    };
    // Action appliquée et enregistrée (écrans et liaison avec le PC)
    const appliquerAction = (id, action) => {
        const avant = stockage.lireSecours(id);
        const apres = appliquer(avant, action, horloge());
        if (apres !== avant) enregistrer(id, apres, action);
        return apres;
    };
    const annuaires = creerAnnuaires(racine, horloge);
    const liaison = creerLiaison({ racine, lireSecours: (id) => stockage.lireSecours(id), appliquerAction, delaiReconnexionMs, journal: (t) => console.error('[liaison]', t) });

    const api = async (req, res, morceaux) => {
        const [ressource, id, sous] = morceaux;
        const m = req.method;

        if (ressource === 'etat' && m === 'GET') return envoyerJSON(res, 200, { version, donnees: racine });

        if (ressource === 'liaison') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, liaison.etat());
            if (m === 'POST' && !id) { liaison.demarrer(await lireCorps(req)); return envoyerJSON(res, 200, liaison.etat()); }
            if (m === 'POST' && id === 'arreter') { liaison.arreter(); return envoyerJSON(res, 200, liaison.etat()); }
            if (m === 'POST' && id === 'reessayer') { liaison.reessayer(); return envoyerJSON(res, 200, liaison.etat()); }
            if (m === 'POST' && id === 'actualiser') { liaison.actualiser(); return envoyerJSON(res, 200, liaison.etat()); }
        }

        if (ressource === 'mise-a-jour') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, miseAJour ? miseAJour.etat() : { statut: 'aucune', version: null, pourcent: 0 });
            if (m === 'POST' && id === 'installer') return envoyerJSON(res, 200, { installation: !!(miseAJour && miseAJour.installer()) });
        }
        if (ressource === 'caissons') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, annuaires.caissons());
            if (m === 'POST' && !id) return envoyerJSON(res, 200, annuaires.enregistrerCaisson(await lireCorps(req)));
            if (m === 'POST' && id && sous === 'verifier') return envoyerJSON(res, 200, annuaires.verifierCaisson({ ...(await lireCorps(req)), id }));
            if (m === 'POST' && id && sous === 'supprimer') return envoyerJSON(res, 200, annuaires.supprimerCaisson({ ...(await lireCorps(req)), id }));
        }
        if (ressource === 'materiel-type') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, annuaires.materielType());
            if (m === 'POST' && !id) return envoyerJSON(res, 200, annuaires.enregistrerMaterielType((await lireCorps(req)).articles));
        }

        if (ressource === 'listes') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, annuaires.listesChoix());
            if (m === 'POST' && !id) return envoyerJSON(res, 200, annuaires.modifierListeChoix(await lireCorps(req)));
        }

        if (ressource === 'points-type') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, annuaires.pointsType());
            if (m === 'POST' && !id) return envoyerJSON(res, 200, annuaires.enregistrerPointsType((await lireCorps(req)).points));
        }

        if (ressource === 'plongeurs') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, stockage.lireFichier());
            if (m === 'DELETE' && !id) {
                if ((await lireCorps(req)).confirmation !== 'SUPPRIMER') throw refus('Tapez SUPPRIMER pour vider le fichier des plongeurs.');
                return envoyerJSON(res, 200, { copie: stockage.viderFichier() });
            }
            if (m === 'POST' && !id) {
                const corps = await lireCorps(req);
                return envoyerJSON(res, 200, stockage.enregistrerPlongeur(corps.id || null, corps.fiche));
            }
            if (m === 'DELETE' && id) { stockage.supprimerPlongeur(id); return envoyerJSON(res, 200, { ok: true }); }
        }

        if (ressource === 'secours') {
            if (m === 'GET' && !id) return envoyerJSON(res, 200, stockage.listerSecours());
            if (m === 'POST' && !id) {
                const corps = await lireCorps(req);
                const maintenant = horloge();
                const base = identifiantSecours(corps.dateDebut || maintenant, corps.nom);
                const etat = etatInitial({ ...corps, id: stockage.identifiantLibre(base), points: annuaires.pointsType().points }, maintenant);
                enregistrer(etat.secours.id, etat, { type: 'creer', ...corps });
                return envoyerJSON(res, 200, etat);
            }
            if (m === 'POST' && id === 'importer') {
                const corps = await lireCorps(req);
                if (!corps || corps.format !== FORMAT_EXPORT || !corps.etat || !corps.etat.secours) {
                    throw refus('Ce fichier n\'est pas un export de SSF Plongée.');
                }
                const etat = corps.etat;
                const idImporte = stockage.identifiantLibre(identifiantSecours(etat.secours.dateDebut, etat.secours.nom));
                etat.secours = { ...etat.secours, id: idImporte };
                enregistrer(idImporte, etat, { type: 'importer', depuis: corps.etat.secours.id, exporteLe: corps.exporteLe });
                return envoyerJSON(res, 200, etat);
            }
            if (id && !sous && m === 'GET') return envoyerJSON(res, 200, stockage.lireSecours(id));
            // Suppression : un secours réel demande le nom de la cavité ; jamais celui relié au PC
            if (id && !sous && m === 'DELETE') {
                const corps = await lireCorps(req);
                const s = stockage.lireSecours(id).secours;
                const simplifier = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
                if (!s.exercice && simplifier(corps.confirmation) !== simplifier(s.nom)) throw refus(`Pour supprimer ce secours réel, tapez le nom de la cavité : ${s.nom}`);
                const l = liaison.etat();
                if (l.actif && l.secoursId === id) throw refus('Ce secours est relié au PC : arrêtez d\'abord la liaison (bouton 📡).');
                modifies.delete(id);
                return envoyerJSON(res, 200, { corbeille: stockage.supprimerSecours(id) });
            }
            if (id && sous === 'action' && m === 'POST') {
                const apres = appliquerAction(id, await lireCorps(req));
                liaison.signaler(id);
                return envoyerJSON(res, 200, apres);
            }
            if (id && sous === 'sauvegarder' && m === 'POST') {
                stockage.lireSecours(id);
                const nom = stockage.sauvegarder(id);
                modifies.delete(id);
                return envoyerJSON(res, 200, { nom });
            }
            if (id && sous === 'sauvegardes' && m === 'GET') return envoyerJSON(res, 200, stockage.listerSauvegardes(id));
            if (id && sous === 'restaurer' && m === 'POST') {
                const corps = await lireCorps(req);
                const etat = stockage.restaurer(id, corps.nom);
                stockage.ajouterJournal(id, { le: horloge(), action: { type: 'restaurer', nom: corps.nom } });
                return envoyerJSON(res, 200, etat);
            }
            if (id && sous === 'export' && m === 'GET') {
                const etat = stockage.lireSecours(id);
                const nomFichier = `SSF-Plongee-${id}-${horloge().slice(0, 16).replace(/[:T]/g, '-')}.json`;
                return envoyerJSON(res, 200, { format: FORMAT_EXPORT, version: 1, programme: version, exporteLe: horloge(), etat },
                    { 'Content-Disposition': `attachment; filename="${nomFichier}"` });
            }
        }
        return envoyerJSON(res, 404, { erreur: 'Adresse inconnue.' });
    };

    const fichierStatique = (res, chemin) => {
        const racineApp = path.resolve(dossierApp);
        const cible = path.resolve(racineApp, '.' + decodeURIComponent(chemin === '/' ? '/index.html' : chemin));
        if (!cible.startsWith(racineApp + path.sep)) return envoyerJSON(res, 403, { erreur: 'Interdit.' });
        fs.readFile(cible, (err, contenu) => {
            if (err) return envoyerJSON(res, 404, { erreur: 'Fichier introuvable.' });
            res.writeHead(200, { 'Content-Type': TYPES[path.extname(cible).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
            res.end(contenu);
        });
    };

    const serveur = http.createServer(async (req, res) => {
        const url = new URL(req.url, 'http://local');
        try {
            if (url.pathname.startsWith('/api/')) {
                await api(req, res, url.pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent));
            } else if (req.method === 'GET') {
                fichierStatique(res, url.pathname);
            } else {
                envoyerJSON(res, 405, { erreur: 'Méthode refusée.' });
            }
        } catch (e) {
            if (!e.refus) console.error('[serveur]', e);
            envoyerJSON(res, e.refus ? 400 : 500, { erreur: e.refus ? e.message : `Erreur interne : ${e.message}` });
        }
    });

    // Sauvegarde automatique des secours modifiés
    const minuterie = setInterval(() => {
        for (const id of [...modifies]) {
            try { stockage.sauvegarder(id); modifies.delete(id); } catch (e) { console.error('[autosauvegarde]', id, e.message); }
        }
    }, AUTOSAUVEGARDE_MS);
    minuterie.unref();

    return new Promise((ok, ko) => {
        serveur.once('error', ko);
        serveur.listen(port, hote, () => {
            const adresse = serveur.address();
            ok({
                url: `http://${hote}:${adresse.port}/`,
                port: adresse.port,
                stockage,
                liaison,
                fermer: () => new Promise(f => {
                    clearInterval(minuterie);
                    liaison.fermer();
                    for (const id of modifies) { try { stockage.sauvegarder(id); } catch (e) { /* rien */ } }
                    serveur.close(() => f());
                    serveur.closeAllConnections && serveur.closeAllConnections();
                }),
            });
        });
    });
};

module.exports = { demarrerServeur, FORMAT_EXPORT };
