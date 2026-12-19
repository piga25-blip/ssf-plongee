// ============================================
// ANNUAIRES DU POSTE (lot 6) : caissons hyperbares (SSF 079) et liste type du matériel (SSF 088)
// ============================================
// Gardés d'un secours à l'autre, dans le dossier des données :
// - caissons.json : annuaire des caissons. Au premier usage, il reprend la liste SSF 079 du
//   09/12/2017 (caissons-2017.json, sans les noms des médecins) ; chaque caisson y est « non vérifié »
//   jusqu'à ce que quelqu'un le contrôle (verifieLe / verifiePar). L'annuaire garde la date et l'auteur
//   de sa dernière modification.
// - materiel-type.json : liste type du matériel commun (la malle plongée), reprise dans un secours.
// - points-type.json : points ajoutés à la check-liste de départ, repris par chaque nouveau secours.
// - listes-choix.json : choix ajoutés par l'utilisateur aux listes déroulantes du matériel (fiche du
//   plongeur : recycleur, détendeurs… ; matériel commun). Les choix prédéfinis sont dans l'application.

const fs = require('fs');
const path = require('path');
const { refus, nettoyerPoint } = require('./actions');

const ecrire = (fichier, objet) => {
    if (fs.existsSync(fichier)) fs.copyFileSync(fichier, fichier.replace(/\.json$/, '.bak'));
    const tmp = fichier + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(objet, null, 1));
    fs.renameSync(tmp, fichier);
};
const lire = (fichier) => { try { return JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch (e) { return null; } };
const net = (v, max = 500) => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

const LISTES_CHOIX = ['recycleur', 'detendeurs', 'eclairage', 'ordinateur', 'combinaison', 'autre', 'commun'];
const CHAMPS_CAISSON = ['region', 'ville', 'etablissement', 'service', 'adresse', 'telephones', 'mail', 'horaires', 'remarque'];

const creerAnnuaires = (racine, horloge = () => new Date().toISOString()) => {
    const fichierCaissons = path.join(racine, 'caissons.json');
    const fichierMateriel = path.join(racine, 'materiel-type.json');
    const fichierPoints = path.join(racine, 'points-type.json');
    const fichierListes = path.join(racine, 'listes-choix.json');

    const caissonsDeDepart = () => {
        const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'caissons-2017.json'), 'utf8'));
        return {
            source: d.source, dateSource: d.dateSource, outreMer: d.outreMer,
            majLe: null, majPar: '',
            caissons: d.caissons.map((c, i) => ({ id: `K${i + 1}`, ...c, verifieLe: null, verifiePar: '' })),
            prochain: d.caissons.length + 1,
        };
    };
    const lireCaissons = () => lire(fichierCaissons) || caissonsDeDepart();
    const enregistrerCaissons = (a, par) => { const r = { ...a, majLe: horloge(), majPar: net(par, 80) || a.majPar || '' }; ecrire(fichierCaissons, r); return r; };

    return {
        caissons: lireCaissons,

        // Ajoute (sans id) ou modifie un caisson ; une modification vaut vérification par son auteur
        enregistrerCaisson({ id, champs, par }) {
            const a = lireCaissons();
            const c = {};
            CHAMPS_CAISSON.forEach(k => { if (champs && k in champs) c[k] = net(champs[k]); });
            const qui = net(par, 80);
            if (!qui) throw refus('Indiquez votre nom : l\'annuaire garde qui l\'a mis à jour.');
            if (id) {
                const i = a.caissons.findIndex(x => x.id === id);
                if (i < 0) throw refus('Ce caisson n\'est plus dans l\'annuaire.');
                a.caissons[i] = { ...a.caissons[i], ...c, verifieLe: horloge(), verifiePar: qui };
            } else {
                if (!c.ville || !c.telephones) throw refus('La ville et au moins un téléphone sont obligatoires.');
                a.caissons.push({ id: `K${a.prochain}`, ...Object.fromEntries(CHAMPS_CAISSON.map(k => [k, c[k] || ''])), verifieLe: horloge(), verifiePar: qui });
                a.prochain += 1;
            }
            return enregistrerCaissons(a, qui);
        },

        verifierCaisson({ id, par }) {
            const qui = net(par, 80);
            if (!qui) throw refus('Indiquez votre nom.');
            const a = lireCaissons();
            const c = a.caissons.find(x => x.id === id);
            if (!c) throw refus('Ce caisson n\'est plus dans l\'annuaire.');
            c.verifieLe = horloge(); c.verifiePar = qui;
            return enregistrerCaissons(a, qui);
        },

        supprimerCaisson({ id, par }) {
            const qui = net(par, 80);
            if (!qui) throw refus('Indiquez votre nom.');
            const a = lireCaissons();
            if (!a.caissons.some(x => x.id === id)) throw refus('Ce caisson n\'est plus dans l\'annuaire.');
            a.caissons = a.caissons.filter(x => x.id !== id);
            return enregistrerCaissons(a, qui);
        },

        materielType: () => lire(fichierMateriel) || { articles: [], majLe: null },

        // Liste type : matériel, quantité, commentaire (sans les cases du secours)
        enregistrerMaterielType(articles) {
            const propres = (Array.isArray(articles) ? articles : [])
                .map(x => ({ materiel: net(x.materiel, 120), quantite: net(x.quantite, 40), commentaire: net(x.commentaire, 300) }))
                .filter(x => x.materiel);
            const r = { articles: propres, majLe: horloge() };
            ecrire(fichierMateriel, r);
            return r;
        },

        listesChoix: () => lire(fichierListes) || { ajouts: {}, majLe: null },

        // Ajoute un choix à une liste (sans doublon, casse ignorée) ou le retire (retirer: true)
        modifierListeChoix({ liste, valeur, retirer }) {
            const cle = net(liste, 40);
            const v = net(valeur, 120);
            if (!LISTES_CHOIX.includes(cle)) throw refus('Liste inconnue.');
            if (!v) throw refus('Indiquez le choix à ajouter.');
            const a = lire(fichierListes) || { ajouts: {} };
            const l = (a.ajouts[cle] || []).filter(x => x.toLowerCase() !== v.toLowerCase());
            const r = { ajouts: { ...a.ajouts, [cle]: retirer ? l : [...l, v].sort((x, y) => x.localeCompare(y, 'fr')) }, majLe: horloge() };
            ecrire(fichierListes, r);
            return r;
        },

        pointsType: () => lire(fichierPoints) || { points: [], majLe: null },

        // Points ajoutés à la check-liste : { texte, pour, feu }, sans doublon (même texte, même destinataire)
        enregistrerPointsType(points) {
            const propres = [];
            (Array.isArray(points) ? points : []).forEach(x => {
                let p; try { p = nettoyerPoint(x); } catch (e) { return; }
                if (!propres.some(y => y.texte.toLowerCase() === p.texte.toLowerCase() && y.pour === p.pour)) propres.push(p);
            });
            const r = { points: propres, majLe: horloge() };
            ecrire(fichierPoints, r);
            return r;
        },
    };
};

module.exports = { creerAnnuaires, CHAMPS_CAISSON };
