// ============================================
// RÈGLES D'UN SECOURS PLONGÉE (lot 1)
// ============================================
// Un secours est un état unique, modifié uniquement par des actions. La même fonction sert au
// serveur (enregistrement) et aux tests. Une action refusée lève une erreur marquée « refus »,
// avec un message lisible par le gestionnaire.
//
// État :
//   secours       { id, nom, commune, dateDebut, gestionnaire, creeLe, cloture: null | { le, par } }
//   participants  [{ id, plongeurId, idPC, role, fiche, arrivee, depart, derniereSortie }]
//                 idPC : identifiant du sauveteur dans l'application SSF, s'il a été choisi parmi les arrivés au PC
//   mainCourante  { lignes: [{ numero, heure, auteur, categorie, texte, envoi, corrections }], prochain }
//   blocs         [{ id, numero, volume, proprietaire, pressionService, pression, o2, he, etat, derniereAnalyse, motifRetrait, notes, usage }]
//                 usage : 'principal' (par défaut) | 'relais' | 'bail-out' | 'diluant' | 'o2' (diluant et O2 d'un recycleur)
//                 etat : 'a-analyser' | 'en-fabrication' | 'pret' | 'retire' ; seul un bloc « pret » est utilisable
//   charges       [{ id, numero, description, destination, action, blocIds, entree, objectif, sortie, creeLe }]  (fiche SSF 086)
//                 étapes dans l'ordre : préparée → entrée → sur objectif → sortie ; un bloc ne peut être que dans une charge non sortie
//   equipes       [{ id, numero (= n° de l'équipe dans l'application SSF, affiché « PL n »), objectif, tableDeco, heureSortieEstimee, entree, sortie, informations, conclusion, creeLe,
//                    membres: [{ participantId, role: 'chef'|'equipier', lignes: [{ blocId, kit, diluantId, o2Id, pression, melange, equipement, autonomie, tempsEstime, controle, remarque }] }] }]
//                 ligne « kit » (recycleur) : diluantId et o2Id = ses deux bouteilles, blocs du registre comme les autres
//                 (fiche SSF 087) ; préparée → entrée → sortie ; à la sortie, l'intervalle de surface des plongeurs démarre
//                 etapes : parcours de l'équipe, siphon par siphon (S1 = premier siphon depuis le départ) :
//                   { type: 'plonge', siphon: n, sens: 'aller'|'retour', heure, heureSortieEstimee, avant: fin estimée précédente,
//                     mesures: { participantId: { profondeur (m), duree (min) } } : lues sur l'ordinateur du plongeur, facultatives }
//                   { type: 'sort', siphon: n, cote: 'apres'|'avant', apres: k (exondé après le Sk ; 0 = départ), heure, contactAvant, avant: { participantId: derniereSortie },
//                     note : ce que fait l'équipe dans l'exondé, facultatif }
//                 la première étape est « plonge le S1 (aller) » (= entrée) ; ressortir avant le S1 = fin de plongée (= sortie)
//   siphons       { n: nom } : noms facultatifs des siphons de la cavité (S1, S2… sinon)
//   profondeurs   { n: mètres } : profondeur maximale connue de chaque siphon (facultative), reprise pour chaque passage
//   fabrications  [{ id, blocId, utilisateur, initial, cible, pressionsRetenues, etapes, fabriqueLe,
//                    homogeneisation, dureeHomogeneisation, analyse1, analyse2, responsable, gestionnaire, verificateur, trsp, statut, creeLe }]  (fiche SSF 090)
//                 noms : air → « fait par » + responsable gonflage ; mélange → gestionnaire, vérificateur, TRSP
//   materiel      [{ id, materiel, quantite, auPC, surSite, verifie, commentaire }]  (fiche SSF 088, lot 6)
//                 auPC / surSite : 'o' | 'n' | '' ; verifie : case ✔ de l'imprimé
//
// Main courante plongée (SSF 092) : lignes PLG-001, PLG-002… Seules les catégories Gaz, Charges et
// Incident sont destinées au PC (envoi « a-envoyer », puis « envoyee » au lot 5) ; les autres
// restent sur ce poste (envoi « local »).

const CATEGORIES = ['Plongeurs', 'Équipes', 'Gaz', 'Charges', 'Incident', 'Divers'];
const CATEGORIES_POUR_LE_PC = ['Équipes', 'Gaz', 'Charges', 'Incident'];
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

// Point ajouté à la check-liste de départ par l'utilisateur : { texte, pour: 'equipe' | 'plongeur', feu }
// (feu : compte pour le feu vert « équipe prête »)
const nettoyerPoint = (x) => {
    const texte = texteNet(x && x.texte).replace(/\s+/g, ' ').slice(0, 160);
    if (!texte) throw refus('Écrivez le point à vérifier.');
    return { texte, pour: x.pour === 'plongeur' ? 'plongeur' : 'equipe', feu: !!x.feu };
};

// exercice : secours d'exercice (sinon secours réel) ; points : points ajoutés à la check-liste, repris du poste
const etatInitial = ({ id, nom, commune, dateDebut, gestionnaire, exercice, points }, maintenant) => {
    if (!texteNet(nom)) throw refus('Le nom de la cavité est obligatoire.');
    if (!texteNet(gestionnaire)) throw refus('Le nom du gestionnaire plongée est obligatoire.');
    const debut = texteNet(dateDebut) || maintenant.slice(0, 10);
    const etat = {
        secours: {
            id: id || identifiantSecours(debut, nom),
            nom: texteNet(nom), commune: texteNet(commune), dateDebut: debut,
            gestionnaire: texteNet(gestionnaire), creeLe: maintenant, cloture: null, exercice: !!exercice,
        },
        participants: [],
        mainCourante: { lignes: [], prochain: 1 },
        prochainParticipant: 1,
        blocs: [], prochainBloc: 1,
        charges: [], prochainCharge: 1,
        equipes: [], prochainEquipe: 1,
        fabrications: [], prochainFabrication: 1,
        pointsAjoutes: [], prochainPoint: 1,
    };
    (Array.isArray(points) ? points : []).forEach(x => {
        try { etat.pointsAjoutes.push({ ...nettoyerPoint(x), id: `A${etat.prochainPoint}` }); etat.prochainPoint += 1; } catch (e) { /* point vide ignoré */ }
    });
    return ecrireMC(etat, maintenant, 'Divers', `Ouverture du poste plongée${etat.secours.exercice ? ' (EXERCICE)' : ''} par ${etat.secours.gestionnaire}`);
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

// ---------------------------------------------------------------- bouteilles et gaz (SSF 090)
const USAGES_BLOC = { principal: 'principal', relais: 'relais / déco', 'bail-out': 'bail-out', diluant: 'diluant recycleur', o2: 'O2 recycleur' };
const O2_RECYCLEUR_MIN = 98; // en dessous : avertissement (pas de refus) sur un bloc « O2 recycleur »
const ETATS_BLOC = { 'a-analyser': 'à analyser', 'en-fabrication': 'en fabrication', pret: 'prêt', retire: 'hors service' };
const ETAPES_090 = [
    ['remplissageO2', 'Remplissage O2'], ['verifO2', 'Vérification O2'],
    ['remplissageHe', 'Remplissage He'], ['verifO2He', 'Vérification O2 + He'],
    ['remplissageAir', 'Remplissage air'], ['verifFinale', 'Vérification O2 + He + air'],
];
const ECART_ANALYSES = { o2: 1, he: 2 };
const AIR_ADMIS = { min: 20.5, max: 21.5 }; // O2 mesuré pour accepter l'air d'un bloc (test à l'arrivée) // écart admis entre la 1re et la 2nde analyse (points de %)

// Secours enregistré avant le lot 2 : parties manquantes ajoutées
// Étapes d'une équipe au format siphon par siphon. Reprend les équipes entrées avant ce format (pas d'étape)
// et les étapes « émersion » / « replongée » de la version d'essai du 19/12/2026 : émersion = sortie de l'eau
// après le siphon (à l'aller) ou avant (au retour) ; replongée = retour par le même siphon.
const migrerEtapes = (q) => {
    if (!q || !q.entree) return q;
    const etapes = q.etapes || [];
    if (etapes.length && etapes[0].type === 'plonge') return q;
    const suite = [{ type: 'plonge', siphon: 1, sens: 'aller', heure: q.entree, heureSortieEstimee: q.heureSortieEstimee, avant: null }];
    let pos = { ou: 'eau', siphon: 1, sens: 'aller' };
    etapes.forEach(e => {
        if (e.type === 'emersion' && pos.ou === 'eau') {
            const apres = pos.sens === 'aller' ? pos.siphon : pos.siphon - 1;
            suite.push({ type: 'sort', siphon: pos.siphon, cote: pos.sens === 'aller' ? 'apres' : 'avant', apres, heure: e.heure, contactAvant: e.contactAvant || null, avant: e.avant || {} });
            pos = { ou: 'exonde', apres };
        } else if (e.type === 'replongee' && pos.ou === 'exonde' && pos.apres > 0) {
            suite.push({ type: 'plonge', siphon: pos.apres, sens: 'retour', heure: e.heure, heureSortieEstimee: e.heureSortieEstimee, avant: e.avant || null });
            pos = { ou: 'eau', siphon: pos.apres, sens: 'retour' };
        }
    });
    return { ...q, etapes: suite };
};
const completerEtat = (etat) => {
    const complet = {
        blocs: [], prochainBloc: 1, fabrications: [], prochainFabrication: 1, charges: [], prochainCharge: 1, equipes: [], prochainEquipe: 1,
        materiel: [], prochainMateriel: 1, siphons: {}, profondeurs: {}, pointsAjoutes: [], prochainPoint: 1,
        ...etat,
    };
    return { ...complet, equipes: complet.equipes.map(migrerEtapes) };
};

// Ligne de la fiche SSF 088 : champs reçus appliqués sur « avant »
const OUI_NON = ['o', 'n', ''];
const champsMateriel = (c, avant) => {
    const m = { ...avant };
    if ('materiel' in c) m.materiel = texteNet(c.materiel).slice(0, 120);
    if ('quantite' in c) m.quantite = texteNet(c.quantite).slice(0, 40);
    if ('commentaire' in c) m.commentaire = texteNet(c.commentaire).slice(0, 300);
    ['auPC', 'surSite'].forEach(k => { if (k in c) { if (!OUI_NON.includes(c[k])) throw refus('Réponse attendue : o, n ou rien.'); m[k] = c[k]; } });
    if ('verifie' in c) m.verifie = !!c.verifie;
    return m;
};

const nombre = (v, nom, { min = 0, max = Infinity, vide = false } = {}) => {
    if ((v === '' || v == null) && vide) return null;
    const n = Number(String(v).replace(',', '.'));
    if (!isFinite(n) || n < min || n > max) throw refus(`${nom} : valeur invalide.`);
    return n;
};
const teneurs = (o2, he, nom) => {
    const a = nombre(o2, `${nom} (O2)`, { max: 100 });
    const b = nombre(he || 0, `${nom} (hélium)`, { max: 100 });
    if (a + b > 100) throw refus(`${nom} : O2 et hélium dépassent 100 %.`);
    return { o2: a, he: b };
};
const nomMelange = (o2, he) => {
    if (o2 == null) return 'mélange inconnu';
    if (o2 >= 99.5) return 'O2';
    if (!he) return Math.abs(o2 - 21) < 0.5 ? 'Air' : `Nitrox ${Math.round(o2)}`;
    if (o2 + he >= 99.5) return `Héliox ${Math.round(o2)}/${Math.round(he)}`;
    return `Trimix ${Math.round(o2)}/${Math.round(he)}`;
};

const trouverBloc = (etat, id) => {
    const b = etat.blocs.find(x => x.id === id);
    if (!b) throw refus('Ce bloc n\'est plus dans le registre.');
    return b;
};
const remplacerBloc = (etat, b) => ({ ...etat, blocs: etat.blocs.map(x => (x.id === b.id ? b : x)) });
const trouverFabrication = (etat, id) => {
    const f = etat.fabrications.find(x => x.id === id);
    if (!f) throw refus('Fiche de fabrication introuvable.');
    return f;
};
const remplacerFabrication = (etat, f) => ({ ...etat, fabrications: etat.fabrications.map(x => (x.id === f.id ? f : x)) });

// Heure « HH:MM » de la fiche papier → heure ISO du jour (ou de la veille si elle serait dans le futur)
const heureDuJour = (hhmm, maintenant) => {
    const m = /^(\d{1,2})[:hH](\d{2})$/.exec(texteNet(hhmm));
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return heureValide(hhmm, maintenant);
    const d = new Date(maintenant);
    d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    if (d.getTime() > new Date(maintenant).getTime() + 60000) d.setDate(d.getDate() - 1);
    return d.toISOString();
};

// ---------------------------------------------------------------- charges (SSF 086)
const ETAPES_CHARGE = [['entree', 'entrée'], ['objectif', 'sur objectif'], ['sortie', 'sortie']];
const etapeCharge = (c) => (c.sortie ? 'sortie' : c.objectif ? 'objectif' : c.entree ? 'entree' : 'preparee');
const chargeDuBloc = (etat, blocId) => (etat.charges || []).find(c => !c.sortie && c.blocIds.includes(blocId));
// Blocs d'une ligne d'équipe : le bloc, ou le diluant et l'O2 d'un recycleur
const blocsDeLigne = (l) => [l.blocId, l.diluantId, l.o2Id].filter(Boolean);
const equipeDuBloc = (etat, blocId) => (etat.equipes || []).find(q => !q.sortie && q.membres.some(m => m.lignes.some(l => blocsDeLigne(l).includes(blocId))));
const equipeDuParticipant = (etat, pid) => (etat.equipes || []).find(q => !q.sortie && q.membres.some(m => m.participantId === pid));
const blocLibre = (etat, b) => {
    const c = chargeDuBloc(etat, b.id);
    if (c) throw refus(`Le bloc ${b.numero} est dans la charge ${c.numero} : sortez-le de la charge d'abord.`);
    const q = equipeDuBloc(etat, b.id);
    if (q) throw refus(`Le bloc ${b.numero} est attribué à l'équipe PL ${q.numero}.`);
};
const trouverCharge = (etat, id) => {
    const c = etat.charges.find(x => x.id === id);
    if (!c) throw refus('Charge introuvable.');
    return c;
};
const remplacerCharge = (etat, c) => ({ ...etat, charges: etat.charges.map(x => (x.id === c.id ? c : x)) });
const champsCharge = (etat, c, avant) => {
    const ch = { ...avant };
    ['description', 'destination', 'action'].forEach(k => { if (k in c) ch[k] = texteNet(c[k]); });
    if (!ch.description) throw refus('Décrivez la charge.');
    if ('blocIds' in c) {
        const ids = [...new Set(c.blocIds || [])];
        ids.forEach(id => {
            const b = trouverBloc(etat, id);
            if (avant.blocIds && avant.blocIds.includes(id)) return; // déjà dans cette charge
            const u = blocUtilisable(etat, id);
            if (!u.ok) throw refus(u.raison);
            const autre = chargeDuBloc(etat, id);
            if (autre && autre.id !== avant.id) throw refus(`Le bloc ${b.numero} est déjà dans la charge ${autre.numero}.`);
            const q = equipeDuBloc(etat, id);
            if (q) throw refus(`Le bloc ${b.numero} est attribué à l'équipe PL ${q.numero}.`);
        });
        ch.blocIds = ids;
    }
    return ch;
};
const listeBlocs = (etat, ids) => ids.map(id => (etat.blocs.find(b => b.id === id) || {}).numero).filter(Boolean);
const resumeCharge = (etat, c) => `${c.description}${c.blocIds.length ? ` (bloc${c.blocIds.length > 1 ? 's' : ''} ${listeBlocs(etat, c.blocIds).join(', ')})` : ''}${c.destination ? ` → ${c.destination}` : ''}${c.action ? `, ${c.action}` : ''}`;

// ---------------------------------------------------------------- équipes (SSF 087)
const trouverEquipe = (etat, id) => {
    const q = etat.equipes.find(x => x.id === id);
    if (!q) throw refus('Équipe introuvable.');
    return q;
};
const remplacerEquipe = (etat, q) => ({ ...etat, equipes: etat.equipes.map(x => (x.id === q.id ? q : x)) });
// Équipe sortie de l'eau au-delà d'un siphon (dernière étape = émersion), mission en cours dans l'exondé
// Où est l'équipe : { ou: 'preparee' | 'finie' | 'eau' (siphon, sens) | 'exonde' (apres : entre le S apres et le suivant) }
const positionEquipe = (q) => {
    if (!q.entree) return { ou: 'preparee' };
    if (q.sortie) return { ou: 'finie' };
    const e = (q.etapes || []).length ? q.etapes[q.etapes.length - 1] : null;
    if (!e) return { ou: 'eau', siphon: 1, sens: 'aller' };           // équipe entrée avant le suivi par siphon
    if (e.type === 'plonge') return { ou: 'eau', siphon: e.siphon, sens: e.sens };
    return { ou: 'exonde', apres: e.apres, depuis: e.heure, contactAvant: e.contactAvant, repere: e.repere || e.heure, nouvelles: e.nouvelles || null };
};
const dansLExonde = (q) => positionEquipe(q).ou === 'exonde';
const derniereHeureEquipe = (q) => [q.entree, ...(q.etapes || []).map(e => e.heure)].filter(Boolean).sort().pop();
const nomSiphon = (etat, n) => `S${n}${(etat.siphons || {})[n] ? ` (${etat.siphons[n]})` : ''}`;
const nommerSiphon = (etat, n, nom) => (texteNet(nom) ? { ...etat, siphons: { ...(etat.siphons || {}), [n]: texteNet(nom) } } : etat);
// Profondeur (m) : nombre de 0 à 300, ou null si vide
const profondeur = (v) => {
    if (v === '' || v == null) return null;
    const n = Number(String(v).replace(',', '.').replace(/^-/, ''));
    if (!isFinite(n) || n < 0 || n > 300) throw refus('Profondeur attendue en mètres, de 0 à 300.');
    return Math.round(n * 10) / 10;
};
// Profondeur maximale connue du siphon n (gardée si le champ n'est pas envoyé, effacée s'il est vide)
const profondeurSiphon = (etat, n, v) => {
    if (v === undefined) return etat;
    const p = profondeur(v);
    const profondeurs = { ...(etat.profondeurs || {}) };
    if (p == null) delete profondeurs[n]; else profondeurs[n] = p;
    return { ...etat, profondeurs };
};
// Mesures lues sur l'ordinateur des plongeurs : { participantId: { profondeur, duree } } ; vides retirées
const nettoyerMesures = (q, mesures, avant = {}) => {
    const r = { ...avant };
    Object.entries(mesures || {}).forEach(([pid, m]) => {
        if (!q.membres.some(x => x.participantId === pid)) throw refus('Ce plongeur n\'est pas dans l\'équipe.');
        const prof = profondeur(m && m.profondeur);
        const duree = m && m.duree !== '' && m.duree != null ? minutes(m.duree) : null;
        if (m && m.duree !== '' && m.duree != null && (duree == null || duree > 1000)) throw refus('Durée attendue en minutes.');
        if (prof == null && duree == null) delete r[pid]; else r[pid] = { profondeur: prof, duree };
    });
    return r;
};
// Mesures posées sur la dernière plongée de l'équipe (à la sortie de l'eau)
const mesurerDernierePlongee = (q, mesures) => {
    if (!mesures) return q;
    const i = (q.etapes || []).map(e => e.type).lastIndexOf('plonge');
    if (i < 0) return q;
    const etapes = [...q.etapes];
    etapes[i] = { ...etapes[i], mesures: nettoyerMesures(q, mesures, etapes[i].mesures) };
    return { ...q, etapes };
};
// L'intervalle de surface des plongeurs démarre à chaque sortie de l'eau (valeurs d'avant gardées pour l'annulation)
const sortirDeLEau = (etat, q, heure) => {
    const avant = {};
    let suivant = etat;
    q.membres.forEach(m => {
        const p = suivant.participants.find(x => x.id === m.participantId);
        if (p) { avant[p.id] = p.derniereSortie || null; suivant = remplacerParticipant(suivant, { ...p, derniereSortie: heure }); }
    });
    return [suivant, avant];
};
const LIGNE_VIDE = { blocId: null, kit: '', diluantId: null, o2Id: null, pression: '', melange: '', equipement: '', autonomie: '', tempsEstime: '', controle: false, remarque: '' };
const minutes = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return String(v ?? '').trim() !== '' && isFinite(n) && n >= 0 ? n : null; };

const champsEquipe = (etat, c, avant) => {
    const q = { ...avant };
    ['objectif', 'informations', 'conclusion'].forEach(k => { if (k in c) q[k] = texteNet(c[k]); });
    // N° d'équipe : le même que l'équipe du PC (application SSF), précédé de « PL » ; une seule équipe PL n en cours à la fois
    if ('numero' in c) {
        if (avant.entree && String(c.numero) !== String(avant.numero)) throw refus(`L'équipe PL ${avant.numero} est en plongée : son numéro ne change plus.`);
        const n = Number(String(c.numero ?? '').trim());
        if (!Number.isInteger(n) || n < 1) throw refus('Indiquez le n° de l\'équipe : le même que dans l\'application SSF.');
        const autre = (etat.equipes || []).find(x => x.id !== avant.id && !x.sortie && x.numero === n);
        if (autre) throw refus(`L'équipe PL ${n} existe déjà et n'a pas fini sa plongée.`);
        q.numero = n;
    }
    if ('tableDeco' in c) q.tableDeco = !!c.tableDeco;
    if ('heureSortieEstimee' in c) q.heureSortieEstimee = c.heureSortieEstimee ? heureValide(c.heureSortieEstimee) : null;
    if ('membres' in c) {
        if (avant.entree) throw refus(`L'équipe PL ${avant.numero} est en plongée : sa composition ne change plus.`);
        const vus = new Set(); const blocsVus = new Set();
        q.membres = (c.membres || []).map(m => {
            const p = trouverParticipant(etat, m.participantId);
            const nom = nomComplet(p.fiche);
            if (p.role !== 'plongeur') throw refus(`${nom} n'est pas inscrit comme plongeur.`);
            if (p.depart) throw refus(`${nom} est parti du secours.`);
            if (vus.has(p.id)) throw refus(`${nom} est inscrit deux fois dans l'équipe.`);
            vus.add(p.id);
            const autre = equipeDuParticipant(etat, p.id);
            if (autre && autre.id !== avant.id) throw refus(`${nom} est déjà dans l'équipe PL ${autre.numero}.`);
            const prendre = (id, usage) => {
                const b = trouverBloc(etat, id);
                if (blocsVus.has(b.id)) throw refus(`Le bloc ${b.numero} est attribué deux fois.`);
                blocsVus.add(b.id);
                if (usage && (b.usage || 'principal') !== usage) throw refus(`Le bloc ${b.numero} n'est pas noté « ${USAGES_BLOC[usage]} » dans Bouteilles et gaz.`);
                const u = blocUtilisable(etat, b.id);
                if (!u.ok) throw refus(u.raison);
                const ch = chargeDuBloc(etat, b.id);
                if (ch) throw refus(`Le bloc ${b.numero} est dans la charge ${ch.numero}.`);
                const qb = equipeDuBloc(etat, b.id);
                if (qb && qb.id !== avant.id) throw refus(`Le bloc ${b.numero} est attribué à l'équipe PL ${qb.numero}.`);
                return b.id;
            };
            const lignes = (m.lignes || []).filter(l => l && (l.blocId || l.diluantId || l.o2Id || texteNet(l.kit) || texteNet(l.equipement))).map(l => {
                const ligne = { ...LIGNE_VIDE };
                ['kit', 'pression', 'melange', 'equipement', 'autonomie', 'tempsEstime', 'remarque'].forEach(k => { ligne[k] = texteNet(l[k]); });
                ligne.controle = !!l.controle;
                if (l.blocId) ligne.blocId = prendre(l.blocId);
                else {
                    if (l.diluantId) ligne.diluantId = prendre(l.diluantId, 'diluant');
                    if (l.o2Id) ligne.o2Id = prendre(l.o2Id, 'o2');
                }
                return ligne;
            });
            return { participantId: p.id, role: m.role === 'chef' ? 'chef' : 'equipier', lignes };
        });
    }
    return q;
};

// Texte d'une ligne de matériel : « bloc 7 (12 L, Trimix 18/45, 198 b) » ou « Recycleur JJ »
const texteLigne = (etat, l) => {
    const bloc = (id) => etat.blocs.find(x => x.id === id) || {};
    if (l.blocId) {
        const b = bloc(l.blocId);
        return `bloc ${b.numero}${b.volume ? ` ${b.volume} L` : ''}`;
    }
    const lies = [l.diluantId && `dil. bloc ${bloc(l.diluantId).numero}`, l.o2Id && `O2 bloc ${bloc(l.o2Id).numero}`].filter(Boolean);
    return `${l.kit || l.equipement || 'recycleur'}${lies.length ? ` (${lies.join(', ')})` : ''}`;
};
// Pression et mélange d'une ligne : ceux du bloc, ou « 200 / 190 » et « Dil. Trimix 10/50 · O2 100 % » d'un recycleur
const gazDeLigne = (etat, l) => {
    const bloc = (id) => etat.blocs.find(x => x.id === id);
    if (l.blocId) { const b = bloc(l.blocId); return b ? { pression: b.pression != null ? String(b.pression) : l.pression, melange: nomMelange(b.o2, b.he) } : {}; }
    const d = l.diluantId && bloc(l.diluantId), o = l.o2Id && bloc(l.o2Id);
    if (!d && !o) return {};
    return {
        pression: [d, o].filter(Boolean).map(b => (b.pression != null ? b.pression : '?')).join(' / '),
        melange: [d && `Dil. ${nomMelange(d.o2, d.he)}`, o && `O2 ${o.o2 != null ? `${o.o2} %` : '?'}`].filter(Boolean).join(' · '),
    };
};
const resumeEquipe = (etat, q) => q.membres.map(m => {
    const p = etat.participants.find(x => x.id === m.participantId);
    return `${p ? nomComplet(p.fiche) : '?'}${m.role === 'chef' ? ' (chef)' : ''}`;
}).join(', ');

// Garde-fou : un bloc ne peut être affecté à un plongeur ou mis dans une charge que s'il est prêt
const blocUtilisable = (etat, blocId) => {
    const b = (etat.blocs || []).find(x => x.id === blocId);
    if (!b) return { ok: false, raison: 'Bloc inconnu.' };
    if (b.etat !== 'pret') return { ok: false, raison: `Le bloc ${b.numero} est ${ETATS_BLOC[b.etat]} : il faut une analyse validée.` };
    return { ok: true };
};

const champsBloc = (c, avant = {}, etat = null) => {
    const b = { ...avant };
    // Propriétaire : un participant du secours (participantId) ou un texte libre (club, SSF…)
    if ('participantId' in c) {
        b.participantId = c.participantId || null;
        if (b.participantId) {
            const p = etat && etat.participants.find(x => x.id === b.participantId);
            if (!p) throw refus('Ce plongeur n\'est plus dans la liste du secours.');
            b.proprietaire = nomComplet(p.fiche);
        }
    }
    if ('numero' in c) b.numero = texteNet(c.numero);
    if ('volume' in c) b.volume = nombre(c.volume, 'Volume', { max: 100, vide: true });
    if ('proprietaire' in c && !b.participantId) b.proprietaire = texteNet(c.proprietaire);
    if ('pressionService' in c) b.pressionService = nombre(c.pressionService, 'Pression de service', { max: 400, vide: true });
    if ('pression' in c) b.pression = nombre(c.pression, 'Pression', { max: 400, vide: true });
    if ('notes' in c) b.notes = texteNet(c.notes);
    if ('usage' in c) {
        if (c.usage && !USAGES_BLOC[c.usage]) throw refus('Usage du bloc inconnu.');
        b.usage = c.usage || 'principal';
    }
    if (!b.numero) throw refus('Le numéro du bloc est obligatoire.');
    return b;
};

const FABRICATION_VIDE = () => ({
    utilisateur: '',
    initial: { pression: '', o2: '', he: '' },
    cible: { pression: '', o2: '', he: '' },
    pressionsRetenues: { o2: '', he: '', air: '' },
    etapes: Object.fromEntries(ETAPES_090.map(([k]) => [k, { ok: null, bars: '' }])),
    fabriqueLe: '', homogeneisation: null, dureeHomogeneisation: '',
    analyse1: { heure: '', o2: '', he: '' }, analyse2: { heure: '', o2: '', he: '' },
    responsable: '', gestionnaire: '', verificateur: '', trsp: '',
});

// Fusionne les champs saisis dans la fiche (tout reste en texte tant que la fiche n'est pas validée)
const champsFabrication = (c, avant) => {
    const f = { ...avant };
    const sous = (k, cles) => { if (c[k]) f[k] = { ...avant[k], ...Object.fromEntries(cles.filter(x => x in c[k]).map(x => [x, texteNet(c[k][x])])) }; };
    if ('utilisateur' in c) f.utilisateur = texteNet(c.utilisateur);
    ['responsable', 'gestionnaire', 'verificateur', 'trsp'].forEach(k => { if (k in c) f[k] = texteNet(c[k]); });
    if ('fabriqueLe' in c) f.fabriqueLe = texteNet(c.fabriqueLe);
    if ('dureeHomogeneisation' in c) f.dureeHomogeneisation = texteNet(c.dureeHomogeneisation);
    if ('homogeneisation' in c) f.homogeneisation = c.homogeneisation === null ? null : !!c.homogeneisation;
    sous('initial', ['pression', 'o2', 'he']);
    sous('cible', ['pression', 'o2', 'he']);
    sous('pressionsRetenues', ['o2', 'he', 'air']);
    sous('analyse1', ['heure', 'o2', 'he']);
    sous('analyse2', ['heure', 'o2', 'he']);
    if (c.etapes) {
        f.etapes = { ...avant.etapes };
        ETAPES_090.forEach(([k]) => {
            if (c.etapes[k]) f.etapes[k] = { ok: c.etapes[k].ok === null || c.etapes[k].ok === undefined ? f.etapes[k].ok : !!c.etapes[k].ok, bars: texteNet(c.etapes[k].bars ?? f.etapes[k].bars) };
        });
    }
    return f;
};

// Applique une action ; maintenant = heure ISO de l'enregistrement
const appliquer = (etatRecu, action, maintenant) => {
    const etat = completerEtat(etatRecu);
    if (!action || !action.type) throw refus('Action inconnue.');
    // Accusé de réception du PC : accepté même secours clôturé (lignes parties juste avant la clôture)
    if (etat.secours.cloture && action.type !== 'rouvrir' && action.type !== 'mc-envoyee') {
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
            const idPC = texteNet(action.idPC) || null;
            if (idPC && etat.participants.some(p => p.idPC === idPC && !p.depart)) throw refus(`${nomComplet(fiche)} est déjà présent sur ce secours.`);
            const arrivee = heureValide(action.arrivee, maintenant);
            const p = {
                id: `P${etat.prochainParticipant}`,
                plongeurId: action.plongeurId || null,
                idPC,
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
            const eq = equipeDuParticipant(etat, p.id);
            if (eq) throw refus(`${nomComplet(p.fiche)} est dans l'équipe PL ${eq.numero} : ${eq.entree ? 'attendez la fin de plongée' : 'enlevez-le de l\'équipe'} d'abord.`);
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
            const eq = equipeDuParticipant(etat, p.id);
            if (eq) throw refus(`${nomComplet(p.fiche)} est dans l'équipe PL ${eq.numero} : ${eq.entree ? 'attendez la fin de plongée' : 'enlevez-le de l\'équipe'} d'abord.`);
            const suivant = { ...etat, participants: etat.participants.filter(x => x.id !== p.id) };
            return ecrireMC(suivant, maintenant, 'Plongeurs', `${nomComplet(p.fiche)} retiré de la liste (inscription par erreur)`);
        }

        case 'mc-ajouter': {
            const texte = texteNet(action.texte);
            if (!texte) throw refus('Le texte de la ligne est vide.');
            const categorie = CATEGORIES.includes(action.categorie) ? action.categorie : 'Divers';
            return ecrireMC(etat, heureValide(action.heure, maintenant), categorie, texte, texteNet(action.auteur) || undefined);
        }

        // Lot 5 : le PC a reçu la ligne (texte = texte envoyé). recuParLePC : les corrections suivantes
        // partiront comme des corrections de la ligne reçue. Si la ligne a été corrigée pendant
        // l'envoi, elle reste « à envoyer » (le texte corrigé repartira).
        case 'mc-envoyee': {
            const ligne = etat.mainCourante.lignes.find(l => l.numero === action.numero);
            if (!ligne) throw refus('Ligne introuvable.');
            const recue = { ...ligne, recuParLePC: true, envoi: ligne.texte === action.texte && ligne.envoi === 'a-envoyer' ? 'envoyee' : ligne.envoi };
            if (recue.envoi === 'envoyee') recue.envoyeeLe = maintenant;
            return { ...etat, mainCourante: { ...etat.mainCourante, lignes: etat.mainCourante.lignes.map(l => (l.numero === ligne.numero ? recue : l)) } };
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

        // ------------------------------------------------------------ bouteilles et gaz
        case 'bloc-ajouter': {
            const b = champsBloc(action.champs || {}, { proprietaire: '', participantId: null, volume: null, pressionService: null, pression: null, notes: '', usage: 'principal' }, etat);
            if (etat.blocs.some(x => x.numero.toLowerCase() === b.numero.toLowerCase())) throw refus(`Le bloc ${b.numero} est déjà dans le registre.`);
            // contenu 'air' : gonflé au compresseur, à tester à son arrivée (ensuite les regonflages n'en demandent plus) ;
            // sinon (mélange) à analyser
            const air = (action.champs || {}).contenu === 'air';
            const bloc = {
                ...b, id: `B${etat.prochainBloc}`, derniereAnalyse: null, motifRetrait: '',
                ...(air ? { o2: 21, he: 0, etat: 'a-analyser', gonflageAir: { heure: maintenant } } : { o2: null, he: null, etat: 'a-analyser', gonflageAir: null }),
            };
            return { ...etat, blocs: [...etat.blocs, bloc], prochainBloc: etat.prochainBloc + 1 };
        }

        // Plusieurs blocs d'un même propriétaire en une fois (tout ou rien)
        case 'blocs-ajouter': {
            const lignes = (action.blocs || []).filter(l => Object.entries(l || {}).some(([k, v]) => k !== 'contenu' && k !== 'usage' && texteNet(v)));
            if (!lignes.length) throw refus('Indiquez au moins un bloc.');
            const commun = { participantId: action.participantId || null, proprietaire: action.proprietaire || '' };
            let suivant = etat;
            lignes.forEach((l, i) => {
                if (!texteNet(l.numero)) throw refus(`Ligne ${i + 1} : le numéro du bloc est obligatoire.`);
                try { suivant = appliquer(suivant, { type: 'bloc-ajouter', champs: { ...l, ...commun } }, maintenant); } catch (e) { throw e.refus ? refus(`Ligne ${i + 1} : ${e.message}`) : e; }
            });
            return suivant;
        }

        case 'bloc-modifier': {
            const avant = trouverBloc(etat, action.id);
            const b = champsBloc(action.champs || {}, avant, etat);
            if (etat.blocs.some(x => x.id !== b.id && x.numero.toLowerCase() === b.numero.toLowerCase())) throw refus(`Le bloc ${b.numero} est déjà dans le registre.`);
            return remplacerBloc(etat, b);
        }

        case 'bloc-analyser': {
            const b = trouverBloc(etat, action.id);
            blocLibre(etat, b);
            if (b.etat === 'retire') throw refus(`Le bloc ${b.numero} est hors service : remettez-le en service d'abord.`);
            if (b.etat === 'en-fabrication') throw refus(`Le bloc ${b.numero} est en fabrication : terminez la fiche SSF 090.`);
            const t = teneurs(action.o2, action.he, 'Analyse');
            const testAir = action.controle === 'air';
            if (testAir && (t.he > 0 || t.o2 < AIR_ADMIS.min || t.o2 > AIR_ADMIS.max)) {
                throw refus(`Air non conforme (O2 ${t.o2} % : attendu entre ${AIR_ADMIS.min} et ${AIR_ADMIS.max} %). Refaites le test ; si l'écart se confirme, mettez le bloc hors service.`);
            }
            const par = texteNet(action.par);
            if (!par) throw refus(testAir ? 'Indiquez qui a fait le test.' : 'Indiquez le gestionnaire.');
            // Air : fait par + responsable gonflage ; mélange : gestionnaire + vérificateur + TRSP
            const [responsable, verificateur, trsp] = [action.responsable, action.verificateur, action.trsp].map(texteNet);
            if (testAir && !responsable) throw refus('Indiquez le responsable gonflage.');
            if (!testAir && !verificateur) throw refus('Indiquez le vérificateur.');
            if (!testAir && !trsp) throw refus('Indiquez le TRSP.');
            const noms = testAir ? { type: 'air', responsable } : { type: 'melange', verificateur, trsp };
            const pression = nombre(action.pression, 'Pression', { max: 400, vide: true });
            const heure = heureValide(action.heure, maintenant);
            const pret = { ...b, ...t, pression: pression ?? b.pression, etat: 'pret', derniereAnalyse: { heure, ...t, par, ...noms }, gonflageAir: testAir ? b.gonflageAir || { heure } : null };
            if (testAir) {
                return ecrireMC(remplacerBloc(etat, pret), heure, 'Gaz',
                    `Bloc ${b.numero}${b.proprietaire ? ` de ${b.proprietaire}` : ''} : air testé (O2 ${t.o2} %)${pret.pression ? `, ${pret.pression} b` : ''} par ${par} : prêt (responsable gonflage ${responsable})`);
            }
            const usage = b.usage && b.usage !== 'principal' ? ` (${USAGES_BLOC[b.usage]})` : '';
            const alerteO2 = b.usage === 'o2' && t.o2 < O2_RECYCLEUR_MIN ? ` — ⚠ O2 à ${t.o2} % pour un bloc O2 recycleur (attendu au moins ${O2_RECYCLEUR_MIN} %)` : '';
            return ecrireMC(remplacerBloc(etat, pret), heure, 'Gaz',
                `Bloc ${b.numero}${usage} analysé ${nomMelange(t.o2, t.he)} (O2 ${t.o2} %, He ${t.he} %)${pret.pression ? `, ${pret.pression} b` : ''} : prêt (gestionnaire ${par}, vérificateur ${verificateur}, TRSP ${trsp})${alerteO2}`);
        }

        // Regonflé à l'air au compresseur : prêt sans nouveau test s'il a déjà été testé ou analysé, sinon à tester
        case 'bloc-gonfler-air': {
            const b = trouverBloc(etat, action.id);
            blocLibre(etat, b);
            if (b.etat === 'retire') throw refus(`Le bloc ${b.numero} est hors service : remettez-le en service d'abord.`);
            if (b.etat === 'en-fabrication') throw refus(`Le bloc ${b.numero} est en fabrication : terminez ou abandonnez la fiche SSF 090.`);
            const pression = nombre(action.pression, 'Pression', { max: 400, vide: true });
            const deja = !!b.derniereAnalyse;
            const air = { ...b, o2: 21, he: 0, pression: pression ?? b.pression, etat: deja ? 'pret' : 'a-analyser', gonflageAir: { heure: maintenant } };
            return ecrireMC(remplacerBloc(etat, air), maintenant, 'Gaz', `Bloc ${b.numero}${b.proprietaire ? ` de ${b.proprietaire}` : ''} gonflé à l'air (compresseur)${air.pression ? `, ${air.pression} b` : ''}${deja ? '' : ' : à tester'}`);
        }

        // Saisi par erreur : enlevé du registre (impossible s'il a déjà une fiche SSF 090)
        case 'bloc-supprimer': {
            const b = trouverBloc(etat, action.id);
            blocLibre(etat, b);
            if (etat.fabrications.some(f => f.blocId === b.id)) throw refus(`Le bloc ${b.numero} a une fiche de fabrication : utilisez « Hors service » à la place.`);
            return { ...etat, blocs: etat.blocs.filter(x => x.id !== b.id) };
        }

        case 'bloc-retirer': {
            const b = trouverBloc(etat, action.id);
            blocLibre(etat, b);
            if (b.etat === 'retire') throw refus(`Le bloc ${b.numero} est déjà hors service.`);
            const motif = texteNet(action.motif);
            if (!motif) throw refus('Indiquez pourquoi le bloc est mis hors service.');
            if (etat.fabrications.some(f => f.blocId === b.id && f.statut === 'en-cours')) throw refus('Une fiche de fabrication est en cours sur ce bloc : abandonnez-la d\'abord.');
            return ecrireMC(remplacerBloc(etat, { ...b, etat: 'retire', motifRetrait: motif }), maintenant, 'Incident', `Bloc ${b.numero} mis hors service : ${motif}`);
        }

        case 'bloc-remettre': {
            const b = trouverBloc(etat, action.id);
            if (b.etat !== 'retire') throw refus(`Le bloc ${b.numero} n'est pas hors service.`);
            return ecrireMC(remplacerBloc(etat, { ...b, etat: 'a-analyser', motifRetrait: '' }), maintenant, 'Gaz', `Bloc ${b.numero} remis en service : à analyser avant usage`);
        }

        case 'fabrication-creer': {
            const b = trouverBloc(etat, action.blocId);
            blocLibre(etat, b);
            if (b.etat === 'retire') throw refus(`Le bloc ${b.numero} est hors service.`);
            if (b.etat === 'en-fabrication') throw refus(`Une fiche de fabrication est déjà en cours sur le bloc ${b.numero}.`);
            const fiche = champsFabrication({
                initial: { pression: b.pression ?? '', o2: b.o2 ?? '', he: b.he ?? '' },
                utilisateur: b.participantId ? b.proprietaire : '',
                ...(action.champs || {}),
            }, FABRICATION_VIDE());
            const f = { ...fiche, id: `G${etat.prochainFabrication}`, blocId: b.id, statut: 'en-cours', creeLe: maintenant };
            const suivant = { ...etat, fabrications: [...etat.fabrications, f], prochainFabrication: etat.prochainFabrication + 1 };
            return remplacerBloc(suivant, { ...b, etat: 'en-fabrication' });
        }

        case 'fabrication-modifier': {
            const f = trouverFabrication(etat, action.id);
            if (f.statut !== 'en-cours') throw refus('Cette fiche est terminée : elle ne peut plus être modifiée.');
            return remplacerFabrication(etat, champsFabrication(action.champs || {}, f));
        }

        case 'fabrication-valider': {
            const f0 = trouverFabrication(etat, action.id);
            if (f0.statut !== 'en-cours') throw refus('Cette fiche est déjà terminée.');
            const f = champsFabrication(action.champs || {}, f0);
            const manque = ETAPES_090.filter(([k]) => f.etapes[k].ok !== true).map(([, l]) => l);
            if (manque.length) throw refus(`Étapes non confirmées (OUI) : ${manque.join(', ')}.`);
            if (!f.analyse1.heure || !f.analyse2.heure) throw refus('Les heures de 1re et de 2nde analyse sont obligatoires.');
            const a1 = teneurs(f.analyse1.o2, f.analyse1.he, '1re analyse');
            const a2 = teneurs(f.analyse2.o2, f.analyse2.he, '2nde analyse');
            if (Math.abs(a1.o2 - a2.o2) > ECART_ANALYSES.o2 || Math.abs(a1.he - a2.he) > ECART_ANALYSES.he) {
                throw refus(`Les deux analyses diffèrent (O2 ${a1.o2}/${a2.o2} %, He ${a1.he}/${a2.he} %) : homogénéisez et refaites une analyse.`);
            }
            if (!f.responsable) throw refus('Le responsable du gonflage doit être nommé.');
            if (!f.gestionnaire || !f.verificateur || !f.trsp) throw refus('Le gestionnaire, le vérificateur et le TRSP doivent être nommés.');
            const pression = nombre(f.etapes.verifFinale.bars || f.cible.pression, 'Pression finale', { min: 1, max: 400 });
            const b = trouverBloc(etat, f.blocId);
            const heureAnalyse = heureDuJour(f.analyse2.heure, maintenant);
            const bloc = { ...b, ...a2, pression, etat: 'pret', derniereAnalyse: { heure: heureAnalyse, ...a2, type: 'melange', par: f.gestionnaire, responsable: f.responsable, verificateur: f.verificateur, trsp: f.trsp }, gonflageAir: null };
            let suivant = remplacerFabrication(remplacerBloc(etat, bloc), { ...f, statut: 'validee', valideeLe: maintenant });
            return ecrireMC(suivant, maintenant, 'Gaz',
                `Bloc ${b.numero} : ${nomMelange(a2.o2, a2.he)} fabriqué${f.utilisateur ? ` pour ${f.utilisateur}` : ''}, 2 analyses (O2 ${a2.o2} %, He ${a2.he} %), ${pression} b, prêt (responsable gonflage ${f.responsable} ; gestionnaire ${f.gestionnaire}, vérificateur ${f.verificateur}, TRSP ${f.trsp})`);
        }

        case 'fabrication-abandonner': {
            const f = trouverFabrication(etat, action.id);
            if (f.statut !== 'en-cours') throw refus('Cette fiche est déjà terminée.');
            const motif = texteNet(action.motif);
            if (!motif) throw refus('Indiquez pourquoi la fabrication est abandonnée.');
            const b = trouverBloc(etat, f.blocId);
            const suivant = remplacerBloc(remplacerFabrication(etat, { ...f, statut: 'abandonnee', motifAbandon: motif }), { ...b, etat: 'a-analyser' });
            return ecrireMC(suivant, maintenant, 'Incident', `Fabrication abandonnée dans le bloc ${b.numero} : ${motif} ; bloc à analyser`);
        }

        // ------------------------------------------------------------ charges
        case 'charge-ajouter': {
            const c = champsCharge(etat, action.champs || {}, { description: '', destination: '', action: '', blocIds: [] });
            const charge = { ...c, id: `C${etat.prochainCharge}`, numero: etat.prochainCharge, entree: null, objectif: null, sortie: null, creeLe: maintenant };
            const suivant = { ...etat, charges: [...etat.charges, charge], prochainCharge: etat.prochainCharge + 1 };
            return ecrireMC(suivant, maintenant, 'Charges', `Charge ${charge.numero} préparée : ${resumeCharge(suivant, charge)}`);
        }

        case 'charge-modifier': {
            const avant = trouverCharge(etat, action.id);
            if (avant.sortie) throw refus(`La charge ${avant.numero} est sortie : elle ne se modifie plus.`);
            const champs = action.champs || {};
            if ('blocIds' in champs && avant.entree && JSON.stringify([...champs.blocIds].sort()) !== JSON.stringify([...avant.blocIds].sort())) {
                throw refus(`La charge ${avant.numero} est déjà entrée : ses blocs ne changent plus.`);
            }
            const c = champsCharge(etat, champs, avant);
            const suivant = remplacerCharge(etat, c);
            return ecrireMC(suivant, maintenant, 'Charges', `Charge ${c.numero} modifiée : ${resumeCharge(suivant, c)}`);
        }

        case 'charge-etape': {
            const c = trouverCharge(etat, action.id);
            const i = ETAPES_CHARGE.findIndex(([k]) => k === action.etape);
            if (i < 0) throw refus('Étape inconnue.');
            const attendue = ETAPES_CHARGE.find(([k]) => !c[k]);
            if (!attendue) throw refus(`La charge ${c.numero} est déjà sortie.`);
            if (attendue[0] !== action.etape) throw refus(`Charge ${c.numero} : l'étape suivante est « ${attendue[1]} ».`);
            const heure = heureValide(action.heure, maintenant);
            const precedente = i > 0 ? c[ETAPES_CHARGE[i - 1][0]] : null;
            if (precedente && heure < precedente) throw refus(`Heure antérieure à l'étape « ${ETAPES_CHARGE[i - 1][1]} ».`);
            const libelle = { entree: 'entrée', objectif: 'sur objectif', sortie: 'sortie' }[action.etape];
            return ecrireMC(remplacerCharge(etat, { ...c, [action.etape]: heure }), heure, 'Charges',
                `Charge ${c.numero} ${libelle} à ${heureLisible(heure)} : ${resumeCharge(etat, c)}`);
        }

        case 'charge-annuler-etape': {
            const c = trouverCharge(etat, action.id);
            const derniere = [...ETAPES_CHARGE].reverse().find(([k]) => c[k]);
            if (!derniere) throw refus(`La charge ${c.numero} n'a encore aucune étape.`);
            if (derniere[0] === 'sortie' && c.blocIds.some(id => chargeDuBloc(etat, id))) {
                throw refus('Un bloc de cette charge est maintenant dans une autre charge.');
            }
            return ecrireMC(remplacerCharge(etat, { ...c, [derniere[0]]: null }), maintenant, 'Charges',
                `Charge ${c.numero} : étape « ${derniere[1]} » de ${heureLisible(c[derniere[0]])} annulée (saisie par erreur)`);
        }

        // ---------------------------------------------------------------- matériel commun (SSF 088)
        // lignes : [{ materiel, quantite, auPC, surSite, commentaire }] ; un matériel déjà présent
        // (même nom) n'est pas ajouté deux fois (liste type reprise deux fois, par exemple)
        case 'materiel-ajouter': {
            let n = etat.prochainMateriel;
            const presents = new Set(etat.materiel.map(m => m.materiel.toLowerCase()));
            const nouveaux = [];
            for (const l of action.lignes || []) {
                const m = champsMateriel(l, { materiel: '', quantite: '', auPC: '', surSite: '', verifie: false, commentaire: '' });
                if (!m.materiel || presents.has(m.materiel.toLowerCase())) continue;
                presents.add(m.materiel.toLowerCase());
                nouveaux.push({ ...m, id: `M${n++}` });
            }
            if (!nouveaux.length) throw refus((action.lignes || []).some(l => texteNet(l && l.materiel)) ? 'Ce matériel est déjà dans la liste.' : 'Indiquez le matériel.');
            return { ...etat, materiel: [...etat.materiel, ...nouveaux], prochainMateriel: n };
        }

        case 'materiel-modifier': {
            const avant = etat.materiel.find(m => m.id === action.id);
            if (!avant) throw refus('Ce matériel n\'est plus dans la liste.');
            const m = champsMateriel(action.champs || {}, avant);
            if (!m.materiel) throw refus('Indiquez le matériel.');
            if (etat.materiel.some(x => x.id !== avant.id && x.materiel.toLowerCase() === m.materiel.toLowerCase())) throw refus('Ce matériel est déjà dans la liste.');
            return { ...etat, materiel: etat.materiel.map(x => (x.id === avant.id ? m : x)) };
        }

        case 'materiel-supprimer': {
            if (!etat.materiel.some(m => m.id === action.id)) throw refus('Ce matériel n\'est plus dans la liste.');
            return { ...etat, materiel: etat.materiel.filter(m => m.id !== action.id) };
        }

        case 'charge-supprimer': {
            const c = trouverCharge(etat, action.id);
            if (c.entree) throw refus(`La charge ${c.numero} est déjà entrée : elle ne peut plus être supprimée.`);
            return ecrireMC({ ...etat, charges: etat.charges.filter(x => x.id !== c.id) }, maintenant, 'Charges', `Charge ${c.numero} supprimée (saisie par erreur)`);
        }

        // ------------------------------------------------------------ équipes
        case 'equipe-ajouter': {
            const q0 = champsEquipe(etat, { membres: [], numero: '', ...(action.champs || {}) }, { objectif: '', tableDeco: false, heureSortieEstimee: null, informations: '', conclusion: '', membres: [] });
            const q = { ...q0, id: `E${etat.prochainEquipe}`, entree: null, sortie: null, creeLe: maintenant };
            return { ...etat, equipes: [...etat.equipes, q], prochainEquipe: etat.prochainEquipe + 1 };
        }

        // Check-liste facultative : point coché à la main pendant la préparation (cle : 'briefing' ou 'P3:equipement'…)
        case 'equipe-verifier': {
            const q = trouverEquipe(etat, action.id);
            if (q.entree) throw refus(`L'équipe PL ${q.numero} est déjà partie.`);
            const cle = String(action.cle || '');
            if (!/^([a-z-]+|A\d+|P\d+:([a-z-]+|A\d+))$/.test(cle)) throw refus('Point de la check-liste inconnu.');
            const verifs = { ...(q.verifs || {}) };
            if (action.fait) verifs[cle] = maintenant; else delete verifs[cle];
            return remplacerEquipe(etat, { ...q, verifs });
        }

        // Point ajouté à la check-liste de départ, pour toutes les équipes du secours (sans ligne de main courante)
        case 'point-ajouter': {
            const point = { ...nettoyerPoint(action), id: `A${etat.prochainPoint}` };
            if (etat.pointsAjoutes.some(x => x.texte.toLowerCase() === point.texte.toLowerCase() && x.pour === point.pour)) throw refus('Ce point est déjà dans la check-liste.');
            return { ...etat, pointsAjoutes: [...etat.pointsAjoutes, point], prochainPoint: etat.prochainPoint + 1 };
        }
        case 'point-retirer': {
            if (!etat.pointsAjoutes.some(x => x.id === action.id)) throw refus('Ce point n\'est plus dans la check-liste.');
            return { ...etat, pointsAjoutes: etat.pointsAjoutes.filter(x => x.id !== action.id) };
        }

        case 'equipe-modifier': {
            const avant = trouverEquipe(etat, action.id);
            if (avant.sortie && Object.keys(action.champs || {}).some(k => !['informations', 'conclusion'].includes(k))) {
                throw refus(`L'équipe PL ${avant.numero} a fini sa plongée : seules les informations et la conclusion se modifient.`);
            }
            return remplacerEquipe(etat, champsEquipe(etat, action.champs || {}, avant));
        }

        case 'equipe-entree': {
            const q = trouverEquipe(etat, action.id);
            if (q.entree) throw refus(`L'équipe PL ${q.numero} a déjà commencé sa plongée.`);
            if (!q.membres.length) throw refus('L\'équipe n\'a aucun plongeur.');
            const chefs = q.membres.filter(m => m.role === 'chef');
            if (chefs.length !== 1) throw refus('L\'équipe doit avoir un chef d\'équipe, et un seul.');
            q.membres.forEach(m => {
                const p = trouverParticipant(etat, m.participantId);
                if (p.depart) throw refus(`${nomComplet(p.fiche)} est parti du secours.`);
                if (!m.lignes.length) throw refus(`${nomComplet(p.fiche)} n'a ni bouteille ni kit.`);
                m.lignes.forEach(l => {
                    blocsDeLigne(l).forEach(id => { const u = blocUtilisable(etat, id); if (!u.ok) throw refus(u.raison); });
                    if (!l.controle) throw refus(`Contrôle du matériel non fait : ${nomComplet(p.fiche)}, ${texteLigne(etat, l)}.`);
                });
            });
            const heure = heureValide(action.heure, maintenant);
            const sortieEstimee = action.heureSortieEstimee ? heureValide(action.heureSortieEstimee) : q.heureSortieEstimee;
            if (!sortieEstimee) throw refus('Indiquez l\'heure de fin de plongée estimée.');
            if (sortieEstimee <= heure) throw refus('La fin de plongée estimée doit être après le début.');
            // pression et mélange des blocs figés à l'entrée
            const membres = q.membres.map(m => ({ ...m, lignes: m.lignes.map(l => (blocsDeLigne(l).length ? { ...l, ...gazDeLigne(etat, l) } : l)) }));
            const entree = { ...q, membres, entree: heure, heureSortieEstimee: sortieEstimee,
                etapes: [{ type: 'plonge', siphon: 1, sens: 'aller', heure, heureSortieEstimee: sortieEstimee, avant: null }] };
            const etatS = profondeurSiphon(nommerSiphon(etat, 1, action.nomSiphon), 1, action.profondeurSiphon);
            const recycleurs = membres.flatMap(m => m.lignes.filter(l => l.diluantId || l.o2Id).map(l => {
                const p = etat.participants.find(x => x.id === m.participantId);
                return `${p ? nomComplet(p.fiche) : '?'} : ${l.kit || 'recycleur'} (${l.melange})`;
            }));
            return ecrireMC(remplacerEquipe(etatS, entree), heure, 'Équipes',
                `Équipe PL ${q.numero} : début de plongée dans le ${nomSiphon(etatS, 1)} à ${heureLisible(heure)} (fin estimée ${heureLisible(sortieEstimee)})${q.objectif ? ` : ${q.objectif}` : ''} — ${resumeEquipe(etat, q)}${recycleurs.length ? ` ; ${recycleurs.join(' ; ')}` : ''}`);
        }

        case 'equipe-sortie': {
            const q = trouverEquipe(etat, action.id);
            if (!q.entree) throw refus(`L'équipe PL ${q.numero} n'a pas commencé sa plongée.`);
            if (q.sortie) throw refus(`L'équipe PL ${q.numero} a déjà fini sa plongée.`);
            const pos = positionEquipe(q);
            if (pos.ou !== 'eau' || pos.siphon !== 1) throw refus(`L'équipe PL ${q.numero} n'est pas dans le S1 : elle ne peut pas ressortir au départ.`);
            const heure = heureValide(action.heure, maintenant);
            if (heure < q.entree) throw refus('La fin de plongée est avant le début.');
            if (heure < derniereHeureEquipe(q)) throw refus('La fin de plongée est avant la dernière étape de l\'équipe (émersion ou replongée).');
            const [apresSortie, avant] = sortirDeLEau(etat, q, heure);
            const qm = mesurerDernierePlongee(q, action.mesures);
            const suivant = remplacerEquipe(apresSortie, { ...qm, sortie: heure, conclusion: 'conclusion' in action ? texteNet(action.conclusion) : q.conclusion,
                etapes: [...(qm.etapes || []), { type: 'sort', siphon: 1, cote: 'avant', apres: 0, heure, avant }] });
            const conclusion = texteNet(action.conclusion);
            return ecrireMC(suivant, heure, 'Équipes',
                `Équipe PL ${q.numero} : ${pos.sens === 'aller' && (q.etapes || []).length <= 1 ? '' : 'ressortie au départ, '}fin de plongée à ${heureLisible(heure)} — ${resumeEquipe(etat, q)}${conclusion ? ` : ${conclusion}` : ''}`);
        }

        // Sortie de l'eau en cours de parcours : après le siphon (aller : l'équipe poursuit dans l'exondé) ou avant
        // (demi-tour ou retour : exondé précédent). Ressortir avant le S1 = fin de plongée (equipe-sortie).
        case 'equipe-sort': {
            const q = trouverEquipe(etat, action.id);
            const pos = positionEquipe(q);
            if (pos.ou !== 'eau') throw refus(`L'équipe PL ${q.numero} n'est pas dans l'eau.`);
            const cote = action.cote === 'apres' ? 'apres' : 'avant';
            if (cote === 'apres' && pos.sens !== 'aller') throw refus('Au retour, l\'équipe ressort avant le siphon.');
            const apres = cote === 'apres' ? pos.siphon : pos.siphon - 1;
            if (apres === 0) throw refus('Ressortir avant le S1, c\'est la fin de plongée.');
            const heure = heureValide(action.heure, maintenant);
            if (heure < derniereHeureEquipe(q)) throw refus('La sortie de l\'eau est avant la dernière étape de l\'équipe.');
            const contactAvant = action.contactAvant ? heureValide(action.contactAvant) : null;
            if (contactAvant && contactAvant <= heure) throw refus('L\'heure limite du premier appel doit être après la sortie de l\'eau.');
            const [suivant0, avant] = sortirDeLEau(etat, q, heure);
            const qm = mesurerDernierePlongee(q, action.mesures);
            const suivant = remplacerEquipe(suivant0, { ...qm, etapes: [...qm.etapes, { type: 'sort', siphon: pos.siphon, cote, apres, heure, contactAvant, avant }] });
            const ou = cote === 'apres' ? `sortie de l'eau après le ${nomSiphon(etat, pos.siphon)}` : `ressortie entre le ${nomSiphon(etat, apres)} et le ${nomSiphon(etat, pos.siphon)}`;
            return ecrireMC(suivant, heure, 'Équipes',
                `Équipe PL ${q.numero} : ${ou} à ${heureLisible(heure)}, dans l'exondé${contactAvant ? ` (premier appel attendu avant ${heureLisible(contactAvant)})` : ''}`);
        }

        // Depuis l'exondé après le Sk : replonge le Sk (retour) ou plonge le Sk+1 (aller)
        case 'equipe-plonge': {
            const q = trouverEquipe(etat, action.id);
            const pos = positionEquipe(q);
            if (pos.ou !== 'exonde') throw refus(`L'équipe PL ${q.numero} n'est pas dans l'exondé.`);
            const sens = action.sens === 'aller' ? 'aller' : 'retour';
            const siphon = sens === 'aller' ? pos.apres + 1 : pos.apres;
            const heure = heureValide(action.heure, maintenant);
            if (heure < derniereHeureEquipe(q)) throw refus('La plongée est avant la sortie de l\'eau.');
            const sortieEstimee = action.heureSortieEstimee ? heureValide(action.heureSortieEstimee) : null;
            if (!sortieEstimee) throw refus('Indiquez l\'heure de fin de plongée estimée.');
            if (sortieEstimee <= heure) throw refus('La fin de plongée estimée doit être après le début de la plongée.');
            const etatS = profondeurSiphon(nommerSiphon(etat, siphon, action.nomSiphon), siphon, action.profondeurSiphon);
            const suivant = remplacerEquipe(etatS, { ...q, heureSortieEstimee: sortieEstimee,
                etapes: [...q.etapes, { type: 'plonge', siphon, sens, heure, heureSortieEstimee: sortieEstimee, avant: q.heureSortieEstimee }] });
            return ecrireMC(suivant, heure, 'Équipes',
                `Équipe PL ${q.numero} : ${sens === 'aller' ? 'plonge' : 'replonge'} le ${nomSiphon(etatS, siphon)} (${sens}) à ${heureLisible(heure)} (fin estimée ${heureLisible(sortieEstimee)})`);
        }

        // Nouvelles de l'équipe dans l'exondé (appel, message, retour d'un porteur…) : éteint l'alerte « sans nouvelles » ;
        // un prochain appel attendu peut être fixé (l'alerte reprend s'il n'arrive pas)
        case 'equipe-nouvelles': {
            const q = trouverEquipe(etat, action.id);
            const pos = positionEquipe(q);
            if (pos.ou !== 'exonde') throw refus(`L'équipe PL ${q.numero} n'est pas dans l'exondé.`);
            const heure = heureValide(action.heure, maintenant);
            if (heure < pos.depuis) throw refus('Les nouvelles sont avant la sortie de l\'eau.');
            const prochain = action.prochainAvant ? heureValide(action.prochainAvant) : null;
            if (prochain && prochain <= heure) throw refus('Le prochain appel attendu doit être après ces nouvelles.');
            const texte = texteNet(action.texte);
            const e = q.etapes[q.etapes.length - 1];
            const suivant = remplacerEquipe(etat, { ...q, etapes: [...q.etapes.slice(0, -1), { ...e, contactAvant: prochain, repere: heure, nouvelles: { heure, texte } }] });
            return ecrireMC(suivant, heure, 'Équipes',
                `Équipe PL ${q.numero} : nouvelles reçues à ${heureLisible(heure)}${texte ? ` : ${texte}` : ''}${prochain ? ` (prochain appel attendu avant ${heureLisible(prochain)})` : ''}`);
        }

        // Nom et profondeur maximale connue d'un siphon (onglet Temps des plongeurs)
        case 'siphon-modifier': {
            const n = Number(action.numero);
            if (!Number.isInteger(n) || n < 1 || n > 50) throw refus('Numéro de siphon invalide.');
            const siphons = { ...(etat.siphons || {}) };
            if ('nom' in action) { if (texteNet(action.nom)) siphons[n] = texteNet(action.nom); else delete siphons[n]; }
            return profondeurSiphon({ ...etat, siphons }, n, action.profondeur);
        }
        // Profondeur et durée lues sur l'ordinateur des plongeurs, pour une plongée (index : étape « plonge » de l'équipe)
        case 'equipe-mesures': {
            const q = trouverEquipe(etat, action.id);
            const e = (q.etapes || [])[action.index];
            if (!e || e.type !== 'plonge') throw refus('Plongée introuvable.');
            const etapes = [...q.etapes];
            etapes[action.index] = { ...e, mesures: nettoyerMesures(q, action.mesures, e.mesures) };
            return remplacerEquipe(etat, { ...q, etapes });
        }
        // Note sur ce que fait l'équipe dans l'exondé (index : étape « sort » de l'équipe)
        case 'equipe-note-exonde': {
            const q = trouverEquipe(etat, action.id);
            const e = (q.etapes || [])[action.index];
            if (!e || e.type !== 'sort' || !e.apres) throw refus('Passage dans l\'exondé introuvable.');
            const etapes = [...q.etapes];
            etapes[action.index] = { ...e, note: texteNet(action.note).slice(0, 200) };
            return remplacerEquipe(etat, { ...q, etapes });
        }

        case 'siphon-nommer': {
            const n = Number(action.numero);
            if (!Number.isInteger(n) || n < 1) throw refus('Numéro de siphon invalide.');
            const siphons = { ...(etat.siphons || {}) };
            if (texteNet(action.nom)) siphons[n] = texteNet(action.nom); else delete siphons[n];
            return { ...etat, siphons };
        }

        case 'equipe-annuler-etape': {
            const q = trouverEquipe(etat, action.id);
            const etapes = q.etapes || [];
            const derniere = etapes.length ? etapes[etapes.length - 1] : null;
            // remet l'intervalle de surface d'avant une sortie de l'eau
            const remettreSurface = (et, e) => {
                let suivant = et;
                if (e && e.type === 'sort') Object.keys(e.avant || {}).forEach(pid => {
                    const p = suivant.participants.find(x => x.id === pid);
                    if (p && p.derniereSortie === e.heure) suivant = remplacerParticipant(suivant, { ...p, derniereSortie: e.avant[pid] });
                });
                return suivant;
            };
            if (q.sortie) {
                if (q.membres.some(m => { const o = equipeDuParticipant(etat, m.participantId); return o && o.id !== q.id; })) throw refus('Un plongeur de cette équipe est maintenant dans une autre équipe.');
                if (q.membres.some(m => m.lignes.some(l => blocsDeLigne(l).some(id => chargeDuBloc(etat, id) || equipeDuBloc(etat, id))))) throw refus('Un bloc de cette équipe est maintenant ailleurs.');
                const fin = derniere && derniere.type === 'sort' && derniere.apres === 0 ? derniere : null;
                const suivant = remettreSurface(remplacerEquipe(etat, { ...q, sortie: null, etapes: fin ? etapes.slice(0, -1) : etapes }), fin);
                return ecrireMC(suivant, maintenant, 'Équipes', `Équipe PL ${q.numero} : fin de plongée de ${heureLisible(q.sortie)} annulée (saisie par erreur)`);
            }
            if (etapes.length > 1) {
                const e = derniere;
                let suivant = remplacerEquipe(etat, { ...q, etapes: etapes.slice(0, -1), ...(e.type === 'plonge' ? { heureSortieEstimee: e.avant } : {}) });
                suivant = remettreSurface(suivant, e);
                const quoi = e.type === 'plonge' ? `${e.sens === 'aller' ? 'plongée' : 'replongée'} du ${nomSiphon(etat, e.siphon)} (${e.sens})` : 'sortie de l\'eau';
                return ecrireMC(suivant, maintenant, 'Équipes', `Équipe PL ${q.numero} : ${quoi} de ${heureLisible(e.heure)} annulée (saisie par erreur)`);
            }
            if (q.entree) return ecrireMC(remplacerEquipe(etat, { ...q, entree: null, etapes: [] }), maintenant, 'Équipes', `Équipe PL ${q.numero} : début de plongée de ${heureLisible(q.entree)} annulée (saisie par erreur)`);
            throw refus(`L'équipe PL ${q.numero} n'a pas encore commencé sa plongée.`);
        }

        case 'equipe-supprimer': {
            const q = trouverEquipe(etat, action.id);
            if (q.entree) throw refus(`L'équipe PL ${q.numero} a déjà commencé sa plongée : elle ne peut plus être supprimée.`);
            return { ...etat, equipes: etat.equipes.filter(x => x.id !== q.id) };
        }

        default:
            throw refus(`Action inconnue : ${action.type}`);
    }
};

module.exports = {
    CATEGORIES, CATEGORIES_POUR_LE_PC, ROLES, FICHE_VIDE, ETATS_BLOC, ETAPES_090, USAGES_BLOC, O2_RECYCLEUR_MIN, blocsDeLigne, gazDeLigne,
    etatInitial, appliquer, completerEtat, nettoyerPoint, positionEquipe, nomSiphon, blocUtilisable, nomMelange, chargeDuBloc, etapeCharge, equipeDuBloc, equipeDuParticipant, nettoyerFiche, nomComplet, identifiantSecours, numeroMC, refus,
};
