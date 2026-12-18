// Petits outils communs aux écrans (dates, noms, durées)
const { useState, useEffect, useMemo, useRef, useCallback } = React;

const deuxChiffres = (n) => String(n).padStart(2, '0');

// « 14:05 » à partir d'une date ISO
const heureCourte = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return `${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`;
};

// « 18/12/2026 »
const dateCourte = (iso) => {
    if (!iso) return '';
    const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    return `${deuxChiffres(d.getDate())}/${deuxChiffres(d.getMonth() + 1)}/${d.getFullYear()}`;
};

// « 18/12 14:05 » si ce n'est pas aujourd'hui, sinon « 14:05 »
const heureEtJour = (iso, maintenant = new Date()) => {
    if (!iso) return '';
    const d = new Date(iso);
    const memeJour = d.toDateString() === maintenant.toDateString();
    return memeJour ? heureCourte(iso) : `${deuxChiffres(d.getDate())}/${deuxChiffres(d.getMonth() + 1)} ${heureCourte(iso)}`;
};

// « 2 h 05 » / « 45 min »
const duree = (ms) => {
    const minutes = Math.max(0, Math.floor(ms / 60000));
    const h = Math.floor(minutes / 60);
    return h ? `${h} h ${deuxChiffres(minutes % 60)}` : `${minutes} min`;
};

// Valeur pour un champ <input type="datetime-local"> (heure locale), et retour en ISO
const versChampHeure = (iso) => {
    const d = iso ? new Date(iso) : new Date();
    return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}T${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`;
};
const depuisChampHeure = (valeur) => (valeur ? new Date(valeur).toISOString() : null);

const nomComplet = (fiche) => [fiche && fiche.prenom, fiche && fiche.nom].filter(Boolean).join(' ') || 'Sans nom';

const FICHE_VIDE = {
    nom: '', prenom: '', telephone: '', club: '', niveau: '',
    qualifications: { souterraine: false, nitrox: false, trimix: false, recycleur: false, autres: '' },
    certificatMedical: '',
    prevenir: { nom: '', telephone: '' },
    materiel: { recycleur: '', detendeurs: '', eclairage: '', ordinateur: '', combinaison: '', autre: '' },
    notes: '',
};
const ficheComplete = (f) => ({
    ...FICHE_VIDE, ...(f || {}),
    qualifications: { ...FICHE_VIDE.qualifications, ...((f && f.qualifications) || {}) },
    prevenir: { ...FICHE_VIDE.prevenir, ...((f && f.prevenir) || {}) },
    materiel: { ...FICHE_VIDE.materiel, ...((f && f.materiel) || {}) },
});

const QUALIFICATIONS = [
    ['souterraine', 'Plongée souterraine'], ['nitrox', 'Nitrox'], ['trimix', 'Trimix'], ['recycleur', 'Recycleur'],
];
const MATERIEL = [
    ['recycleur', 'Recycleur'], ['detendeurs', 'Détendeurs'], ['eclairage', 'Éclairage'],
    ['ordinateur', 'Ordinateur ou tables'], ['combinaison', 'Combinaison'], ['autre', 'Autre'],
];

// Certificat médical : null si pas de date, sinon { expire, jours } (un an de validité, aide seulement)
const etatCertificat = (date, maintenant = new Date()) => {
    if (!date) return null;
    const d = new Date(date + 'T12:00:00');
    if (isNaN(d.getTime())) return null;
    const fin = new Date(d); fin.setFullYear(fin.getFullYear() + 1);
    return { expire: fin < maintenant, fin };
};

const libellesQualifs = (q) => QUALIFICATIONS.filter(([k]) => q && q[k]).map(([, l]) => l).concat(q && q.autres ? [q.autres] : []);

// Horloge qui se met à jour toutes les 30 s (intervalles de surface)
const useMaintenant = (pas = 30000) => {
    const [t, setT] = useState(() => new Date());
    useEffect(() => { const i = setInterval(() => setT(new Date()), pas); return () => clearInterval(i); }, [pas]);
    return t;
};
