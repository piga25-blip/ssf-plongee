// Fichier construit par outils/construire.js à partir de src/ : ne pas le modifier à la main.
"use strict";
// ---- outils.jsx
// Petits outils communs aux écrans (dates, noms, durées)
const {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback
} = React;
const deuxChiffres = n => String(n).padStart(2, '0');

// « 14:05 » à partir d'une date ISO
const heureCourte = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`;
};

// « 18/12/2026 »
const dateCourte = iso => {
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
const duree = ms => {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(minutes / 60);
  return h ? `${h} h ${deuxChiffres(minutes % 60)}` : `${minutes} min`;
};

// Valeur pour un champ <input type="datetime-local"> (heure locale), et retour en ISO
const versChampHeure = iso => {
  const d = iso ? new Date(iso) : new Date();
  return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}T${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`;
};
const depuisChampHeure = valeur => valeur ? new Date(valeur).toISOString() : null;
const nomComplet = fiche => [fiche && fiche.prenom, fiche && fiche.nom].filter(Boolean).join(' ') || 'Sans nom';
const FICHE_VIDE = {
  nom: '',
  prenom: '',
  telephone: '',
  club: '',
  niveau: '',
  qualifications: {
    souterraine: false,
    nitrox: false,
    trimix: false,
    recycleur: false,
    autres: ''
  },
  certificatMedical: '',
  prevenir: {
    nom: '',
    telephone: ''
  },
  materiel: {
    recycleur: '',
    detendeurs: '',
    eclairage: '',
    ordinateur: '',
    combinaison: '',
    autre: ''
  },
  notes: ''
};
const ficheComplete = f => ({
  ...FICHE_VIDE,
  ...(f || {}),
  qualifications: {
    ...FICHE_VIDE.qualifications,
    ...(f && f.qualifications || {})
  },
  prevenir: {
    ...FICHE_VIDE.prevenir,
    ...(f && f.prevenir || {})
  },
  materiel: {
    ...FICHE_VIDE.materiel,
    ...(f && f.materiel || {})
  }
});
const QUALIFICATIONS = [['souterraine', 'Plongée souterraine'], ['nitrox', 'Nitrox'], ['trimix', 'Trimix'], ['recycleur', 'Recycleur']];
const MATERIEL = [['recycleur', 'Recycleur'], ['detendeurs', 'Détendeurs'], ['eclairage', 'Éclairage'], ['ordinateur', 'Ordinateur ou tables'], ['combinaison', 'Combinaison'], ['autre', 'Autre']];

// Certificat médical : null si pas de date, sinon { expire, jours } (un an de validité, aide seulement)
const etatCertificat = (date, maintenant = new Date()) => {
  if (!date) return null;
  const d = new Date(date + 'T12:00:00');
  if (isNaN(d.getTime())) return null;
  const fin = new Date(d);
  fin.setFullYear(fin.getFullYear() + 1);
  return {
    expire: fin < maintenant,
    fin
  };
};
const libellesQualifs = q => QUALIFICATIONS.filter(([k]) => q && q[k]).map(([, l]) => l).concat(q && q.autres ? [q.autres] : []);

// Horloge qui se met à jour toutes les 30 s (intervalles de surface)
const useMaintenant = (pas = 30000) => {
  const [t, setT] = useState(() => new Date());
  useEffect(() => {
    const i = setInterval(() => setT(new Date()), pas);
    return () => clearInterval(i);
  }, [pas]);
  return t;
};
// ---- api.jsx
// Accès au serveur intégré. Une erreur renvoyée par le serveur devient une exception avec son message.
const appel = async (methode, adresse, corps) => {
  let reponse;
  try {
    reponse = await fetch('/api/' + adresse, {
      method: methode,
      headers: corps !== undefined ? {
        'Content-Type': 'application/json'
      } : {},
      body: corps !== undefined ? JSON.stringify(corps) : undefined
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
  enregistrerPlongeur: (id, fiche) => appel('POST', 'plongeurs', {
    id,
    fiche
  }),
  supprimerPlongeur: id => appel('DELETE', 'plongeurs/' + encodeURIComponent(id)),
  viderFichier: () => appel('DELETE', 'plongeurs', {
    confirmation: 'SUPPRIMER'
  }),
  listeSecours: () => appel('GET', 'secours'),
  creerSecours: infos => appel('POST', 'secours', infos),
  secours: id => appel('GET', 'secours/' + encodeURIComponent(id)),
  supprimerSecours: (id, confirmation) => appel('DELETE', 'secours/' + encodeURIComponent(id), {
    confirmation
  }),
  action: (id, action) => appel('POST', `secours/${encodeURIComponent(id)}/action`, action),
  sauvegarder: id => appel('POST', `secours/${encodeURIComponent(id)}/sauvegarder`, {}),
  sauvegardes: id => appel('GET', `secours/${encodeURIComponent(id)}/sauvegardes`),
  restaurer: (id, nom) => appel('POST', `secours/${encodeURIComponent(id)}/restaurer`, {
    nom
  }),
  importer: contenu => appel('POST', 'secours/importer', contenu),
  caissons: () => appel('GET', 'caissons'),
  enregistrerCaisson: (id, champs, par) => appel('POST', 'caissons', {
    id,
    champs,
    par
  }),
  verifierCaisson: (id, par) => appel('POST', `caissons/${encodeURIComponent(id)}/verifier`, {
    par
  }),
  supprimerCaisson: (id, par) => appel('POST', `caissons/${encodeURIComponent(id)}/supprimer`, {
    par
  }),
  materielType: () => appel('GET', 'materiel-type'),
  enregistrerMaterielType: articles => appel('POST', 'materiel-type', {
    articles
  }),
  listesChoix: () => appel('GET', 'listes'),
  modifierListeChoix: (liste, valeur, retirer) => appel('POST', 'listes', {
    liste,
    valeur,
    retirer: !!retirer
  }),
  pointsType: () => appel('GET', 'points-type'),
  enregistrerPointsType: points => appel('POST', 'points-type', {
    points
  }),
  miseAJour: () => appel('GET', 'mise-a-jour'),
  installerMiseAJour: () => appel('POST', 'mise-a-jour/installer', {}),
  liaison: () => appel('GET', 'liaison'),
  connecterLiaison: reglages => appel('POST', 'liaison', reglages),
  arreterLiaison: () => appel('POST', 'liaison/arreter', {}),
  reessayerLiaison: () => appel('POST', 'liaison/reessayer', {}),
  actualiserLiaison: () => appel('POST', 'liaison/actualiser', {}),
  adresseExport: id => `/api/secours/${encodeURIComponent(id)}/export`
};
// ---- composants.jsx
function _extends() { _extends = Object.assign ? Object.assign.bind() : function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }
// Composants communs : fenêtre, message, champ
const Fenetre = ({
  titre,
  onFermer,
  children,
  pied,
  large
}) => {
  useEffect(() => {
    const touche = e => {
      if (e.key === 'Escape') onFermer();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [onFermer]);
  return /*#__PURE__*/React.createElement("div", {
    className: "voile",
    onMouseDown: e => {
      if (e.target === e.currentTarget) onFermer();
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: 'fenetre' + (large ? ' large' : ''),
    role: "dialog",
    "aria-modal": "true",
    "aria-label": titre
  }, /*#__PURE__*/React.createElement("div", {
    className: "fenetre-haut"
  }, /*#__PURE__*/React.createElement("h2", null, titre), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn discret",
    onClick: onFermer,
    "aria-label": "Fermer"
  }, "\u2715")), /*#__PURE__*/React.createElement("div", {
    className: "fenetre-corps"
  }, children), pied && /*#__PURE__*/React.createElement("div", {
    className: "fenetre-pied"
  }, pied)));
};

// Message en bas de l'écran (info ou erreur), effacé après quelques secondes
const useMessage = () => {
  const [message, setMessage] = useState(null);
  const minuterie = useRef(null);
  const montrer = useCallback((texte, type = 'info') => {
    setMessage({
      texte,
      type
    });
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => setMessage(null), type === 'erreur' ? 8000 : 3500);
  }, []);
  const vue = message && /*#__PURE__*/React.createElement("div", {
    className: 'message ' + message.type,
    role: "status"
  }, message.texte);
  return [vue, montrer];
};

// groupe : pour des boutons (une étiquette <label> leur donnerait un faux nom)
const Champ = ({
  label,
  children,
  aide,
  large,
  groupe
}) => {
  const Balise = groupe ? 'div' : 'label';
  return /*#__PURE__*/React.createElement(Balise, _extends({
    className: 'champ' + (large ? ' large' : '')
  }, groupe ? {
    role: 'group',
    'aria-label': label
  } : {}), /*#__PURE__*/React.createElement("span", {
    className: "champ-label"
  }, label), children, aide && /*#__PURE__*/React.createElement("span", {
    className: "champ-aide"
  }, aide));
};
const Badge = ({
  type,
  children,
  titre
}) => /*#__PURE__*/React.createElement("span", {
  className: 'badge ' + (type || ''),
  title: titre
}, children);

// ---------------------------------------------------------------- questions à l'utilisateur
// Remplacent window.confirm et window.prompt : sous Windows, après une boîte du système, Electron
// ne rend plus le clavier aux cases de saisie (et prompt n'existe pas dans Electron).
// confirmer(texte, { bouton, danger }) → Promise<booléen> ; demanderTexte(question, { label, bouton }) → Promise<texte | null>
let ouvrirDialogue = null;
const confirmer = (texte, options = {}) => new Promise(resolve => ouvrirDialogue({
  type: 'confirmer',
  texte,
  ...options,
  resolve
}));
const demanderTexte = (texte, options = {}) => new Promise(resolve => ouvrirDialogue({
  type: 'texte',
  texte,
  ...options,
  resolve
}));
const Dialogues = () => {
  const [d, setD] = useState(null);
  const [valeur, setValeur] = useState('');
  useEffect(() => {
    ouvrirDialogue = x => {
      setValeur(x.valeur || '');
      setD(x);
    };
    return () => {
      ouvrirDialogue = null;
    };
  }, []);
  const finir = useCallback(reponse => {
    d.resolve(reponse);
    setD(null);
  }, [d]);
  useEffect(() => {
    if (!d) return undefined;
    // Échap ferme seulement cette question, pas la fenêtre ouverte dessous
    const touche = e => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        finir(d.type === 'texte' ? null : false);
      }
    };
    window.addEventListener('keydown', touche, true);
    return () => window.removeEventListener('keydown', touche, true);
  }, [d, finir]);
  if (!d) return null;
  const annuler = () => finir(d.type === 'texte' ? null : false);
  const ok = () => {
    if (d.type === 'texte') {
      if (valeur.trim()) finir(valeur.trim());
    } else finir(true);
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "voile dialogue",
    onMouseDown: e => {
      if (e.target === e.currentTarget) annuler();
    }
  }, /*#__PURE__*/React.createElement("form", {
    className: "fenetre",
    role: "alertdialog",
    "aria-modal": "true",
    "aria-label": d.titre || 'Question',
    onSubmit: e => {
      e.preventDefault();
      ok();
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fenetre-corps"
  }, d.texte.split('\n').map((l, i) => /*#__PURE__*/React.createElement("p", {
    key: i,
    className: i ? 'aide' : 'question'
  }, l)), d.type === 'texte' && /*#__PURE__*/React.createElement(Champ, {
    label: d.label || 'Motif'
  }, /*#__PURE__*/React.createElement("input", {
    value: valeur,
    onChange: e => setValeur(e.target.value),
    autoFocus: true
  }))), /*#__PURE__*/React.createElement("div", {
    className: "fenetre-pied"
  }, /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: annuler,
    autoFocus: d.type !== 'texte'
  }, "Annuler"), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: 'btn ' + (d.danger ? 'danger-plein' : 'principal'),
    disabled: d.type === 'texte' && !valeur.trim()
  }, d.bouton || 'OK'))));
};
// ---- Listes.jsx
// Listes déroulantes du matériel : choix prédéfinis (ci-dessous) et choix ajoutés sur ce poste (gardés
// dans listes-choix.json, repris d'un secours à l'autre). La case reste libre : on peut taper autre chose.

const LISTES_PREDEFINIES = {
  recycleur: ['JJ-CCR', 'rEvo', 'Divesoft Liberty', 'Liberty Sidemount', 'SF2', 'Triton', 'Megalodon', 'KISS Sidewinder', 'Fathom', 'Hollis Prism 2', 'AP Diving Inspiration', 'AP Diving Evolution', 'Poseidon Se7en', 'xCCR', 'Recycleur à circuit fermé électronique (eCCR)', 'Recycleur à circuit fermé manuel (mCCR)', 'Recycleur semi-fermé (SCR)'],
  detendeurs: ['Apeks XTX50', 'Apeks XTX200', 'Apeks DST', 'Scubapro MK25 / S600', 'Scubapro MK17 / G260', 'Scubapro MK19 / D420', 'Aqualung Legend', 'Poseidon Xstream', 'Mares 62X', 'Hollis 500SE', 'Halcyon H-75P', 'DIR Zone Ultimate', 'Configuration sidemount (2 détendeurs)', 'Configuration bi-bouteille (2 premiers étages)', 'Détendeur de relais / déco'],
  eclairage: ['Phare principal + 2 lampes de secours', 'Phare principal à batterie déportée', 'Lampe casque', 'Lampes de secours (2)', 'Scubalamp', 'Light Monkey', 'Bigblue', 'Kraken', 'Tillytec', 'Ammonite', 'Mares EOS', 'Halcyon'],
  ordinateur: ['Shearwater Perdix', 'Shearwater Petrel', 'Shearwater Teric', 'Shearwater Peregrine TX', 'Shearwater NERD 2', 'Suunto EON Steel', 'Suunto EON Core', 'Suunto D5', 'Ratio iX3M', 'Heinrichs Weikamp OSTC', 'Garmin Descent', 'Mares Genius', 'Scubapro G2', 'Tables MN90', 'Tables (logiciel de planification)', 'Profondimètre et montre (bottom timer)'],
  combinaison: ['Étanche trilaminé', 'Étanche néoprène compressé', 'Étanche néoprène', 'Humide 7 mm', 'Humide 5 mm', 'Semi-étanche', 'Sous-vêtement chauffant', 'Sous-vêtement polaire', 'Gants étanches', 'Cagoule'],
  autre: ['Dévidoir', 'Spool (bobine)', 'Couteau / coupe-fil', 'Propulseur (scooter)', 'Casque', 'Boussole', 'Parachute de palier', 'Ardoise et crayon', 'Flèches et cookies', 'Bouteilles de relais', 'Harnais et wing', 'Kit sidemount'],
  commun: ['Dévidoir principal', 'Fil d\'Ariane (bobine)', 'Flèches et cookies', 'Propulseur (scooter)', 'Bouteilles de relais', 'Compresseur', 'Booster (surpresseur)', 'Analyseur O2', 'Analyseur O2 / He', 'Bouteille d\'oxygène', 'Bouteille d\'hélium', 'Rampe de gonflage / transfert', 'Kit d\'oxygénothérapie (O2 normobare)', 'Trousse de premiers secours', 'Couverture de survie', 'Point chaud', 'Tente', 'Réchaud et boissons chaudes', 'Kits étanches', 'Bidons étanches', 'Téléphone souterrain (TPS)', 'Nicola (radio)', 'Ardoises et crayons', 'Corde', 'Poulies et mousquetons', 'Combinaisons de rechange', 'Batteries et chargeurs', 'Groupe électrogène', 'Tables de plongée', 'Civière']
};

// Choix ajoutés sur ce poste : chargés une fois, partagés par toutes les listes ouvertes
let ajoutsListes = null;
const abonnesListes = new Set();
const publierListes = a => {
  ajoutsListes = a;
  abonnesListes.forEach(f => f(a));
};
const useAjoutsListes = () => {
  const [a, setA] = useState(ajoutsListes || {});
  useEffect(() => {
    abonnesListes.add(setA);
    if (!ajoutsListes) api.listesChoix().then(r => publierListes(r.ajouts || {})).catch(() => {});
    return () => abonnesListes.delete(setA);
  }, []);
  return a;
};
const sansAccents = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

// Case texte avec liste déroulante : choix prédéfinis, choix ajoutés sur ce poste (retirables) et
// choix « en tête » propres à la situation (ex. : le recycleur noté sur la fiche du plongeur).
const ChoixListe = ({
  liste,
  value,
  onChange,
  onChoisir,
  enTete = [],
  label,
  placeholder,
  disabled,
  autoFocus,
  inputRef,
  className
}) => {
  const ajouts = useAjoutsListes();
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(-1);
  const [filtrer, setFiltrer] = useState(false); // filtre seulement après une frappe
  const ajoutes = ajouts[liste] || [];
  const vus = new Set();
  const unique = items => items.filter(x => {
    const k = sansAccents(x.valeur);
    if (!x.valeur || vus.has(k)) return false;
    vus.add(k);
    return true;
  });
  const tous = [...unique(enTete.map(v => ({
    valeur: v,
    groupe: 'tete'
  }))), ...unique(ajoutes.map(v => ({
    valeur: v,
    groupe: 'ajout'
  }))), ...unique((LISTES_PREDEFINIES[liste] || []).map(v => ({
    valeur: v,
    groupe: 'predefini'
  })))];
  const t = sansAccents(value).trim();
  const options = filtrer && t ? tous.filter(o => sansAccents(o.valeur).includes(t)) : tous;
  const nouveau = (value || '').trim() && !tous.some(o => sansAccents(o.valeur) === t) ? value.trim() : '';
  const lignes = [...options, ...(nouveau ? [{
    valeur: nouveau,
    groupe: 'nouveau'
  }] : [])];
  const idListe = useRef('liste-' + Math.random().toString(36).slice(2)).current;
  const choisir = o => {
    if (o.groupe === 'nouveau') {
      api.modifierListeChoix(liste, o.valeur).then(r => publierListes(r.ajouts || {})).catch(() => {});
    }
    onChange(o.valeur);
    if (onChoisir) onChoisir(o.valeur);
    setOuvert(false);
    setActif(-1);
    setFiltrer(false);
  };
  const retirer = (e, o) => {
    e.preventDefault();
    e.stopPropagation();
    api.modifierListeChoix(liste, o.valeur, true).then(r => publierListes(r.ajouts || {})).catch(() => {});
  };
  const touche = e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!ouvert) setOuvert(true);
      setActif(a => Math.min(lignes.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActif(a => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && ouvert && actif >= 0 && lignes[actif]) {
      e.preventDefault();
      choisir(lignes[actif]);
    } else if (e.key === 'Escape' && ouvert) {
      e.stopPropagation();
      setOuvert(false);
    }
  };
  const titreGroupe = {
    tete: 'Pour ce plongeur',
    ajout: 'Ajoutés sur ce poste',
    predefini: 'Liste prédéfinie'
  };
  return /*#__PURE__*/React.createElement("span", {
    className: 'choix-liste' + (className ? ' ' + className : '')
  }, /*#__PURE__*/React.createElement("input", {
    ref: inputRef,
    value: value,
    disabled: disabled,
    autoFocus: autoFocus,
    placeholder: placeholder,
    "aria-label": label,
    role: "combobox",
    "aria-expanded": ouvert,
    "aria-controls": idListe,
    "aria-autocomplete": "list",
    onChange: e => {
      onChange(e.target.value);
      setFiltrer(true);
      setOuvert(true);
      setActif(-1);
    },
    onKeyDown: touche,
    onBlur: () => setOuvert(false)
  }), !disabled && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "choix-liste-fleche",
    tabIndex: -1,
    "aria-hidden": "true",
    onMouseDown: e => {
      e.preventDefault();
      e.currentTarget.previousSibling.focus();
      setFiltrer(false);
      setOuvert(!ouvert);
    }
  }, "\u25BE"), ouvert && lignes.length > 0 && /*#__PURE__*/React.createElement("ul", {
    className: "choix-liste-options",
    id: idListe,
    role: "listbox",
    onMouseDown: e => e.preventDefault()
  }, lignes.map((o, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: o.groupe + o.valeur
  }, o.groupe !== 'nouveau' && (i === 0 || lignes[i - 1].groupe !== o.groupe) && /*#__PURE__*/React.createElement("li", {
    className: "choix-liste-groupe",
    role: "presentation"
  }, titreGroupe[o.groupe]), /*#__PURE__*/React.createElement("li", {
    role: "option",
    "aria-selected": i === actif,
    className: (i === actif ? 'actif ' : '') + o.groupe,
    onClick: () => choisir(o),
    onMouseEnter: () => setActif(i)
  }, o.groupe === 'nouveau' ? /*#__PURE__*/React.createElement(React.Fragment, null, "+ Ajouter \xAB ", o.valeur, " \xBB \xE0 la liste") : o.valeur, o.groupe === 'ajout' && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn discret petit",
    "aria-label": `Retirer ${o.valeur} de la liste`,
    onClick: e => retirer(e, o)
  }, "\u2715"))))));
};
// ---- FichePlongeur.jsx
// Fiche d'un plongeur ou d'un porteur : identité, renseignements plongée, matériel personnel.
// Sert au fichier permanent et aux participants d'un secours.
const FichePlongeur = ({
  fiche,
  onChange,
  avecRole,
  role,
  onRole
}) => {
  const f = ficheComplete(fiche);
  const maj = (champ, valeur) => onChange({
    ...f,
    [champ]: valeur
  });
  const majDans = (groupe, champ, valeur) => onChange({
    ...f,
    [groupe]: {
      ...f[groupe],
      [champ]: valeur
    }
  });
  const certif = etatCertificat(f.certificatMedical);
  return /*#__PURE__*/React.createElement("div", {
    className: "fiche"
  }, avecRole && /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "R\xF4le sur ce secours",
    groupe: true
  }, /*#__PURE__*/React.createElement("div", {
    className: "bascule"
  }, ['plongeur', 'porteur'].map(r => /*#__PURE__*/React.createElement("button", {
    key: r,
    type: "button",
    "aria-pressed": role === r,
    onClick: () => onRole(r)
  }, r === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur'))))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Identit\xE9"), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Nom"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.nom,
    onChange: e => maj('nom', e.target.value),
    autoFocus: true
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Pr\xE9nom"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.prenom,
    onChange: e => maj('prenom', e.target.value)
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "T\xE9l\xE9phone"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.telephone,
    onChange: e => maj('telephone', e.target.value)
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Club ou d\xE9partement"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.club,
    onChange: e => maj('club', e.target.value)
  })))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Plong\xE9e"), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Niveau",
    aide: "ex. : moniteur, plongeur souterrain confirm\xE9"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.niveau,
    onChange: e => maj('niveau', e.target.value)
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Autres qualifications"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.qualifications.autres,
    onChange: e => majDans('qualifications', 'autres', e.target.value)
  }))), /*#__PURE__*/React.createElement("div", {
    className: "cases"
  }, QUALIFICATIONS.map(([k, l]) => /*#__PURE__*/React.createElement("label", {
    key: k,
    className: "case"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: !!f.qualifications[k],
    onChange: e => majDans('qualifications', k, e.target.checked)
  }), " ", l)))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "M\xE9dical et personne \xE0 pr\xE9venir ", /*#__PURE__*/React.createElement("small", null, "(reste sur ce poste, jamais envoy\xE9 au PC)")), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Date du certificat m\xE9dical",
    aide: certif ? certif.expire ? '⚠ plus d\'un an' : `valable jusqu'au ${dateCourte(certif.fin.toISOString())} (aide, à vérifier)` : ''
  }, /*#__PURE__*/React.createElement("input", {
    type: "date",
    value: f.certificatMedical,
    onChange: e => maj('certificatMedical', e.target.value)
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Personne \xE0 pr\xE9venir"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.prevenir.nom,
    onChange: e => majDans('prevenir', 'nom', e.target.value)
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Son t\xE9l\xE9phone"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.prevenir.telephone,
    onChange: e => majDans('prevenir', 'telephone', e.target.value)
  })))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Mat\xE9riel personnel ", /*#__PURE__*/React.createElement("small", null, "(\u25BE : choisir dans la liste ; ce qui n'y est pas peut y \xEAtre ajout\xE9)")), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, MATERIEL.map(([k, l]) => /*#__PURE__*/React.createElement(Champ, {
    key: k,
    label: l
  }, /*#__PURE__*/React.createElement(ChoixListe, {
    liste: k,
    label: l,
    value: f.materiel[k],
    onChange: v => majDans('materiel', k, v)
  }))))), /*#__PURE__*/React.createElement(Champ, {
    label: "Remarques",
    large: true
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: "2",
    value: f.notes,
    onChange: e => maj('notes', e.target.value)
  })));
};
// ---- FichierPlongeurs.jsx
// Fichier permanent des plongeurs : saisis une fois, repris à chaque secours
const FichierPlongeurs = ({
  onRetour,
  montrer
}) => {
  const [fichier, setFichier] = useState(null);
  const [edition, setEdition] = useState(null); // { id, fiche }
  const [filtre, setFiltre] = useState('');
  const charger = useCallback(() => api.plongeurs().then(setFichier).catch(e => montrer(e.message, 'erreur')), [montrer]);
  useEffect(() => {
    charger();
  }, [charger]);
  const enregistrer = async () => {
    try {
      await api.enregistrerPlongeur(edition.id, edition.fiche);
      montrer(`${nomComplet(edition.fiche)} enregistré dans le fichier`);
      setEdition(null);
      charger();
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const supprimer = async (id, fiche) => {
    if (!(await confirmer(`Supprimer ${nomComplet(fiche)} du fichier des plongeurs ?\nLes secours où il a participé gardent sa fiche.`, {
      bouton: 'Supprimer',
      danger: true
    }))) return;
    try {
      await api.supprimerPlongeur(id);
      setEdition(null);
      montrer(`${nomComplet(fiche)} supprimé du fichier`);
      charger();
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  // Tout le fichier : une confirmation, puis SUPPRIMER à taper ; une copie datée du fichier est gardée sur le poste
  const vider = async () => {
    const n = fichier.plongeurs.length;
    if (!(await confirmer(`Supprimer les ${n} plongeur${n > 1 ? 's' : ''} du fichier ?\nLes secours gardent les fiches de leurs participants. Une copie du fichier actuel est gardée dans le dossier des données.`, {
      bouton: 'Continuer',
      danger: true
    }))) return;
    const mot = await demanderTexte('Dernière vérification : tapez SUPPRIMER pour vider le fichier des plongeurs.', {
      label: 'Tapez SUPPRIMER',
      bouton: 'Vider le fichier',
      danger: true
    });
    if (mot === null) return;
    if (mot.toUpperCase() !== 'SUPPRIMER') {
      montrer('Fichier non vidé : il fallait taper SUPPRIMER.', 'erreur');
      return;
    }
    try {
      await api.viderFichier();
      montrer('Fichier des plongeurs vidé');
      charger();
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const liste = (fichier ? fichier.plongeurs : []).filter(p => !filtre || `${p.nom} ${p.prenom} ${p.club}`.toLowerCase().includes(filtre.toLowerCase()));
  return /*#__PURE__*/React.createElement("div", {
    className: "page"
  }, /*#__PURE__*/React.createElement("div", {
    className: "page-entete"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", null, "\uD83D\uDCC7 Fichier des plongeurs"), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Les plongeurs et porteurs du d\xE9partement, avec leurs qualifications et leur mat\xE9riel. Ils sont repris \xE0 chaque secours. Ce fichier reste sur ce poste.")), /*#__PURE__*/React.createElement("div", {
    className: "boutons"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: onRetour
  }, "\u2190 Accueil"), fichier && fichier.plongeurs.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn danger",
    onClick: vider
  }, "\uD83D\uDDD1 Vider le fichier"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    onClick: () => setEdition({
      id: null,
      fiche: ficheComplete()
    })
  }, "+ Nouveau plongeur"))), /*#__PURE__*/React.createElement("input", {
    className: "recherche",
    placeholder: "Rechercher un nom, un club\u2026",
    value: filtre,
    onChange: e => setFiltre(e.target.value)
  }), fichier && fichier.plongeurs.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Le fichier est vide. Ajoutez les plongeurs du d\xE9partement avec \xAB + Nouveau plongeur \xBB."), liste.length > 0 && /*#__PURE__*/React.createElement("table", {
    className: "tableau"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Nom"), /*#__PURE__*/React.createElement("th", null, "Club"), /*#__PURE__*/React.createElement("th", null, "Niveau"), /*#__PURE__*/React.createElement("th", null, "Qualifications"), /*#__PURE__*/React.createElement("th", null, "Certificat m\xE9dical"), /*#__PURE__*/React.createElement("th", null))), /*#__PURE__*/React.createElement("tbody", null, liste.map(p => {
    const c = etatCertificat(p.certificatMedical);
    return /*#__PURE__*/React.createElement("tr", {
      key: p.id
    }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, p.nom), " ", p.prenom), /*#__PURE__*/React.createElement("td", null, p.club), /*#__PURE__*/React.createElement("td", null, p.niveau), /*#__PURE__*/React.createElement("td", null, libellesQualifs(p.qualifications).map(q => /*#__PURE__*/React.createElement(Badge, {
      key: q
    }, q))), /*#__PURE__*/React.createElement("td", null, c ? /*#__PURE__*/React.createElement("span", {
      className: c.expire ? 'alerte' : ''
    }, dateCourte(p.certificatMedical), c.expire ? ' ⚠' : '') : /*#__PURE__*/React.createElement("span", {
      className: "discret-texte"
    }, "\u2014")), /*#__PURE__*/React.createElement("td", {
      className: "droite actions-ligne"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setEdition({
        id: p.id,
        fiche: ficheComplete(p)
      })
    }, "Modifier"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      title: "Supprimer du fichier",
      "aria-label": `Supprimer ${nomComplet(p)}`,
      onClick: () => supprimer(p.id, p)
    }, "\uD83D\uDDD1")));
  }))), edition && /*#__PURE__*/React.createElement(Fenetre, {
    titre: edition.id ? `Fiche de ${nomComplet(edition.fiche)}` : 'Nouveau plongeur',
    large: true,
    onFermer: () => setEdition(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, edition.id && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn danger",
      onClick: () => supprimer(edition.id, edition.fiche)
    }, "Supprimer du fichier"), /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setEdition(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrer
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement(FichePlongeur, {
    fiche: edition.fiche,
    onChange: fiche => setEdition({
      ...edition,
      fiche
    })
  })));
};
// ---- Participants.jsx
// Plongeurs et porteurs présents sur le secours. sauveteursPC : sauveteurs arrivés au PC (liaison
// connectée), null sinon ; ils peuvent être inscrits directement, plusieurs à la fois.
const Participants = ({
  etat,
  agir,
  montrer,
  verrouille,
  sauveteursPC = null,
  onActualiserPC
}) => {
  const [blocsDe, setBlocsDe] = useState(null); // participant dont on ajoute les blocs
  const nbBlocs = id => (etat.blocs || []).filter(b => b.participantId === id && b.etat !== 'retire').length;
  const maintenant = useMaintenant();
  const [ajout, setAjout] = useState(null); // { onglet, filtre, choisi, fiche, role, garder }
  const [edition, setEdition] = useState(null); // { id, fiche, role, reporter, plongeurId }
  const [sortie, setSortie] = useState(null); // { id, heure }
  const [fichier, setFichier] = useState(null);
  const [voirPartis, setVoirPartis] = useState(false);
  const ouvrirAjout = async () => {
    try {
      setFichier(await api.plongeurs());
    } catch (e) {
      montrer(e.message, 'erreur');
    }
    setAjout({
      onglet: sauveteursPC && sauveteursPC.length ? 'pc' : 'fichier',
      filtre: '',
      choisi: null,
      fiche: ficheComplete(),
      role: 'plongeur',
      garder: true,
      choisisPC: [],
      plongeursSeuls: true
    });
  };
  const presents = etat.participants.filter(p => !p.depart);
  const partis = etat.participants.filter(p => p.depart);
  const dejaLa = new Set(presents.map(p => p.plongeurId).filter(Boolean));
  const valider = async () => {
    try {
      if (ajout.onglet === 'pc') {
        if (!ajout.choisisPC.length) return montrer('Cochez une ou plusieurs personnes dans la liste.', 'erreur');
        let n = 0;
        for (const s of sauveteursPC.filter(x => ajout.choisisPC.includes(x.id))) {
          // Déjà dans le fichier des plongeurs (même nom et prénom) : sa fiche est reprise
          const connu = fichier && fichier.plongeurs.find(p => sansAccents(p.nom) === sansAccents(s.nom) && sansAccents(p.prenom) === sansAccents(s.prenom));
          let plongeurId = connu ? connu.id : null;
          let fiche;
          if (connu) {
            const {
              id,
              majLe,
              ...f
            } = connu;
            fiche = f;
          } else {
            fiche = ficheComplete({
              nom: s.nom,
              prenom: s.prenom,
              club: s.ssf ? `SSF ${s.ssf}` : ''
            });
            if (ajout.garder) plongeurId = (await api.enregistrerPlongeur(null, fiche)).id;
          }
          await agir({
            type: 'participant-ajouter',
            plongeurId,
            idPC: s.id,
            fiche,
            role: ajout.role
          });
          n++;
        }
        montrer(`${n} ${ajout.role === 'plongeur' ? 'plongeur' : 'porteur'}${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}`);
      } else if (ajout.onglet === 'fichier') {
        if (!ajout.choisi) return montrer('Choisissez un plongeur dans la liste.', 'erreur');
        const {
          id,
          majLe,
          ...fiche
        } = ajout.choisi;
        await agir({
          type: 'participant-ajouter',
          plongeurId: id,
          fiche,
          role: ajout.role
        });
      } else {
        let plongeurId = null;
        if (ajout.garder) plongeurId = (await api.enregistrerPlongeur(null, ajout.fiche)).id;
        await agir({
          type: 'participant-ajouter',
          plongeurId,
          fiche: ajout.fiche,
          role: ajout.role
        });
      }
      setAjout(null);
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const enregistrerEdition = async () => {
    try {
      await agir({
        type: 'participant-modifier',
        id: edition.id,
        fiche: edition.fiche,
        role: edition.role
      });
      if (edition.reporter && edition.plongeurId) {
        try {
          await api.enregistrerPlongeur(edition.plongeurId, edition.fiche);
        } catch (e) {
          montrer('Fiche modifiée sur ce secours, mais pas dans le fichier : ' + e.message, 'erreur');
        }
      }
      setEdition(null);
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const confirmerPuis = async (texte, action, options) => {
    if (await confirmer(texte, options)) agir(action).catch(e => montrer(e.message, 'erreur'));
  };
  const ligne = p => {
    const c = etatCertificat(p.fiche.certificatMedical, maintenant);
    const intervalle = p.derniereSortie ? maintenant - new Date(p.derniereSortie) : null;
    return /*#__PURE__*/React.createElement("tr", {
      key: p.id,
      className: p.depart ? 'parti' : ''
    }, /*#__PURE__*/React.createElement("td", null, p.role === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur'), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, p.fiche.nom), " ", p.fiche.prenom, /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, p.fiche.club)), /*#__PURE__*/React.createElement("td", null, p.fiche.niveau, /*#__PURE__*/React.createElement("div", null, libellesQualifs(p.fiche.qualifications).map(q => /*#__PURE__*/React.createElement(Badge, {
      key: q
    }, q)))), /*#__PURE__*/React.createElement("td", null, c ? /*#__PURE__*/React.createElement("span", {
      className: c.expire ? 'alerte' : ''
    }, dateCourte(p.fiche.certificatMedical), c.expire ? ' ⚠ plus d\'un an' : '') : /*#__PURE__*/React.createElement("span", {
      className: "alerte"
    }, "non renseign\xE9")), /*#__PURE__*/React.createElement("td", null, heureEtJour(p.arrivee, maintenant), equipeActiveDuPlongeur(etat, p.id) && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(Badge, {
      type: equipeActiveDuPlongeur(etat, p.id).entree ? 'eau' : ''
    }, dansLExonde(equipeActiveDuPlongeur(etat, p.id)) ? '⛰ dans l\'exondé' : equipeActiveDuPlongeur(etat, p.id).entree ? '🌊 en plongée' : '🤿', " \xB7 \xE9quipe PL ", equipeActiveDuPlongeur(etat, p.id).numero)), p.depart && /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, "parti \xE0 ", heureEtJour(p.depart, maintenant))), /*#__PURE__*/React.createElement("td", null, p.role !== 'plongeur' ? /*#__PURE__*/React.createElement("span", {
      className: "discret-texte"
    }, "\u2014") : intervalle === null ? /*#__PURE__*/React.createElement("span", {
      className: "discret-texte"
    }, "pas encore plong\xE9") : /*#__PURE__*/React.createElement("span", {
      title: `Sortie de l'eau à ${heureEtJour(p.derniereSortie, maintenant)}`
    }, /*#__PURE__*/React.createElement("strong", null, duree(intervalle)), /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, "depuis ", heureEtJour(p.derniereSortie, maintenant)))), /*#__PURE__*/React.createElement("td", {
      className: "droite actions-ligne"
    }, !verrouille && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setEdition({
        id: p.id,
        fiche: ficheComplete(p.fiche),
        role: p.role,
        reporter: true,
        plongeurId: p.plongeurId
      })
    }, "Fiche"), !p.depart && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      title: "Ajouter les blocs de cette personne",
      onClick: () => setBlocsDe(p.id)
    }, "Blocs", nbBlocs(p.id) ? ` (${nbBlocs(p.id)})` : ''), !p.depart && p.role === 'plongeur' && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setSortie({
        id: p.id,
        nom: nomComplet(p.fiche),
        heure: versChampHeure()
      })
    }, "Sortie de l'eau"), !p.depart ? /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => confirmerPuis(`Enregistrer le départ de ${nomComplet(p.fiche)} du secours ?`, {
        type: 'participant-depart',
        id: p.id
      }, {
        bouton: 'Départ'
      })
    }, "D\xE9part") : /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => agir({
        type: 'participant-retour',
        id: p.id
      }).catch(e => montrer(e.message, 'erreur'))
    }, "Revenu"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit discret",
      title: "Inscrit par erreur",
      onClick: () => confirmerPuis(`Retirer ${nomComplet(p.fiche)} de la liste ?\nSeulement s'il a été inscrit par erreur.`, {
        type: 'participant-retirer',
        id: p.id
      }, {
        bouton: 'Retirer',
        danger: true
      })
    }, "\u2715"))));
  };
  const nbPlongeurs = presents.filter(p => p.role === 'plongeur').length;
  // Arrivés au PC pas encore inscrits ici (même identifiant du PC, ou même nom et prénom)
  const inscrits = new Set(presents.map(p => p.idPC).filter(Boolean));
  const nomsInscrits = new Set(presents.map(p => `${sansAccents(p.fiche.nom)}|${sansAccents(p.fiche.prenom)}`));
  const arrivesPC = (sauveteursPC || []).filter(s => !inscrits.has(s.id) && !nomsInscrits.has(`${sansAccents(s.nom)}|${sansAccents(s.prenom)}`));
  const choixPC = ajout ? arrivesPC.filter(s => (!ajout.plongeursSeuls || s.plongeur) && (!ajout.filtre || sansAccents(`${s.nomComplet} ${s.ssf} ${s.fonctions}`).includes(sansAccents(ajout.filtre)))) : [];
  const basculerPC = id => setAjout({
    ...ajout,
    choisisPC: ajout.choisisPC.includes(id) ? ajout.choisisPC.filter(x => x !== id) : [...ajout.choisisPC, id]
  });
  const fiche = s => fichier && fichier.plongeurs.find(p => sansAccents(p.nom) === sansAccents(s.nom) && sansAccents(p.prenom) === sansAccents(s.prenom));
  const choixFichier = ajout && fichier ? fichier.plongeurs.filter(p => !dejaLa.has(p.id) && (!ajout.filtre || `${p.nom} ${p.prenom} ${p.club}`.toLowerCase().includes(ajout.filtre.toLowerCase()))) : [];
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "barre-outils"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, nbPlongeurs), " plongeur", nbPlongeurs > 1 ? 's' : '', " et ", /*#__PURE__*/React.createElement("strong", null, presents.length - nbPlongeurs), " porteur", presents.length - nbPlongeurs > 1 ? 's' : '', " pr\xE9sents"), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), partis.length > 0 && /*#__PURE__*/React.createElement("label", {
    className: "case"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: voirPartis,
    onChange: e => setVoirPartis(e.target.checked)
  }), " Voir les ", partis.length, " partis"), !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    onClick: ouvrirAjout
  }, "+ Ajouter un plongeur ou un porteur")), presents.length === 0 && !voirPartis ? /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Personne n'est encore inscrit au poste plong\xE9e.") : /*#__PURE__*/React.createElement("table", {
    className: "tableau"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "R\xF4le"), /*#__PURE__*/React.createElement("th", null, "Nom"), /*#__PURE__*/React.createElement("th", null, "Niveau et qualifications"), /*#__PURE__*/React.createElement("th", null, "Certificat m\xE9dical"), /*#__PURE__*/React.createElement("th", null, "Arriv\xE9e"), /*#__PURE__*/React.createElement("th", null, "Intervalle de surface"), /*#__PURE__*/React.createElement("th", null))), /*#__PURE__*/React.createElement("tbody", null, presents.map(ligne), voirPartis && partis.map(ligne))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "L'intervalle de surface court depuis la derni\xE8re sortie de l'eau enregistr\xE9e. Aucun calcul de d\xE9compression n'est fait."), ajout && /*#__PURE__*/React.createElement(Fenetre, {
    titre: "Ajouter un plongeur ou un porteur",
    large: true,
    onFermer: () => setAjout(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setAjout(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: valider
    }, "Ajouter au secours"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "onglets petits"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": ajout.onglet === 'pc',
    onClick: () => setAjout({
      ...ajout,
      onglet: 'pc'
    })
  }, "\uD83D\uDCE1 Arriv\xE9s au PC", sauveteursPC ? ` (${arrivesPC.length})` : ''), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": ajout.onglet === 'fichier',
    onClick: () => setAjout({
      ...ajout,
      onglet: 'fichier'
    })
  }, "\uD83D\uDCC7 Depuis le fichier des plongeurs"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": ajout.onglet === 'nouveau',
    onClick: () => setAjout({
      ...ajout,
      onglet: 'nouveau'
    })
  }, "+ Nouvelle personne")), ajout.onglet === 'pc' ? !sauveteursPC ? /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Pas de liaison avec le PC. Connectez-vous avec le bouton \xAB \uD83D\uDCE1 PC \xBB en haut de la page : la liste des sauveteurs arriv\xE9s sur site appara\xEEtra ici.") : /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "R\xF4le sur ce secours",
    groupe: true
  }, /*#__PURE__*/React.createElement("div", {
    className: "bascule"
  }, ['plongeur', 'porteur'].map(r => /*#__PURE__*/React.createElement("button", {
    key: r,
    type: "button",
    "aria-pressed": ajout.role === r,
    onClick: () => setAjout({
      ...ajout,
      role: r,
      plongeursSeuls: r === 'plongeur'
    })
  }, r === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur')))), /*#__PURE__*/React.createElement(Champ, {
    label: "Rechercher"
  }, /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: ajout.filtre,
    onChange: e => setAjout({
      ...ajout,
      filtre: e.target.value
    }),
    placeholder: "Nom, d\xE9partement, sp\xE9cialit\xE9\u2026"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "barre-outils"
  }, /*#__PURE__*/React.createElement("label", {
    className: "case"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: ajout.plongeursSeuls,
    onChange: e => setAjout({
      ...ajout,
      plongeursSeuls: e.target.checked
    })
  }), " Plongeurs seulement (sp\xE9cialit\xE9 \xAB Plongeur \xBB au PC)"), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), onActualiserPC && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: onActualiserPC
  }, "\u21BB Actualiser la liste")), arrivesPC.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucun sauveteur arriv\xE9 au PC qui ne soit d\xE9j\xE0 inscrit ici."), arrivesPC.length > 0 && choixPC.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, ajout.plongeursSeuls ? 'Aucun sauveteur arrivé n\'a la spécialité « Plongeur » au PC (liste saisie à la main ?) : décochez « Plongeurs seulement ».' : 'Personne ne correspond à la recherche.'), /*#__PURE__*/React.createElement("div", {
    className: "liste-choix"
  }, choixPC.map(s => /*#__PURE__*/React.createElement("label", {
    key: s.id,
    className: 'choix' + (ajout.choisisPC.includes(s.id) ? ' choisi' : '')
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: ajout.choisisPC.includes(s.id),
    onChange: () => basculerPC(s.id),
    "aria-label": s.nomComplet
  }), /*#__PURE__*/React.createElement("strong", null, s.nom), " ", s.prenom, " ", s.ssf && /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, "SSF ", s.ssf), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), s.plongeur && /*#__PURE__*/React.createElement(Badge, {
    type: "eau"
  }, "\uD83E\uDD3F Plongeur"), fiche(s) && /*#__PURE__*/React.createElement(Badge, {
    type: "ok",
    titre: "Sa fiche du fichier des plongeurs sera reprise"
  }, "\uD83D\uDCC7 au fichier"), /*#__PURE__*/React.createElement("span", {
    className: "discret-texte fonctions-pc"
  }, s.fonctions)))), ajout.choisisPC.length > 0 && /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, /*#__PURE__*/React.createElement("strong", null, ajout.choisisPC.length), " personne", ajout.choisisPC.length > 1 ? 's' : '', " coch\xE9e", ajout.choisisPC.length > 1 ? 's' : '', ", ajout\xE9e", ajout.choisisPC.length > 1 ? 's' : '', " comme ", ajout.role === 'plongeur' ? 'plongeurs' : 'porteurs', "."), /*#__PURE__*/React.createElement("label", {
    className: "case"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: ajout.garder,
    onChange: e => setAjout({
      ...ajout,
      garder: e.target.checked
    })
  }), " Enregistrer dans le fichier des plongeurs celles qui n'y sont pas encore")) : ajout.onglet === 'fichier' ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "R\xF4le sur ce secours",
    groupe: true
  }, /*#__PURE__*/React.createElement("div", {
    className: "bascule"
  }, ['plongeur', 'porteur'].map(r => /*#__PURE__*/React.createElement("button", {
    key: r,
    type: "button",
    "aria-pressed": ajout.role === r,
    onClick: () => setAjout({
      ...ajout,
      role: r
    })
  }, r === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur')))), /*#__PURE__*/React.createElement(Champ, {
    label: "Rechercher"
  }, /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: ajout.filtre,
    onChange: e => setAjout({
      ...ajout,
      filtre: e.target.value
    }),
    placeholder: "Nom, pr\xE9nom, club\u2026"
  }))), fichier && fichier.plongeurs.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Le fichier des plongeurs est vide : utilisez \xAB Nouvelle personne \xBB."), /*#__PURE__*/React.createElement("div", {
    className: "liste-choix"
  }, choixFichier.map(p => /*#__PURE__*/React.createElement("button", {
    key: p.id,
    type: "button",
    className: 'choix' + (ajout.choisi && ajout.choisi.id === p.id ? ' choisi' : ''),
    onClick: () => setAjout({
      ...ajout,
      choisi: p
    }),
    onDoubleClick: () => {
      setAjout({
        ...ajout,
        choisi: p
      });
    }
  }, /*#__PURE__*/React.createElement("strong", null, p.nom), " ", p.prenom, " ", /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, p.club), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), libellesQualifs(p.qualifications).map(q => /*#__PURE__*/React.createElement(Badge, {
    key: q
  }, q)))))) : /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(FichePlongeur, {
    fiche: ajout.fiche,
    onChange: fiche => setAjout({
      ...ajout,
      fiche
    }),
    avecRole: true,
    role: ajout.role,
    onRole: role => setAjout({
      ...ajout,
      role
    })
  }), /*#__PURE__*/React.createElement("label", {
    className: "case"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: ajout.garder,
    onChange: e => setAjout({
      ...ajout,
      garder: e.target.checked
    })
  }), " Enregistrer aussi cette personne dans le fichier des plongeurs"))), edition && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Fiche de ${nomComplet(edition.fiche)}`,
    large: true,
    onFermer: () => setEdition(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setEdition(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrerEdition
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement(FichePlongeur, {
    fiche: edition.fiche,
    onChange: fiche => setEdition({
      ...edition,
      fiche
    }),
    avecRole: true,
    role: edition.role,
    onRole: role => setEdition({
      ...edition,
      role
    })
  }), edition.plongeurId && /*#__PURE__*/React.createElement("label", {
    className: "case"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: edition.reporter,
    onChange: e => setEdition({
      ...edition,
      reporter: e.target.checked
    })
  }), " Reporter aussi les modifications dans le fichier des plongeurs")), blocsDe && /*#__PURE__*/React.createElement(AjoutBlocs, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    participantId: blocsDe,
    onFermer: () => setBlocsDe(null)
  }), sortie && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Sortie de l'eau de ${sortie.nom}`,
    onFermer: () => setSortie(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setSortie(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: () => agir({
        type: 'plongee-sortie',
        id: sortie.id,
        heure: depuisChampHeure(sortie.heure)
      }).then(() => setSortie(null)).catch(e => montrer(e.message, 'erreur'))
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure de sortie de l'eau",
    aide: "D\xE9but de l'intervalle de surface."
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: sortie.heure,
    onChange: e => setSortie({
      ...sortie,
      heure: e.target.value
    })
  }))));
};
// ---- MainCourante.jsx
// Main courante plongée (SSF 092) : lignes PLG-001, PLG-002…
const CATEGORIES_MC = ['Plongeurs', 'Équipes', 'Gaz', 'Charges', 'Incident', 'Divers'];
const POUR_LE_PC = ['Équipes', 'Gaz', 'Charges', 'Incident'];
const LIBELLE_ENVOI = {
  local: ['Ce poste', ''],
  'a-envoyer': ['À envoyer au PC', 'attente'],
  envoyee: ['Envoyée au PC', 'ok']
};
const MainCourante = ({
  etat,
  agir,
  montrer,
  verrouille
}) => {
  const maintenant = useMaintenant();
  const [saisie, setSaisie] = useState({
    categorie: 'Incident',
    texte: '',
    heure: '',
    autreHeure: false
  });
  const [filtre, setFiltre] = useState('');
  const [correction, setCorrection] = useState(null); // { numero, texte }
  const lignes = etat.mainCourante.lignes;
  const ajouter = async e => {
    e.preventDefault();
    try {
      await agir({
        type: 'mc-ajouter',
        categorie: saisie.categorie,
        texte: saisie.texte,
        heure: saisie.autreHeure ? depuisChampHeure(saisie.heure) : null
      });
      setSaisie({
        ...saisie,
        texte: '',
        autreHeure: false
      });
    } catch (err) {
      montrer(err.message, 'erreur');
    }
  };
  const visibles = lignes.filter(l => !filtre || l.categorie === filtre).slice().reverse();
  const enAttente = lignes.filter(l => l.envoi === 'a-envoyer').length;
  return /*#__PURE__*/React.createElement("div", null, !verrouille && /*#__PURE__*/React.createElement("form", {
    className: "saisie-mc",
    onSubmit: ajouter
  }, /*#__PURE__*/React.createElement("select", {
    value: saisie.categorie,
    onChange: e => setSaisie({
      ...saisie,
      categorie: e.target.value
    }),
    "aria-label": "Cat\xE9gorie"
  }, CATEGORIES_MC.map(c => /*#__PURE__*/React.createElement("option", {
    key: c
  }, c))), /*#__PURE__*/React.createElement("input", {
    className: "texte-mc",
    value: saisie.texte,
    onChange: e => setSaisie({
      ...saisie,
      texte: e.target.value
    }),
    placeholder: "Ce qui se passe\u2026",
    spellCheck: "true"
  }), saisie.autreHeure ? /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: saisie.heure,
    onChange: e => setSaisie({
      ...saisie,
      heure: e.target.value
    }),
    "aria-label": "Heure"
  }) : /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn discret",
    onClick: () => setSaisie({
      ...saisie,
      autreHeure: true,
      heure: versChampHeure()
    }),
    title: "Noter un \xE9v\xE9nement pass\xE9"
  }, "\uD83D\uDD51 Autre heure"), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "btn principal",
    disabled: !saisie.texte.trim()
  }, "Enregistrer"), /*#__PURE__*/React.createElement("div", {
    className: "aide pleine"
  }, POUR_LE_PC.includes(saisie.categorie) ? `Ligne « ${saisie.categorie} » : elle est transmise au PC quand la liaison est active.` : `Ligne « ${saisie.categorie} » : elle reste sur ce poste.`)), /*#__PURE__*/React.createElement("div", {
    className: "barre-outils"
  }, /*#__PURE__*/React.createElement("div", null, lignes.length, " lignes", enAttente > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, " \xB7 ", /*#__PURE__*/React.createElement(Badge, {
    type: "attente"
  }, enAttente, " \xE0 envoyer au PC"))), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), /*#__PURE__*/React.createElement("select", {
    value: filtre,
    onChange: e => setFiltre(e.target.value),
    "aria-label": "Filtrer"
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Toutes les cat\xE9gories"), CATEGORIES_MC.map(c => /*#__PURE__*/React.createElement("option", {
    key: c
  }, c)))), /*#__PURE__*/React.createElement("table", {
    className: "tableau mc"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "N\xB0"), /*#__PURE__*/React.createElement("th", null, "Heure"), /*#__PURE__*/React.createElement("th", null, "Cat\xE9gorie"), /*#__PURE__*/React.createElement("th", null, "Texte"), /*#__PURE__*/React.createElement("th", null, "Par"), /*#__PURE__*/React.createElement("th", null, "Envoi"), /*#__PURE__*/React.createElement("th", {
    className: "non-imprime"
  }))), /*#__PURE__*/React.createElement("tbody", null, visibles.map(l => {
    const [libelle, type] = LIBELLE_ENVOI[l.envoi] || LIBELLE_ENVOI.local;
    return /*#__PURE__*/React.createElement("tr", {
      key: l.numero,
      className: 'cat-' + l.categorie.toLowerCase()
    }, /*#__PURE__*/React.createElement("td", {
      className: "numero"
    }, l.numero), /*#__PURE__*/React.createElement("td", null, heureEtJour(l.heure, maintenant)), /*#__PURE__*/React.createElement("td", null, l.categorie), /*#__PURE__*/React.createElement("td", null, l.texte, l.corrections && l.corrections.length > 0 && /*#__PURE__*/React.createElement("div", {
      className: "discret-texte",
      title: l.corrections.map(c => `${heureEtJour(c.le)} : « ${c.ancien} »`).join('\n')
    }, "corrig\xE9e (", l.corrections.length, ")")), /*#__PURE__*/React.createElement("td", null, l.auteur), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(Badge, {
      type: type
    }, libelle)), /*#__PURE__*/React.createElement("td", {
      className: "non-imprime droite"
    }, !verrouille && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit discret",
      onClick: () => setCorrection({
        numero: l.numero,
        texte: l.texte
      })
    }, "Corriger")));
  }))), correction && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Corriger la ligne ${correction.numero}`,
    onFermer: () => setCorrection(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setCorrection(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: () => agir({
        type: 'mc-corriger',
        numero: correction.numero,
        texte: correction.texte
      }).then(() => setCorrection(null)).catch(e => montrer(e.message, 'erreur'))
    }, "Enregistrer la correction"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Texte",
    large: true,
    aide: "L'ancien texte reste conserv\xE9 dans l'historique de la ligne."
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: "3",
    autoFocus: true,
    value: correction.texte,
    onChange: e => setCorrection({
      ...correction,
      texte: e.target.value
    })
  }))));
};
// ---- Gaz.jsx
function _extends() { _extends = Object.assign ? Object.assign.bind() : function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }
// Bouteilles et gaz : registre des blocs, analyses, fiches de fabrication SSF 090
const ETATS_BLOC = {
  'a-analyser': ['À analyser', 'attente'],
  'en-fabrication': ['En fabrication', 'attente'],
  pret: ['Prêt', 'ok'],
  retire: ['Hors service', 'clos']
};
const ETAPES_090 = [['remplissageO2', 'Remplissage O2', 'apresO2'], ['verifO2', 'Vérification O2'], ['remplissageHe', 'Remplissage He', 'apresHe'], ['verifO2He', 'Vérification O2 + He'], ['remplissageAir', 'Remplissage air', 'apresAir'], ['verifFinale', 'Vérification O2 + He + air']];
// Libellé de l'état : un bloc d'air pas encore testé est « à tester »
const etatDuBloc = b => b.etat === 'a-analyser' && b.gonflageAir ? ['À tester', 'attente'] : ETATS_BLOC[b.etat];
const melangeDuBloc = b => b.o2 == null ? '—' : `${Melange.nomMelange(b.o2, b.he)}`;
const teneursDuBloc = b => b.gonflageAir ? b.derniereAnalyse && b.derniereAnalyse.he === 0 ? `compresseur · testé O2 ${b.derniereAnalyse.o2} %` : 'compresseur' : b.o2 == null ? '' : `O2 ${b.o2} % · He ${b.he || 0} %`;

// Nom du propriétaire : celui du plongeur à jour s'il est relié à un participant
const proprietaireDe = (etat, b) => {
  const p = b.participantId && etat.participants.find(x => x.id === b.participantId);
  return p ? nomComplet(p.fiche) : b.proprietaire;
};

// Choix du propriétaire : un plongeur (ou porteur) présent, ou un autre propriétaire (club, SSF…)
const ChoixProprietaire = ({
  etat,
  valeur,
  onChange
}) => {
  const presents = etat.participants.filter(p => !p.depart || p.id === valeur.participantId);
  return /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Propri\xE9taire"
  }, /*#__PURE__*/React.createElement("select", {
    value: valeur.participantId || '',
    onChange: e => onChange({
      ...valeur,
      participantId: e.target.value || null
    })
  }, presents.map(p => /*#__PURE__*/React.createElement("option", {
    key: p.id,
    value: p.id
  }, p.role === 'plongeur' ? '🤿' : '🎒', " ", nomComplet(p.fiche))), /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Autre (club, SSF, pr\xEAt\u2026)"))), !valeur.participantId && /*#__PURE__*/React.createElement(Champ, {
    label: "Nom du propri\xE9taire"
  }, /*#__PURE__*/React.createElement("input", {
    value: valeur.proprietaire,
    onChange: e => onChange({
      ...valeur,
      proprietaire: e.target.value
    }),
    placeholder: "club, SSF 25\u2026"
  })));
};

// Usage d'un bloc : le diluant et l'O2 d'un recycleur sont reliés à sa ligne dans l'équipe
const USAGES_BLOC = [['principal', 'Principal'], ['relais', 'Relais / déco'], ['bail-out', 'Bail-out'], ['diluant', 'Diluant recycleur'], ['o2', 'O2 recycleur']];
const libelleUsage = u => (USAGES_BLOC.find(([k]) => k === u) || USAGES_BLOC[0])[1];
const O2_RECYCLEUR_MIN = 98;
const ChoixUsage = ({
  valeur,
  onChange,
  label
}) => /*#__PURE__*/React.createElement("select", {
  "aria-label": label,
  value: valeur || 'principal',
  onChange: e => onChange(e.target.value)
}, USAGES_BLOC.map(([k, l]) => /*#__PURE__*/React.createElement("option", {
  key: k,
  value: k
}, l)));

// Ajout de plusieurs blocs d'un même propriétaire, une ligne par bloc
const LIGNE_BLOC = () => ({
  numero: '',
  contenu: 'air',
  usage: 'principal',
  volume: '',
  pressionService: '',
  pression: '',
  notes: ''
});
const AjoutBlocs = ({
  etat,
  agir,
  montrer,
  participantId,
  onFermer
}) => {
  const premier = participantId || (etat.participants.find(p => !p.depart && p.role === 'plongeur') || {}).id || null;
  const [proprio, setProprio] = useState({
    participantId: premier,
    proprietaire: ''
  });
  const [lignes, setLignes] = useState([LIGNE_BLOC(), LIGNE_BLOC()]);
  const changer = (i, cle, v) => {
    // diluant et O2 d'un recycleur : bouteilles à analyser
    const l = lignes.map((x, j) => j === i ? {
      ...x,
      [cle]: v,
      ...(cle === 'usage' && (v === 'diluant' || v === 'o2') ? {
        contenu: 'melange'
      } : {})
    } : x);
    // une ligne vide est toujours proposée à la fin
    if (i === l.length - 1 && v && cle !== 'contenu' && cle !== 'usage') l.push(LIGNE_BLOC());
    setLignes(l);
  };
  const nbRemplies = lignes.filter(l => l.numero.trim()).length;
  const enregistrer = () => agir({
    type: 'blocs-ajouter',
    ...proprio,
    blocs: lignes
  }).then(() => {
    montrer(`${nbRemplies} bloc${nbRemplies > 1 ? 's' : ''} ajouté${nbRemplies > 1 ? 's' : ''}`);
    onFermer();
  }).catch(e => montrer(e.message, 'erreur'));
  return /*#__PURE__*/React.createElement(Fenetre, {
    large: true,
    titre: "Ajouter des blocs",
    onFermer: onFermer,
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: onFermer
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrer,
      disabled: !nbRemplies
    }, "Enregistrer ", nbRemplies > 0 ? `${nbRemplies} bloc${nbRemplies > 1 ? 's' : ''}` : ''))
  }, /*#__PURE__*/React.createElement(ChoixProprietaire, {
    etat: etat,
    valeur: proprio,
    onChange: setProprio
  }), /*#__PURE__*/React.createElement("table", {
    className: "tableau saisie-blocs"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "N\xB0 du bloc"), /*#__PURE__*/React.createElement("th", null, "Contenu"), /*#__PURE__*/React.createElement("th", null, "Usage"), /*#__PURE__*/React.createElement("th", null, "Volume (L)"), /*#__PURE__*/React.createElement("th", null, "Pression de service (b)"), /*#__PURE__*/React.createElement("th", null, "Pression actuelle (b)"), /*#__PURE__*/React.createElement("th", null, "Remarques"), /*#__PURE__*/React.createElement("th", null))), /*#__PURE__*/React.createElement("tbody", null, lignes.map((l, i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    "aria-label": `N° du bloc, ligne ${i + 1}`,
    value: l.numero,
    onChange: e => changer(i, 'numero', e.target.value),
    autoFocus: i === 0
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("select", {
    "aria-label": `Contenu, ligne ${i + 1}`,
    value: l.contenu,
    onChange: e => changer(i, 'contenu', e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "air"
  }, "Air (compresseur) : \xE0 tester"), /*#__PURE__*/React.createElement("option", {
    value: "melange"
  }, "M\xE9lange : \xE0 analyser"))), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(ChoixUsage, {
    label: `Usage, ligne ${i + 1}`,
    valeur: l.usage,
    onChange: v => changer(i, 'usage', v)
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    "aria-label": `Volume, ligne ${i + 1}`,
    inputMode: "decimal",
    value: l.volume,
    onChange: e => changer(i, 'volume', e.target.value)
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    "aria-label": `Pression de service, ligne ${i + 1}`,
    inputMode: "decimal",
    value: l.pressionService,
    onChange: e => changer(i, 'pressionService', e.target.value)
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    "aria-label": `Pression actuelle, ligne ${i + 1}`,
    inputMode: "decimal",
    value: l.pression,
    onChange: e => changer(i, 'pression', e.target.value)
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    "aria-label": `Remarques, ligne ${i + 1}`,
    value: l.notes,
    onChange: e => changer(i, 'notes', e.target.value)
  })), /*#__PURE__*/React.createElement("td", null, lignes.length > 1 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn discret petit",
    "aria-label": `Enlever la ligne ${i + 1}`,
    onClick: () => setLignes(lignes.filter((_, j) => j !== i))
  }, "\u2715")))))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Une nouvelle ligne appara\xEEt d\xE8s que la derni\xE8re est commenc\xE9e ; les lignes vides sont ignor\xE9es. \xAB Air \xBB : le bloc est test\xE9 une fois \xE0 son arriv\xE9e (bouton \xAB Tester \xBB), puis il est pr\xEAt ; ses regonflages au compresseur ne demandent plus de test. \xAB M\xE9lange \xBB : il reste \xAB \xE0 analyser \xBB ; pour fabriquer un m\xE9lange, utilisez ensuite \xAB Fabriquer \xBB (fiche SSF 090)."));
};

// --------------------------------------------------------------- fiche SSF 090
const Fiche090 = ({
  fabrication,
  bloc,
  agir,
  montrer,
  onFermer,
  lectureSeule
}) => {
  const [f, setF] = useState(fabrication);
  const champ = (groupe, cle) => ({
    value: f[groupe][cle] ?? '',
    onChange: e => setF({
      ...f,
      [groupe]: {
        ...f[groupe],
        [cle]: e.target.value
      }
    }),
    disabled: lectureSeule
  });
  const etape = (k, v) => setF({
    ...f,
    etapes: {
      ...f.etapes,
      [k]: {
        ...f.etapes[k],
        ...v
      }
    }
  });
  const calcul = Melange.calculer(f.initial, f.cible);
  const changes = () => {
    const {
      utilisateur,
      initial,
      cible,
      pressionsRetenues,
      etapes,
      fabriqueLe,
      homogeneisation,
      dureeHomogeneisation,
      analyse1,
      analyse2,
      responsable,
      gestionnaire,
      verificateur,
      trsp
    } = f;
    return {
      utilisateur,
      initial,
      cible,
      pressionsRetenues,
      etapes,
      fabriqueLe,
      homogeneisation,
      dureeHomogeneisation,
      analyse1,
      analyse2,
      responsable,
      gestionnaire,
      verificateur,
      trsp
    };
  };
  const enregistrer = () => agir({
    type: 'fabrication-modifier',
    id: f.id,
    champs: changes()
  }).then(() => {
    montrer('Fiche enregistrée');
    onFermer();
  }).catch(e => montrer(e.message, 'erreur'));
  const valider = () => agir({
    type: 'fabrication-valider',
    id: f.id,
    champs: changes()
  }).then(() => {
    montrer(`Bloc ${bloc.numero} prêt`);
    onFermer();
  }).catch(e => montrer(e.message, 'erreur'));
  const abandonner = async () => {
    const motif = await demanderTexte(`Abandonner la fabrication dans le bloc ${bloc.numero} ?\nLe bloc redeviendra « à analyser ».`, {
      label: 'Pourquoi ?',
      bouton: 'Abandonner',
      danger: true
    });
    if (motif == null) return;
    agir({
      type: 'fabrication-abandonner',
      id: f.id,
      motif
    }).then(() => {
      montrer('Fabrication abandonnée');
      onFermer();
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const reprendreCalcul = () => calcul.possible && setF({
    ...f,
    pressionsRetenues: {
      o2: String(calcul.ajout.o2),
      he: String(calcul.ajout.he),
      air: String(calcul.ajout.air)
    }
  });
  const imprimer = () => {
    document.body.classList.add('imprime-fenetre');
    window.print();
    document.body.classList.remove('imprime-fenetre');
  };
  const statut = {
    'en-cours': null,
    validee: ['Validée : bloc prêt', 'ok'],
    abandonnee: [`Abandonnée : ${f.motifAbandon || ''}`, 'clos']
  }[f.statut];
  return /*#__PURE__*/React.createElement(Fenetre, {
    large: true,
    titre: `Fiche de fabrication / recyclage des gaz (SSF 090) — bloc ${bloc.numero}`,
    onFermer: onFermer,
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: imprimer
    }, "\uD83D\uDDA8 Imprimer la fiche"), !lectureSeule && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn danger",
      onClick: abandonner
    }, "Abandonner"), /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: onFermer
    }, lectureSeule ? 'Fermer' : 'Annuler'), !lectureSeule && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: enregistrer
    }, "Enregistrer"), !lectureSeule && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: valider
    }, "Valider : bloc pr\xEAt"))
  }, statut && /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement(Badge, {
    type: statut[1]
  }, statut[0])), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "N\xB0 bloc"
  }, /*#__PURE__*/React.createElement("input", {
    value: bloc.numero,
    disabled: true
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Nom utilisateur"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.utilisateur,
    disabled: lectureSeule,
    onChange: e => setF({
      ...f,
      utilisateur: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement("fieldset", {
    className: "demi"
  }, /*#__PURE__*/React.createElement("legend", null, "M\xE9lange initial ", /*#__PURE__*/React.createElement("small", null, "(ce qui reste dans le bloc)")), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Pression (b)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('initial', 'pression')))), /*#__PURE__*/React.createElement(Champ, {
    label: "O2 (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('initial', 'o2')))), /*#__PURE__*/React.createElement(Champ, {
    label: "He (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('initial', 'he')))))), /*#__PURE__*/React.createElement("fieldset", {
    className: "demi"
  }, /*#__PURE__*/React.createElement("legend", null, "M\xE9lange \xE0 obtenir"), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Pression finale (b)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('cible', 'pression')))), /*#__PURE__*/React.createElement(Champ, {
    label: "O2 (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('cible', 'o2')))), /*#__PURE__*/React.createElement(Champ, {
    label: "He (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('cible', 'he'))))))), !lectureSeule && /*#__PURE__*/React.createElement("div", {
    className: 'calcul' + (calcul.erreur ? ' erreur' : ''),
    role: "note"
  }, /*#__PURE__*/React.createElement("strong", null, "Calcul d'aide, \xE0 v\xE9rifier"), calcul.erreur ? /*#__PURE__*/React.createElement("span", null, " : ", f.cible.pression === '' ? 'indiquez le mélange à obtenir.' : calcul.erreur) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", null, " : ", Melange.nomMelange(f.cible.o2, f.cible.he), " \u2014", calcul.vidangeJusqua != null && /*#__PURE__*/React.createElement("strong", null, " vider d'abord le bloc jusqu'\xE0 ", calcul.vidangeJusqua, " b, puis"), ' ', "O2 + ", calcul.ajout.o2, " b (lire ", calcul.lectures.apresO2, " b), He + ", calcul.ajout.he, " b (lire ", calcul.lectures.apresHe, " b), air + ", calcul.ajout.air, " b (lire ", calcul.lectures.apresAir, " b)."), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: reprendreCalcul
  }, "Reprendre ces pressions")), /*#__PURE__*/React.createElement("div", {
    className: "discret-texte"
  }, "Gaz parfaits, \xE0 temp\xE9rature constante : l'h\xE9lium s'en \xE9carte \xE0 haute pression. Seules les analyses font foi.")), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Pressions \xE0 m\xE9langer"), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "O2 (b)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('pressionsRetenues', 'o2')))), /*#__PURE__*/React.createElement(Champ, {
    label: "He (b)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('pressionsRetenues', 'he')))), /*#__PURE__*/React.createElement(Champ, {
    label: "Air (b)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('pressionsRetenues', 'air')))))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Suivi de fabrication ", /*#__PURE__*/React.createElement("small", null, "(pression lue au manom\xE8tre, puis OUI quand l'\xE9tape est faite)")), /*#__PURE__*/React.createElement("div", {
    className: "etapes-090"
  }, ETAPES_090.map(([k, libelle]) => /*#__PURE__*/React.createElement("div", {
    key: k,
    className: "etape",
    role: "group",
    "aria-label": libelle
  }, /*#__PURE__*/React.createElement("span", {
    className: "etape-nom"
  }, libelle), /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    "aria-label": `${libelle} (b)`,
    placeholder: "b",
    value: f.etapes[k].bars,
    disabled: lectureSeule,
    onChange: e => etape(k, {
      bars: e.target.value
    })
  }), /*#__PURE__*/React.createElement("span", {
    className: "bascule"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": f.etapes[k].ok === true,
    disabled: lectureSeule,
    onClick: () => etape(k, {
      ok: true
    })
  }, "OUI"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": f.etapes[k].ok === false,
    disabled: lectureSeule,
    onClick: () => etape(k, {
      ok: false
    })
  }, "NON")))))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "R\xE9alisation"), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Date et heure de fabrication"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: f.fabriqueLe,
    disabled: lectureSeule,
    onChange: e => setF({
      ...f,
      fabriqueLe: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Homog\xE9n\xE9isation m\xE9canique",
    groupe: true
  }, /*#__PURE__*/React.createElement("span", {
    className: "bascule"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": f.homogeneisation === true,
    disabled: lectureSeule,
    onClick: () => setF({
      ...f,
      homogeneisation: true
    })
  }, "OUI"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": f.homogeneisation === false,
    disabled: lectureSeule,
    onClick: () => setF({
      ...f,
      homogeneisation: false
    })
  }, "NON"))), /*#__PURE__*/React.createElement(Champ, {
    label: "Dur\xE9e d'homog\xE9n\xE9isation"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.dureeHomogeneisation,
    disabled: lectureSeule,
    placeholder: "ex. : 30 min",
    onChange: e => setF({
      ...f,
      dureeHomogeneisation: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure de 1re analyse"
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "time"
  }, champ('analyse1', 'heure')))), /*#__PURE__*/React.createElement(Champ, {
    label: "1re analyse O2 (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('analyse1', 'o2')))), /*#__PURE__*/React.createElement(Champ, {
    label: "1re analyse He (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('analyse1', 'he'))))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure de 2nde analyse"
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "time"
  }, champ('analyse2', 'heure')))), /*#__PURE__*/React.createElement(Champ, {
    label: "2nde analyse O2 (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('analyse2', 'o2')))), /*#__PURE__*/React.createElement(Champ, {
    label: "2nde analyse He (%)"
  }, /*#__PURE__*/React.createElement("input", _extends({
    inputMode: "decimal"
  }, champ('analyse2', 'he'))))), /*#__PURE__*/React.createElement(Champ, {
    label: "Responsable gonflage"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.responsable,
    disabled: lectureSeule,
    onChange: e => setF({
      ...f,
      responsable: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Validation du m\xE9lange"), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Gestionnaire"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.gestionnaire || '',
    disabled: lectureSeule,
    onChange: e => setF({
      ...f,
      gestionnaire: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "V\xE9rificateur"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.verificateur || '',
    disabled: lectureSeule,
    onChange: e => setF({
      ...f,
      verificateur: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "TRSP"
  }, /*#__PURE__*/React.createElement("input", {
    value: f.trsp || '',
    disabled: lectureSeule,
    onChange: e => setF({
      ...f,
      trsp: e.target.value
    })
  })))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "\xAB Valider \xBB demande les six \xE9tapes \xE0 OUI, deux analyses concordantes (\xE9cart d'au plus 1 point d'O2 et 2 points d'h\xE9lium), le responsable du gonflage, le gestionnaire, le v\xE9rificateur et le TRSP. Le bloc prend alors la 2nde analyse et devient \xAB pr\xEAt \xBB."));
};

// --------------------------------------------------------------- onglet
const Gaz = ({
  etat,
  agir,
  montrer,
  verrouille
}) => {
  // Bloc réservé par une charge ou une équipe pas encore sortie
  const occupation = b => {
    const c = chargeActiveDuBloc(etat, b.id);
    if (c) return `📦 charge ${c.numero}`;
    const q = equipeActiveDuBloc(etat, b.id);
    return q ? `🤿 équipe PL ${q.numero}` : null;
  };
  const maintenant = useMaintenant();
  const [edition, setEdition] = useState(null); // { id, numero, volume, participantId, proprietaire, pressionService, pression, notes }
  const [ajout, setAjout] = useState(false);
  const [analyse, setAnalyse] = useState(null); // { id, o2, he, pression, par, controle? } ; controle 'air' = test de l'air
  const [gonflage, setGonflage] = useState(null); // { id, pression } : regonflé à l'air
  const [fiche, setFiche] = useState(null); // id de fabrication
  const [voirRetires, setVoirRetires] = useState(false);
  const blocs = etat.blocs || [];
  const fabrications = etat.fabrications || [];
  const compte = e => blocs.filter(b => b.etat === e).length;
  const visibles = blocs.filter(b => voirRetires || b.etat !== 'retire');
  const blocDe = id => blocs.find(b => b.id === id) || {
    numero: '?'
  };
  const enregistrerBloc = () => {
    const {
      id,
      ...champs
    } = edition;
    agir({
      type: 'bloc-modifier',
      id,
      champs
    }).then(() => {
      montrer(`Bloc ${champs.numero} enregistré`);
      setEdition(null);
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const enregistrerAnalyse = () => {
    const {
      id,
      ...reste
    } = analyse;
    agir({
      type: 'bloc-analyser',
      id,
      ...reste
    }).then(() => {
      montrer('Analyse enregistrée : bloc prêt');
      setAnalyse(null);
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const fabriquer = b => {
    const enCours = fabrications.find(f => f.blocId === b.id && f.statut === 'en-cours');
    if (enCours) {
      setFiche(enCours.id);
      return;
    }
    agir({
      type: 'fabrication-creer',
      blocId: b.id,
      champs: {
        gestionnaire: etat.secours.gestionnaire,
        ...nomsMelange()
      }
    }).then(e => setFiche(e.fabrications.at(-1).id)).catch(e => montrer(e.message, 'erreur'));
  };
  // Noms repris du dernier contrôle du même genre sur ce secours
  const dernier = genre => blocs.map(b => b.derniereAnalyse).filter(a => a && a.type === genre).sort((a, b) => a.heure < b.heure ? 1 : -1)[0];
  const nomsAir = () => {
    const d = dernier('air');
    return {
      responsable: d ? d.responsable : ''
    };
  };
  const nomsMelange = () => {
    const d = dernier('melange');
    return {
      verificateur: d ? d.verificateur : '',
      trsp: d ? d.trsp : ''
    };
  };
  const supprimer = async b => {
    if (!(await confirmer(`Supprimer le bloc ${b.numero} du registre ?\nSeulement s'il a été saisi par erreur ; pour un bloc défectueux, utilisez « Hors service ».`, {
      bouton: 'Supprimer',
      danger: true
    }))) return;
    agir({
      type: 'bloc-supprimer',
      id: b.id
    }).then(() => montrer(`Bloc ${b.numero} supprimé`)).catch(e => montrer(e.message, 'erreur'));
  };
  const gonfler = () => agir({
    type: 'bloc-gonfler-air',
    id: gonflage.id,
    pression: gonflage.pression
  }).then(() => {
    montrer('Bloc gonflé à l\'air : prêt');
    setGonflage(null);
  }).catch(e => montrer(e.message, 'erreur'));
  const retirer = async b => {
    const motif = await demanderTexte(`Mettre le bloc ${b.numero} hors service ?\nIl ne pourra plus servir ; c'est noté en Incident dans la main courante.`, {
      label: 'Pourquoi ? (fuite, épreuve dépassée…)',
      bouton: 'Mettre hors service',
      danger: true
    });
    if (motif == null) return;
    agir({
      type: 'bloc-retirer',
      id: b.id,
      motif
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const ficheOuverte = fiche && fabrications.find(f => f.id === fiche);
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "barre-outils"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, compte('pret')), " pr\xEAt", compte('pret') > 1 ? 's' : '', ' · ', /*#__PURE__*/React.createElement("strong", null, compte('a-analyser')), " \xE0 tester ou analyser", ' · ', /*#__PURE__*/React.createElement("strong", null, compte('en-fabrication')), " en fabrication", compte('retire') > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, " \xB7 ", /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "lien",
    onClick: () => setVoirRetires(!voirRetires)
  }, voirRetires ? 'cacher' : 'voir', " les ", compte('retire'), " hors service"))), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    onClick: () => setAjout(true)
  }, "+ Ajouter des blocs")), visibles.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucun bloc dans le registre. Ajoutez les bouteilles arriv\xE9es sur le secours.") : /*#__PURE__*/React.createElement("table", {
    className: "tableau blocs"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Bloc"), /*#__PURE__*/React.createElement("th", null, "Propri\xE9taire"), /*#__PURE__*/React.createElement("th", null, "M\xE9lange"), /*#__PURE__*/React.createElement("th", null, "Pression"), /*#__PURE__*/React.createElement("th", null, "\xC9tat"), /*#__PURE__*/React.createElement("th", null, "Gonflage ou analyse"), /*#__PURE__*/React.createElement("th", {
    className: "non-imprime"
  }))), /*#__PURE__*/React.createElement("tbody", null, visibles.map(b => {
    const [libelle, type] = etatDuBloc(b);
    return /*#__PURE__*/React.createElement("tr", {
      key: b.id,
      className: b.etat === 'retire' ? 'parti' : ''
    }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, b.numero), b.usage && b.usage !== 'principal' && /*#__PURE__*/React.createElement(React.Fragment, null, " ", /*#__PURE__*/React.createElement(Badge, {
      type: b.usage === 'o2' || b.usage === 'diluant' ? 'eau' : ''
    }, libelleUsage(b.usage))), b.volume && /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, b.volume, " L", b.pressionService ? ` · ${b.pressionService} b service` : '')), /*#__PURE__*/React.createElement("td", null, b.participantId ? '🤿 ' : '', proprietaireDe(etat, b)), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, melangeDuBloc(b)), /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, teneursDuBloc(b))), /*#__PURE__*/React.createElement("td", null, b.pression != null ? `${b.pression} b` : '—'), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(Badge, {
      type: type
    }, libelle), occupation(b) && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(Badge, {
      type: "attente"
    }, occupation(b))), b.motifRetrait && /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, b.motifRetrait)), /*#__PURE__*/React.createElement("td", null, b.gonflageAir ? /*#__PURE__*/React.createElement(React.Fragment, null, heureEtJour(b.gonflageAir.heure, maintenant), /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, "air, compresseur"), b.derniereAnalyse && b.derniereAnalyse.type === 'air' && /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, "test\xE9 par ", b.derniereAnalyse.par, ", resp. gonflage ", b.derniereAnalyse.responsable)) : b.derniereAnalyse ? /*#__PURE__*/React.createElement(React.Fragment, null, heureEtJour(b.derniereAnalyse.heure, maintenant), /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, b.derniereAnalyse.trsp ? `gest. ${b.derniereAnalyse.par}, vérif. ${b.derniereAnalyse.verificateur}, TRSP ${b.derniereAnalyse.trsp}` : `analyse par ${b.derniereAnalyse.par}`)) : '—'), /*#__PURE__*/React.createElement("td", {
      className: "actions-ligne non-imprime"
    }, !verrouille && occupation(b) && /*#__PURE__*/React.createElement("span", {
      className: "discret-texte"
    }, occupation(b), " : bloc r\xE9serv\xE9"), !verrouille && b.etat !== 'retire' && !occupation(b) && /*#__PURE__*/React.createElement(React.Fragment, null, b.etat !== 'en-fabrication' && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      title: "Gonfl\xE9 (ou regonfl\xE9) \xE0 l'air au compresseur",
      onClick: () => setGonflage({
        id: b.id,
        pression: b.pression ?? ''
      })
    }, "Air"), b.etat === 'a-analyser' && b.gonflageAir && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit principal",
      onClick: () => setAnalyse({
        id: b.id,
        o2: '',
        he: '0',
        pression: b.pression ?? '',
        par: etat.secours.gestionnaire,
        controle: 'air',
        ...nomsAir()
      })
    }, "Tester"), b.etat === 'a-analyser' && !b.gonflageAir && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setAnalyse({
        id: b.id,
        o2: '',
        he: '',
        pression: b.pression ?? '',
        par: etat.secours.gestionnaire,
        ...nomsMelange()
      })
    }, "Analyser"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => fabriquer(b)
    }, b.etat === 'en-fabrication' ? 'Fiche 090' : 'Fabriquer'), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setEdition({
        id: b.id,
        numero: b.numero,
        volume: b.volume ?? '',
        participantId: b.participantId || null,
        proprietaire: b.participantId ? '' : b.proprietaire,
        pressionService: b.pressionService ?? '',
        pression: b.pression ?? '',
        notes: b.notes,
        usage: b.usage || 'principal'
      })
    }, "Modifier"), b.etat !== 'en-fabrication' && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      title: "Bloc d\xE9fectueux, \xE9preuve d\xE9pass\xE9e\u2026 (not\xE9 dans la main courante)",
      onClick: () => retirer(b)
    }, "Hors service")), !verrouille && b.etat === 'retire' && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => agir({
        type: 'bloc-remettre',
        id: b.id
      }).catch(e => montrer(e.message, 'erreur'))
    }, "Remettre en service"), !verrouille && b.etat !== 'en-fabrication' && !occupation(b) && !fabrications.some(f => f.blocId === b.id) && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      title: "Supprimer (saisi par erreur)",
      "aria-label": `Supprimer le bloc ${b.numero}`,
      onClick: () => supprimer(b)
    }, "\u2715")));
  }))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Bloc d'air : \xAB Tester \xBB \xE0 son arriv\xE9e, puis \xAB Air \xBB \xE0 chaque regonflage au compresseur. M\xE9lange : \xAB Fabriquer \xBB (fiche SSF 090). Seul un bloc \xAB pr\xEAt \xBB pourra \xEAtre donn\xE9 \xE0 un plongeur ou mis dans une charge. Aucun calcul de d\xE9compression n'est fait."), fabrications.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Fiches de fabrication (SSF 090)"), /*#__PURE__*/React.createElement("table", {
    className: "tableau"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Fiche"), /*#__PURE__*/React.createElement("th", null, "Bloc"), /*#__PURE__*/React.createElement("th", null, "Utilisateur"), /*#__PURE__*/React.createElement("th", null, "M\xE9lange \xE0 obtenir"), /*#__PURE__*/React.createElement("th", null, "\xC9tat"), /*#__PURE__*/React.createElement("th", null))), /*#__PURE__*/React.createElement("tbody", null, fabrications.slice().reverse().map(f => /*#__PURE__*/React.createElement("tr", {
    key: f.id
  }, /*#__PURE__*/React.createElement("td", null, f.id, /*#__PURE__*/React.createElement("div", {
    className: "discret-texte"
  }, heureEtJour(f.creeLe, maintenant))), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, blocDe(f.blocId).numero)), /*#__PURE__*/React.createElement("td", null, f.utilisateur), /*#__PURE__*/React.createElement("td", null, f.cible.o2 !== '' ? `${Melange.nomMelange(f.cible.o2, f.cible.he)}${f.cible.pression ? ` à ${f.cible.pression} b` : ''}` : '—'), /*#__PURE__*/React.createElement("td", null, f.statut === 'en-cours' ? /*#__PURE__*/React.createElement(Badge, {
    type: "attente"
  }, "En cours") : f.statut === 'validee' ? /*#__PURE__*/React.createElement(Badge, {
    type: "ok"
  }, "Valid\xE9e") : /*#__PURE__*/React.createElement(Badge, {
    type: "clos"
  }, "Abandonn\xE9e")), /*#__PURE__*/React.createElement("td", {
    className: "droite"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => setFiche(f.id)
  }, f.statut === 'en-cours' && !verrouille ? 'Continuer' : 'Voir'))))))), edition && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Bloc ${edition.numero}`,
    onFermer: () => setEdition(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setEdition(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrerBloc
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "N\xB0 du bloc"
  }, /*#__PURE__*/React.createElement("input", {
    value: edition.numero,
    onChange: e => setEdition({
      ...edition,
      numero: e.target.value
    }),
    autoFocus: true
  })), /*#__PURE__*/React.createElement(ChoixProprietaire, {
    etat: etat,
    valeur: edition,
    onChange: setEdition
  }), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Volume (L)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: edition.volume,
    onChange: e => setEdition({
      ...edition,
      volume: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Pression de service (b)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: edition.pressionService,
    onChange: e => setEdition({
      ...edition,
      pressionService: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Pression actuelle (b)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: edition.pression,
    onChange: e => setEdition({
      ...edition,
      pression: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Usage"
  }, /*#__PURE__*/React.createElement(ChoixUsage, {
    label: "Usage",
    valeur: edition.usage,
    onChange: v => setEdition({
      ...edition,
      usage: v
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Remarques"
  }, /*#__PURE__*/React.createElement("input", {
    value: edition.notes,
    onChange: e => setEdition({
      ...edition,
      notes: e.target.value
    })
  })))), gonflage && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Bloc ${blocDe(gonflage.id).numero} gonflé à l'air`,
    onFermer: () => setGonflage(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setGonflage(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: gonfler
    }, "Enregistrer : bloc pr\xEAt"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Pression apr\xE8s gonflage (b)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: gonflage.pression,
    onChange: e => setGonflage({
      ...gonflage,
      pression: e.target.value
    }),
    autoFocus: true
  })), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, blocDe(gonflage.id).derniereAnalyse ? 'Bloc déjà testé : il redevient « prêt » sans nouveau test.' : 'Bloc jamais testé : il sera « à tester ».', " Une ligne Gaz est ajout\xE9e \xE0 la main courante.")), ajout && /*#__PURE__*/React.createElement(AjoutBlocs, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    onFermer: () => setAjout(false)
  }), analyse && analyse.controle === 'air' && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Test de l'air du bloc ${blocDe(analyse.id).numero}`,
    onFermer: () => setAnalyse(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setAnalyse(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrerAnalyse
    }, "Air conforme : bloc pr\xEAt"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "O2 mesur\xE9 (%)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: analyse.o2,
    onChange: e => setAnalyse({
      ...analyse,
      o2: e.target.value
    }),
    autoFocus: true
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Pression (b)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: analyse.pression,
    onChange: e => setAnalyse({
      ...analyse,
      pression: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Fait par"
  }, /*#__PURE__*/React.createElement("input", {
    value: analyse.par,
    onChange: e => setAnalyse({
      ...analyse,
      par: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Responsable gonflage"
  }, /*#__PURE__*/React.createElement("input", {
    value: analyse.responsable,
    onChange: e => setAnalyse({
      ...analyse,
      responsable: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Air attendu : O2 entre 20,5 et 21,5 %. Ce test se fait une fois, \xE0 l'arriv\xE9e du bloc ; ensuite ses regonflages au compresseur ne demandent plus de test. Le responsable gonflage est repris du test pr\xE9c\xE9dent.")), analyse && analyse.controle !== 'air' && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Analyse du bloc ${blocDe(analyse.id).numero}`,
    onFermer: () => setAnalyse(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setAnalyse(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrerAnalyse
    }, "Enregistrer : bloc pr\xEAt"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "O2 (%)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: analyse.o2,
    onChange: e => setAnalyse({
      ...analyse,
      o2: e.target.value
    }),
    autoFocus: true
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "He (%)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: analyse.he,
    onChange: e => setAnalyse({
      ...analyse,
      he: e.target.value
    }),
    placeholder: "0"
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Pression (b)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: analyse.pression,
    onChange: e => setAnalyse({
      ...analyse,
      pression: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Gestionnaire"
  }, /*#__PURE__*/React.createElement("input", {
    value: analyse.par,
    onChange: e => setAnalyse({
      ...analyse,
      par: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "V\xE9rificateur"
  }, /*#__PURE__*/React.createElement("input", {
    value: analyse.verificateur,
    onChange: e => setAnalyse({
      ...analyse,
      verificateur: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "TRSP"
  }, /*#__PURE__*/React.createElement("input", {
    value: analyse.trsp,
    onChange: e => setAnalyse({
      ...analyse,
      trsp: e.target.value
    })
  }))), analyse.o2 !== '' && /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "M\xE9lange : ", /*#__PURE__*/React.createElement("strong", null, Melange.nomMelange(String(analyse.o2).replace(',', '.'), String(analyse.he).replace(',', '.')))), blocDe(analyse.id).usage === 'o2' && analyse.o2 !== '' && Number(String(analyse.o2).replace(',', '.')) < O2_RECYCLEUR_MIN && /*#__PURE__*/React.createElement("p", {
    className: "alerte-douce",
    role: "alert"
  }, "\u26A0 Bloc \xAB O2 recycleur \xBB : ", analyse.o2, " % d'O2, moins de ", O2_RECYCLEUR_MIN, " % attendus. V\xE9rifiez l'analyse ; si vous l'enregistrez, l'avertissement est not\xE9 dans la main courante."), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Pour un bloc d\xE9j\xE0 rempli. Pour une fabrication, utilisez \xAB Fabriquer \xBB (fiche SSF 090, deux analyses).")), ficheOuverte && /*#__PURE__*/React.createElement(Fiche090, {
    key: ficheOuverte.id,
    fabrication: ficheOuverte,
    bloc: blocDe(ficheOuverte.blocId),
    agir: agir,
    montrer: montrer,
    lectureSeule: verrouille || ficheOuverte.statut !== 'en-cours',
    onFermer: () => setFiche(null)
  }));
};
// ---- Charges.jsx
// Charges plongée (fiche SSF 086) : n°, description, destination, action, heure d'entrée, heure sur objectif, sortie
const ETAPES_CHARGE = [['entree', 'Entrée'], ['objectif', 'Sur objectif'], ['sortie', 'Sortie']];
const ETAT_CHARGE = {
  preparee: ['Préparée', ''],
  entree: ['Entrée', 'attente'],
  objectif: ['Sur objectif', 'attente'],
  sortie: ['Sortie', 'ok']
};
const ACTIONS_PROPOSEES = ['Déposer', 'Récupérer', 'Relais', 'Aller-retour'];
const etapeDe = c => c.sortie ? 'sortie' : c.objectif ? 'objectif' : c.entree ? 'entree' : 'preparee';
const chargeActiveDuBloc = (etat, blocId) => (etat.charges || []).find(c => !c.sortie && c.blocIds.includes(blocId));
const Charges = ({
  etat,
  agir,
  montrer,
  verrouille
}) => {
  const maintenant = useMaintenant();
  const [edition, setEdition] = useState(null); // { id?, description, destination, action, blocIds }
  const [etape, setEtape] = useState(null); // { id, etape, libelle, heure }
  const [voirSorties, setVoirSorties] = useState(true);
  const charges = etat.charges || [];
  const blocs = etat.blocs || [];
  const bloc = id => blocs.find(b => b.id === id) || {
    numero: '?'
  };
  const destinations = [...new Set(charges.map(c => c.destination).filter(Boolean))];
  const visibles = charges.filter(c => voirSorties || !c.sortie);
  const enCours = charges.filter(c => !c.sortie).length;
  const enregistrer = () => {
    const {
      id,
      ...champs
    } = edition;
    agir(id ? {
      type: 'charge-modifier',
      id,
      champs
    } : {
      type: 'charge-ajouter',
      champs
    }).then(() => {
      montrer(id ? 'Charge modifiée' : 'Charge préparée');
      setEdition(null);
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const avancer = () => agir({
    type: 'charge-etape',
    id: etape.id,
    etape: etape.etape,
    heure: depuisChampHeure(etape.heure)
  }).then(() => setEtape(null)).catch(e => montrer(e.message, 'erreur'));
  const annulerEtape = async c => {
    const derniere = [...ETAPES_CHARGE].reverse().find(([k]) => c[k]);
    if (!(await confirmer(`Annuler l'étape « ${derniere[1]} » de la charge ${c.numero} (${heureCourte(c[derniere[0]])}) ?\nSeulement si elle a été saisie par erreur ; l'annulation est notée dans la main courante.`, {
      bouton: 'Annuler l\'étape',
      danger: true
    }))) return;
    agir({
      type: 'charge-annuler-etape',
      id: c.id
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const supprimer = async c => {
    if (!(await confirmer(`Supprimer la charge ${c.numero} ?\nSeulement si elle a été saisie par erreur.`, {
      bouton: 'Supprimer',
      danger: true
    }))) return;
    agir({
      type: 'charge-supprimer',
      id: c.id
    }).catch(e => montrer(e.message, 'erreur'));
  };

  // Blocs proposés : prêts, pas déjà dans une autre charge (et ceux déjà dans la charge modifiée)
  const proposables = edition ? blocs.filter(b => edition.id && charges.find(c => c.id === edition.id).blocIds.includes(b.id) || b.etat === 'pret' && !chargeActiveDuBloc(etat, b.id)) : [];
  const blocsFiges = edition && edition.id && !!charges.find(c => c.id === edition.id).entree;
  const basculerBloc = id => setEdition({
    ...edition,
    blocIds: edition.blocIds.includes(id) ? edition.blocIds.filter(x => x !== id) : [...edition.blocIds, id]
  });
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "barre-outils"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, enCours), " charge", enCours > 1 ? 's' : '', " en cours \xB7 ", /*#__PURE__*/React.createElement("strong", null, charges.length - enCours), " sortie", charges.length - enCours > 1 ? 's' : '', charges.some(c => c.sortie) && /*#__PURE__*/React.createElement(React.Fragment, null, " \xB7 ", /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "lien",
    onClick: () => setVoirSorties(!voirSorties)
  }, voirSorties ? 'cacher' : 'voir', " les charges sorties"))), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    onClick: () => setEdition({
      description: '',
      destination: '',
      action: '',
      blocIds: []
    })
  }, "+ Nouvelle charge")), visibles.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucune charge. Pr\xE9parez les charges \xE0 transporter (blocs, sacs de mat\xE9riel\u2026).") : /*#__PURE__*/React.createElement("table", {
    className: "tableau charges"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "N\xB0"), /*#__PURE__*/React.createElement("th", null, "Description"), /*#__PURE__*/React.createElement("th", null, "Destination"), /*#__PURE__*/React.createElement("th", null, "Action"), /*#__PURE__*/React.createElement("th", null, "Heure d'entr\xE9e"), /*#__PURE__*/React.createElement("th", null, "Heure sur objectif"), /*#__PURE__*/React.createElement("th", null, "Sortie"), /*#__PURE__*/React.createElement("th", {
    className: "non-imprime"
  }))), /*#__PURE__*/React.createElement("tbody", null, visibles.map(c => {
    const et = etapeDe(c);
    const suivante = ETAPES_CHARGE.find(([k]) => !c[k]);
    return /*#__PURE__*/React.createElement("tr", {
      key: c.id,
      className: c.sortie ? 'parti' : ''
    }, /*#__PURE__*/React.createElement("td", {
      className: "numero-charge"
    }, c.numero), /*#__PURE__*/React.createElement("td", null, c.description, c.blocIds.length > 0 && /*#__PURE__*/React.createElement("div", {
      className: "discret-texte"
    }, "\uD83E\uDDEA ", c.blocIds.map(id => {
      const b = bloc(id);
      return `${b.numero}${b.o2 != null ? ` (${Melange.nomMelange(b.o2, b.he)})` : ''}`;
    }).join(', ')), /*#__PURE__*/React.createElement("div", {
      className: "non-imprime"
    }, /*#__PURE__*/React.createElement(Badge, {
      type: ETAT_CHARGE[et][1]
    }, ETAT_CHARGE[et][0]))), /*#__PURE__*/React.createElement("td", null, c.destination), /*#__PURE__*/React.createElement("td", null, c.action), /*#__PURE__*/React.createElement("td", null, c.entree ? heureEtJour(c.entree, maintenant) : ''), /*#__PURE__*/React.createElement("td", null, c.objectif ? heureEtJour(c.objectif, maintenant) : ''), /*#__PURE__*/React.createElement("td", null, c.sortie ? heureEtJour(c.sortie, maintenant) : ''), /*#__PURE__*/React.createElement("td", {
      className: "actions-ligne non-imprime"
    }, !verrouille && /*#__PURE__*/React.createElement(React.Fragment, null, suivante && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit principal",
      onClick: () => setEtape({
        id: c.id,
        numero: c.numero,
        etape: suivante[0],
        libelle: suivante[1],
        heure: versChampHeure()
      })
    }, suivante[1]), !c.sortie && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setEdition({
        id: c.id,
        description: c.description,
        destination: c.destination,
        action: c.action,
        blocIds: c.blocIds
      })
    }, "Modifier"), c.entree && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      title: "Annuler la derni\xE8re \xE9tape (saisie par erreur)",
      onClick: () => annulerEtape(c)
    }, "\u21B6"), !c.entree && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      "aria-label": `Supprimer la charge ${c.numero}`,
      title: "Supprimer (saisie par erreur)",
      onClick: () => supprimer(c)
    }, "\u2715"))));
  }))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Chaque \xE9tape (entr\xE9e, sur objectif, sortie) est not\xE9e dans la main courante et sera transmise au PC. Seuls les blocs \xAB pr\xEAts \xBB peuvent \xEAtre mis dans une charge ; ils y restent jusqu'\xE0 sa sortie."), edition && /*#__PURE__*/React.createElement(Fenetre, {
    large: true,
    titre: edition.id ? `Charge ${charges.find(c => c.id === edition.id).numero}` : 'Nouvelle charge',
    onFermer: () => setEdition(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setEdition(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrer
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Description"
  }, /*#__PURE__*/React.createElement("input", {
    value: edition.description,
    onChange: e => setEdition({
      ...edition,
      description: e.target.value
    }),
    placeholder: "ex. : 2 blocs relais + sac de d\xE9vidoirs",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Destination"
  }, /*#__PURE__*/React.createElement("input", {
    list: "destinations-charges",
    value: edition.destination,
    onChange: e => setEdition({
      ...edition,
      destination: e.target.value
    }),
    placeholder: "ex. : siphon 1, vasque, relais S2"
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Action"
  }, /*#__PURE__*/React.createElement("input", {
    list: "actions-charges",
    value: edition.action,
    onChange: e => setEdition({
      ...edition,
      action: e.target.value
    }),
    placeholder: "ex. : d\xE9poser, r\xE9cup\xE9rer"
  }))), /*#__PURE__*/React.createElement("datalist", {
    id: "destinations-charges"
  }, destinations.map(d => /*#__PURE__*/React.createElement("option", {
    key: d,
    value: d
  }))), /*#__PURE__*/React.createElement("datalist", {
    id: "actions-charges"
  }, ACTIONS_PROPOSEES.map(a => /*#__PURE__*/React.createElement("option", {
    key: a,
    value: a
  }))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Blocs de la charge ", /*#__PURE__*/React.createElement("small", null, blocsFiges ? '(charge entrée : les blocs ne changent plus)' : '(seulement les blocs prêts et libres)')), proposables.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Aucun bloc pr\xEAt et libre. Un bloc doit \xEAtre test\xE9 ou analys\xE9 (onglet Bouteilles et gaz) avant d'aller dans une charge.") : /*#__PURE__*/React.createElement("div", {
    className: "liste-blocs-charge"
  }, proposables.map(b => /*#__PURE__*/React.createElement("label", {
    key: b.id,
    className: "case"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: edition.blocIds.includes(b.id),
    disabled: blocsFiges,
    onChange: () => basculerBloc(b.id)
  }), /*#__PURE__*/React.createElement("strong", null, b.numero), " ", Melange.nomMelange(b.o2, b.he), b.pression != null ? ` · ${b.pression} b` : '', b.volume ? ` · ${b.volume} L` : '', /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, b.proprietaire)))))), etape && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Charge ${etape.numero} : ${etape.libelle.toLowerCase()}`,
    onFermer: () => setEtape(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setEtape(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: avancer
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure",
    aide: "Maintenant par d\xE9faut ; modifiable si l'\xE9tape a eu lieu plus t\xF4t."
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: etape.heure,
    onChange: e => setEtape({
      ...etape,
      heure: e.target.value
    })
  }))));
};
// ---- Equipes.jsx
// Équipes de plongée (fiche SSF 087) : composition, matériel contrôlé, entrée, sortie estimée, sortie
const LIGNE_EQUIPE = () => ({
  blocId: null,
  kit: '',
  diluantId: null,
  o2Id: null,
  pression: '',
  melange: '',
  equipement: '',
  autonomie: '',
  tempsEstime: '',
  controle: false,
  remarque: ''
});
// Blocs d'une ligne : le bloc, ou le diluant et l'O2 d'un recycleur
const blocsDeLigne = l => [l.blocId, l.diluantId, l.o2Id].filter(Boolean);
const equipeActiveDuBloc = (etat, blocId, sauf) => (etat.equipes || []).find(q => !q.sortie && q.id !== sauf && q.membres.some(m => m.lignes.some(l => blocsDeLigne(l).includes(blocId))));
const DU_RECYCLEUR = ['diluant', 'o2'];
// Pression et mélange d'une ligne recycleur, d'après ses deux bouteilles : « 200 / 190 », « Dil. Trimix 10/50 · O2 99 % »
const gazRecycleur = (blocs, l) => {
  const d = l.diluantId && blocs.find(b => b.id === l.diluantId),
    o = l.o2Id && blocs.find(b => b.id === l.o2Id);
  if (!d && !o) return null;
  return {
    pression: [d, o].filter(Boolean).map(b => b.pression != null ? b.pression : '?').join(' / '),
    melange: [d && `Dil. ${d.o2 != null ? Melange.nomMelange(d.o2, d.he) : 'à analyser'}`, o && `O2 ${o.o2 != null ? `${o.o2} %` : 'à analyser'}`].filter(Boolean).join(' · ')
  };
};
const equipeActiveDuPlongeur = (etat, pid, sauf) => (etat.equipes || []).find(q => !q.sortie && q.id !== sauf && q.membres.some(m => m.participantId === pid));
const nombreMinutes = v => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return String(v ?? '').trim() !== '' && isFinite(n) ? n : null;
};
// Parcours siphon par siphon (S1 = premier siphon depuis le départ). Où est l'équipe :
// { ou: 'preparee' | 'finie' | 'eau' (siphon, sens 'aller'|'retour') | 'exonde' (apres : entre le S apres et le suivant) }
const positionEquipe = q => {
  if (!q || !q.entree) return {
    ou: 'preparee'
  };
  if (q.sortie) return {
    ou: 'finie'
  };
  const e = (q.etapes || []).length ? q.etapes[q.etapes.length - 1] : null;
  if (!e || e.type !== 'sort') return {
    ou: 'eau',
    siphon: e ? e.siphon : 1,
    sens: e ? e.sens : 'aller'
  };
  return {
    ou: 'exonde',
    apres: e.apres,
    depuis: e.heure,
    contactAvant: e.contactAvant,
    repere: e.repere || e.heure,
    nouvelles: e.nouvelles || null
  };
};
const dansLExonde = q => positionEquipe(q).ou === 'exonde';
const nomSiphon = (etat, n) => `S${n}${(etat && etat.siphons || {})[n] ? ` (${etat.siphons[n]})` : ''}`;
const ouEstLEquipe = (etat, pos) => pos.ou === 'eau' ? `🌊 Dans le ${nomSiphon(etat, pos.siphon)}, ${pos.sens === 'aller' ? 'à l\'aller' : 'au retour'}` : pos.ou === 'exonde' ? `⛰ Dans l'exondé ${pos.apres === 0 ? 'au départ' : `après le ${nomSiphon(etat, pos.apres)}`}` : '';
const etatEquipe = q => q.sortie ? ['Plongée finie', 'ok'] : dansLExonde(q) ? ['Dans l\'exondé', 'attente'] : q.entree ? ['En plongée', 'eau'] : ['Préparée', ''];
// Contact noté au PC (appel depuis un point phone) depuis la sortie de l'eau
const contactDepuis = (contact, iso) => !!(contact && iso && contact.heure >= iso);
// Alerte d'une équipe : retard de plongée (dans l'eau), ou sans nouvelles (dans l'exondé, heure limite du premier appel
// dépassée sans appel noté au PC depuis la sortie de l'eau). contacts : n° → { heure, point } (liaison avec le PC)
const alerteEquipe = (q, maintenant, contacts = {}) => {
  if (!q.entree || q.sortie) return null;
  const t = Math.max(Number(maintenant), Date.now());
  const pos = positionEquipe(q);
  if (pos.ou === 'exonde') {
    if (!pos.contactAvant || t <= new Date(pos.contactAvant) || contactDepuis(contacts[q.numero], pos.repere)) return null;
    return {
      type: 'nouvelles',
      depuis: t - new Date(pos.contactAvant),
      texte: pos.nouvelles ? `sans nouvelles depuis ${heureCourte(pos.repere)} (dans l'exondé après le S${pos.apres}), appel attendu avant ${heureCourte(pos.contactAvant)}` : `sans nouvelles depuis la sortie de l'eau de ${heureCourte(pos.depuis)} (après le S${pos.apres}), premier appel attendu avant ${heureCourte(pos.contactAvant)}`
    };
  }
  if (!q.heureSortieEstimee || t <= new Date(q.heureSortieEstimee)) return null;
  return {
    type: 'retard',
    depuis: t - new Date(q.heureSortieEstimee),
    texte: `en retard de ${duree(t - new Date(q.heureSortieEstimee))} (fin de plongée estimée ${heureCourte(q.heureSortieEstimee)})`
  };
};
// Schéma du parcours : Départ ═ S1 ═ ⛰ ═ S2 ═ ⛰ …, la position de l'équipe en évidence
const Parcours = ({
  etat,
  q
}) => {
  const pos = positionEquipe(q);
  const loin = Math.max(1, ...(q.etapes || []).map(e => e.type === 'sort' ? e.apres : e.siphon));
  const cases = [{
    cle: 'd',
    texte: 'Départ',
    ici: pos.ou === 'exonde' && pos.apres === 0
  }];
  for (let k = 1; k <= loin; k++) {
    cases.push({
      cle: 's' + k,
      texte: `S${k}`,
      titre: nomSiphon(etat, k),
      eau: true,
      ici: pos.ou === 'eau' && pos.siphon === k,
      sens: pos.sens
    });
    if (k < loin || (q.etapes || []).some(e => e.type === 'sort' && e.apres === k)) cases.push({
      cle: 'x' + k,
      texte: 'exondé',
      titre: `exondé après le S${k}`,
      ici: pos.ou === 'exonde' && pos.apres === k
    });
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "parcours",
    "aria-label": "Parcours de l'\xE9quipe"
  }, cases.map((c, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: c.cle
  }, i > 0 && /*#__PURE__*/React.createElement("span", {
    className: "parcours-trait"
  }, "\u2550"), /*#__PURE__*/React.createElement("span", {
    className: 'parcours-case' + (c.eau ? ' eau' : '') + (c.ici ? ' ici' : ''),
    title: c.titre
  }, c.ici && c.eau ? c.sens === 'aller' ? '🤿→ ' : '←🤿 ' : c.ici ? '🤿 ' : '', c.texte))));
};
// ---------------------------------------------------------------- mesures lues sur les ordinateurs
// Profondeur et durée de la plongée qui se termine, lues sur l'ordinateur de chaque plongeur (facultatives)
const MesuresPlongee = ({
  etat,
  q,
  mesures,
  onChange
}) => /*#__PURE__*/React.createElement("fieldset", {
  className: "mesures-plongee"
}, /*#__PURE__*/React.createElement("legend", null, "Lu sur l'ordinateur de chaque plongeur (facultatif)"), q.membres.map(m => {
  const p = etat.participants.find(x => x.id === m.participantId);
  const nom = p ? nomComplet(p.fiche) : '?';
  const v = mesures[m.participantId] || {
    profondeur: '',
    duree: ''
  };
  const changer = (k, val) => onChange({
    ...mesures,
    [m.participantId]: {
      ...v,
      [k]: val
    }
  });
  return /*#__PURE__*/React.createElement("div", {
    key: m.participantId,
    className: "ligne-mesure"
  }, /*#__PURE__*/React.createElement("span", null, nom), /*#__PURE__*/React.createElement("label", null, "Prof. max ", /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    "aria-label": `Profondeur max de ${nom}`,
    value: v.profondeur,
    onChange: e => changer('profondeur', e.target.value)
  }), " m"), /*#__PURE__*/React.createElement("label", null, "Dur\xE9e ", /*#__PURE__*/React.createElement("input", {
    inputMode: "numeric",
    "aria-label": `Durée de plongée de ${nom}`,
    value: v.duree,
    onChange: e => changer('duree', e.target.value)
  }), " min"));
}), /*#__PURE__*/React.createElement("p", {
  className: "aide"
}, "Sinon, la profondeur connue du siphon est reprise dans l'onglet \xAB Temps des plongeurs \xBB."));

// ---------------------------------------------------------------- check-liste de départ
// Points facultatifs cochés à la main (fenêtre « Points à cocher »)
const POINTS_EQUIPE = [['briefing', 'Briefing fait (objectif, consignes, conduite à tenir)'], ['communication', 'Moyens de communication prévus (téléphone, fil)'], ['consignes-pc', 'Heure limite et consignes de retour annoncées au PC'], ['porteurs', 'Porteurs prévus pour le matériel']];
const POINTS_PLONGEUR = [['equipement', 'Équipement personnel vérifié (combinaison, éclairages, ordinateur ou tables)'], ['apte', 'Apte et en forme ce jour']];
// Points vérifiés par l'application (le feu vert en dépend) et informations à regarder (sans effet sur le feu)
// Points ajoutés par l'utilisateur (etat.pointsAjoutes) : ceux « feu vert » s'ajoutent aux points vérifiés,
// cochés à la main (cle : 'A3' pour l'équipe, 'P2:A3' pour un plongeur)
const pointsAjoutes = (etat, pour, feu) => (etat.pointsAjoutes || []).filter(x => x.pour === pour && !!x.feu === feu);
const checkListe = (etat, q, maintenant) => {
  const chefs = q.membres.filter(m => m.role === 'chef').length;
  const verifs = q.verifs || {};
  const manuel = (x, cle) => ({
    texte: x.texte,
    fait: !!verifs[cle],
    cle
  });
  const equipe = [{
    texte: 'Au moins un plongeur',
    fait: q.membres.length > 0
  }, {
    texte: 'Un chef d\'équipe, et un seul',
    fait: chefs === 1
  }, {
    texte: 'Objectif renseigné',
    fait: !!(q.objectif || '').trim()
  }, ...pointsAjoutes(etat, 'equipe', true).map(x => manuel(x, x.id))];
  const infos = [];
  const plongeurs = q.membres.map(m => {
    const p = etat.participants.find(x => x.id === m.participantId);
    const nom = p ? nomComplet(p.fiche) : '?';
    const blocs = m.lignes.flatMap(blocsDeLigne).map(id => (etat.blocs || []).find(b => b.id === id)).filter(Boolean);
    const pasPrets = blocs.filter(b => b.etat !== 'pret');
    m.lignes.forEach(l => {
      const t = nombreMinutes(l.tempsEstime),
        au = nombreMinutes(l.autonomie);
      if (t != null && au != null && t > au) infos.push(`${nom} : temps estimé (${t} min) supérieur à l'autonomie (${au} min)`);
    });
    if (p && p.derniereSortie) infos.push(`${nom} : sorti de l'eau il y a ${duree(maintenant - new Date(p.derniereSortie))}`);
    return {
      id: m.participantId,
      nom,
      points: [{
        texte: 'Bouteille ou kit',
        fait: m.lignes.length > 0
      }, {
        texte: blocs.length ? `Bloc${blocs.length > 1 ? 's' : ''} analysé${blocs.length > 1 ? 's' : ''} et validé${blocs.length > 1 ? 's' : ''}${pasPrets.length ? ` (manque : ${pasPrets.map(b => b.numero).join(', ')})` : ''}` : 'Blocs analysés et validés',
        fait: m.lignes.length > 0 && pasPrets.length === 0
      }, {
        texte: 'Contrôle du matériel fait',
        fait: m.lignes.length > 0 && m.lignes.every(l => l.controle)
      }, ...pointsAjoutes(etat, 'plongeur', true).map(x => manuel(x, `${m.participantId}:${x.id}`))]
    };
  });
  const tous = [...equipe, ...plongeurs.flatMap(p => p.points)];
  const cles = [...POINTS_EQUIPE.map(([c]) => c), ...pointsAjoutes(etat, 'equipe', false).map(x => x.id), ...q.membres.flatMap(m => [...POINTS_PLONGEUR.map(([c]) => c), ...pointsAjoutes(etat, 'plongeur', false).map(x => x.id)].map(c => `${m.participantId}:${c}`))];
  const coches = cles.filter(c => verifs[c]).length;
  return {
    equipe,
    plongeurs,
    infos,
    faits: tous.filter(x => x.fait).length,
    total: tous.length,
    pret: tous.every(x => x.fait),
    coches,
    cles: cles.length
  };
};
const PointListe = ({
  point,
  onBasculer
}) => point.cle && onBasculer ? /*#__PURE__*/React.createElement("li", {
  className: 'manuel' + (point.fait ? ' fait' : '')
}, /*#__PURE__*/React.createElement("label", null, /*#__PURE__*/React.createElement("input", {
  type: "checkbox",
  checked: point.fait,
  onChange: e => onBasculer(point.cle, e.target.checked)
}), " ", point.texte)) : /*#__PURE__*/React.createElement("li", {
  className: point.fait ? 'fait' : ''
}, point.fait ? '✓' : '○', " ", point.texte);
const CheckListe = ({
  liste,
  onCocher,
  onBasculer
}) => /*#__PURE__*/React.createElement("div", {
  className: 'check-liste' + (liste.pret ? ' prete' : '')
}, /*#__PURE__*/React.createElement("div", {
  className: "feu",
  role: "status"
}, liste.pret ? '🟢 Équipe prête pour le départ' : `🟠 ${liste.total - liste.faits} point${liste.total - liste.faits > 1 ? 's' : ''} restant${liste.total - liste.faits > 1 ? 's' : ''}`, /*#__PURE__*/React.createElement("span", {
  className: "discret-texte"
}, " \xB7 ", liste.faits, " / ", liste.total), /*#__PURE__*/React.createElement("span", {
  className: "espace"
}), onCocher && /*#__PURE__*/React.createElement("button", {
  type: "button",
  className: "btn discret petit",
  onClick: onCocher
}, "\u2611 Points \xE0 cocher (facultatif)", liste.coches ? ` · ${liste.coches} / ${liste.cles}` : '')), /*#__PURE__*/React.createElement("div", {
  className: "check-colonnes"
}, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, "\xC9quipe"), /*#__PURE__*/React.createElement("ul", null, liste.equipe.map(x => /*#__PURE__*/React.createElement(PointListe, {
  key: x.cle || x.texte,
  point: x,
  onBasculer: onBasculer
})))), liste.plongeurs.map(p => /*#__PURE__*/React.createElement("div", {
  key: p.id
}, /*#__PURE__*/React.createElement("strong", null, p.nom), /*#__PURE__*/React.createElement("ul", null, p.points.map(x => /*#__PURE__*/React.createElement(PointListe, {
  key: x.cle || x.texte,
  point: x,
  onBasculer: onBasculer
})))))), liste.infos.length > 0 && /*#__PURE__*/React.createElement("p", {
  className: "discret-texte"
}, "\xC0 regarder : ", liste.infos.join(' · ')));
const ETAPE_LISIBLE = e => e.type === 'plonge' ? `${e.sens === 'aller' ? 'plonge' : 'replonge'} le S${e.siphon} (${e.sens})` : e.apres === 0 ? 'ressort au départ' : e.cote === 'apres' ? `sort après le S${e.siphon}` : `ressort avant le S${e.siphon}`;

// ---------------------------------------------------------------- fiche SSF 087 (édition)
const FicheEquipe = ({
  etat,
  equipe,
  agir,
  montrer,
  onFermer,
  verrouille,
  equipesPC = []
}) => {
  const [saisieLibre, setSaisieLibre] = useState(false);
  const [q, setQ] = useState(() => ({
    numero: '',
    objectif: '',
    tableDeco: false,
    heureSortieEstimee: null,
    informations: '',
    conclusion: '',
    membres: [],
    ...(equipe || {})
  }));
  const entree = !!(equipe && equipe.entree);
  const sortie = !!(equipe && equipe.sortie);
  const compositionFigee = verrouille || entree;
  const blocs = etat.blocs || [];
  const participant = id => etat.participants.find(p => p.id === id);
  const plongeursLibres = etat.participants.filter(p => p.role === 'plongeur' && !p.depart && !equipeActiveDuPlongeur(etat, p.id, equipe && equipe.id));
  const blocsPossibles = (pid, blocActuel) => blocs.filter(b => b.id === blocActuel || b.etat === 'pret' && !chargeActiveDuBloc(etat, b.id) && !equipeActiveDuBloc(etat, b.id, equipe && equipe.id) && !q.membres.some(m => m.lignes.some(l => blocsDeLigne(l).includes(b.id)))).sort((a, b) => (b.participantId === pid) - (a.participantId === pid));
  // bouteilles proposées sur la ligne d'un recycleur : celles notées diluant ou O2 recycleur
  const bouteillesRecycleur = (pid, usage, actuel) => blocsPossibles(pid, actuel).filter(b => b.id === actuel || b.usage === usage);
  const recycleurDe = pid => {
    const p = participant(pid);
    return p && p.fiche.materiel && p.fiche.materiel.recycleur || '';
  };
  // ligne « recycleur » : kit de la fiche, diluant et O2 choisis d'office s'il n'y en a qu'un de chaque
  const ligneRecycleur = (pid, l = LIGNE_EQUIPE()) => {
    const seul = usage => {
      const x = bouteillesRecycleur(pid, usage).filter(b => b.participantId === pid);
      return x.length === 1 ? x[0].id : null;
    };
    return {
      ...l,
      blocId: null,
      kit: l.kit || recycleurDe(pid),
      diluantId: l.diluantId || seul('diluant'),
      o2Id: l.o2Id || seul('o2')
    };
  };
  const changerMembre = (i, m) => setQ({
    ...q,
    membres: q.membres.map((x, j) => j === i ? m : x)
  });
  const changerLigne = (i, k, l) => {
    const m = q.membres[i];
    changerMembre(i, {
      ...m,
      lignes: m.lignes.map((x, j) => j === k ? l : x)
    });
  };
  const ajouterMembre = pid => {
    if (!pid) return;
    // ses blocs prêts et libres sont proposés d'office
    const a = blocsPossibles(pid).filter(b => b.participantId === pid);
    const siens = [...(a.some(b => DU_RECYCLEUR.includes(b.usage)) ? [ligneRecycleur(pid)] : []), ...a.filter(b => !DU_RECYCLEUR.includes(b.usage)).map(b => ({
      ...LIGNE_EQUIPE(),
      blocId: b.id
    }))];
    setQ({
      ...q,
      membres: [...q.membres, {
        participantId: pid,
        role: q.membres.some(m => m.role === 'chef') ? 'equipier' : 'chef',
        lignes: siens.length ? siens : [LIGNE_EQUIPE()]
      }]
    });
  };
  const choisirChef = i => setQ({
    ...q,
    membres: q.membres.map((m, j) => ({
      ...m,
      role: j === i ? 'chef' : 'equipier'
    }))
  });
  const enregistrer = () => {
    const champs = sortie ? {
      informations: q.informations,
      conclusion: q.conclusion
    } : entree ? {
      objectif: q.objectif,
      tableDeco: q.tableDeco,
      informations: q.informations,
      conclusion: q.conclusion,
      heureSortieEstimee: q.heureSortieEstimee
    } : {
      numero: q.numero,
      objectif: q.objectif,
      tableDeco: q.tableDeco,
      informations: q.informations,
      conclusion: q.conclusion,
      heureSortieEstimee: q.heureSortieEstimee,
      membres: q.membres
    };
    agir(equipe ? {
      type: 'equipe-modifier',
      id: equipe.id,
      champs
    } : {
      type: 'equipe-ajouter',
      champs
    }).then(() => {
      montrer(equipe ? 'Équipe enregistrée' : 'Équipe préparée');
      onFermer();
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const imprimer = () => {
    document.body.classList.add('imprime-fenetre');
    window.print();
    document.body.classList.remove('imprime-fenetre');
  };
  return /*#__PURE__*/React.createElement(Fenetre, {
    large: true,
    titre: `Fiche de gestion des plongeurs (SSF 087) — ${equipe ? `équipe PL ${equipe.numero}` : 'nouvelle équipe plongée'}`,
    onFermer: onFermer,
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, equipe && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: imprimer
    }, "\uD83D\uDDA8 Imprimer la fiche"), /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: onFermer
    }, verrouille ? 'Fermer' : 'Annuler'), !verrouille && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrer
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement("p", {
    className: "entete-fiche"
  }, "Cavit\xE9 : ", /*#__PURE__*/React.createElement("strong", null, etat.secours.nom), etat.secours.commune ? ` (${etat.secours.commune})` : '', " \xB7 Date : ", dateCourte(etat.secours.dateDebut), equipe && /*#__PURE__*/React.createElement(React.Fragment, null, " \xB7 D\xE9but de plong\xE9e : ", /*#__PURE__*/React.createElement("strong", null, equipe.entree ? heureCourte(equipe.entree) : '—'), " \xB7 Fin : ", /*#__PURE__*/React.createElement("strong", null, equipe.sortie ? heureCourte(equipe.sortie) : '—'))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "N\xB0 d'\xE9quipe",
    aide: equipesPC.length ? 'Choisissez l\'équipe du PC (application SSF) : Équipe 2 → PL 2.' : 'Le même que l\'équipe dans l\'application SSF (Équipe 2 → PL 2).'
  }, /*#__PURE__*/React.createElement("span", {
    className: "numero-pl"
  }, /*#__PURE__*/React.createElement("span", null, "PL"), equipesPC.length > 0 && !saisieLibre ? /*#__PURE__*/React.createElement("select", {
    "aria-label": "\xC9quipe du PC",
    value: q.numero,
    disabled: verrouille || entree,
    onChange: e => e.target.value === 'autre' ? setSaisieLibre(true) : setQ({
      ...q,
      numero: e.target.value
    }),
    autoFocus: !equipe
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "\u2014 \xE9quipe du PC \u2014"), equipesPC.filter(t => t.active || String(t.numero) === String(q.numero)).map(t => /*#__PURE__*/React.createElement("option", {
    key: t.id,
    value: String(t.numero)
  }, t.numero, " \u2014 ", t.nom, t.mission ? ` (${t.mission})` : '')), q.numero !== '' && !equipesPC.some(t => String(t.numero) === String(q.numero)) && /*#__PURE__*/React.createElement("option", {
    value: String(q.numero)
  }, q.numero, " \u2014 pas au PC"), /*#__PURE__*/React.createElement("option", {
    value: "autre"
  }, "Autre n\xB0\u2026")) : /*#__PURE__*/React.createElement("input", {
    inputMode: "numeric",
    value: q.numero,
    disabled: verrouille || entree,
    onChange: e => setQ({
      ...q,
      numero: e.target.value.replace(/\D/g, '')
    }),
    autoFocus: !equipe
  }))), /*#__PURE__*/React.createElement(Champ, {
    label: "Objectif"
  }, /*#__PURE__*/React.createElement("input", {
    value: q.objectif,
    disabled: verrouille || sortie,
    onChange: e => setQ({
      ...q,
      objectif: e.target.value
    }),
    placeholder: "ex. : \xE9quiper le S2, relais de blocs"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Fin de plong\xE9e estim\xE9e",
    aide: "Peut aussi \xEAtre donn\xE9e au d\xE9but de la plong\xE9e."
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: versChampHeure(q.heureSortieEstimee) && q.heureSortieEstimee ? versChampHeure(q.heureSortieEstimee) : '',
    disabled: verrouille || sortie,
    onChange: e => setQ({
      ...q,
      heureSortieEstimee: depuisChampHeure(e.target.value)
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Table de d\xE9compression associ\xE9e",
    groupe: true
  }, /*#__PURE__*/React.createElement("span", {
    className: "bascule"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": q.tableDeco === true,
    disabled: verrouille || sortie,
    onClick: () => setQ({
      ...q,
      tableDeco: true
    })
  }, "Oui"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": q.tableDeco === false,
    disabled: verrouille || sortie,
    onClick: () => setQ({
      ...q,
      tableDeco: false
    })
  }, "Non")))), q.membres.map((m, i) => {
    const p = participant(m.participantId);
    return /*#__PURE__*/React.createElement("fieldset", {
      key: m.participantId,
      className: "membre-equipe"
    }, /*#__PURE__*/React.createElement("legend", null, p ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("strong", null, p.fiche.nom), " ", p.fiche.prenom) : '?', " \u2014 ", m.role === 'chef' ? 'chef d\'équipe' : 'équipier'), !compositionFigee && /*#__PURE__*/React.createElement("div", {
      className: "boutons-membre"
    }, m.role !== 'chef' && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => choisirChef(i)
    }, "Nommer chef d'\xE9quipe"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      onClick: () => setQ({
        ...q,
        membres: q.membres.filter((_, j) => j !== i)
      })
    }, "Enlever de l'\xE9quipe")), /*#__PURE__*/React.createElement("table", {
      className: "tableau lignes-087"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Bouteille / kit"), /*#__PURE__*/React.createElement("th", null, "\xC9quipement sp\xE9cifique"), /*#__PURE__*/React.createElement("th", null, "Pression"), /*#__PURE__*/React.createElement("th", null, "M\xE9lange"), /*#__PURE__*/React.createElement("th", null, "Autonomie maxi (min)"), /*#__PURE__*/React.createElement("th", null, "Temps de plong\xE9e estim\xE9 (min)"), /*#__PURE__*/React.createElement("th", null, "Contr\xF4le mat\xE9riel"), !compositionFigee && /*#__PURE__*/React.createElement("th", null))), /*#__PURE__*/React.createElement("tbody", null, m.lignes.map((l, k) => {
      const b = l.blocId && blocs.find(x => x.id === l.blocId);
      const rec = !l.blocId && gazRecycleur(blocs, l);
      const auto = !!(b || rec);
      const pression = entree ? l.pression : b ? b.pression ?? '' : rec ? rec.pression : l.pression;
      const melange = entree ? l.melange : b ? Melange.nomMelange(b.o2, b.he) : rec ? rec.melange : l.melange;
      const dils = bouteillesRecycleur(m.participantId, 'diluant', l.diluantId),
        o2s = bouteillesRecycleur(m.participantId, 'o2', l.o2Id);
      const optionBloc = x => /*#__PURE__*/React.createElement("option", {
        key: x.id,
        value: x.id
      }, "Bloc ", x.numero, x.volume ? ` · ${x.volume} L` : '', x.participantId === m.participantId ? '' : ` (${x.proprietaire || '?'})`);
      const alerte = nombreMinutes(l.tempsEstime) != null && nombreMinutes(l.autonomie) != null && nombreMinutes(l.tempsEstime) > nombreMinutes(l.autonomie);
      const nom = p ? nomComplet(p.fiche) : '';
      return /*#__PURE__*/React.createElement("tr", {
        key: k
      }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("select", {
        "aria-label": `Bouteille ou kit ${k + 1} de ${nom}`,
        value: l.blocId || '',
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, e.target.value ? {
          ...l,
          blocId: e.target.value,
          diluantId: null,
          o2Id: null
        } : ligneRecycleur(m.participantId, l))
      }, blocsPossibles(m.participantId, l.blocId).filter(x => x.id === l.blocId || !DU_RECYCLEUR.includes(x.usage)).map(optionBloc), /*#__PURE__*/React.createElement("option", {
        value: ""
      }, "Autre (kit, recycleur\u2026)")), !l.blocId && /*#__PURE__*/React.createElement(ChoixListe, {
        liste: "recycleur",
        label: `Kit ${k + 1} de ${nom}`,
        value: l.kit,
        disabled: compositionFigee,
        placeholder: "ex. : recycleur JJ",
        enTete: p && p.fiche.materiel && p.fiche.materiel.recycleur ? [p.fiche.materiel.recycleur] : [],
        onChange: v => changerLigne(i, k, {
          ...l,
          kit: v
        })
      }), !l.blocId && (dils.length > 0 || o2s.length > 0 || l.diluantId || l.o2Id) && /*#__PURE__*/React.createElement("div", {
        className: "bouteilles-recycleur"
      }, /*#__PURE__*/React.createElement("label", null, "Diluant ", /*#__PURE__*/React.createElement("select", {
        "aria-label": `Diluant ${k + 1} de ${nom}`,
        value: l.diluantId || '',
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          diluantId: e.target.value || null
        })
      }, /*#__PURE__*/React.createElement("option", {
        value: ""
      }, "\u2014"), dils.map(optionBloc))), /*#__PURE__*/React.createElement("label", null, "O2 ", /*#__PURE__*/React.createElement("select", {
        "aria-label": `O2 ${k + 1} de ${nom}`,
        value: l.o2Id || '',
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          o2Id: e.target.value || null
        })
      }, /*#__PURE__*/React.createElement("option", {
        value: ""
      }, "\u2014"), o2s.map(optionBloc))))), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
        "aria-label": `Équipement ${k + 1} de ${nom}`,
        value: l.equipement,
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          equipement: e.target.value
        })
      })), /*#__PURE__*/React.createElement("td", null, auto ? /*#__PURE__*/React.createElement("span", null, pression !== '' ? `${pression} b` : '—') : /*#__PURE__*/React.createElement("input", {
        "aria-label": `Pression ${k + 1} de ${nom}`,
        value: l.pression,
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          pression: e.target.value
        }),
        className: "court"
      })), /*#__PURE__*/React.createElement("td", null, auto ? /*#__PURE__*/React.createElement("span", null, melange) : /*#__PURE__*/React.createElement("input", {
        "aria-label": `Mélange ${k + 1} de ${nom}`,
        value: l.melange,
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          melange: e.target.value
        })
      })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
        "aria-label": `Autonomie ${k + 1} de ${nom}`,
        inputMode: "numeric",
        className: "court",
        value: l.autonomie,
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          autonomie: e.target.value
        })
      })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
        "aria-label": `Temps estimé ${k + 1} de ${nom}`,
        inputMode: "numeric",
        className: 'court' + (alerte ? ' champ-alerte' : ''),
        title: alerte ? 'Temps estimé supérieur à l\'autonomie' : '',
        value: l.tempsEstime,
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          tempsEstime: e.target.value
        })
      })), /*#__PURE__*/React.createElement("td", {
        className: "controle"
      }, /*#__PURE__*/React.createElement("label", {
        className: "case"
      }, /*#__PURE__*/React.createElement("input", {
        type: "checkbox",
        "aria-label": `Contrôle ${k + 1} de ${nom}`,
        checked: l.controle,
        disabled: compositionFigee,
        onChange: e => changerLigne(i, k, {
          ...l,
          controle: e.target.checked
        })
      }), " fait"), /*#__PURE__*/React.createElement("input", {
        "aria-label": `Remarque contrôle ${k + 1} de ${nom}`,
        value: l.remarque,
        disabled: compositionFigee,
        placeholder: "remarque",
        onChange: e => changerLigne(i, k, {
          ...l,
          remarque: e.target.value
        })
      })), !compositionFigee && /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "btn discret petit",
        "aria-label": `Enlever la ligne ${k + 1} de ${nom}`,
        onClick: () => changerMembre(i, {
          ...m,
          lignes: m.lignes.filter((_, j) => j !== k)
        })
      }, "\u2715")));
    }))), !compositionFigee && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => changerMembre(i, {
        ...m,
        lignes: [...m.lignes, {
          ...LIGNE_EQUIPE(),
          blocId: (blocsPossibles(m.participantId).filter(x => !DU_RECYCLEUR.includes(x.usage))[0] || {}).id || null
        }]
      })
    }, "+ Bouteille ou kit"));
  }), !compositionFigee && /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Ajouter un plongeur \xE0 l'\xE9quipe"
  }, /*#__PURE__*/React.createElement("select", {
    value: "",
    onChange: e => ajouterMembre(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "\u2014 choisir \u2014"), plongeursLibres.filter(p => !q.membres.some(m => m.participantId === p.id)).map(p => /*#__PURE__*/React.createElement("option", {
    key: p.id,
    value: p.id
  }, nomComplet(p.fiche)))))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Informations diverses",
    large: true
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: "2",
    value: q.informations,
    disabled: verrouille,
    onChange: e => setQ({
      ...q,
      informations: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Conclusion",
    large: true
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: "2",
    value: q.conclusion,
    disabled: verrouille,
    onChange: e => setQ({
      ...q,
      conclusion: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Le d\xE9but de plong\xE9e demande un seul chef d'\xE9quipe, au moins une bouteille ou un kit par plongeur, tous les contr\xF4les faits et des blocs pr\xEAts. Aucun calcul de d\xE9compression n'est fait."));
};

// ---------------------------------------------------------------- onglet
const Equipes = ({
  etat,
  agir,
  montrer,
  verrouille,
  equipesPC = [],
  contactsPC = {}
}) => {
  const maintenant = useMaintenant(15000);
  const [fiche, setFiche] = useState(null); // { id } ou { nouvelle: true }
  const [entree, setEntree] = useState(null); // { id, heure, sortieEstimee }
  const [sortie, setSortie] = useState(null); // { id, heure, conclusion }
  const [nouvelles, setNouvelles] = useState(null); // { id, heure, texte, prochainAvant }
  const [points, setPoints] = useState(null); // id de l'équipe dont on coche les points facultatifs
  const [nouveauPoint, setNouveauPoint] = useState(null); // { texte, pour, feu, garder } : point ajouté à la check-liste
  const [sortEau, setSortEau] = useState(null); // { id, cote, titre, heure, contactAvant } : sortie de l'eau en cours de parcours
  const [plonge, setPlonge] = useState(null); // { id, sens, siphon, titre, heure, sortieEstimee, nomSiphon }
  const equipes = etat.equipes || [];
  const participant = id => etat.participants.find(p => p.id === id);
  const ordre = q => q.sortie ? 2 : q.entree ? 0 : 1;
  const triees = equipes.slice().sort((a, b) => ordre(a) - ordre(b) || b.numero - a.numero);
  const dansLEau = equipes.filter(q => q.entree && !q.sortie && !dansLExonde(q));
  const exonde = equipes.filter(dansLExonde);
  const ouvrirEntree = q => {
    const temps = Math.max(0, ...q.membres.flatMap(m => m.lignes.map(l => nombreMinutes(l.tempsEstime) || 0)));
    const prevue = q.heureSortieEstimee || (temps ? new Date(Date.now() + temps * 60000).toISOString() : null);
    setEntree({
      id: q.id,
      heure: versChampHeure(),
      sortieEstimee: prevue ? versChampHeure(prevue) : '',
      nomSiphon: (etat.siphons || {})[1] || '',
      profondeurSiphon: String((etat.profondeurs || {})[1] ?? '')
    });
  };
  const entrer = () => agir({
    type: 'equipe-entree',
    id: entree.id,
    heure: depuisChampHeure(entree.heure),
    heureSortieEstimee: depuisChampHeure(entree.sortieEstimee),
    nomSiphon: entree.nomSiphon,
    profondeurSiphon: entree.profondeurSiphon
  }).then(() => setEntree(null)).catch(e => montrer(e.message, 'erreur'));
  const sortir = () => agir({
    type: 'equipe-sortie',
    id: sortie.id,
    heure: depuisChampHeure(sortie.heure),
    conclusion: sortie.conclusion,
    mesures: sortie.mesures
  }).then(() => {
    montrer('Fin de plongée : intervalle de surface démarré');
    setSortie(null);
  }).catch(e => montrer(e.message, 'erreur'));
  const sortirEau = () => agir({
    type: 'equipe-sort',
    id: sortEau.id,
    cote: sortEau.cote,
    heure: depuisChampHeure(sortEau.heure),
    contactAvant: sortEau.contactAvant ? depuisChampHeure(sortEau.contactAvant) : null,
    mesures: sortEau.mesures
  }).then(() => {
    montrer('Sortie de l\'eau notée : l\'équipe est dans l\'exondé');
    setSortEau(null);
  }).catch(e => montrer(e.message, 'erreur'));
  const plonger = () => agir({
    type: 'equipe-plonge',
    id: plonge.id,
    sens: plonge.sens,
    heure: depuisChampHeure(plonge.heure),
    heureSortieEstimee: depuisChampHeure(plonge.sortieEstimee),
    nomSiphon: plonge.nomSiphon,
    profondeurSiphon: plonge.profondeurSiphon
  }).then(() => {
    montrer('Plongée notée');
    setPlonge(null);
  }).catch(e => montrer(e.message, 'erreur'));
  const noterNouvelles = () => agir({
    type: 'equipe-nouvelles',
    id: nouvelles.id,
    heure: depuisChampHeure(nouvelles.heure),
    texte: nouvelles.texte,
    prochainAvant: nouvelles.prochainAvant ? depuisChampHeure(nouvelles.prochainAvant) : null
  }).then(() => {
    montrer('Nouvelles notées');
    setNouvelles(null);
  }).catch(e => montrer(e.message, 'erreur'));
  const ouvrirSortEau = (q, cote, titre) => setSortEau({
    id: q.id,
    cote,
    titre,
    heure: versChampHeure(),
    contactAvant: '',
    mesures: {}
  });
  const ouvrirPlonge = (q, sens, siphon, titre) => setPlonge({
    id: q.id,
    sens,
    siphon,
    titre,
    heure: versChampHeure(),
    sortieEstimee: '',
    nomSiphon: (etat.siphons || {})[siphon] || '',
    profondeurSiphon: String((etat.profondeurs || {})[siphon] ?? '')
  });
  // Boutons du parcours selon l'endroit où est l'équipe : [libellé, action, principal]
  const boutonsParcours = q => {
    const pos = positionEquipe(q);
    const fin = ['🏁 Ressort au départ (fin de plongée)', () => setSortie({
      id: q.id,
      heure: versChampHeure(),
      conclusion: q.conclusion || '',
      mesures: {}
    })];
    if (pos.ou === 'preparee') return [[`🤿 Plonge le S1 (aller)`, () => ouvrirEntree(q), true]];
    if (pos.ou === 'eau') {
      const k = pos.siphon;
      if (pos.sens === 'aller') {
        const apres = `⛰ Sort de l'eau après le S${k}`;
        return [[apres, () => ouvrirSortEau(q, 'apres', apres), true], k === 1 ? [...fin, false] : [`↩ Ressort avant le S${k} (demi-tour)`, () => ouvrirSortEau(q, 'avant', `Ressort avant le S${k} (demi-tour)`), false]];
      }
      if (k === 1) return [[...fin, true]];
      const entre = `⛰ Ressort entre le S${k - 1} et le S${k}`;
      return [[entre, () => ouvrirSortEau(q, 'avant', entre), true]];
    }
    if (pos.ou === 'exonde') {
      const k = pos.apres;
      return [['📞 Nouvelles reçues', () => setNouvelles({
        id: q.id,
        heure: versChampHeure(),
        texte: '',
        prochainAvant: ''
      }), !!alerteEquipe(q, maintenant, contactsPC)], [`🤿 Replonge le S${k} (retour)`, () => ouvrirPlonge(q, 'retour', k, `Replonge le S${k} (retour)`), !alerteEquipe(q, maintenant, contactsPC)], [`🤿 Plonge le S${k + 1} (aller)`, () => ouvrirPlonge(q, 'aller', k + 1, `Plonge le S${k + 1} (aller)`), false]];
    }
    return [];
  };
  const annulerEtape = async q => {
    const et = q.etapes || [];
    const e = et.length > 1 ? et[et.length - 1] : null;
    const quoi = q.sortie ? `la fin de plongée de ${heureCourte(q.sortie)}` : e ? `l'étape « ${ETAPE_LISIBLE(e)} » de ${heureCourte(e.heure)}` : `le début de plongée de ${heureCourte(q.entree)}`;
    if (!(await confirmer(`Annuler ${quoi} de l'équipe PL ${q.numero} ?\nSeulement si elle a été saisie par erreur ; l'annulation est notée dans la main courante.`, {
      bouton: 'Annuler l\'étape',
      danger: true
    }))) return;
    agir({
      type: 'equipe-annuler-etape',
      id: q.id
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const supprimer = async q => {
    if (!(await confirmer(`Supprimer l'équipe PL ${q.numero} ?\nElle n'a pas commencé sa plongée ; ses blocs redeviennent libres.`, {
      bouton: 'Supprimer',
      danger: true
    }))) return;
    agir({
      type: 'equipe-supprimer',
      id: q.id
    }).catch(e => montrer(e.message, 'erreur'));
  };

  // Points à vérifier avant l'entrée (aide seulement, ne bloque pas)
  const avertissements = q => q.membres.flatMap(m => {
    const p = participant(m.participantId);
    if (!p) return [];
    const nom = nomComplet(p.fiche);
    const a = [];
    if (p.derniereSortie) a.push(`${nom} : sorti de l'eau il y a ${duree(maintenant - new Date(p.derniereSortie))}`);
    m.lignes.forEach(l => {
      const t = nombreMinutes(l.tempsEstime),
        au = nombreMinutes(l.autonomie);
      if (t != null && au != null && t > au) a.push(`${nom} : temps estimé (${t} min) supérieur à l'autonomie (${au} min)`);
    });
    return a;
  });
  const ficheOuverte = fiche && (fiche.nouvelle ? null : equipes.find(q => q.id === fiche.id));
  const qEntree = entree && equipes.find(q => q.id === entree.id);
  const qPoints = points && equipes.find(q => q.id === points);
  // Point ajouté : pour toutes les équipes de ce secours, et si demandé pour les prochains secours (liste du poste)
  const ajouterPoint = async () => {
    try {
      const {
        texte,
        pour,
        feu,
        garder
      } = nouveauPoint;
      await agir({
        type: 'point-ajouter',
        texte,
        pour,
        feu
      });
      if (garder) {
        const t = await api.pointsType();
        await api.enregistrerPointsType([...t.points, {
          texte,
          pour,
          feu
        }]);
      }
      setNouveauPoint(null);
      montrer('Point ajouté à la check-liste');
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const retirerPoint = async x => {
    if (!(await confirmer(`Retirer « ${x.texte} » de la check-liste de ce secours ?`, {
      bouton: 'Retirer',
      danger: true
    }))) return;
    try {
      await agir({
        type: 'point-retirer',
        id: x.id
      });
      const t = await api.pointsType();
      const meme = y => y.texte.toLowerCase() === x.texte.toLowerCase() && y.pour === x.pour;
      if (t.points.some(meme) && (await confirmer(`Le retirer aussi pour les prochains secours ?`, {
        bouton: 'Retirer aussi'
      }))) {
        await api.enregistrerPointsType(t.points.filter(y => !meme(y)));
      }
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const LignePoint = ({
    q,
    x,
    cle
  }) => /*#__PURE__*/React.createElement("div", {
    className: "point-ajoute"
  }, /*#__PURE__*/React.createElement("label", null, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: !!(q.verifs || {})[cle],
    onChange: e => cocher(q, cle, e.target.checked)
  }), " ", x.texte), x.feu && /*#__PURE__*/React.createElement(Badge, {
    type: "ok"
  }, "feu vert"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn discret petit",
    title: "Retirer ce point de la check-liste",
    "aria-label": `Retirer ${x.texte}`,
    onClick: () => retirerPoint(x)
  }, "\u2715"));
  const cocher = (q, cle, fait) => agir({
    type: 'equipe-verifier',
    id: q.id,
    cle,
    fait
  }).catch(e => montrer(e.message, 'erreur'));
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "barre-outils"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, dansLEau.length), " \xE9quipe", dansLEau.length > 1 ? 's' : '', " en plong\xE9e \xB7 ", exonde.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("strong", null, exonde.length), " dans l'exond\xE9 \xB7 "), /*#__PURE__*/React.createElement("strong", null, equipes.filter(q => !q.entree).length), " pr\xE9par\xE9e", equipes.filter(q => !q.entree).length > 1 ? 's' : '', " \xB7 ", /*#__PURE__*/React.createElement("strong", null, equipes.filter(q => q.sortie).length), " plong\xE9e", equipes.filter(q => q.sortie).length > 1 ? 's' : '', " finie", equipes.filter(q => q.sortie).length > 1 ? 's' : ''), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    onClick: () => setFiche({
      nouvelle: true
    })
  }, "+ Nouvelle \xE9quipe plong\xE9e")), triees.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucune \xE9quipe plong\xE9e. Composez l'\xE9quipe qui part : plongeurs, bouteilles, contr\xF4le du mat\xE9riel.") : /*#__PURE__*/React.createElement("div", {
    className: "cartes-equipes"
  }, triees.map(q => {
    const [libelle, type] = etatEquipe(q);
    const alerte = alerteEquipe(q, maintenant, contactsPC);
    const exondee = dansLExonde(q);
    const retard = !!alerte;
    const reste = q.entree && !q.sortie && !exondee && q.heureSortieEstimee ? new Date(q.heureSortieEstimee) - maintenant : null;
    const pos = positionEquipe(q);
    const contact = contactsPC[q.numero];
    return /*#__PURE__*/React.createElement("div", {
      key: q.id,
      className: 'carte-equipe' + (retard ? ' retard' : '') + (q.sortie ? ' sortie' : '')
    }, /*#__PURE__*/React.createElement("div", {
      className: "carte-haut"
    }, /*#__PURE__*/React.createElement("h3", null, "\xC9quipe PL ", q.numero), /*#__PURE__*/React.createElement("span", {
      className: "discret-texte"
    }, "\xC9quipe ", q.numero, " au PC"), /*#__PURE__*/React.createElement(Badge, {
      type: type
    }, libelle), alerte && /*#__PURE__*/React.createElement("span", {
      className: "alerte-retard",
      role: "alert"
    }, "\u26A0 ", alerte.type === 'retard' ? `En retard de ${duree(alerte.depuis)}` : 'Sans nouvelles'), /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), q.entree && /*#__PURE__*/React.createElement("span", {
      className: "horaires"
    }, "d\xE9but ", heureCourte(q.entree), !exondee && !q.sortie ? ` · fin estimée ${heureCourte(q.heureSortieEstimee)}` : '', q.sortie ? ` · fin ${heureCourte(q.sortie)}` : ''), reste != null && !retard && /*#__PURE__*/React.createElement("span", {
      className: "reste"
    }, "reste ", duree(reste))), q.entree && /*#__PURE__*/React.createElement("div", {
      className: "position-equipe"
    }, /*#__PURE__*/React.createElement(Parcours, {
      etat: etat,
      q: q
    }), !q.sortie && /*#__PURE__*/React.createElement("p", {
      className: 'ou-equipe' + (exondee ? ' exonde' : '')
    }, ouEstLEquipe(etat, pos), exondee ? ` depuis ${heureCourte(pos.depuis)}${pos.contactAvant ? ` · ${pos.nouvelles ? 'prochain' : 'premier'} appel attendu avant ${heureCourte(pos.contactAvant)}` : ''}` : ''), exondee && pos.nouvelles && /*#__PURE__*/React.createElement("p", {
      className: "contact-pc recent"
    }, "\uD83D\uDCDE Nouvelles re\xE7ues \xE0 ", heureCourte(pos.nouvelles.heure), pos.nouvelles.texte ? ` : ${pos.nouvelles.texte}` : ''), (q.etapes || []).length > 1 && /*#__PURE__*/React.createElement("p", {
      className: "discret-texte etapes-equipe"
    }, q.etapes.map(e => `${heureCourte(e.heure)} ${ETAPE_LISIBLE(e)}`).join(' · '))), q.entree && contact && (!q.sortie || contact.heure >= q.entree) && contact.heure >= q.entree && /*#__PURE__*/React.createElement("p", {
      className: 'contact-pc' + (exondee && contactDepuis(contact, pos.depuis) ? ' recent' : '')
    }, "\uD83D\uDCDE Dernier contact not\xE9 au PC : ", contact.point, " \xE0 ", heureCourte(contact.heure)), q.objectif && /*#__PURE__*/React.createElement("p", {
      className: "objectif"
    }, "\uD83C\uDFAF ", q.objectif), /*#__PURE__*/React.createElement("ul", {
      className: "membres"
    }, q.membres.map(m => {
      const p = participant(m.participantId);
      return /*#__PURE__*/React.createElement("li", {
        key: m.participantId
      }, /*#__PURE__*/React.createElement("strong", null, p ? nomComplet(p.fiche) : '?'), m.role === 'chef' && /*#__PURE__*/React.createElement(Badge, null, "chef d'\xE9quipe"), /*#__PURE__*/React.createElement("span", {
        className: "discret-texte"
      }, " \u2014 ", m.lignes.map(l => {
        const b = l.blocId && (etat.blocs || []).find(x => x.id === l.blocId);
        const rec = !b && !q.entree && gazRecycleur(etat.blocs || [], l);
        const mel = rec ? rec.melange : l.melange;
        return b ? `bloc ${b.numero} (${q.entree ? l.melange : Melange.nomMelange(b.o2, b.he)})` : `${l.kit || '?'}${mel ? ` (${mel})` : ''}`;
      }).join(', ') || 'aucun matériel', m.lignes.length > 0 && !q.entree && m.lignes.some(l => !l.controle) ? ' · contrôle à faire' : ''));
    })), !q.entree && /*#__PURE__*/React.createElement(CheckListe, {
      liste: checkListe(etat, q, maintenant),
      onCocher: verrouille ? null : () => setPoints(q.id),
      onBasculer: verrouille ? null : (cle, fait) => cocher(q, cle, fait)
    }), q.conclusion && /*#__PURE__*/React.createElement("p", {
      className: "discret-texte"
    }, "Conclusion : ", q.conclusion), /*#__PURE__*/React.createElement("div", {
      className: "boutons non-imprime"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setFiche({
        id: q.id
      })
    }, "Fiche 087"), !verrouille && boutonsParcours(q).map(([libelle, faire, principal]) => /*#__PURE__*/React.createElement("button", {
      key: libelle,
      type: "button",
      className: 'btn petit' + (principal ? ' principal' : ''),
      onClick: faire
    }, libelle)), !verrouille && q.entree && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      title: "Annuler la derni\xE8re \xE9tape (saisie par erreur)",
      onClick: () => annulerEtape(q)
    }, "\u21B6"), !verrouille && !q.entree && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      "aria-label": `Supprimer l'équipe PL ${q.numero}`,
      onClick: () => supprimer(q)
    }, "\u2715")));
  })), fiche && /*#__PURE__*/React.createElement(FicheEquipe, {
    key: fiche.id || 'nouvelle',
    etat: etat,
    equipe: ficheOuverte,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille,
    equipesPC: equipesPC,
    onFermer: () => setFiche(null)
  }), entree && qEntree && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Équipe PL ${qEntree.numero} : début de plongée, plonge le S1 (aller)`,
    onFermer: () => setEntree(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setEntree(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: entrer
    }, "Enregistrer le d\xE9but"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure de d\xE9but de plong\xE9e"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: entree.heure,
    onChange: e => setEntree({
      ...entree,
      heure: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Fin de plong\xE9e estim\xE9e"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: entree.sortieEstimee,
    onChange: e => setEntree({
      ...entree,
      sortieEstimee: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Nom du S1 (facultatif)"
  }, /*#__PURE__*/React.createElement("input", {
    value: entree.nomSiphon,
    onChange: e => setEntree({
      ...entree,
      nomSiphon: e.target.value
    }),
    placeholder: "ex. : Siphon de la Doux"
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Profondeur max du S1 (m, facultatif)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: entree.profondeurSiphon,
    onChange: e => setEntree({
      ...entree,
      profondeurSiphon: e.target.value
    }),
    placeholder: "ex. : 25"
  }))), avertissements(qEntree).length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "avertissements",
    role: "note"
  }, /*#__PURE__*/React.createElement("strong", null, "\xC0 v\xE9rifier :"), /*#__PURE__*/React.createElement("ul", null, avertissements(qEntree).map((a, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, a)))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Pass\xE9 la fin de plong\xE9e estim\xE9e, l'\xE9quipe est signal\xE9e \xAB en retard \xBB. Seule la plong\xE9e est not\xE9e ici : l'entr\xE9e en cavit\xE9 et les points phone restent not\xE9s par le PC.")), nouvelles && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Équipe PL ${equipes.find(q => q.id === nouvelles.id).numero} : nouvelles reçues`,
    onFermer: () => setNouvelles(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setNouvelles(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: noterNouvelles
    }, "Enregistrer les nouvelles"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure des nouvelles"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: nouvelles.heure,
    onChange: e => setNouvelles({
      ...nouvelles,
      heure: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Prochain appel attendu avant (facultatif)"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: nouvelles.prochainAvant,
    onChange: e => setNouvelles({
      ...nouvelles,
      prochainAvant: e.target.value
    })
  }))), /*#__PURE__*/React.createElement(Champ, {
    label: "Nouvelles (facultatif)"
  }, /*#__PURE__*/React.createElement("input", {
    value: nouvelles.texte,
    onChange: e => setNouvelles({
      ...nouvelles,
      texte: e.target.value
    }),
    placeholder: "ex. : appel du point phone C, tout va bien, poursuit vers le S2"
  })), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "L'alerte \xAB sans nouvelles \xBB s'\xE9teint. Si vous fixez un prochain appel, elle reprendra s'il n'arrive pas \xE0 temps. Avec la liaison, un appel de l'\xE9quipe not\xE9 au PC depuis un point phone fait le m\xEAme effet tout seul.")), qPoints && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Équipe PL ${qPoints.numero} : points à cocher`,
    onFermer: () => {
      setPoints(null);
      setNouveauPoint(null);
    },
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: () => {
        setPoints(null);
        setNouveauPoint(null);
      }
    }, "Termin\xE9"))
  }, /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "\xC0 utiliser si vous le souhaitez : ces points ne changent pas le feu vert, sauf ceux ajout\xE9s avec \xAB compte pour le feu vert \xBB."), /*#__PURE__*/React.createElement("fieldset", {
    className: "points-cocher"
  }, /*#__PURE__*/React.createElement("legend", null, "\xC9quipe"), POINTS_EQUIPE.map(([cle, texte]) => /*#__PURE__*/React.createElement("label", {
    key: cle
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: !!(qPoints.verifs || {})[cle],
    onChange: e => cocher(qPoints, cle, e.target.checked)
  }), " ", texte)), (etat.pointsAjoutes || []).filter(x => x.pour === 'equipe').map(x => /*#__PURE__*/React.createElement(LignePoint, {
    key: x.id,
    q: qPoints,
    x: x,
    cle: x.id
  }))), qPoints.membres.map(m => {
    const p = participant(m.participantId);
    return /*#__PURE__*/React.createElement("fieldset", {
      key: m.participantId,
      className: "points-cocher"
    }, /*#__PURE__*/React.createElement("legend", null, p ? nomComplet(p.fiche) : '?'), POINTS_PLONGEUR.map(([c, texte]) => {
      const cle = `${m.participantId}:${c}`;
      return /*#__PURE__*/React.createElement("label", {
        key: cle
      }, /*#__PURE__*/React.createElement("input", {
        type: "checkbox",
        checked: !!(qPoints.verifs || {})[cle],
        onChange: e => cocher(qPoints, cle, e.target.checked)
      }), " ", texte);
    }), (etat.pointsAjoutes || []).filter(x => x.pour === 'plongeur').map(x => /*#__PURE__*/React.createElement(LignePoint, {
      key: x.id,
      q: qPoints,
      x: x,
      cle: `${m.participantId}:${x.id}`
    })));
  }), nouveauPoint ? /*#__PURE__*/React.createElement("fieldset", {
    className: "points-cocher ajout-point"
  }, /*#__PURE__*/React.createElement("legend", null, "Nouveau point"), /*#__PURE__*/React.createElement(Champ, {
    label: "Point \xE0 v\xE9rifier"
  }, /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: nouveauPoint.texte,
    onChange: e => setNouveauPoint({
      ...nouveauPoint,
      texte: e.target.value
    }),
    placeholder: "ex. : Fil d'Ariane v\xE9rifi\xE9 jusqu'au S2"
  })), /*#__PURE__*/React.createElement("div", {
    className: "bascule",
    role: "group",
    "aria-label": "Pour qui"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": nouveauPoint.pour === 'equipe',
    onClick: () => setNouveauPoint({
      ...nouveauPoint,
      pour: 'equipe'
    })
  }, "Pour l'\xE9quipe"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": nouveauPoint.pour === 'plongeur',
    onClick: () => setNouveauPoint({
      ...nouveauPoint,
      pour: 'plongeur'
    })
  }, "Pour chaque plongeur")), /*#__PURE__*/React.createElement("label", null, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: nouveauPoint.feu,
    onChange: e => setNouveauPoint({
      ...nouveauPoint,
      feu: e.target.checked
    })
  }), " Compte pour le feu vert \xAB \xE9quipe pr\xEAte \xBB"), /*#__PURE__*/React.createElement("label", null, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: nouveauPoint.garder,
    onChange: e => setNouveauPoint({
      ...nouveauPoint,
      garder: e.target.checked
    })
  }), " Le garder aussi pour les prochains secours"), /*#__PURE__*/React.createElement("div", {
    className: "boutons"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: () => setNouveauPoint(null)
  }, "Annuler"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    disabled: !nouveauPoint.texte.trim(),
    onClick: ajouterPoint
  }, "Ajouter le point"))) : /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: () => setNouveauPoint({
      texte: '',
      pour: 'equipe',
      feu: false,
      garder: true
    })
  }, "+ Ajouter un point \xE0 la check-liste")), sortEau && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Équipe PL ${equipes.find(q => q.id === sortEau.id).numero} : ${sortEau.titre.replace(/^⛰ /, '').replace(/^S/, 's')}`,
    onFermer: () => setSortEau(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setSortEau(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: sortirEau
    }, "Enregistrer la sortie de l'eau"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure de sortie de l'eau"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: sortEau.heure,
    onChange: e => setSortEau({
      ...sortEau,
      heure: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Premier appel attendu avant (facultatif)"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: sortEau.contactAvant,
    onChange: e => setSortEau({
      ...sortEau,
      contactAvant: e.target.value
    })
  }))), /*#__PURE__*/React.createElement(MesuresPlongee, {
    etat: etat,
    q: equipes.find(q => q.id === sortEau.id),
    mesures: sortEau.mesures,
    onChange: mesures => setSortEau({
      ...sortEau,
      mesures
    })
  }), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "L'\xE9quipe est dans l'exond\xE9 : l'alerte de retard de plong\xE9e s'arr\xEAte et l'intervalle de surface des plongeurs d\xE9marre. Pour l'heure du premier appel, laissez le temps d'installer la communication : pass\xE9 cette heure sans appel de l'\xE9quipe not\xE9 au PC depuis un point phone, elle est signal\xE9e \xAB sans nouvelles \xBB.")), plonge && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Équipe PL ${equipes.find(q => q.id === plonge.id).numero} : ${plonge.titre.toLowerCase()}`,
    onFermer: () => setPlonge(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setPlonge(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: plonger
    }, "Enregistrer la plong\xE9e"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure de d\xE9but de la plong\xE9e"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: plonge.heure,
    onChange: e => setPlonge({
      ...plonge,
      heure: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Fin de plong\xE9e estim\xE9e"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: plonge.sortieEstimee,
    onChange: e => setPlonge({
      ...plonge,
      sortieEstimee: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: `Nom du S${plonge.siphon} (facultatif)`
  }, /*#__PURE__*/React.createElement("input", {
    value: plonge.nomSiphon,
    onChange: e => setPlonge({
      ...plonge,
      nomSiphon: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: `Profondeur max du S${plonge.siphon} (m, facultatif)`
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: plonge.profondeurSiphon,
    onChange: e => setPlonge({
      ...plonge,
      profondeurSiphon: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Pass\xE9 la fin de plong\xE9e estim\xE9e, l'\xE9quipe est signal\xE9e \xAB en retard \xBB.")), sortie && /*#__PURE__*/React.createElement(Fenetre, {
    titre: `Équipe PL ${equipes.find(q => q.id === sortie.id).numero} : ressort au départ, fin de plongée`,
    onFermer: () => setSortie(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setSortie(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: sortir
    }, "Enregistrer la fin"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Heure de fin de plong\xE9e (sortie de l'eau)"
  }, /*#__PURE__*/React.createElement("input", {
    type: "datetime-local",
    value: sortie.heure,
    onChange: e => setSortie({
      ...sortie,
      heure: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Conclusion"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: "2",
    value: sortie.conclusion,
    onChange: e => setSortie({
      ...sortie,
      conclusion: e.target.value
    }),
    placeholder: "ex. : objectif atteint, S2 \xE9quip\xE9"
  })), /*#__PURE__*/React.createElement(MesuresPlongee, {
    etat: etat,
    q: equipes.find(q => q.id === sortie.id),
    mesures: sortie.mesures,
    onChange: mesures => setSortie({
      ...sortie,
      mesures
    })
  }), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "L'intervalle de surface de chaque plongeur de l'\xE9quipe d\xE9marre \xE0 cette heure.")));
};
// ---- Temps.jsx
// Temps des plongeurs : pour chaque plongeur, ses plongées (siphon, sens, durée, profondeur), son temps dans
// l'exondé entre deux plongées et à la surface, d'après les étapes des équipes. Frise de la journée, détail
// par plongeur (profondeur et durée lues sur l'ordinateur, note sur l'exondé) et siphons de la cavité
// (nom, profondeur maximale connue). Aucun calcul de décompression.

// Profondeur affichée : « 25 m »
const metres = m => m == null ? '' : `${String(m).replace('.', ',')} m`;
const minutesEntre = (debut, fin, maintenant) => Math.max(0, ((fin ? new Date(fin) : maintenant) - new Date(debut)) / 60000);
const enDuree = min => duree(min * 60000);

// Plongées et passages dans l'exondé d'un plongeur, dans l'ordre
const journeePlongeur = (etat, pid) => {
  const segments = [];
  (etat.equipes || []).filter(q => q.entree && q.membres.some(m => m.participantId === pid)).forEach(q => {
    const etapes = q.etapes || [];
    etapes.forEach((e, i) => {
      const fin = etapes[i + 1] ? etapes[i + 1].heure : q.sortie || null;
      if (e.type === 'plonge') {
        const lu = (e.mesures || {})[pid] || null;
        const duSiphon = (etat.profondeurs || {})[e.siphon];
        segments.push({
          type: 'eau',
          q,
          index: i,
          siphon: e.siphon,
          sens: e.sens,
          debut: e.heure,
          fin,
          profondeur: lu && lu.profondeur != null ? lu.profondeur : duSiphon ?? null,
          profondeurLue: !!(lu && lu.profondeur != null),
          dureeLue: lu && lu.duree != null ? lu.duree : null
        });
      } else if (e.type === 'sort' && e.apres > 0) {
        segments.push({
          type: 'exonde',
          q,
          index: i,
          apres: e.apres,
          debut: e.heure,
          fin,
          note: e.note || ''
        });
      }
    });
  });
  return segments.sort((a, b) => a.debut.localeCompare(b.debut));
};

// Totaux d'un plongeur
const bilanPlongeur = (etat, p, maintenant) => {
  const segments = journeePlongeur(etat, p.id);
  const eau = segments.filter(s => s.type === 'eau');
  const exonde = segments.filter(s => s.type === 'exonde');
  const dureeEau = s => s.dureeLue != null ? s.dureeLue : minutesEntre(s.debut, s.fin, maintenant);
  const q = (etat.equipes || []).find(x => x.entree && !x.sortie && x.membres.some(m => m.participantId === p.id));
  const pos = q ? positionEquipe(q) : null;
  return {
    segments,
    plongees: eau.length,
    tempsEau: eau.reduce((t, s) => t + dureeEau(s), 0),
    tempsExonde: exonde.reduce((t, s) => t + minutesEntre(s.debut, s.fin, maintenant), 0),
    profondeurMax: eau.reduce((m, s) => s.profondeur != null && (m == null || s.profondeur > m) ? s.profondeur : m, null),
    ou: pos ? pos.ou === 'eau' ? `🌊 dans le ${nomSiphon(etat, pos.siphon)}, ${pos.sens === 'aller' ? 'aller' : 'retour'}` : `⛰ exondé après le S${pos.apres}` : eau.length ? '✓ au départ' : 'pas encore plongé',
    dansLEau: !!(pos && pos.ou === 'eau'),
    equipe: q,
    dureeEau
  };
};

// Frise : une barre par plongeur, de la première plongée du secours à maintenant
const Frise = ({
  segments,
  debut,
  fin,
  maintenant,
  heures = [],
  etiquettes = false
}) => {
  const total = Math.max(1, fin - debut);
  const x = iso => Math.min(100, Math.max(0, ((iso ? new Date(iso) : maintenant) - debut) / total * 100));
  return /*#__PURE__*/React.createElement("div", {
    className: 'frise' + (etiquettes ? ' avec-heures' : ''),
    "aria-hidden": "true"
  }, heures.map(h => /*#__PURE__*/React.createElement("span", {
    key: +h,
    className: "frise-heure",
    style: {
      left: `${x(h.toISOString())}%`
    }
  }, etiquettes ? heureCourte(h.toISOString()) : '')), segments.map((s, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    className: 'frise-bloc ' + s.type + (s.fin ? '' : ' en-cours'),
    style: {
      left: `${x(s.debut)}%`,
      width: `${Math.max(0.6, x(s.fin) - x(s.debut))}%`
    },
    title: `${heureCourte(s.debut)} – ${s.fin ? heureCourte(s.fin) : 'en cours'} · ${s.type === 'eau' ? `S${s.siphon} ${s.sens}${s.profondeur != null ? `, ${metres(s.profondeur)}` : ''}` : `exondé après le S${s.apres}`}`
  }, s.type === 'eau' ? `S${s.siphon}${s.profondeur != null ? ` · ${metres(s.profondeur)}` : ''}` : '')));
};
const Temps = ({
  etat,
  agir,
  montrer,
  verrouille
}) => {
  const maintenant = useMaintenant(15000);
  const [ouverts, setOuverts] = useState({}); // participantId → détail affiché
  const [edition, setEdition] = useState(null); // { type: 'mesure' | 'note' | 'siphon', … }
  const plongeurs = etat.participants.filter(p => p.role === 'plongeur');
  const bilans = plongeurs.map(p => [p, bilanPlongeur(etat, p, maintenant)]);
  const tous = bilans.flatMap(([, b]) => b.segments);
  const debut = tous.length ? new Date(tous.map(s => s.debut).sort()[0]) : null;
  const debutFrise = debut ? new Date(Math.floor(debut / 1800000) * 1800000) : null; // à la demi-heure
  const finFrise = debut ? new Date(Math.max(maintenant, ...tous.filter(s => s.fin).map(s => new Date(s.fin)))) : null;
  const heures = [];
  if (debutFrise) for (let h = new Date(Math.ceil(debutFrise / 3600000) * 3600000); h <= finFrise; h = new Date(+h + 3600000)) heures.push(h);

  // Siphons de la cavité : ceux plongés, nommés ou de profondeur connue
  const numeros = [...new Set([...(etat.equipes || []).flatMap(q => (q.etapes || []).map(e => e.siphon)).filter(Boolean), ...Object.keys(etat.siphons || {}).map(Number), ...Object.keys(etat.profondeurs || {}).map(Number)])].sort((a, b) => a - b);
  const enregistrer = async () => {
    try {
      const e = edition;
      if (e.type === 'mesure') await agir({
        type: 'equipe-mesures',
        id: e.q.id,
        index: e.index,
        mesures: {
          [e.pid]: {
            profondeur: e.profondeur,
            duree: e.duree
          }
        }
      });
      if (e.type === 'note') await agir({
        type: 'equipe-note-exonde',
        id: e.q.id,
        index: e.index,
        note: e.note
      });
      if (e.type === 'siphon') await agir({
        type: 'siphon-modifier',
        numero: e.numero,
        nom: e.nom,
        profondeur: e.profondeur
      });
      setEdition(null);
    } catch (err) {
      montrer(err.message, 'erreur');
    }
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "temps-plongeurs"
  }, /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Pour chaque plongeur : ses plong\xE9es, le temps pass\xE9 dans l'eau et dans l'exond\xE9 entre deux plong\xE9es, et la profondeur (lue sur son ordinateur, sinon celle du siphon). Aucun calcul de d\xE9compression n'est fait."), plongeurs.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucun plongeur inscrit sur ce secours."), plongeurs.length > 0 && /*#__PURE__*/React.createElement("table", {
    className: "tableau temps"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Plongeur"), /*#__PURE__*/React.createElement("th", null, "O\xF9 il est"), /*#__PURE__*/React.createElement("th", {
    className: "droite"
  }, "Plong\xE9es"), /*#__PURE__*/React.createElement("th", {
    className: "droite"
  }, "Dans l'eau"), /*#__PURE__*/React.createElement("th", {
    className: "droite"
  }, "Dans l'exond\xE9"), /*#__PURE__*/React.createElement("th", {
    className: "droite"
  }, "Prof. max"), /*#__PURE__*/React.createElement("th", null, "Derni\xE8re sortie"), /*#__PURE__*/React.createElement("th", {
    className: "non-imprime"
  }))), /*#__PURE__*/React.createElement("tbody", null, bilans.map(([p, b]) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: p.id
  }, /*#__PURE__*/React.createElement("tr", {
    className: b.dansLEau ? 'dans-l-eau' : ''
  }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, (p.fiche.nom || '').toUpperCase()), " ", p.fiche.prenom, b.equipe && /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, " \xB7 PL ", b.equipe.numero)), /*#__PURE__*/React.createElement("td", null, b.ou), /*#__PURE__*/React.createElement("td", {
    className: "droite"
  }, b.plongees), /*#__PURE__*/React.createElement("td", {
    className: "droite"
  }, b.plongees ? enDuree(b.tempsEau) : '—'), /*#__PURE__*/React.createElement("td", {
    className: "droite"
  }, b.tempsExonde ? enDuree(b.tempsExonde) : '—'), /*#__PURE__*/React.createElement("td", {
    className: "droite"
  }, metres(b.profondeurMax) || '—'), /*#__PURE__*/React.createElement("td", null, p.derniereSortie ? /*#__PURE__*/React.createElement(React.Fragment, null, heureCourte(p.derniereSortie), !b.dansLEau && /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, " \xB7 depuis ", duree(maintenant - new Date(p.derniereSortie)))) : '—'), /*#__PURE__*/React.createElement("td", {
    className: "droite non-imprime"
  }, b.segments.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    "aria-expanded": !!ouverts[p.id],
    onClick: () => setOuverts({
      ...ouverts,
      [p.id]: !ouverts[p.id]
    })
  }, ouverts[p.id] ? 'Masquer' : 'Détail'))), debut && b.segments.length > 0 && /*#__PURE__*/React.createElement("tr", {
    className: "ligne-frise"
  }, /*#__PURE__*/React.createElement("td", {
    colSpan: "8"
  }, /*#__PURE__*/React.createElement(Frise, {
    segments: b.segments,
    debut: debutFrise,
    fin: finFrise,
    maintenant: maintenant,
    heures: heures,
    etiquettes: true
  }))), ouverts[p.id] && /*#__PURE__*/React.createElement("tr", {
    className: "ligne-detail"
  }, /*#__PURE__*/React.createElement("td", {
    colSpan: "8"
  }, /*#__PURE__*/React.createElement("table", {
    className: "detail-temps"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "De"), /*#__PURE__*/React.createElement("th", null, "\xC0"), /*#__PURE__*/React.createElement("th", null, "Dur\xE9e"), /*#__PURE__*/React.createElement("th", null, "O\xF9"), /*#__PURE__*/React.createElement("th", null, "Profondeur"), /*#__PURE__*/React.createElement("th", null, "\xC9quipe"), /*#__PURE__*/React.createElement("th", null))), /*#__PURE__*/React.createElement("tbody", null, b.segments.map((s, i) => /*#__PURE__*/React.createElement("tr", {
    key: i,
    className: s.type
  }, /*#__PURE__*/React.createElement("td", null, heureCourte(s.debut)), /*#__PURE__*/React.createElement("td", null, s.fin ? heureCourte(s.fin) : 'en cours'), /*#__PURE__*/React.createElement("td", null, s.type === 'eau' && s.dureeLue != null ? `${s.dureeLue} min (lue)` : enDuree(minutesEntre(s.debut, s.fin, maintenant))), /*#__PURE__*/React.createElement("td", null, s.type === 'eau' ? `🌊 ${nomSiphon(etat, s.siphon)}, ${s.sens}` : /*#__PURE__*/React.createElement(React.Fragment, null, "\u26F0 exond\xE9 apr\xE8s le S", s.apres, s.note && /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, " \xB7 ", s.note))), /*#__PURE__*/React.createElement("td", null, s.type === 'eau' ? s.profondeur != null ? `${metres(s.profondeur)} ${s.profondeurLue ? '(lue)' : '(siphon)'}` : '—' : ''), /*#__PURE__*/React.createElement("td", null, "PL ", s.q.numero), /*#__PURE__*/React.createElement("td", {
    className: "droite non-imprime"
  }, !verrouille && (s.type === 'eau' ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => {
      const lu = (s.q.etapes[s.index].mesures || {})[p.id] || {};
      setEdition({
        type: 'mesure',
        q: s.q,
        index: s.index,
        pid: p.id,
        nom: nomComplet(p.fiche),
        siphon: s.siphon,
        profondeur: String(lu.profondeur ?? ''),
        duree: String(lu.duree ?? '')
      });
    }
  }, "Profondeur lue") : /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => setEdition({
      type: 'note',
      q: s.q,
      index: s.index,
      apres: s.apres,
      note: s.note
    })
  }, "Note"))))))))))))), debut && /*#__PURE__*/React.createElement("div", {
    className: "frise-legende"
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
    className: "pastille eau"
  }), " dans l'eau"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
    className: "pastille exonde"
  }), " dans l'exond\xE9"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
    className: "pastille surface"
  }), " \xE0 la surface"), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, "de ", heureCourte(debutFrise.toISOString()), " \xE0 ", heureCourte(finFrise.toISOString()))), /*#__PURE__*/React.createElement("h2", null, "Siphons de la cavit\xE9"), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "La profondeur maximale connue de chaque siphon est reprise pour chaque passage, sauf si la profondeur lue sur l'ordinateur du plongeur est not\xE9e."), /*#__PURE__*/React.createElement("table", {
    className: "tableau siphons"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Siphon"), /*#__PURE__*/React.createElement("th", null, "Nom"), /*#__PURE__*/React.createElement("th", null, "Profondeur max"), /*#__PURE__*/React.createElement("th", {
    className: "non-imprime"
  }))), /*#__PURE__*/React.createElement("tbody", null, numeros.map(n => /*#__PURE__*/React.createElement("tr", {
    key: n
  }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "S", n)), /*#__PURE__*/React.createElement("td", null, (etat.siphons || {})[n] || /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, "\u2014")), /*#__PURE__*/React.createElement("td", null, metres((etat.profondeurs || {})[n]) || /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, "non renseign\xE9e")), /*#__PURE__*/React.createElement("td", {
    className: "droite non-imprime"
  }, !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => setEdition({
      type: 'siphon',
      numero: n,
      nom: (etat.siphons || {})[n] || '',
      profondeur: String((etat.profondeurs || {})[n] ?? '')
    })
  }, "Modifier")))), numeros.length === 0 && /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    colSpan: "4",
    className: "discret-texte"
  }, "Aucun siphon encore plong\xE9 ni renseign\xE9.")))), !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn non-imprime",
    onClick: () => {
      const n = (numeros[numeros.length - 1] || 0) + 1;
      setEdition({
        type: 'siphon',
        numero: n,
        nom: '',
        profondeur: ''
      });
    }
  }, "+ Renseigner le S", (numeros[numeros.length - 1] || 0) + 1), edition && /*#__PURE__*/React.createElement(Fenetre, {
    titre: edition.type === 'mesure' ? `${edition.nom} : plongée du S${edition.siphon}` : edition.type === 'note' ? `Équipe PL ${edition.q.numero} : exondé après le S${edition.apres}` : `Siphon S${edition.numero}`,
    onFermer: () => setEdition(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setEdition(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrer
    }, "Enregistrer"))
  }, edition.type === 'mesure' && /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Profondeur max lue (m)"
  }, /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    inputMode: "decimal",
    value: edition.profondeur,
    onChange: e => setEdition({
      ...edition,
      profondeur: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Dur\xE9e lue (min)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "numeric",
    value: edition.duree,
    onChange: e => setEdition({
      ...edition,
      duree: e.target.value
    })
  }))), edition.type === 'mesure' && /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Lues sur l'ordinateur du plongeur. Laissez vide pour reprendre la profondeur connue du siphon et la dur\xE9e entre les \xE9tapes."), edition.type === 'note' && /*#__PURE__*/React.createElement(Champ, {
    label: "Ce que fait l'\xE9quipe dans l'exond\xE9 (facultatif)"
  }, /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: edition.note,
    onChange: e => setEdition({
      ...edition,
      note: e.target.value
    }),
    placeholder: "ex. : \xE9quipement du S2, attente du relais"
  })), edition.type === 'siphon' && /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Nom (facultatif)"
  }, /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: edition.nom,
    onChange: e => setEdition({
      ...edition,
      nom: e.target.value
    }),
    placeholder: "ex. : Siphon de la Doux"
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Profondeur max connue (m)"
  }, /*#__PURE__*/React.createElement("input", {
    inputMode: "decimal",
    value: edition.profondeur,
    onChange: e => setEdition({
      ...edition,
      profondeur: e.target.value
    }),
    placeholder: "ex. : 25"
  })))));
};
// ---- Materiel.jsx
// Matériel commun (fiche SSF 088) : ✔, matériel, quantité, au PC (o/n), sur site (o/n), commentaire.
// La liste type (la malle plongée) est gardée sur ce poste et reprise d'un secours à l'autre.

// Choix o / n de l'imprimé : un second clic sur le même choix l'efface
const OuiNon = ({
  valeur,
  onChange,
  disabled,
  nom
}) => /*#__PURE__*/React.createElement("span", {
  className: "oui-non",
  role: "group",
  "aria-label": nom
}, ['o', 'n'].map(v => /*#__PURE__*/React.createElement("button", {
  key: v,
  type: "button",
  className: 'btn petit' + (valeur === v ? ' actif' : ''),
  "aria-pressed": valeur === v,
  disabled: disabled,
  onClick: () => onChange(valeur === v ? '' : v)
}, v)));

// Une ligne de la fiche, modifiable sur place (enregistrée en quittant la case)
const LigneMateriel = ({
  m,
  agir,
  montrer,
  verrouille
}) => {
  const [t, setT] = useState(m);
  // Nouvelle version de la ligne reçue du serveur : une case en cours de frappe (différente de la
  // version précédente) garde ce qui est tapé
  const precedent = useRef(m);
  useEffect(() => {
    const avant = precedent.current;
    precedent.current = m;
    setT(x => Object.fromEntries(Object.keys(m).map(k => [k, ['materiel', 'quantite', 'commentaire'].includes(k) && x[k] !== avant[k] ? x[k] : m[k]])));
  }, [m]);
  const changer = champs => agir({
    type: 'materiel-modifier',
    id: m.id,
    champs
  }).catch(e => {
    montrer(e.message, 'erreur');
    setT(m);
  });
  const quitter = k => {
    if (t[k] !== m[k]) changer({
      [k]: t[k]
    });
  };
  const supprimer = async () => {
    if (!(await confirmer(`Enlever « ${m.materiel} » de la fiche matériel ?`, {
      bouton: 'Enlever',
      danger: true
    }))) return;
    agir({
      type: 'materiel-supprimer',
      id: m.id
    }).catch(e => montrer(e.message, 'erreur'));
  };
  return /*#__PURE__*/React.createElement("tr", {
    className: m.verifie ? 'verifie' : ''
  }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: !!t.verifie,
    disabled: verrouille,
    "aria-label": `${m.materiel} vérifié`,
    onChange: e => {
      setT({
        ...t,
        verifie: e.target.checked
      });
      changer({
        verifie: e.target.checked
      });
    }
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    value: t.materiel,
    disabled: verrouille,
    "aria-label": "Mat\xE9riel",
    onChange: e => setT({
      ...t,
      materiel: e.target.value
    }),
    onBlur: () => quitter('materiel')
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    className: "court",
    value: t.quantite,
    disabled: verrouille,
    "aria-label": `Quantité de ${m.materiel}`,
    onChange: e => setT({
      ...t,
      quantite: e.target.value
    }),
    onBlur: () => quitter('quantite')
  })), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(OuiNon, {
    nom: `${m.materiel} au PC`,
    valeur: m.auPC,
    disabled: verrouille,
    onChange: v => changer({
      auPC: v
    })
  }), /*#__PURE__*/React.createElement("span", {
    className: "imprime-seulement"
  }, m.auPC)), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(OuiNon, {
    nom: `${m.materiel} sur site`,
    valeur: m.surSite,
    disabled: verrouille,
    onChange: v => changer({
      surSite: v
    })
  }), /*#__PURE__*/React.createElement("span", {
    className: "imprime-seulement"
  }, m.surSite)), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
    value: t.commentaire,
    disabled: verrouille,
    "aria-label": `Commentaire sur ${m.materiel}`,
    onChange: e => setT({
      ...t,
      commentaire: e.target.value
    }),
    onBlur: () => quitter('commentaire')
  })), /*#__PURE__*/React.createElement("td", {
    className: "non-imprime"
  }, !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn discret petit",
    "aria-label": `Enlever ${m.materiel}`,
    onClick: supprimer
  }, "\u2715")));
};
const Materiel = ({
  etat,
  agir,
  montrer,
  verrouille
}) => {
  const materiel = etat.materiel || [];
  const [type, setType] = useState(null);
  const [nouveau, setNouveau] = useState({
    materiel: '',
    quantite: '',
    commentaire: ''
  });
  const champNouveau = useRef(null);
  const champQuantite = useRef(null);
  useEffect(() => {
    api.materielType().then(setType).catch(() => {});
  }, []);
  const ajouter = e => {
    e.preventDefault();
    if (!nouveau.materiel.trim()) return;
    // Case vidée tout de suite : on peut taper le matériel suivant sans attendre ; rendue si refus
    const saisi = nouveau;
    setNouveau({
      materiel: '',
      quantite: '',
      commentaire: ''
    });
    if (champNouveau.current) champNouveau.current.focus();
    agir({
      type: 'materiel-ajouter',
      lignes: [saisi]
    }).catch(er => {
      montrer(er.message, 'erreur');
      setNouveau(n => n.materiel || n.quantite || n.commentaire ? n : saisi);
    });
  };
  const reprendreType = () => {
    const avant = materiel.length;
    agir({
      type: 'materiel-ajouter',
      lignes: type.articles
    }).then(r => montrer(`${r.materiel.length - avant} matériel${r.materiel.length - avant > 1 ? 's' : ''} repris de la liste type`)).catch(er => montrer(er.message === 'Ce matériel est déjà dans la liste.' ? 'Toute la liste type est déjà sur la fiche.' : er.message, 'erreur'));
  };
  const enregistrerType = async () => {
    const n = type ? type.articles.length : 0;
    if (!(await confirmer(`Enregistrer ces ${materiel.length} matériels comme liste type de ce poste ?\n${n ? `Elle remplace la liste type actuelle (${n} matériels). ` : ''}Seuls le matériel, la quantité et le commentaire sont gardés.`, {
      bouton: 'Enregistrer la liste type'
    }))) return;
    api.enregistrerMaterielType(materiel).then(t => {
      setType(t);
      montrer('Liste type enregistrée');
    }).catch(er => montrer(er.message, 'erreur'));
  };
  const nb = f => materiel.filter(f).length;
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "barre-outils non-imprime"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, materiel.length), " mat\xE9riel", materiel.length > 1 ? 's' : '', " \xB7 ", /*#__PURE__*/React.createElement("strong", null, nb(m => m.verifie)), " v\xE9rifi\xE9", nb(m => m.verifie) > 1 ? 's' : '', " \xB7 ", /*#__PURE__*/React.createElement("strong", null, nb(m => m.auPC === 'o')), " au PC \xB7 ", /*#__PURE__*/React.createElement("strong", null, nb(m => m.surSite === 'o')), " sur site"), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), !verrouille && type && type.articles.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: reprendreType
  }, "\uD83D\uDCE5 Reprendre la liste type (", type.articles.length, ")"), materiel.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: enregistrerType
  }, "\uD83D\uDCE4 Enregistrer comme liste type")), /*#__PURE__*/React.createElement("h2", {
    className: "imprime-seulement"
  }, "Fiche de gestion du mat\xE9riel (SSF 088) \u2014 ", etat.secours.nom), materiel.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide non-imprime"
  }, "Aucun mat\xE9riel. Saisissez le mat\xE9riel commun ci-dessous", type && type.articles.length ? ', ou reprenez la liste type de ce poste' : '', "."), /*#__PURE__*/React.createElement("table", {
    className: "tableau materiel"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u2714"), /*#__PURE__*/React.createElement("th", null, "Mat\xE9riel"), /*#__PURE__*/React.createElement("th", null, "Qt\xE9"), /*#__PURE__*/React.createElement("th", null, "Au PC (o/n)"), /*#__PURE__*/React.createElement("th", null, "Sur site (o/n)"), /*#__PURE__*/React.createElement("th", null, "Commentaire"), /*#__PURE__*/React.createElement("th", {
    className: "non-imprime"
  }))), /*#__PURE__*/React.createElement("tbody", null, materiel.map(m => /*#__PURE__*/React.createElement(LigneMateriel, {
    key: m.id,
    m: m,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille
  })))), !verrouille && /*#__PURE__*/React.createElement("form", {
    className: "ajout-materiel non-imprime",
    onSubmit: ajouter
  }, /*#__PURE__*/React.createElement(ChoixListe, {
    liste: "commun",
    inputRef: champNouveau,
    value: nouveau.materiel,
    onChange: v => setNouveau(n => ({
      ...n,
      materiel: v
    })),
    onChoisir: () => setTimeout(() => champQuantite.current && champQuantite.current.focus(), 0),
    placeholder: "Mat\xE9riel (\u25BE pour la liste)",
    label: "Nouveau mat\xE9riel",
    className: "large"
  }), /*#__PURE__*/React.createElement("input", {
    ref: champQuantite,
    className: "court",
    value: nouveau.quantite,
    onChange: e => setNouveau({
      ...nouveau,
      quantite: e.target.value
    }),
    placeholder: "Qt\xE9",
    "aria-label": "Quantit\xE9 du nouveau mat\xE9riel"
  }), /*#__PURE__*/React.createElement("input", {
    value: nouveau.commentaire,
    onChange: e => setNouveau({
      ...nouveau,
      commentaire: e.target.value
    }),
    placeholder: "Commentaire",
    "aria-label": "Commentaire du nouveau mat\xE9riel"
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "btn principal",
    disabled: !nouveau.materiel.trim()
  }, "Ajouter")));
};
// ---- Caissons.jsx
// Annuaire des caissons hyperbares (SSF 079), gardé sur ce poste d'un secours à l'autre.
// Au départ : la liste SSF 079 du 09/12/2017, chaque caisson « non vérifié ». Toute modification ou
// vérification garde la date et le nom de celui qui l'a faite. Dans un secours, « Noter un appel »
// écrit une ligne Incident dans la main courante plongée (envoyée au PC).

const VERIFICATION_PERIMEE_MS = 365 * 24 * 3600 * 1000;
const CHAMPS_FICHE_CAISSON = [['ville', 'Ville'], ['region', 'Région'], ['etablissement', 'Établissement'], ['service', 'Service'], ['adresse', 'Adresse'], ['telephones', 'Téléphones'], ['mail', 'Mail'], ['horaires', 'Horaires et astreinte'], ['remarque', 'Remarque']];
const nomVerificateur = () => localStorage.getItem('ssf_plongee_gestionnaire') || '';
const Caissons = ({
  montrer,
  agir,
  verrouille,
  onRetour
}) => {
  const [annuaire, setAnnuaire] = useState(null);
  const [recherche, setRecherche] = useState('');
  const [fiche, setFiche] = useState(null); // { id?, ...champs }
  const maintenant = Date.now();
  useEffect(() => {
    api.caissons().then(setAnnuaire).catch(e => montrer(e.message, 'erreur'));
  }, [montrer]);
  if (!annuaire) return /*#__PURE__*/React.createElement("p", null, "Chargement\u2026");
  const demanderNom = (texte, bouton) => demanderTexte(texte, {
    label: 'Votre nom',
    bouton,
    valeur: nomVerificateur()
  });
  const verifier = async c => {
    const par = await demanderNom(`Caisson de ${c.ville} vérifié (téléphones, horaires, adresse) ?\nVotre nom et la date sont gardés dans l'annuaire.`, 'Vérifié');
    if (par) api.verifierCaisson(c.id, par).then(a => {
      setAnnuaire(a);
      montrer('Caisson marqué vérifié');
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const supprimer = async c => {
    const par = await demanderTexte(`Enlever le caisson de ${c.ville} (${c.etablissement}) de l'annuaire ?\nPar exemple s'il a fermé.`, {
      label: 'Votre nom',
      bouton: 'Enlever',
      danger: true,
      valeur: nomVerificateur()
    });
    if (par) api.supprimerCaisson(c.id, par).then(a => {
      setAnnuaire(a);
      montrer('Caisson enlevé');
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const enregistrer = async () => {
    const {
      id,
      ...champs
    } = fiche;
    const par = await demanderNom(id ? 'Enregistrer ces changements ?\nLe caisson sera noté vérifié à votre nom.' : 'Ajouter ce caisson ?', 'Enregistrer');
    if (par) api.enregistrerCaisson(id, champs, par).then(a => {
      setAnnuaire(a);
      setFiche(null);
      montrer('Annuaire mis à jour');
    }).catch(e => montrer(e.message, 'erreur'));
  };
  const noterAppel = async c => {
    const texte = await demanderTexte(`Appel au caisson de ${c.ville} (${c.etablissement})`, {
      label: 'Ce qui a été dit (réponse, place, délai…)',
      bouton: 'Noter dans la main courante'
    });
    if (texte) agir({
      type: 'mc-ajouter',
      categorie: 'Incident',
      texte: `Appel au caisson hyperbare de ${c.ville} (${c.etablissement}) : ${texte}`
    }).then(() => montrer('Appel noté dans la main courante (envoyé au PC)')).catch(e => montrer(e.message, 'erreur'));
  };
  const mot = recherche.trim().toLowerCase();
  const visibles = annuaire.caissons.filter(c => !mot || [c.ville, c.region, c.etablissement, c.adresse].join(' ').toLowerCase().includes(mot));
  const regions = [...new Set(visibles.map(c => c.region || 'Autres'))];
  const aVerifier = annuaire.caissons.filter(c => !c.verifieLe || maintenant - new Date(c.verifieLe) > VERIFICATION_PERIMEE_MS).length;
  return /*#__PURE__*/React.createElement("div", {
    className: onRetour ? 'page' : ''
  }, onRetour && /*#__PURE__*/React.createElement("div", {
    className: "page-entete non-imprime"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", null, "\uD83C\uDFE5 Caissons hyperbares (SSF 079)")), /*#__PURE__*/React.createElement("div", {
    className: "boutons"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: onRetour
  }, "\u2190 Accueil"))), /*#__PURE__*/React.createElement("h2", {
    className: "imprime-seulement"
  }, "Liste des caissons hyperbares (SSF 079)"), /*#__PURE__*/React.createElement("p", {
    className: "alerte-caisson"
  }, "Accident de plong\xE9e : alerter le 15 (SAMU), qui oriente vers le caisson. Cet annuaire sert \xE0 joindre le caisson une fois le choix fait."), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Liste de d\xE9part : ", annuaire.source, ".", annuaire.majLe ? /*#__PURE__*/React.createElement(React.Fragment, null, " Derni\xE8re mise \xE0 jour de l'annuaire : ", /*#__PURE__*/React.createElement("strong", null, dateCourte(annuaire.majLe)), " par ", /*#__PURE__*/React.createElement("strong", null, annuaire.majPar), ".") : ' Jamais mise à jour sur ce poste.', " ", annuaire.outreMer), aVerifier > 0 && /*#__PURE__*/React.createElement("p", {
    className: "avertissement"
  }, "\u26A0 ", aVerifier, " caisson", aVerifier > 1 ? 's' : '', " sur ", annuaire.caissons.length, " \xE0 v\xE9rifier (jamais v\xE9rifi\xE9", aVerifier > 1 ? 's' : '', " ou v\xE9rifi\xE9", aVerifier > 1 ? 's' : '', " il y a plus d'un an) : appelez, corrigez si besoin, puis \xAB \u2713 V\xE9rifi\xE9 \xBB."), /*#__PURE__*/React.createElement("div", {
    className: "barre-outils non-imprime"
  }, /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: recherche,
    onChange: e => setRecherche(e.target.value),
    placeholder: "Ville, r\xE9gion, \xE9tablissement\u2026",
    "aria-label": "Chercher un caisson"
  }), /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    onClick: () => setFiche(Object.fromEntries(CHAMPS_FICHE_CAISSON.map(([k]) => [k, ''])))
  }, "+ Ajouter un caisson")), visibles.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucun caisson ne correspond."), regions.map(r => /*#__PURE__*/React.createElement("section", {
    key: r
  }, /*#__PURE__*/React.createElement("h3", null, r), /*#__PURE__*/React.createElement("div", {
    className: "cartes"
  }, visibles.filter(c => (c.region || 'Autres') === r).map(c => {
    const perime = !c.verifieLe || maintenant - new Date(c.verifieLe) > VERIFICATION_PERIMEE_MS;
    return /*#__PURE__*/React.createElement("div", {
      key: c.id,
      className: 'carte-caisson' + (perime ? ' a-verifier' : '')
    }, /*#__PURE__*/React.createElement("h4", null, c.ville), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, c.etablissement), c.service && /*#__PURE__*/React.createElement(React.Fragment, null, " \u2014 ", c.service)), /*#__PURE__*/React.createElement("div", {
      className: "telephones"
    }, "\uD83D\uDCDE ", c.telephones), c.horaires && /*#__PURE__*/React.createElement("div", {
      className: "aide"
    }, c.horaires), c.adresse && /*#__PURE__*/React.createElement("div", {
      className: "aide"
    }, c.adresse), c.mail && /*#__PURE__*/React.createElement("div", {
      className: "aide"
    }, "\u2709 ", c.mail), c.remarque && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("em", null, c.remarque)), /*#__PURE__*/React.createElement("div", {
      className: "aide"
    }, c.verifieLe ? /*#__PURE__*/React.createElement(React.Fragment, null, "V\xE9rifi\xE9 le ", dateCourte(c.verifieLe), " par ", c.verifiePar, perime && ' — à revérifier') : /*#__PURE__*/React.createElement("span", {
      className: "alerte"
    }, "Non v\xE9rifi\xE9 depuis la liste du ", dateCourte(annuaire.dateSource))), /*#__PURE__*/React.createElement("div", {
      className: "boutons non-imprime"
    }, agir && !verrouille && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit principal",
      onClick: () => noterAppel(c)
    }, "\uD83D\uDCDE Noter un appel"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => verifier(c)
    }, "\u2713 V\xE9rifi\xE9"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setFiche({
        ...c
      })
    }, "Modifier"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn discret petit",
      "aria-label": `Enlever le caisson de ${c.ville}`,
      onClick: () => supprimer(c)
    }, "\u2715")));
  })))), fiche && /*#__PURE__*/React.createElement(Fenetre, {
    titre: fiche.id ? `Caisson de ${fiche.ville}` : 'Nouveau caisson',
    onFermer: () => setFiche(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setFiche(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrer
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, CHAMPS_FICHE_CAISSON.map(([k, l]) => /*#__PURE__*/React.createElement(Champ, {
    key: k,
    label: l,
    large: ['adresse', 'telephones', 'horaires', 'remarque'].includes(k)
  }, /*#__PURE__*/React.createElement("input", {
    value: fiche[k] || '',
    onChange: e => setFiche({
      ...fiche,
      [k]: e.target.value
    }),
    autoFocus: k === 'ville'
  }))))));
};
// ---- Liaison.jsx
// Liaison avec le PC (lot 5) : bouton d'état dans l'en-tête du secours et fenêtre de réglage.
// Les lignes Équipes, Gaz, Charges et Incident partent seules vers la main courante du PC
// (catégorie « 🤿 Plongée ») ; la liste des équipes du PC sert au n° d'équipe PL.

// État de la liaison, relu toutes les 3 secondes
const useLiaison = () => {
  const [liaison, setLiaison] = useState(null);
  useEffect(() => {
    let fini = false;
    const lire = () => api.liaison().then(l => {
      if (!fini) setLiaison(l);
    }).catch(() => {});
    lire();
    const t = setInterval(lire, 3000);
    return () => {
      fini = true;
      clearInterval(t);
    };
  }, []);
  return [liaison, setLiaison];
};

// Exercice relié à un secours réel au PC, ou l'inverse : texte de l'alerte (rien ne part)
const LIBELLE_TYPE = {
  exercice: 'un EXERCICE',
  reel: 'un SECOURS RÉEL'
};
const texteDiscordance = l => `Le PC est sur ${LIBELLE_TYPE[l.typePC]}, ce poste sur ${LIBELLE_TYPE[l.typeIci]} : rien n'est envoyé au PC.`;

// Résumé de l'état pour le secours affiché : [texte, type de badge]
const resumeLiaison = (l, secoursId) => {
  if (!l || !l.actif) return ['PC : pas de liaison', ''];
  if (l.secoursId !== secoursId) return ['PC : liaison sur un autre secours', ''];
  const attente = l.enAttente ? ` · ${l.enAttente} ligne${l.enAttente > 1 ? 's' : ''} en attente` : '';
  if (l.statut === 'connectee' && l.discordance) return [`PC : ${l.typePC === 'reel' ? 'secours réel' : 'exercice'} ≠ ${l.typeIci === 'reel' ? 'secours réel' : 'exercice'} ici` + attente, 'alerte'];
  if (l.statut === 'connectee' && l.role !== 'saisie') return ['PC : connecté en consultation' + attente, 'attente'];
  if (l.statut === 'connectee') return [(l.refus.length ? 'PC : ligne refusée' : 'PC : connecté') + attente, l.refus.length ? 'alerte' : 'ok'];
  if (l.statut === 'code') return ['PC : code de session refusé', 'alerte'];
  if (l.statut === 'connexion') return ['PC : connexion…' + attente, 'attente'];
  return ['PC : hors de portée' + attente, 'alerte'];
};
const FenetreLiaison = ({
  liaison,
  secoursId,
  nomSecours,
  onFermer,
  onChange,
  montrer
}) => {
  const [adresse, setAdresse] = useState(liaison && liaison.adresse || '');
  const [code, setCode] = useState(liaison && liaison.code || '');
  const l = liaison || {};
  const autreSecours = l.actif && l.secoursId && l.secoursId !== secoursId;
  const ici = l.actif && l.secoursId === secoursId;
  const executer = (promesse, message) => promesse.then(r => {
    onChange(r);
    if (message) montrer(message);
  }).catch(e => montrer(e.message, 'erreur'));
  const connecter = () => executer(api.connecterLiaison({
    adresse,
    code,
    secoursId
  }), 'Liaison avec le PC lancée');
  const [resume, type] = resumeLiaison(l, secoursId);
  return /*#__PURE__*/React.createElement(Fenetre, {
    titre: "Liaison avec le PC (application SSF)",
    onFermer: onFermer,
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, ici && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => executer(api.arreterLiaison(), 'Liaison arrêtée')
    }, "Arr\xEAter la liaison"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: onFermer
    }, "Fermer"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: connecter
    }, ici ? 'Se reconnecter' : 'Se connecter au PC'))
  }, /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement(Badge, {
    type: type
  }, resume), ici && l.statut === 'connectee' && l.secoursPC && /*#__PURE__*/React.createElement(React.Fragment, null, " \xB7 secours ouvert au PC : ", /*#__PURE__*/React.createElement("strong", null, l.secoursPC))), ici && l.discordance && /*#__PURE__*/React.createElement("p", {
    className: "avertissement"
  }, "\u26A0 ", texteDiscordance(l), " Ouvrez au PC le bon dossier, ou reliez ce PC \xE0 un autre secours de SSF Plong\xE9e. Les lignes attendent et partiront d\xE8s que les deux correspondent."), ici && l.statut === 'connectee' && l.role !== 'saisie' && /*#__PURE__*/React.createElement("p", {
    className: "avertissement"
  }, "Au PC, ouvrez \xAB \uD83C\uDF10 Mode r\xE9seau \xBB et mettez le poste \xAB SSF Plong\xE9e \xBB en ", /*#__PURE__*/React.createElement("strong", null, "Saisie"), " : les lignes partiront aussit\xF4t."), ici && l.statut === 'code' && /*#__PURE__*/React.createElement("p", {
    className: "avertissement"
  }, l.erreur || 'Code incorrect.', " Le code a peut-\xEAtre chang\xE9 au PC (nouveau dossier) : saisissez le nouveau."), ici && l.refus.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "avertissement"
  }, l.refus.map(r => /*#__PURE__*/React.createElement("div", {
    key: r.numero
  }, r.numero, " refus\xE9e par le PC : ", r.raison)), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => executer(api.reessayerLiaison())
  }, "R\xE9essayer")), autreSecours && /*#__PURE__*/React.createElement("p", {
    className: "avertissement"
  }, "La liaison sert un autre secours de ce poste. \xAB Se connecter \xBB la reporte sur ", /*#__PURE__*/React.createElement("strong", null, nomSecours), "."), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Adresse du PC",
    aide: "Affich\xE9e au PC dans \xAB \uD83C\uDF10 Mode r\xE9seau \xBB (ex. : 192.168.1.20:8080). Sur le m\xEAme ordinateur : localhost:8080."
  }, /*#__PURE__*/React.createElement("input", {
    value: adresse,
    onChange: e => setAdresse(e.target.value),
    placeholder: "192.168.1.20:8080",
    autoFocus: true
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Code de session",
    aide: "Les 6 chiffres affich\xE9s au PC, sous l'adresse."
  }, /*#__PURE__*/React.createElement("input", {
    value: code,
    inputMode: "numeric",
    maxLength: 6,
    onChange: e => setCode(e.target.value.replace(/\D/g, '')),
    placeholder: "123456"
  }))), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Partent vers la main courante du PC, cat\xE9gorie \xAB \uD83E\uDD3F Plong\xE9e \xBB : les lignes \xC9quipes, Gaz, Charges et Incident (les incidents comme messages importants). Les corrections suivent. Hors de port\xE9e, les lignes attendent et partent au retour du PC. L'entr\xE9e en cavit\xE9 et les points phone restent not\xE9s par le PC."), ici && l.statut === 'connectee' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\xC9quipes du PC"), l.equipesPC.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucune \xE9quipe au PC pour l'instant.") : /*#__PURE__*/React.createElement("ul", {
    className: "equipes-pc"
  }, l.equipesPC.map(t => /*#__PURE__*/React.createElement("li", {
    key: t.id
  }, /*#__PURE__*/React.createElement("strong", null, t.nom), " \u2014 ", t.mission || 'sans mission', !t.active && ' (dissoute)')))));
};
// ---- Secours.jsx
// Page d'un secours : en-tête, onglets, sauvegardes, export, impression, clôture
// Onglets en trois parties, chacune de sa couleur : ce qu'on vérifie avant d'engager, ce qu'on suit
// pendant le secours, ce qu'on consigne ou consulte
const GROUPES_ONGLETS = [['controle', 'Contrôle', [['participants', '🤿 Plongeurs et porteurs'], ['gaz', '🧪 Bouteilles et gaz'], ['materiel', '🧰 Matériel']]], ['operationnel', 'Opérationnel', [['equipes', '🌊 Équipes plongée'], ['temps', '⏱ Temps des plongeurs'], ['charges', '📦 Charges']]], ['informations', 'Informations', [['mc', '📋 Main courante'], ['caissons', '🏥 Caissons']]]];
const ONGLETS = GROUPES_ONGLETS.flatMap(([,, o]) => o);
const Secours = ({
  id,
  onRetour,
  montrer
}) => {
  const [etat, setEtat] = useState(null);
  const [onglet, setOnglet] = useState(null);
  const [infos, setInfos] = useState(null); // édition de l'en-tête
  const [sauvegardes, setSauvegardes] = useState(null);
  const maintenant = useMaintenant(15000);
  const [liaison, setLiaison] = useLiaison();
  const [fenetreLiaison, setFenetreLiaison] = useState(false);
  // Derniers appels des équipes depuis un point phone, notés au PC (liaison de ce secours)
  const contactsPC = liaison && liaison.secoursId === id && liaison.contactsPC || {};
  // Lignes parties au PC (ou en attente) : le serveur a changé leur état, on relit le secours
  const repere = liaison && liaison.secoursId === id ? `${liaison.enAttente}/${liaison.recues}/${liaison.statut}` : '';
  useEffect(() => {
    if (repere) api.secours(id).then(setEtat).catch(() => {});
  }, [repere, id]);
  useEffect(() => {
    api.secours(id).then(setEtat).catch(e => {
      montrer(e.message, 'erreur');
      onRetour();
    });
  }, [id, montrer, onRetour]);

  // Toute modification passe par une action envoyée au serveur, qui renvoie le nouvel état
  const agir = useCallback(async action => {
    const nouveau = await api.action(id, action);
    setEtat(nouveau);
    return nouveau;
  }, [id]);

  // À l'ouverture : les équipes si une est en plongée ou dans l'exondé, sinon les plongeurs et porteurs
  useEffect(() => {
    if (etat && !onglet) setOnglet((etat.equipes || []).some(q => q.entree && !q.sortie) ? 'equipes' : 'participants');
  }, [etat, onglet]);
  if (!etat || !onglet) return /*#__PURE__*/React.createElement("div", {
    className: "page"
  }, /*#__PURE__*/React.createElement("p", null, "Chargement\u2026"));
  const s = etat.secours;
  const verrouille = !!s.cloture;
  const sauvegarder = () => api.sauvegarder(id).then(() => montrer('Sauvegarde faite')).catch(e => montrer(e.message, 'erreur'));
  const ouvrirSauvegardes = () => api.sauvegardes(id).then(setSauvegardes).catch(e => montrer(e.message, 'erreur'));
  const restaurer = async nom => {
    if (!(await confirmer('Remettre le secours dans l\'état de cette sauvegarde ?\nL\'état actuel est d\'abord sauvegardé.', {
      bouton: 'Remettre en place'
    }))) return;
    try {
      setEtat(await api.restaurer(id, nom));
      setSauvegardes(null);
      montrer('Sauvegarde remise en place');
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const cloturer = async () => {
    if (!(await confirmer('Clôturer le poste plongée ?\nPlus aucune saisie ne sera possible, sauf après « Rouvrir ».', {
      bouton: 'Clôturer',
      danger: true
    }))) return;
    agir({
      type: 'cloturer'
    }).then(() => api.sauvegarder(id)).catch(e => montrer(e.message, 'erreur'));
  };
  const enregistrerInfos = () => agir({
    type: 'secours-modifier',
    champs: infos
  }).then(() => setInfos(null)).catch(e => montrer(e.message, 'erreur'));
  const nomSauvegarde = n => {
    const iso = n.replace(/\.json$/, '').replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, 'T$1:$2:$3.$4Z');
    return `${dateCourte(iso)} à ${heureCourte(iso)}`;
  };
  return /*#__PURE__*/React.createElement("div", {
    className: 'page' + (s.exercice ? ' en-exercice' : '')
  }, /*#__PURE__*/React.createElement("div", {
    className: "page-entete"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", null, s.nom, s.commune && /*#__PURE__*/React.createElement("span", {
    className: "sous-titre"
  }, " \u2014 ", s.commune)), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Secours du ", dateCourte(s.dateDebut), " \xB7 gestionnaire plong\xE9e : ", /*#__PURE__*/React.createElement("strong", null, s.gestionnaire), !verrouille && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "lien",
    onClick: () => setInfos({
      nom: s.nom,
      commune: s.commune,
      gestionnaire: s.gestionnaire
    })
  }, "modifier")), s.exercice && /*#__PURE__*/React.createElement("p", {
    className: "marque-exercice"
  }, "\uD83C\uDF93 EXERCICE"), verrouille && /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement(Badge, {
    type: "clos"
  }, "\uD83D\uDD12 Cl\xF4tur\xE9 le ", dateCourte(s.cloture.le), " \xE0 ", heureCourte(s.cloture.le), " par ", s.cloture.par))), /*#__PURE__*/React.createElement("div", {
    className: "boutons non-imprime"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn liaison",
    onClick: () => setFenetreLiaison(true),
    title: "Liaison avec le PC (application SSF)"
  }, "\uD83D\uDCE1 ", /*#__PURE__*/React.createElement(Badge, {
    type: resumeLiaison(liaison, id)[1]
  }, resumeLiaison(liaison, id)[0])), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: onRetour
  }, "\u2190 Accueil"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: sauvegarder
  }, "\uD83D\uDCBE Sauvegarder"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: ouvrirSauvegardes
  }, "Sauvegardes"), /*#__PURE__*/React.createElement("a", {
    className: "btn",
    href: api.adresseExport(id),
    download: true
  }, "\u2B07 Exporter"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: () => window.print()
  }, "\uD83D\uDDA8 Imprimer"), verrouille ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: () => agir({
      type: 'rouvrir'
    }).catch(e => montrer(e.message, 'erreur'))
  }, "Rouvrir") : /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn danger",
    onClick: cloturer
  }, "Cl\xF4turer"))), /*#__PURE__*/React.createElement("div", {
    className: "imprime-seulement entete-impression"
  }, "SSF Plong\xE9e", s.exercice ? ' — EXERCICE' : '', " \u2014 ", ONGLETS.find(o => o[0] === onglet)[1].replace(/^\S+ /, ''), " \u2014 imprim\xE9 le ", dateCourte(new Date().toISOString()), " \xE0 ", heureCourte(new Date().toISOString())), liaison && liaison.actif && liaison.secoursId === id && liaison.discordance && /*#__PURE__*/React.createElement("div", {
    className: "bandeau-retard non-imprime",
    role: "alert"
  }, "\u26A0 ", texteDiscordance(liaison), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => setFenetreLiaison(true)
  }, "Voir la liaison")), (etat.equipes || []).map(q => [q, alerteEquipe(q, maintenant, contactsPC)]).filter(([, a]) => a).map(([q, a]) => /*#__PURE__*/React.createElement("div", {
    key: q.id,
    className: "bandeau-retard non-imprime",
    role: "alert"
  }, "\u26A0 \xC9quipe PL ", q.numero, " ", a.texte, onglet !== 'equipes' && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => setOnglet('equipes')
  }, "Voir les \xE9quipes"))), /*#__PURE__*/React.createElement("div", {
    className: "onglets groupes non-imprime"
  }, GROUPES_ONGLETS.map(([g, titre, liste]) => /*#__PURE__*/React.createElement("div", {
    key: g,
    className: `groupe-onglets ${g}${liste.some(([k]) => k === onglet) ? ' actif' : ''}`
  }, /*#__PURE__*/React.createElement("div", {
    className: "titre-groupe"
  }, titre), /*#__PURE__*/React.createElement("div", {
    role: "tablist",
    "aria-label": titre
  }, liste.map(([k, l]) => /*#__PURE__*/React.createElement("button", {
    key: k,
    type: "button",
    role: "tab",
    "aria-selected": onglet === k,
    onClick: () => setOnglet(k)
  }, l)))))), onglet === 'participants' && /*#__PURE__*/React.createElement(Participants, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille,
    sauveteursPC: liaison && liaison.actif && liaison.secoursId === id && liaison.statut === 'connectee' ? liaison.sauveteursPC : null,
    onActualiserPC: () => api.actualiserLiaison().then(setLiaison).then(() => setTimeout(() => api.liaison().then(setLiaison), 800)).catch(e => montrer(e.message, 'erreur'))
  }), onglet === 'gaz' && /*#__PURE__*/React.createElement(Gaz, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille
  }), onglet === 'equipes' && /*#__PURE__*/React.createElement(Equipes, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille,
    equipesPC: liaison && liaison.actif && liaison.secoursId === id ? liaison.equipesPC : [],
    contactsPC: contactsPC
  }), fenetreLiaison && /*#__PURE__*/React.createElement(FenetreLiaison, {
    liaison: liaison,
    secoursId: id,
    nomSecours: s.nom,
    montrer: montrer,
    onChange: setLiaison,
    onFermer: () => setFenetreLiaison(false)
  }), onglet === 'temps' && /*#__PURE__*/React.createElement(Temps, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille
  }), onglet === 'charges' && /*#__PURE__*/React.createElement(Charges, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille
  }), onglet === 'materiel' && /*#__PURE__*/React.createElement(Materiel, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille
  }), onglet === 'caissons' && /*#__PURE__*/React.createElement(Caissons, {
    agir: agir,
    montrer: montrer,
    verrouille: verrouille
  }), onglet === 'mc' && /*#__PURE__*/React.createElement(MainCourante, {
    etat: etat,
    agir: agir,
    montrer: montrer,
    verrouille: verrouille
  }), infos && /*#__PURE__*/React.createElement(Fenetre, {
    titre: "Informations du secours",
    onFermer: () => setInfos(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setInfos(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: enregistrerInfos
    }, "Enregistrer"))
  }, /*#__PURE__*/React.createElement(Champ, {
    label: "Cavit\xE9"
  }, /*#__PURE__*/React.createElement("input", {
    value: infos.nom,
    onChange: e => setInfos({
      ...infos,
      nom: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Commune"
  }, /*#__PURE__*/React.createElement("input", {
    value: infos.commune,
    onChange: e => setInfos({
      ...infos,
      commune: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Gestionnaire plong\xE9e",
    aide: "Un changement (rel\xE8ve) est not\xE9 dans la main courante plong\xE9e."
  }, /*#__PURE__*/React.createElement("input", {
    value: infos.gestionnaire,
    onChange: e => setInfos({
      ...infos,
      gestionnaire: e.target.value
    })
  }))), sauvegardes && /*#__PURE__*/React.createElement(Fenetre, {
    titre: "Sauvegardes de ce secours",
    onFermer: () => setSauvegardes(null)
  }, /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Une sauvegarde est faite automatiquement toutes les 5 minutes s'il y a eu des changements, et \xE0 la fermeture du programme. Les 20 plus r\xE9centes sont gard\xE9es."), sauvegardes.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucune sauvegarde pour l'instant.") : /*#__PURE__*/React.createElement("table", {
    className: "tableau"
  }, /*#__PURE__*/React.createElement("tbody", null, sauvegardes.map(n => /*#__PURE__*/React.createElement("tr", {
    key: n
  }, /*#__PURE__*/React.createElement("td", null, nomSauvegarde(n)), /*#__PURE__*/React.createElement("td", {
    className: "droite"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: () => restaurer(n)
  }, "Remettre en place"))))))));
};
// ---- Accueil.jsx
// Accueil : liste des secours de ce poste (réels ou exercices selon le mode), nouveau secours, import,
// suppression, fichier des plongeurs
const Accueil = ({
  onOuvrir,
  onFichier,
  onCaissons,
  montrer,
  version,
  mode,
  onChangerMode
}) => {
  const [liste, setListe] = useState(null);
  const [nouveau, setNouveau] = useState(null);
  const champFichier = useRef(null);
  const exercice = mode === 'exercice';
  const charger = useCallback(() => api.listeSecours().then(setListe).catch(e => montrer(e.message, 'erreur')), [montrer]);
  useEffect(() => {
    charger();
  }, [charger]);

  // Exercice : une confirmation. Secours réel : une confirmation, puis le nom de la cavité à taper.
  const supprimer = async s => {
    const nomS = `${s.nom}${s.commune ? ` (${s.commune})` : ''}`;
    let confirmation = '';
    if (s.exercice) {
      if (!(await confirmer(`Supprimer l'exercice « ${nomS} » ?\nIl part dans la corbeille du dossier des données (récupérable à la main), avec ses sauvegardes.`, {
        bouton: 'Supprimer',
        danger: true
      }))) return;
    } else {
      if (!(await confirmer(`⚠ Supprimer le SECOURS RÉEL « ${nomS} » du ${dateCourte(s.dateDebut)} ?\n${s.cloture ? 'Il est clôturé.' : 'Il n\'est PAS clôturé : il est peut-être encore en cours.'} Pensez à l'exporter avant : la main courante et les fiches sont des documents du secours.\nIl part dans la corbeille du dossier des données (récupérable à la main), avec ses sauvegardes.`, {
        bouton: 'Continuer',
        danger: true
      }))) return;
      confirmation = await demanderTexte(`Dernière vérification : tapez le nom de la cavité pour supprimer ce secours réel.\nNom attendu : ${s.nom}`, {
        label: 'Nom de la cavité',
        bouton: 'Supprimer définitivement',
        danger: true
      });
      if (!confirmation) return;
    }
    try {
      await api.supprimerSecours(s.id, confirmation);
      montrer(`${s.exercice ? 'Exercice' : 'Secours'} « ${s.nom} » supprimé`);
      charger();
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const creer = async () => {
    try {
      const etat = await api.creerSecours({
        ...nouveau,
        exercice
      });
      localStorage.setItem('ssf_plongee_gestionnaire', nouveau.gestionnaire);
      onOuvrir(etat.secours.id);
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const importer = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const contenu = JSON.parse(await f.text());
      const etat = await api.importer(contenu);
      montrer(`Secours « ${etat.secours.nom} » importé`);
      onOuvrir(etat.secours.id);
    } catch (err) {
      montrer(err instanceof SyntaxError ? 'Ce fichier n\'est pas un export de SSF Plongée.' : err.message, 'erreur');
    }
  };
  const duMode = (liste || []).filter(s => !!s.exercice === exercice);
  const autres = (liste || []).length - duMode.length;
  const ouverts = duMode.filter(s => !s.cloture);
  const clos = duMode.filter(s => s.cloture);
  const carte = s => /*#__PURE__*/React.createElement("div", {
    key: s.id,
    className: "carte-secours-cadre"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "carte-secours",
    onClick: () => onOuvrir(s.id)
  }, /*#__PURE__*/React.createElement("strong", null, s.nom), s.commune && /*#__PURE__*/React.createElement("span", null, " \u2014 ", s.commune), /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, "du ", dateCourte(s.dateDebut), " \xB7 ", s.gestionnaire, " \xB7 ", s.nbParticipants, " pr\xE9sents \xB7 ", s.nbLignes, " lignes"), s.cloture && /*#__PURE__*/React.createElement(Badge, {
    type: "clos"
  }, "cl\xF4tur\xE9")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn discret petit supprimer-secours",
    title: `Supprimer ${s.exercice ? 'cet exercice' : 'ce secours'}`,
    "aria-label": `Supprimer ${s.nom}`,
    onClick: () => supprimer(s)
  }, "\uD83D\uDDD1"));
  return /*#__PURE__*/React.createElement("div", {
    className: "page"
  }, /*#__PURE__*/React.createElement("div", {
    className: `bandeau-mode ${mode}`
  }, exercice ? '🎓 EXERCICE' : '🚨 OPÉRATIONNEL — secours réels', /*#__PURE__*/React.createElement("span", {
    className: "espace"
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit",
    onClick: onChangerMode
  }, "Changer")), /*#__PURE__*/React.createElement("div", {
    className: "page-entete"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", null, "\uD83E\uDD3F SSF Plong\xE9e"), /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "Pr\xE9paration et contr\xF4le des plongeurs, des gaz et des charges par le gestionnaire plong\xE9e. Version ", version, ".")), /*#__PURE__*/React.createElement("div", {
    className: "boutons"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: onFichier
  }, "\uD83D\uDCC7 Fichier des plongeurs"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: onCaissons
  }, "\uD83C\uDFE5 Caissons hyperbares"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn",
    onClick: () => champFichier.current.click()
  }, "\u2B06 Importer un secours"), /*#__PURE__*/React.createElement("input", {
    ref: champFichier,
    type: "file",
    accept: ".json,application/json",
    hidden: true,
    onChange: importer
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn principal",
    onClick: () => setNouveau({
      nom: '',
      commune: '',
      dateDebut: new Date().toISOString().slice(0, 10),
      gestionnaire: localStorage.getItem('ssf_plongee_gestionnaire') || ''
    })
  }, exercice ? '+ Nouvel exercice' : '+ Nouveau secours'))), liste && duMode.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, exercice ? 'Aucun exercice sur ce poste. Commencez par « + Nouvel exercice ».' : 'Aucun secours sur ce poste. Commencez par « + Nouveau secours ».'), ouverts.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "En cours"), /*#__PURE__*/React.createElement("div", {
    className: "cartes"
  }, ouverts.map(carte))), clos.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Cl\xF4tur\xE9s"), /*#__PURE__*/React.createElement("div", {
    className: "cartes"
  }, clos.map(carte))), autres > 0 && /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, autres, " ", exercice ? `secours réel${autres > 1 ? 's' : ''}` : `exercice${autres > 1 ? 's' : ''}`, " aussi sur ce poste : bouton \xAB Changer \xBB en haut."), nouveau && /*#__PURE__*/React.createElement(Fenetre, {
    titre: exercice ? 'Nouvel exercice' : 'Nouveau secours (réel)',
    onFermer: () => setNouveau(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "espace"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn",
      onClick: () => setNouveau(null)
    }, "Annuler"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn principal",
      onClick: creer
    }, "Ouvrir le poste plong\xE9e"))
  }, exercice && /*#__PURE__*/React.createElement("p", {
    className: "aide"
  }, "\uD83C\uDF93 Exercice : il sera marqu\xE9 EXERCICE partout, et rang\xE9 \xE0 part des secours r\xE9els."), /*#__PURE__*/React.createElement(Champ, {
    label: "Cavit\xE9"
  }, /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: nouveau.nom,
    onChange: e => setNouveau({
      ...nouveau,
      nom: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Commune"
  }, /*#__PURE__*/React.createElement("input", {
    value: nouveau.commune,
    onChange: e => setNouveau({
      ...nouveau,
      commune: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Date de d\xE9but"
  }, /*#__PURE__*/React.createElement("input", {
    type: "date",
    value: nouveau.dateDebut,
    onChange: e => setNouveau({
      ...nouveau,
      dateDebut: e.target.value
    })
  })), /*#__PURE__*/React.createElement(Champ, {
    label: "Gestionnaire plong\xE9e"
  }, /*#__PURE__*/React.createElement("input", {
    value: nouveau.gestionnaire,
    onChange: e => setNouveau({
      ...nouveau,
      gestionnaire: e.target.value
    })
  }))));
};
// ---- App.jsx
// Bandeau de mise à jour : téléchargée en arrière-plan, installée au clic (le programme redémarre)
const BandeauMiseAJour = () => {
  const [maj, setMaj] = useState(null);
  const [installation, setInstallation] = useState(false);
  useEffect(() => {
    const lire = () => api.miseAJour().then(setMaj).catch(() => {});
    lire();
    const t = setInterval(lire, 20000);
    return () => clearInterval(t);
  }, []);
  if (!maj || maj.statut === 'aucune') return null;
  if (maj.statut === 'telechargement') return /*#__PURE__*/React.createElement("div", {
    className: "bandeau-maj non-imprime"
  }, "\u2B07 T\xE9l\xE9chargement de la version ", maj.version, " (", maj.pourcent, " %)\u2026");
  // Mac : pas d'installation automatique, on passe par le programme d'installation
  if (maj.statut === 'manuelle') return /*#__PURE__*/React.createElement("div", {
    className: "bandeau-maj pret non-imprime"
  }, "\u2B06 Version ", maj.version, " disponible : quittez le programme puis relancez \xAB Installer SSF Plong\xE9e \xBB. ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/piga25-blip/ssf-plongee/releases/latest",
    target: "_blank",
    rel: "noreferrer",
    style: {
      color: 'inherit'
    }
  }, "Page de t\xE9l\xE9chargement"));
  const installer = async () => {
    if (!(await confirmer(`Installer la version ${maj.version} maintenant ?\nLe programme se ferme puis redémarre (environ une minute). Vos données sont gardées.`, {
      bouton: 'Installer'
    }))) return;
    setInstallation(true);
    api.installerMiseAJour().catch(() => setInstallation(false));
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "bandeau-maj pret non-imprime"
  }, installation ? 'Installation en cours… le programme va redémarrer.' : /*#__PURE__*/React.createElement(React.Fragment, null, "\u2713 Version ", maj.version, " pr\xEAte. ", /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn petit principal",
    onClick: installer
  }, "Installer et red\xE9marrer")));
};

// Au lancement du programme : secours réels (opérationnel) ou exercices
const ChoixMode = ({
  onChoisir,
  version
}) => /*#__PURE__*/React.createElement("div", {
  className: "page choix-mode"
}, /*#__PURE__*/React.createElement("h1", null, "\uD83E\uDD3F SSF Plong\xE9e"), /*#__PURE__*/React.createElement("p", {
  className: "aide"
}, "Version ", version, ". Que voulez-vous ouvrir ?"), /*#__PURE__*/React.createElement("div", {
  className: "choix-mode-boutons"
}, /*#__PURE__*/React.createElement("button", {
  type: "button",
  className: "mode-bouton operationnel",
  onClick: () => onChoisir('operationnel')
}, /*#__PURE__*/React.createElement("span", {
  className: "mode-icone"
}, "\uD83D\uDEA8"), /*#__PURE__*/React.createElement("strong", null, "Op\xE9rationnel"), /*#__PURE__*/React.createElement("span", null, "Secours r\xE9els")), /*#__PURE__*/React.createElement("button", {
  type: "button",
  className: "mode-bouton exercice",
  onClick: () => onChoisir('exercice')
}, /*#__PURE__*/React.createElement("span", {
  className: "mode-icone"
}, "\uD83C\uDF93"), /*#__PURE__*/React.createElement("strong", null, "Exercice"), /*#__PURE__*/React.createElement("span", null, "Entra\xEEnements, formations, essais"))), /*#__PURE__*/React.createElement("p", {
  className: "aide"
}, "Le fichier des plongeurs et l'annuaire des caissons sont communs aux deux."));

// Écran principal : choix du mode, accueil, fichier des plongeurs ou secours ouvert
const App = () => {
  const [vue, setVue] = useState(() => {
    const dernier = sessionStorage.getItem('ssf_plongee_vue');
    return dernier ? JSON.parse(dernier) : {
      page: 'accueil'
    };
  });
  const [version, setVersion] = useState('');
  // Mode choisi à chaque lancement (gardé si la fenêtre est seulement rechargée)
  const [mode, setMode] = useState(() => sessionStorage.getItem('ssf_plongee_mode'));
  const choisirMode = useCallback(m => {
    if (m) sessionStorage.setItem('ssf_plongee_mode', m);else sessionStorage.removeItem('ssf_plongee_mode');
    setMode(m);
  }, []);
  const [message, montrer] = useMessage();
  useEffect(() => {
    sessionStorage.setItem('ssf_plongee_vue', JSON.stringify(vue));
  }, [vue]);
  useEffect(() => {
    api.etat().then(e => setVersion(e.version)).catch(() => {});
  }, []);
  useEffect(() => {
    const s = vue.page === 'secours' ? ` — ${vue.id}` : '';
    document.title = `SSF Plongée${s}`;
  }, [vue]);
  const accueil = useCallback(() => setVue({
    page: 'accueil'
  }), []);
  return /*#__PURE__*/React.createElement(React.Fragment, null, !mode && /*#__PURE__*/React.createElement(ChoixMode, {
    version: version,
    onChoisir: m => {
      choisirMode(m);
      setVue({
        page: 'accueil'
      });
    }
  }), mode && vue.page === 'accueil' && /*#__PURE__*/React.createElement(Accueil, {
    version: version,
    montrer: montrer,
    mode: mode,
    onChangerMode: () => choisirMode(null),
    onOuvrir: id => setVue({
      page: 'secours',
      id
    }),
    onFichier: () => setVue({
      page: 'fichier'
    }),
    onCaissons: () => setVue({
      page: 'caissons'
    })
  }), mode && vue.page === 'caissons' && /*#__PURE__*/React.createElement(Caissons, {
    montrer: montrer,
    onRetour: accueil
  }), mode && vue.page === 'fichier' && /*#__PURE__*/React.createElement(FichierPlongeurs, {
    montrer: montrer,
    onRetour: accueil
  }), mode && vue.page === 'secours' && /*#__PURE__*/React.createElement(Secours, {
    key: vue.id,
    id: vue.id,
    montrer: montrer,
    onRetour: accueil
  }), /*#__PURE__*/React.createElement(BandeauMiseAJour, null), /*#__PURE__*/React.createElement(Dialogues, null), message);
};
ReactDOM.render( /*#__PURE__*/React.createElement(App, null), document.getElementById('racine'));