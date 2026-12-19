// ============================================
// STOCKAGE EN FICHIERS
// ============================================
// <données>/fichier-plongeurs.json   fichier permanent des plongeurs (gardé d'un secours à l'autre)
// <données>/fichier-plongeurs.bak    version précédente du fichier permanent
// <données>/secours/<id>/secours.json  état du secours (voir actions.js)
// <données>/secours/<id>/journal.log   une ligne par action, dans l'ordre (quoi, quand)
// <données>/secours/<id>/sauvegardes/  copies horodatées (les 20 plus récentes)
// <données>/corbeille/<id>-<date>/   secours supprimé (dossier déplacé tel quel, récupérable à la main)
// <données>/fichier-plongeurs-vide-le-<date>.json   fichier des plongeurs tel qu'il était avant d'être vidé
//
// Écriture sûre : fichier temporaire puis renommage, une coupure ne laisse jamais un fichier à moitié écrit.
// Toutes les données restent sur ce poste.

const fs = require('fs');
const path = require('path');
const { nettoyerFiche, refus, completerEtat } = require('./actions');

const MAX_SAUVEGARDES = 20;

const ecrireSur = (fichier, contenu) => {
    const temporaire = fichier + '.tmp';
    const fd = fs.openSync(temporaire, 'w');
    try { fs.writeSync(fd, contenu); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(temporaire, fichier);
};
const lireJSON = (fichier) => { try { return JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch (e) { return null; } };
const nomValide = (id) => /^[a-z0-9][a-z0-9-]*$/.test(String(id || ''));

const creerStockage = (racine) => {
    const dossierSecours = path.join(racine, 'secours');
    const cheminFichier = path.join(racine, 'fichier-plongeurs.json');
    fs.mkdirSync(dossierSecours, { recursive: true });

    const rep = (id) => {
        if (!nomValide(id)) throw refus('Identifiant de secours invalide.');
        return path.join(dossierSecours, id);
    };

    return {
        racine,

        // ---------------------------------------------------------------- fichier permanent
        lireFichier() {
            return lireJSON(cheminFichier) || { plongeurs: [], prochain: 1, majLe: null };
        },

        ecrireFichier(contenu) {
            if (fs.existsSync(cheminFichier)) fs.copyFileSync(cheminFichier, path.join(racine, 'fichier-plongeurs.bak'));
            ecrireSur(cheminFichier, JSON.stringify({ ...contenu, majLe: new Date().toISOString() }, null, 1));
        },

        // Ajoute ou met à jour un plongeur du fichier permanent ; renvoie le plongeur enregistré
        enregistrerPlongeur(id, fiche) {
            const f = this.lireFichier();
            const propre = nettoyerFiche(fiche);
            if (!propre.nom) throw refus('Le nom est obligatoire.');
            let p;
            if (id) {
                const i = f.plongeurs.findIndex(x => x.id === id);
                if (i < 0) throw refus('Ce plongeur n\'est plus dans le fichier.');
                p = { ...f.plongeurs[i], ...propre, id, majLe: new Date().toISOString() };
                f.plongeurs[i] = p;
            } else {
                p = { ...propre, id: `F${f.prochain}`, majLe: new Date().toISOString() };
                f.plongeurs.push(p);
                f.prochain += 1;
            }
            f.plongeurs.sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'));
            this.ecrireFichier(f);
            return p;
        },

        supprimerPlongeur(id) {
            const f = this.lireFichier();
            if (!f.plongeurs.some(x => x.id === id)) throw refus('Ce plongeur n\'est plus dans le fichier.');
            f.plongeurs = f.plongeurs.filter(x => x.id !== id);
            this.ecrireFichier(f);
        },

        // Vide le fichier permanent ; une copie datée du fichier d'avant est gardée à côté. Renvoie son nom.
        viderFichier() {
            const f = this.lireFichier();
            const copie = `fichier-plongeurs-vide-le-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
            if (fs.existsSync(cheminFichier)) fs.copyFileSync(cheminFichier, path.join(racine, copie));
            this.ecrireFichier({ ...f, plongeurs: [] });
            return copie;
        },

        // ---------------------------------------------------------------- secours
        existe: (id) => nomValide(id) && fs.existsSync(path.join(dossierSecours, id, 'secours.json')),

        // Identifiant libre à partir d'une base (base, base-2, base-3…)
        identifiantLibre(base) {
            let id = base, n = 2;
            while (this.existe(id)) id = `${base}-${n++}`;
            return id;
        },

        listerSecours() {
            return fs.readdirSync(dossierSecours, { withFileTypes: true })
                .filter(d => d.isDirectory() && nomValide(d.name))
                .map(d => {
                    const etat = lireJSON(path.join(dossierSecours, d.name, 'secours.json'));
                    if (!etat) return null;
                    return {
                        ...etat.secours,
                        majLe: etat.majLe || etat.secours.creeLe,
                        nbParticipants: etat.participants.filter(p => !p.depart).length,
                        nbLignes: etat.mainCourante.lignes.length,
                    };
                })
                .filter(Boolean)
                .sort((a, b) => String(b.majLe).localeCompare(String(a.majLe)));
        },

        // Secours supprimé : son dossier part dans la corbeille des données (rien n'est effacé du disque)
        supprimerSecours(id) {
            if (!this.existe(id)) throw refus('Ce secours n\'existe pas sur ce poste.');
            const corbeille = path.join(racine, 'corbeille');
            fs.mkdirSync(corbeille, { recursive: true });
            const cible = path.join(corbeille, `${id}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
            fs.renameSync(rep(id), cible);
            return path.basename(cible);
        },

        lireSecours(id) {
            const etat = lireJSON(path.join(rep(id), 'secours.json'));
            if (!etat) throw refus('Ce secours n\'existe pas sur ce poste.');
            return completerEtat(etat);
        },

        ecrireSecours(id, etat) {
            fs.mkdirSync(path.join(rep(id), 'sauvegardes'), { recursive: true });
            ecrireSur(path.join(rep(id), 'secours.json'), JSON.stringify({ ...etat, majLe: new Date().toISOString() }));
        },

        ajouterJournal(id, entree) {
            fs.mkdirSync(path.join(rep(id), 'sauvegardes'), { recursive: true });
            const fd = fs.openSync(path.join(rep(id), 'journal.log'), 'a');
            try { fs.writeSync(fd, JSON.stringify(entree) + '\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
        },

        lireJournal(id) {
            let texte = '';
            try { texte = fs.readFileSync(path.join(rep(id), 'journal.log'), 'utf8'); } catch (e) { return []; }
            return texte.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
        },

        // Copie horodatée du secours ; les plus anciennes au-delà de 20 sont supprimées
        sauvegarder(id) {
            const dossier = path.join(rep(id), 'sauvegardes');
            fs.mkdirSync(dossier, { recursive: true });
            const nom = new Date().toISOString().replace(/[:.]/g, '-') + '.json';
            fs.copyFileSync(path.join(rep(id), 'secours.json'), path.join(dossier, nom));
            const toutes = fs.readdirSync(dossier).filter(f => f.endsWith('.json')).sort();
            toutes.slice(0, Math.max(0, toutes.length - MAX_SAUVEGARDES)).forEach(f => fs.rmSync(path.join(dossier, f), { force: true }));
            return nom;
        },

        listerSauvegardes(id) {
            const dossier = path.join(rep(id), 'sauvegardes');
            if (!fs.existsSync(dossier)) return [];
            return fs.readdirSync(dossier).filter(f => f.endsWith('.json')).sort().reverse();
        },

        // Remet une sauvegarde en place (l'état actuel est d'abord sauvegardé lui aussi)
        restaurer(id, nom) {
            if (!/^[0-9TZ-]+\.json$/.test(String(nom))) throw refus('Sauvegarde invalide.');
            const source = path.join(rep(id), 'sauvegardes', nom);
            const etat = lireJSON(source);
            if (!etat) throw refus('Sauvegarde introuvable ou illisible.');
            this.sauvegarder(id);
            this.ecrireSecours(id, etat);
            return etat;
        },
    };
};

module.exports = { creerStockage, MAX_SAUVEGARDES };
