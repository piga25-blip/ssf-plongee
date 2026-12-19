// ============================================
// LIAISON AVEC LE PC (lot 5)
// ============================================
// SSF Plongée se connecte à l'application SSF du PC comme un autre poste du réseau (canal /canal,
// code de session à 6 chiffres) et lui envoie ses lignes « à envoyer » (catégories Équipes, Gaz,
// Charges, Incident), une à une et dans l'ordre :
// - ligne jamais reçue → MC/AJOUTER, catégorie « plongee », identifiant fixe
//   plongee-<secours>-<PLG-nnn> (le PC ignore une ligne déjà reçue) ;
// - ligne déjà reçue puis corrigée → MC/MODIFIER de la ligne reçue (le PC garde l'ancien texte).
// Les lignes ne portent ni équipe ni point phone : elles n'entrent jamais dans la progression des
// équipes du PC. Hors de portée, les lignes attendent et partent au retour de la connexion.
// Le PC envoie aussi son état : on en garde la liste de ses équipes (n° d'équipe PL = n° du PC) et
// celle des sauveteurs sur site (arrivés et pas repartis), avec leurs spécialités (« Plongeur »…),
// tenues à jour avec les actions reçues du PC.
// Exercice ou secours réel : le type du dossier ouvert au PC (missionInfo.typeSecours, « exercice » ou non)
// doit être celui du secours de SSF Plongée ; sinon rien ne part (les lignes attendent) et l'écran le signale.
//
// Réglages (liaison.json dans le dossier des données) : { adresse, code, secoursId, actif, idPoste }.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DELAI_REPONSE_MS = 15000;

// « http://192.168.1.20:8080/?code=123456 », « 192.168.1.20 », « localhost:8080 » → { hote, code }
const lireAdresse = (texte) => {
    let t = String(texte || '').trim();
    if (!t) return { hote: '', code: '' };
    if (!/^[a-z]+:\/\//i.test(t)) t = 'http://' + t;
    try {
        const u = new URL(t);
        return { hote: u.port ? `${u.hostname}:${u.port}` : `${u.hostname}:8080`, code: u.searchParams.get('code') || '' };
    } catch (e) { return { hote: '', code: '' }; }
};

const numeroEquipe = (t) => {
    const m = String(t.name || '').match(/\d+/) || String(t.id || '').match(/\d+/);
    return m ? Number(m[0]) : null;
};

// « DUPONT Jean-Marc » → { nom: 'DUPONT', prenom: 'Jean-Marc' } (noms en majuscules d'abord, comme au PC)
const decouperNom = (nomComplet) => {
    const mots = String(nomComplet || '').trim().split(/\s+/).filter(Boolean);
    const i = mots.findIndex(m => m !== m.toUpperCase() || !/\p{L}/u.test(m));
    const n = i <= 0 ? (i === 0 ? 0 : mots.length) : i;
    if (n === 0 || n === mots.length) return { nom: mots.slice(0, Math.max(1, mots.length - 1)).join(' ').toUpperCase(), prenom: mots.length > 1 ? mots[mots.length - 1] : '' };
    return { nom: mots.slice(0, n).join(' '), prenom: mots.slice(n).join(' ') };
};

const heureCourte = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

// Ligne de la main courante du PC (même forme que celles saisies dans l'application SSF)
const ligneDuPC = (secoursId, l) => ({
    id: `plongee-${secoursId}-${l.numero}`,
    isoTimestamp: l.heure,
    dateHeure: new Date(l.heure).toLocaleString('fr-FR'),
    secretaire: 'SSF Plongée',
    evenement: texteDuPC(l),
    categorie: 'plongee',
    messageImportant: l.categorie === 'Incident',
    numero: '#AUTO',
    fait: false,
});
const texteDuPC = (l) => `${l.numero} (${heureCourte(l.heure)}) · ${l.texte}`;

const creerLiaison = ({ racine, lireSecours, appliquerAction, WebSocket = require('ws'), delaiReconnexionMs = 5000, journal = () => {} }) => {
    const fichier = path.join(racine, 'liaison.json');
    let reglages = { adresse: '', code: '', secoursId: null, actif: false, idPoste: null };
    try { reglages = { ...reglages, ...JSON.parse(fs.readFileSync(fichier, 'utf8')) }; } catch (e) { /* premier lancement */ }
    if (!reglages.idPoste) reglages.idPoste = 'plongee-' + crypto.randomBytes(6).toString('hex');
    const enregistrer = () => { fs.mkdirSync(racine, { recursive: true }); fs.writeFileSync(fichier, JSON.stringify(reglages, null, 1)); };

    let ws = null;
    let statut = 'arretee';      // arretee | connexion | connectee | hors-portee | code
    let erreur = '';
    let role = null;             // saisie | consultation (choisi sur le PC)
    let secoursPC = null;        // nom du secours ouvert au PC
    let typePC = null;           // 'exercice' | 'reel' : type du dossier ouvert au PC (null : pas encore connu)
    let equipesPC = [];          // [{ id, numero, nom, mission, active }]
    let annuairePC = new Map();  // id → { name, role, SSF } (liste des sauveteurs du PC)
    let surSite = new Set();     // ids des sauveteurs arrivés et pas repartis
    let contactsPC = {};         // n° d'équipe → { heure, point } : dernier appel de l'équipe depuis un point phone, noté au PC
                                 // (gardé après une coupure : c'est le dernier contact connu)
    let enCours = null;          // { ref, numero, texte, minuterie }
    let refusLignes = {};        // numéro PLG → raison du refus par le PC
    let minuterieReconnexion = null;
    let compteur = 0;
    let recues = 0;              // lignes reçues par le PC depuis le démarrage (les écrans se relisent quand il change)

    const lireEquipes = (donnees) => {
        equipesPC = ((donnees && donnees.teams) || []).map(t => ({ id: t.id, numero: numeroEquipe(t), nom: t.name, mission: t.mission || '', active: t.status !== 'dissolved' }))
            .filter(t => t.numero !== null).sort((a, b) => a.numero - b.numero);
        annuairePC = new Map(((donnees && donnees.masterSauveteursList) || []).map(s => [s.id, s]));
        contactsPC = {};
        ((donnees && donnees.events) || []).forEach(noterAppel);
        // Sur site : arrivé (activeSauveteurIds) et dernier créneau renseigné du planning autre que « quitter le secours »
        const planning = (donnees && donnees.planning) || {};
        const parti = (id) => { const l = (planning[id] || []).filter(v => v && v !== 'nondef' && v !== 'effacer'); return l[l.length - 1] === 'quitter_secours'; };
        surSite = new Set(((donnees && donnees.activeSauveteurIds) || []).filter(id => !parti(id)));
        lireMission(donnees && donnees.missionInfo);
    };
    const lireMission = (m) => {
        secoursPC = m ? [m.nomCavite, m.commune].filter(Boolean).join(' — ') || null : null;
        typePC = m ? (m.typeSecours === 'exercice' ? 'exercice' : 'reel') : null;
    };
    // Type du secours de SSF Plongée relié au PC
    const typeIci = () => { try { return lireSecours(reglages.secoursId).secours.exercice ? 'exercice' : 'reel'; } catch (e) { return null; } };
    // Exercice d'un côté, secours réel de l'autre : rien ne part
    const discordance = () => !!(typePC && reglages.secoursId && typeIci() && typePC !== typeIci());
    // Mise à jour de la liste des équipes avec les actions reçues du PC
    // Appel d'une équipe depuis un point phone : ligne de la main courante du PC avec équipe et point phone
    const noterAppel = (e) => {
        if (!e || !e.equipe || !e.pointPhone || !e.isoTimestamp) return;
        const numero = numeroEquipe({ name: e.equipe });
        if (numero === null) return;
        const avant = contactsPC[numero];
        if (!avant || avant.heure <= e.isoTimestamp) contactsPC = { ...contactsPC, [numero]: { heure: e.isoTimestamp, point: String(e.pointPhone) } };
    };
    const suivreSauveteurs = (a) => {
        const t = a && a.type;
        if (t === 'SAUVETEURS/ARRIVEE') (a.ids || []).forEach(id => surSite.add(id));
        if (t === 'SAUVETEURS/DEPART') (a.ids || []).forEach(id => surSite.delete(id));
        if (t === 'SAUVETEURS/LISTE_AJOUTER' && a.sauveteur && !annuairePC.has(a.sauveteur.id)) annuairePC.set(a.sauveteur.id, a.sauveteur);
        if (t === 'SAUVETEURS/LISTE_MODIFIER' && annuairePC.has(a.id)) annuairePC.set(a.id, { ...annuairePC.get(a.id), name: a.name, role: a.role, SSF: a.SSF });
        if (t === 'SAUVETEURS/LISTE_SUPPRIMER') annuairePC.delete(a.id);
        if ((t === 'SAUVETEURS/LISTE_IMPORTER' || t === 'SAUVETEURS/LISTE_REMPLACER') && Array.isArray(a.sauveteurs)) a.sauveteurs.forEach(s => annuairePC.set(s.id, s));
    };
    const sauveteursSurSite = () => [...surSite].filter(id => annuairePC.has(id)).map(id => {
        const s = annuairePC.get(id);
        return { id, nomComplet: s.name || '', ...decouperNom(s.name), fonctions: s.role || '', ssf: s.SSF || '', plongeur: /plong/i.test(s.role || '') };
    }).sort((x, y) => x.nomComplet.localeCompare(y.nomComplet, 'fr'));

    const suivreEquipes = (a) => {
        suivreSauveteurs(a);
        // Lignes du PC (une ligne de progression peut aussi passer par l'affectation au planning ou une insertion)
        if (a && ['MC/AJOUTER', 'MC/INSERER', 'MC/RECOPIER', 'PLANNING/AFFECTER_DEPUIS_MC'].includes(a.type)) noterAppel(a.evenement);
        if (a && a.type === 'MC/AJOUTER_PLUSIEURS') (a.evenements || []).forEach(noterAppel);
        // Infos du secours modifiées au PC (nom, exercice ou secours réel)
        if (a && a.type === 'SECOURS/DEFINIR_INFOS') { lireMission(a.missionInfo); pomper(); }
        if (!a || !String(a.type).startsWith('EQUIPES/')) return;
        const ajouter = (t) => { if (t && !equipesPC.some(x => x.id === t.id)) equipesPC = [...equipesPC, { id: t.id, numero: numeroEquipe(t), nom: t.name, mission: t.mission || '', active: true }].filter(x => x.numero !== null).sort((x, y) => x.numero - y.numero); };
        if (a.type === 'EQUIPES/CREER') ajouter(a.equipe);
        if (a.type === 'EQUIPES/SCINDER') ajouter(a.nouvelleEquipe);
        if (a.type === 'EQUIPES/MODIFIER') equipesPC = equipesPC.map(t => (t.id === a.id ? { ...t, mission: (a.champs && a.champs.mission) || t.mission, nom: (a.champs && a.champs.name) || t.nom } : t));
        if (a.type === 'EQUIPES/DISSOUDRE') equipesPC = equipesPC.map(t => (t.id === a.id ? { ...t, active: false } : t));
        if (a.type === 'EQUIPES/REACTIVER') equipesPC = equipesPC.map(t => (t.id === a.id ? { ...t, active: true } : t));
    };

    const lignesAEnvoyer = () => {
        if (!reglages.secoursId) return [];
        try { return lireSecours(reglages.secoursId).mainCourante.lignes.filter(l => l.envoi === 'a-envoyer'); } catch (e) { return []; }
    };

    const envoyer = (message) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(message)); };

    // Envoie la première ligne en attente (une seule à la fois : l'ordre est gardé)
    const pomper = () => {
        if (enCours || statut !== 'connectee' || role !== 'saisie' || discordance()) return;
        const ligne = lignesAEnvoyer().find(l => !refusLignes[l.numero]);
        if (!ligne) return;
        const ref = `plg-${++compteur}`;
        const action = ligne.recuParLePC
            ? { type: 'MC/MODIFIER', id: `plongee-${reglages.secoursId}-${ligne.numero}`, champs: { evenement: texteDuPC(ligne) }, par: 'SSF Plongée', horodatage: new Date().toISOString() }
            : { type: 'MC/AJOUTER', evenement: ligneDuPC(reglages.secoursId, ligne) };
        enCours = { ref, numero: ligne.numero, texte: ligne.texte, minuterie: setTimeout(() => { enCours = null; pomper(); }, DELAI_REPONSE_MS) };
        envoyer({ type: 'action', ref, action });
    };

    const terminer = (ref, accepte, raison) => {
        if (!enCours || enCours.ref !== ref) return;
        const { numero, texte, minuterie } = enCours;
        clearTimeout(minuterie);
        enCours = null;
        if (accepte) {
            delete refusLignes[numero];
            recues++;
            try { appliquerAction(reglages.secoursId, { type: 'mc-envoyee', numero, texte }); } catch (e) { journal('Liaison : ' + e.message); }
        } else {
            refusLignes[numero] = raison || 'refusée par le PC';
        }
        pomper();
    };

    const fermerSocket = () => {
        clearTimeout(minuterieReconnexion); minuterieReconnexion = null;
        if (enCours) { clearTimeout(enCours.minuterie); enCours = null; }
        if (ws) { const w = ws; ws = null; w.removeAllListeners(); w.on('error', () => {}); try { w.terminate(); } catch (e) { /* rien */ } }
    };

    const connecter = () => {
        fermerSocket();
        const { hote } = lireAdresse(reglages.adresse);
        if (!reglages.actif || !hote) { statut = 'arretee'; return; }
        statut = 'connexion'; erreur = ''; role = null;
        const url = `ws://${hote}/canal?code=${encodeURIComponent(reglages.code || '')}&poste=${encodeURIComponent(reglages.idPoste)}`;
        const w = new WebSocket(url, { handshakeTimeout: 8000 });
        ws = w;
        w.on('open', () => { envoyer({ type: 'bonjour', nom: 'SSF Plongée' }); });
        w.on('message', (brut) => {
            let m; try { m = JSON.parse(brut); } catch (e) { return; }
            switch (m.type) {
                case 'bienvenue':
                    statut = 'connectee'; erreur = ''; role = m.role; refusLignes = {};
                    lireEquipes(m.actif && m.actif.donnees);
                    pomper();
                    break;
                case 'etat': lireEquipes(m.donnees); refusLignes = {}; pomper(); break;
                case 'role': role = m.role; refusLignes = {}; pomper(); break;
                case 'action': suivreEquipes(m.action); break;
                case 'accepte': terminer(m.ref, true); break;
                case 'refus': terminer(m.ref, false, m.raison); break;
                case 'code-requis': statut = 'code'; erreur = m.erreur || 'Code de session à saisir.'; break;
                default: break;
            }
        });
        w.on('error', (e) => { erreur = e.message; });
        w.on('close', () => {
            if (ws !== w) return;
            ws = null;
            if (enCours) { clearTimeout(enCours.minuterie); enCours = null; }
            if (statut === 'code') return; // mauvais code : on attend un nouveau code
            statut = reglages.actif ? 'hors-portee' : 'arretee';
            if (reglages.actif) minuterieReconnexion = setTimeout(connecter, delaiReconnexionMs);
        });
    };

    if (reglages.actif) connecter();

    return {
        etat: () => ({
            adresse: reglages.adresse, code: reglages.code, secoursId: reglages.secoursId, actif: reglages.actif,
            statut, erreur, role, secoursPC,
            typePC: statut === 'connectee' ? typePC : null,
            typeIci: typeIci(),
            discordance: statut === 'connectee' && discordance(),
            equipesPC: statut === 'connectee' ? equipesPC : [],
            sauveteursPC: statut === 'connectee' ? sauveteursSurSite() : [],
            contactsPC,
            enAttente: lignesAEnvoyer().length, recues,
            refus: Object.entries(refusLignes).map(([numero, raison]) => ({ numero, raison })),
        }),
        // { adresse, code, secoursId } : (re)connexion ; le code peut venir de l'adresse du code QR
        demarrer({ adresse, code, secoursId }) {
            const lue = lireAdresse(adresse);
            if (!lue.hote) throw Object.assign(new Error('Indiquez l\'adresse du PC (ex. : 192.168.1.20:8080).'), { refus: true });
            const c = String(code || lue.code || '').replace(/\D/g, '');
            if (c.length !== 6) throw Object.assign(new Error('Le code de session a 6 chiffres (affiché au PC, fenêtre « Mode réseau »).'), { refus: true });
            reglages = { ...reglages, adresse: lue.hote, code: c, secoursId: secoursId || reglages.secoursId, actif: true };
            enregistrer();
            connecter();
        },
        arreter() { reglages = { ...reglages, actif: false }; enregistrer(); fermerSocket(); statut = 'arretee'; },
        // Après une action sur un secours : envoi des nouvelles lignes ; « réessayer » : lignes refusées
        signaler(secoursId) { if (secoursId === reglages.secoursId) pomper(); },
        // Relecture complète de l'état du PC (nouvelle connexion)
        actualiser() { if (reglages.actif) connecter(); },
        reessayer() { refusLignes = {}; if (statut === 'connectee') pomper(); else if (reglages.actif) connecter(); },
        fermer() { fermerSocket(); },
    };
};

module.exports = { creerLiaison, lireAdresse, texteDuPC, decouperNom };
