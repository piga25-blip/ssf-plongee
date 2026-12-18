// ============================================
// RÈGLES D'UN SECOURS PLONGÉE (lot 1)
// ============================================
// Un secours est un état unique, modifié uniquement par des actions. La même fonction sert au
// serveur (enregistrement) et aux tests. Une action refusée lève une erreur marquée « refus »,
// avec un message lisible par le gestionnaire.
//
// État :
//   secours       { id, nom, commune, dateDebut, gestionnaire, creeLe, cloture: null | { le, par } }
//   participants  [{ id, plongeurId, role, fiche, arrivee, depart, derniereSortie }]
//   mainCourante  { lignes: [{ numero, heure, auteur, categorie, texte, envoi, corrections }], prochain }
//
// Main courante plongée (SSF 092) : lignes PLG-001, PLG-002… Seules les catégories Gaz, Charges et
// Incident sont destinées au PC (envoi « a-envoyer », puis « envoyee » au lot 5) ; les autres
// restent sur ce poste (envoi « local »).

const CATEGORIES = ['Plongeurs', 'Gaz', 'Charges', 'Incident', 'Divers'];
const CATEGORIES_POUR_LE_PC = ['Gaz', 'Charges', 'Incident'];
const ROLES = ['plongeur', 'porteur'];
const PREFIXE_MC = 'PLG';

// Fiche d'un plongeur : mêmes champs dans le fichier permanent et dans un secours.
// Les champs médicaux (certificat, personne à prévenir) ne quittent jamais ce poste.
const FICHE_VIDE = {
    nom: '', prenom: '', telephone: '', club: '',
    niveau: '',
    qualifications: { souterraine: false, nitrox: false, trimix: false, recycleur: false, autres: '' },
    certificatMedical: '',
    prevenir: { nom: '', telephone: '' },
    materiel: { recycleur: '', detendeurs: '', eclairage: '', ordinateur: '', combinaison: '', autre: '' },
    notes: '',
};

const refus = (message) => { const e = new Error(message); e.refus = true; return e; };

const texteNet = (v) => String(v == null ? '' : v).trim();

// Nettoie une fiche reçue : seuls les champs connus sont gardés, toujours en texte
const nettoyerFiche = (f = {}) => {
    const q = f.qualifications || {};
    const p = f.prevenir || {};
    const m = f.materiel || {};
    return {
        nom: texteNet(f.nom).toUpperCase(),
        prenom: texteNet(f.prenom),
        telephone: texteNet(f.telephone),
        club: texteNet(f.club),
        niveau: texteNet(f.niveau),
        qualifications: {
            souterraine: !!q.souterraine, nitrox: !!q.nitrox, trimix: !!q.trimix, recycleur: !!q.recycleur,
            autres: texteNet(q.autres),
        },
        certificatMedical: texteNet(f.certificatMedical),
        prevenir: { nom: texteNet(p.nom), telephone: texteNet(p.telephone) },
        materiel: Object.fromEntries(Object.keys(FICHE_VIDE.materiel).map(k => [k, texteNet(m[k])])),
        notes: texteNet(f.notes),
    };
};

const nomComplet = (fiche) => [fiche.prenom, fiche.nom].filter(Boolean).join(' ') || 'Sans nom';

const numeroMC = (n) => `${PREFIXE_MC}-${String(n).padStart(3, '0')}`;

// Identifiant lisible d'un secours : date et nom de la cavité
const identifiantSecours = (dateDebut, nom) => {
    const base = `${String(dateDebut || '').slice(0, 10)}-${String(nom || 'secours')}`
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return base || 'secours';
};

const etatInitial = ({ id, nom, commune, dateDebut, gestionnaire }, maintenant) => {
    if (!texteNet(nom)) throw refus('Le nom de la cavité est obligatoire.');
    if (!texteNet(gestionnaire)) throw refus('Le nom du gestionnaire plongée est obligatoire.');
    const debut = texteNet(dateDebut) || maintenant.slice(0, 10);
    const etat = {
        secours: {
            id: id || identifiantSecours(debut, nom),
            nom: texteNet(nom), commune: texteNet(commune), dateDebut: debut,
            gestionnaire: texteNet(gestionnaire), creeLe: maintenant, cloture: null,
        },
        participants: [],
        mainCourante: { lignes: [], prochain: 1 },
        prochainParticipant: 1,
    };
    return ecrireMC(etat, maintenant, 'Divers', `Ouverture du poste plongée par ${etat.secours.gestionnaire}`);
};

// Ajoute une ligne de main courante (renvoie un nouvel état)
const ecrireMC = (etat, heure, categorie, texte, auteur) => {
    const n = etat.mainCourante.prochain;
    const ligne = {
        numero: numeroMC(n),
        heure,
        auteur: auteur || etat.secours.gestionnaire,
        categorie,
        texte,
        envoi: CATEGORIES_POUR_LE_PC.includes(categorie) ? 'a-envoyer' : 'local',
        corrections: [],
    };
    return { ...etat, mainCourante: { lignes: [...etat.mainCourante.lignes, ligne], prochain: n + 1 } };
};

const heureValide = (h, maintenant) => {
    if (!h) return maintenant;
    const d = new Date(h);
    if (isNaN(d.getTime())) throw refus('Heure invalide.');
    return d.toISOString();
};

const heureLisible = (iso) => {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const trouverParticipant = (etat, id) => {
    const p = etat.participants.find(x => x.id === id);
    if (!p) throw refus('Ce participant n\'est plus dans la liste.');
    return p;
};

const remplacerParticipant = (etat, p) => ({ ...etat, participants: etat.participants.map(x => (x.id === p.id ? p : x)) });

// Applique une action ; maintenant = heure ISO de l'enregistrement
const appliquer = (etat, action, maintenant) => {
    if (!action || !action.type) throw refus('Action inconnue.');
    if (etat.secours.cloture && action.type !== 'rouvrir') {
        throw refus('Le secours est clôturé : rouvrez-le pour le modifier.');
    }
    switch (action.type) {
        case 'secours-modifier': {
            const c = action.champs || {};
            const s = { ...etat.secours };
            ['nom', 'commune', 'gestionnaire'].forEach(k => { if (k in c) s[k] = texteNet(c[k]); });
            if (!s.nom) throw refus('Le nom de la cavité est obligatoire.');
            if (!s.gestionnaire) throw refus('Le nom du gestionnaire plongée est obligatoire.');
            let suivant = { ...etat, secours: s };
            if (s.gestionnaire !== etat.secours.gestionnaire) {
                suivant = ecrireMC(suivant, maintenant, 'Divers', `Le poste plongée est tenu par ${s.gestionnaire} (relève de ${etat.secours.gestionnaire})`);
            }
            return suivant;
        }

        case 'participant-ajouter': {
            const fiche = nettoyerFiche(action.fiche);
            if (!fiche.nom) throw refus('Le nom est obligatoire.');
            const role = ROLES.includes(action.role) ? action.role : 'plongeur';
            if (action.plongeurId && etat.participants.some(p => p.plongeurId === action.plongeurId && !p.depart)) {
                throw refus(`${nomComplet(fiche)} est déjà présent sur ce secours.`);
            }
            const arrivee = heureValide(action.arrivee, maintenant);
            const p = {
                id: `P${etat.prochainParticipant}`,
                plongeurId: action.plongeurId || null,
                role, fiche, arrivee, depart: null, derniereSortie: null,
            };
            const suivant = { ...etat, participants: [...etat.participants, p], prochainParticipant: etat.prochainParticipant + 1 };
            return ecrireMC(suivant, arrivee, 'Plongeurs', `Arrivée de ${nomComplet(fiche)} (${role})`);
        }

        case 'participant-modifier': {
            const p = trouverParticipant(etat, action.id);
            const modifie = { ...p };
            if (action.fiche) modifie.fiche = nettoyerFiche(action.fiche);
            if (!modifie.fiche.nom) throw refus('Le nom est obligatoire.');
            if (action.role) {
                if (!ROLES.includes(action.role)) throw refus('Rôle inconnu.');
                modifie.role = action.role;
            }
            let suivant = remplacerParticipant(etat, modifie);
            if (modifie.role !== p.role) {
                suivant = ecrireMC(suivant, maintenant, 'Plongeurs', `${nomComplet(modifie.fiche)} passe ${modifie.role}`);
            }
            return suivant;
        }

        case 'plongee-sortie': {
            const p = trouverParticipant(etat, action.id);
            if (p.role !== 'plongeur') throw refus('Seul un plongeur a un intervalle de surface.');
            const heure = heureValide(action.heure, maintenant);
            const suivant = remplacerParticipant(etat, { ...p, derniereSortie: heure });
            return ecrireMC(suivant, maintenant, 'Plongeurs',
                `Sortie de l'eau de ${nomComplet(p.fiche)} à ${heureLisible(heure)} : début de l'intervalle de surface`);
        }

        case 'participant-depart': {
            const p = trouverParticipant(etat, action.id);
            if (p.depart) throw refus(`${nomComplet(p.fiche)} est déjà parti.`);
            const heure = heureValide(action.heure, maintenant);
            const suivant = remplacerParticipant(etat, { ...p, depart: heure });
            return ecrireMC(suivant, heure, 'Plongeurs', `Départ de ${nomComplet(p.fiche)} du secours`);
        }

        case 'participant-retour': {
            const p = trouverParticipant(etat, action.id);
            if (!p.depart) throw refus(`${nomComplet(p.fiche)} est déjà présent.`);
            const suivant = remplacerParticipant(etat, { ...p, depart: null });
            return ecrireMC(suivant, maintenant, 'Plongeurs', `Retour de ${nomComplet(p.fiche)} sur le secours`);
        }

        case 'participant-retirer': {
            const p = trouverParticipant(etat, action.id);
            const suivant = { ...etat, participants: etat.participants.filter(x => x.id !== p.id) };
            return ecrireMC(suivant, maintenant, 'Plongeurs', `${nomComplet(p.fiche)} retiré de la liste (inscription par erreur)`);
        }

        case 'mc-ajouter': {
            const texte = texteNet(action.texte);
            if (!texte) throw refus('Le texte de la ligne est vide.');
            const categorie = CATEGORIES.includes(action.categorie) ? action.categorie : 'Divers';
            return ecrireMC(etat, heureValide(action.heure, maintenant), categorie, texte, texteNet(action.auteur) || undefined);
        }

        case 'mc-corriger': {
            const texte = texteNet(action.texte);
            if (!texte) throw refus('Le texte corrigé est vide.');
            const ligne = etat.mainCourante.lignes.find(l => l.numero === action.numero);
            if (!ligne) throw refus('Ligne introuvable.');
            if (ligne.texte === texte) return etat;
            const corrigee = { ...ligne, texte, corrections: [...(ligne.corrections || []), { ancien: ligne.texte, le: maintenant }] };
            // Une ligne déjà partie au PC devra repartir corrigée
            if (ligne.envoi === 'envoyee') corrigee.envoi = 'a-envoyer';
            return { ...etat, mainCourante: { ...etat.mainCourante, lignes: etat.mainCourante.lignes.map(l => (l.numero === ligne.numero ? corrigee : l)) } };
        }

        case 'cloturer': {
            const par = texteNet(action.par) || etat.secours.gestionnaire;
            const avecLigne = ecrireMC(etat, maintenant, 'Divers', `Clôture du poste plongée par ${par}`);
            return { ...avecLigne, secours: { ...avecLigne.secours, cloture: { le: maintenant, par } } };
        }

        case 'rouvrir': {
            if (!etat.secours.cloture) throw refus('Le secours n\'est pas clôturé.');
            const rouvert = { ...etat, secours: { ...etat.secours, cloture: null } };
            return ecrireMC(rouvert, maintenant, 'Divers', `Réouverture du poste plongée par ${texteNet(action.par) || etat.secours.gestionnaire}`);
        }

        default:
            throw refus(`Action inconnue : ${action.type}`);
    }
};

module.exports = {
    CATEGORIES, CATEGORIES_POUR_LE_PC, ROLES, FICHE_VIDE,
    etatInitial, appliquer, nettoyerFiche, nomComplet, identifiantSecours, numeroMC, refus,
};
