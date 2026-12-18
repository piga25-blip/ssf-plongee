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
  listeSecours: () => appel('GET', 'secours'),
  creerSecours: infos => appel('POST', 'secours', infos),
  secours: id => appel('GET', 'secours/' + encodeURIComponent(id)),
  action: (id, action) => appel('POST', `secours/${encodeURIComponent(id)}/action`, action),
  sauvegarder: id => appel('POST', `secours/${encodeURIComponent(id)}/sauvegarder`, {}),
  sauvegardes: id => appel('GET', `secours/${encodeURIComponent(id)}/sauvegardes`),
  restaurer: (id, nom) => appel('POST', `secours/${encodeURIComponent(id)}/restaurer`, {
    nom
  }),
  importer: contenu => appel('POST', 'secours/importer', contenu),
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
  })))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "Mat\xE9riel personnel"), /*#__PURE__*/React.createElement("div", {
    className: "ligne-champs"
  }, MATERIEL.map(([k, l]) => /*#__PURE__*/React.createElement(Champ, {
    key: k,
    label: l
  }, /*#__PURE__*/React.createElement("input", {
    value: f.materiel[k],
    onChange: e => majDans('materiel', k, e.target.value)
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
  const supprimer = async () => {
    if (!window.confirm(`Supprimer ${nomComplet(edition.fiche)} du fichier des plongeurs ?\nLes secours où il a participé gardent sa fiche.`)) return;
    try {
      await api.supprimerPlongeur(edition.id);
      setEdition(null);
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
  }, "\u2190 Accueil"), /*#__PURE__*/React.createElement("button", {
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
      className: "droite"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn petit",
      onClick: () => setEdition({
        id: p.id,
        fiche: ficheComplete(p)
      })
    }, "Modifier")));
  }))), edition && /*#__PURE__*/React.createElement(Fenetre, {
    titre: edition.id ? `Fiche de ${nomComplet(edition.fiche)}` : 'Nouveau plongeur',
    large: true,
    onFermer: () => setEdition(null),
    pied: /*#__PURE__*/React.createElement(React.Fragment, null, edition.id && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "btn danger",
      onClick: supprimer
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
// Plongeurs et porteurs présents sur le secours
const Participants = ({
  etat,
  agir,
  montrer,
  verrouille
}) => {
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
      onglet: 'fichier',
      filtre: '',
      choisi: null,
      fiche: ficheComplete(),
      role: 'plongeur',
      garder: true
    });
  };
  const presents = etat.participants.filter(p => !p.depart);
  const partis = etat.participants.filter(p => p.depart);
  const dejaLa = new Set(presents.map(p => p.plongeurId).filter(Boolean));
  const valider = async () => {
    try {
      if (ajout.onglet === 'fichier') {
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
  const confirmer = (texte, action) => {
    if (window.confirm(texte)) agir(action).catch(e => montrer(e.message, 'erreur'));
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
    }, "non renseign\xE9")), /*#__PURE__*/React.createElement("td", null, heureEtJour(p.arrivee, maintenant), p.depart && /*#__PURE__*/React.createElement("div", {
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
    }, "Fiche"), !p.depart && p.role === 'plongeur' && /*#__PURE__*/React.createElement("button", {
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
      onClick: () => confirmer(`Enregistrer le départ de ${nomComplet(p.fiche)} du secours ?`, {
        type: 'participant-depart',
        id: p.id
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
      onClick: () => confirmer(`Retirer ${nomComplet(p.fiche)} de la liste ? (seulement s'il a été inscrit par erreur)`, {
        type: 'participant-retirer',
        id: p.id
      })
    }, "\u2715"))));
  };
  const nbPlongeurs = presents.filter(p => p.role === 'plongeur').length;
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
  }, "+ Nouvelle personne")), ajout.onglet === 'fichier' ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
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
  }), " Reporter aussi les modifications dans le fichier des plongeurs")), sortie && /*#__PURE__*/React.createElement(Fenetre, {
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
const CATEGORIES_MC = ['Plongeurs', 'Gaz', 'Charges', 'Incident', 'Divers'];
const POUR_LE_PC = ['Gaz', 'Charges', 'Incident'];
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
  }, POUR_LE_PC.includes(saisie.categorie) ? `Ligne « ${saisie.categorie} » : elle sera transmise au PC (liaison prévue au lot 5).` : `Ligne « ${saisie.categorie} » : elle reste sur ce poste.`)), /*#__PURE__*/React.createElement("div", {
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
// ---- Secours.jsx
// Page d'un secours : en-tête, onglets, sauvegardes, export, impression, clôture
const ONGLETS = [['participants', '🤿 Plongeurs et porteurs'], ['mc', '📋 Main courante plongée']];
const Secours = ({
  id,
  onRetour,
  montrer
}) => {
  const [etat, setEtat] = useState(null);
  const [onglet, setOnglet] = useState('participants');
  const [infos, setInfos] = useState(null); // édition de l'en-tête
  const [sauvegardes, setSauvegardes] = useState(null);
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
  if (!etat) return /*#__PURE__*/React.createElement("div", {
    className: "page"
  }, /*#__PURE__*/React.createElement("p", null, "Chargement\u2026"));
  const s = etat.secours;
  const verrouille = !!s.cloture;
  const sauvegarder = () => api.sauvegarder(id).then(() => montrer('Sauvegarde faite')).catch(e => montrer(e.message, 'erreur'));
  const ouvrirSauvegardes = () => api.sauvegardes(id).then(setSauvegardes).catch(e => montrer(e.message, 'erreur'));
  const restaurer = async nom => {
    if (!window.confirm('Remettre le secours dans l\'état de cette sauvegarde ?\nL\'état actuel est d\'abord sauvegardé.')) return;
    try {
      setEtat(await api.restaurer(id, nom));
      setSauvegardes(null);
      montrer('Sauvegarde remise en place');
    } catch (e) {
      montrer(e.message, 'erreur');
    }
  };
  const cloturer = () => {
    if (!window.confirm('Clôturer le poste plongée ? Plus aucune saisie ne sera possible, sauf après « Rouvrir ».')) return;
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
    className: "page"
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
  }, "modifier")), verrouille && /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement(Badge, {
    type: "clos"
  }, "\uD83D\uDD12 Cl\xF4tur\xE9 le ", dateCourte(s.cloture.le), " \xE0 ", heureCourte(s.cloture.le), " par ", s.cloture.par))), /*#__PURE__*/React.createElement("div", {
    className: "boutons non-imprime"
  }, /*#__PURE__*/React.createElement("button", {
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
  }, "SSF Plong\xE9e \u2014 ", ONGLETS.find(o => o[0] === onglet)[1].replace(/^\S+ /, ''), " \u2014 imprim\xE9 le ", dateCourte(new Date().toISOString()), " \xE0 ", heureCourte(new Date().toISOString())), /*#__PURE__*/React.createElement("div", {
    className: "onglets non-imprime",
    role: "tablist"
  }, ONGLETS.map(([k, l]) => /*#__PURE__*/React.createElement("button", {
    key: k,
    type: "button",
    role: "tab",
    "aria-selected": onglet === k,
    onClick: () => setOnglet(k)
  }, l))), onglet === 'participants' && /*#__PURE__*/React.createElement(Participants, {
    etat: etat,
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
// Accueil : liste des secours de ce poste, nouveau secours, import, fichier des plongeurs
const Accueil = ({
  onOuvrir,
  onFichier,
  montrer,
  version
}) => {
  const [liste, setListe] = useState(null);
  const [nouveau, setNouveau] = useState(null);
  const champFichier = useRef(null);
  useEffect(() => {
    api.listeSecours().then(setListe).catch(e => montrer(e.message, 'erreur'));
  }, [montrer]);
  const creer = async () => {
    try {
      const etat = await api.creerSecours(nouveau);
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
  const ouverts = (liste || []).filter(s => !s.cloture);
  const clos = (liste || []).filter(s => s.cloture);
  const carte = s => /*#__PURE__*/React.createElement("button", {
    key: s.id,
    type: "button",
    className: "carte-secours",
    onClick: () => onOuvrir(s.id)
  }, /*#__PURE__*/React.createElement("strong", null, s.nom), s.commune && /*#__PURE__*/React.createElement("span", null, " \u2014 ", s.commune), /*#__PURE__*/React.createElement("span", {
    className: "discret-texte"
  }, "du ", dateCourte(s.dateDebut), " \xB7 ", s.gestionnaire, " \xB7 ", s.nbParticipants, " pr\xE9sents \xB7 ", s.nbLignes, " lignes"), s.cloture && /*#__PURE__*/React.createElement(Badge, {
    type: "clos"
  }, "cl\xF4tur\xE9"));
  return /*#__PURE__*/React.createElement("div", {
    className: "page"
  }, /*#__PURE__*/React.createElement("div", {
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
  }, "+ Nouveau secours"))), liste && liste.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "vide"
  }, "Aucun secours sur ce poste. Commencez par \xAB + Nouveau secours \xBB."), ouverts.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "En cours"), /*#__PURE__*/React.createElement("div", {
    className: "cartes"
  }, ouverts.map(carte))), clos.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Cl\xF4tur\xE9s"), /*#__PURE__*/React.createElement("div", {
    className: "cartes"
  }, clos.map(carte))), nouveau && /*#__PURE__*/React.createElement(Fenetre, {
    titre: "Nouveau secours",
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
  }, /*#__PURE__*/React.createElement(Champ, {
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
// Écran principal : accueil, fichier des plongeurs ou secours ouvert
const App = () => {
  const [vue, setVue] = useState(() => {
    const dernier = sessionStorage.getItem('ssf_plongee_vue');
    return dernier ? JSON.parse(dernier) : {
      page: 'accueil'
    };
  });
  const [version, setVersion] = useState('');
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
  return /*#__PURE__*/React.createElement(React.Fragment, null, vue.page === 'accueil' && /*#__PURE__*/React.createElement(Accueil, {
    version: version,
    montrer: montrer,
    onOuvrir: id => setVue({
      page: 'secours',
      id
    }),
    onFichier: () => setVue({
      page: 'fichier'
    })
  }), vue.page === 'fichier' && /*#__PURE__*/React.createElement(FichierPlongeurs, {
    montrer: montrer,
    onRetour: accueil
  }), vue.page === 'secours' && /*#__PURE__*/React.createElement(Secours, {
    key: vue.id,
    id: vue.id,
    montrer: montrer,
    onRetour: accueil
  }), message);
};
ReactDOM.render( /*#__PURE__*/React.createElement(App, null), document.getElementById('racine'));