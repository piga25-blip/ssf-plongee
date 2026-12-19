// Listes déroulantes du matériel : choix prédéfinis (ci-dessous) et choix ajoutés sur ce poste (gardés
// dans listes-choix.json, repris d'un secours à l'autre). La case reste libre : on peut taper autre chose.

const LISTES_PREDEFINIES = {
    recycleur: [
        'JJ-CCR', 'rEvo', 'Divesoft Liberty', 'Liberty Sidemount', 'SF2', 'Triton', 'Megalodon', 'KISS Sidewinder',
        'Fathom', 'Hollis Prism 2', 'AP Diving Inspiration', 'AP Diving Evolution', 'Poseidon Se7en', 'xCCR',
        'Recycleur à circuit fermé électronique (eCCR)', 'Recycleur à circuit fermé manuel (mCCR)', 'Recycleur semi-fermé (SCR)',
    ],
    detendeurs: [
        'Apeks XTX50', 'Apeks XTX200', 'Apeks DST', 'Scubapro MK25 / S600', 'Scubapro MK17 / G260', 'Scubapro MK19 / D420',
        'Aqualung Legend', 'Poseidon Xstream', 'Mares 62X', 'Hollis 500SE', 'Halcyon H-75P', 'DIR Zone Ultimate',
        'Configuration sidemount (2 détendeurs)', 'Configuration bi-bouteille (2 premiers étages)', 'Détendeur de relais / déco',
    ],
    eclairage: [
        'Phare principal + 2 lampes de secours', 'Phare principal à batterie déportée', 'Lampe casque', 'Lampes de secours (2)',
        'Scubalamp', 'Light Monkey', 'Bigblue', 'Kraken', 'Tillytec', 'Ammonite', 'Mares EOS', 'Halcyon',
    ],
    ordinateur: [
        'Shearwater Perdix', 'Shearwater Petrel', 'Shearwater Teric', 'Shearwater Peregrine TX', 'Shearwater NERD 2',
        'Suunto EON Steel', 'Suunto EON Core', 'Suunto D5', 'Ratio iX3M', 'Heinrichs Weikamp OSTC', 'Garmin Descent',
        'Mares Genius', 'Scubapro G2', 'Tables MN90', 'Tables (logiciel de planification)', 'Profondimètre et montre (bottom timer)',
    ],
    combinaison: [
        'Étanche trilaminé', 'Étanche néoprène compressé', 'Étanche néoprène', 'Humide 7 mm', 'Humide 5 mm', 'Semi-étanche',
        'Sous-vêtement chauffant', 'Sous-vêtement polaire', 'Gants étanches', 'Cagoule',
    ],
    autre: [
        'Dévidoir', 'Spool (bobine)', 'Couteau / coupe-fil', 'Propulseur (scooter)', 'Casque', 'Boussole', 'Parachute de palier',
        'Ardoise et crayon', 'Flèches et cookies', 'Bouteilles de relais', 'Harnais et wing', 'Kit sidemount',
    ],
    commun: [
        'Dévidoir principal', 'Fil d\'Ariane (bobine)', 'Flèches et cookies', 'Propulseur (scooter)', 'Bouteilles de relais',
        'Compresseur', 'Booster (surpresseur)', 'Analyseur O2', 'Analyseur O2 / He', 'Bouteille d\'oxygène',
        'Bouteille d\'hélium', 'Rampe de gonflage / transfert', 'Kit d\'oxygénothérapie (O2 normobare)', 'Trousse de premiers secours',
        'Couverture de survie', 'Point chaud', 'Tente', 'Réchaud et boissons chaudes', 'Kits étanches', 'Bidons étanches',
        'Téléphone souterrain (TPS)', 'Nicola (radio)', 'Ardoises et crayons', 'Corde', 'Poulies et mousquetons',
        'Combinaisons de rechange', 'Batteries et chargeurs', 'Groupe électrogène', 'Tables de plongée', 'Civière',
    ],
};

// Choix ajoutés sur ce poste : chargés une fois, partagés par toutes les listes ouvertes
let ajoutsListes = null;
const abonnesListes = new Set();
const publierListes = (a) => { ajoutsListes = a; abonnesListes.forEach(f => f(a)); };
const useAjoutsListes = () => {
    const [a, setA] = useState(ajoutsListes || {});
    useEffect(() => {
        abonnesListes.add(setA);
        if (!ajoutsListes) api.listesChoix().then(r => publierListes(r.ajouts || {})).catch(() => {});
        return () => abonnesListes.delete(setA);
    }, []);
    return a;
};
const sansAccents = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

// Case texte avec liste déroulante : choix prédéfinis, choix ajoutés sur ce poste (retirables) et
// choix « en tête » propres à la situation (ex. : le recycleur noté sur la fiche du plongeur).
const ChoixListe = ({ liste, value, onChange, onChoisir, enTete = [], label, placeholder, disabled, autoFocus, inputRef, className }) => {
    const ajouts = useAjoutsListes();
    const [ouvert, setOuvert] = useState(false);
    const [actif, setActif] = useState(-1);
    const [filtrer, setFiltrer] = useState(false); // filtre seulement après une frappe
    const ajoutes = ajouts[liste] || [];
    const vus = new Set();
    const unique = (items) => items.filter(x => { const k = sansAccents(x.valeur); if (!x.valeur || vus.has(k)) return false; vus.add(k); return true; });
    const tous = [
        ...unique(enTete.map(v => ({ valeur: v, groupe: 'tete' }))),
        ...unique(ajoutes.map(v => ({ valeur: v, groupe: 'ajout' }))),
        ...unique((LISTES_PREDEFINIES[liste] || []).map(v => ({ valeur: v, groupe: 'predefini' }))),
    ];
    const t = sansAccents(value).trim();
    const options = filtrer && t ? tous.filter(o => sansAccents(o.valeur).includes(t)) : tous;
    const nouveau = (value || '').trim() && !tous.some(o => sansAccents(o.valeur) === t) ? value.trim() : '';
    const lignes = [...options, ...(nouveau ? [{ valeur: nouveau, groupe: 'nouveau' }] : [])];
    const idListe = useRef('liste-' + Math.random().toString(36).slice(2)).current;

    const choisir = (o) => {
        if (o.groupe === 'nouveau') {
            api.modifierListeChoix(liste, o.valeur).then(r => publierListes(r.ajouts || {})).catch(() => {});
        }
        onChange(o.valeur);
        if (onChoisir) onChoisir(o.valeur);
        setOuvert(false); setActif(-1); setFiltrer(false);
    };
    const retirer = (e, o) => {
        e.preventDefault(); e.stopPropagation();
        api.modifierListeChoix(liste, o.valeur, true).then(r => publierListes(r.ajouts || {})).catch(() => {});
    };
    const touche = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); if (!ouvert) setOuvert(true); setActif(a => Math.min(lignes.length - 1, a + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActif(a => Math.max(0, a - 1)); }
        else if (e.key === 'Enter' && ouvert && actif >= 0 && lignes[actif]) { e.preventDefault(); choisir(lignes[actif]); }
        else if (e.key === 'Escape' && ouvert) { e.stopPropagation(); setOuvert(false); }
    };
    const titreGroupe = { tete: 'Pour ce plongeur', ajout: 'Ajoutés sur ce poste', predefini: 'Liste prédéfinie' };

    return (
        <span className={'choix-liste' + (className ? ' ' + className : '')}>
            <input ref={inputRef} value={value} disabled={disabled} autoFocus={autoFocus} placeholder={placeholder} aria-label={label}
                role="combobox" aria-expanded={ouvert} aria-controls={idListe} aria-autocomplete="list"
                onChange={e => { onChange(e.target.value); setFiltrer(true); setOuvert(true); setActif(-1); }}
                onKeyDown={touche} onBlur={() => setOuvert(false)} />
            {!disabled && <button type="button" className="choix-liste-fleche" tabIndex={-1} aria-hidden="true"
                onMouseDown={e => { e.preventDefault(); e.currentTarget.previousSibling.focus(); setFiltrer(false); setOuvert(!ouvert); }}>▾</button>}
            {ouvert && lignes.length > 0 && (
                <ul className="choix-liste-options" id={idListe} role="listbox" onMouseDown={e => e.preventDefault()}>
                    {lignes.map((o, i) => (
                        <React.Fragment key={o.groupe + o.valeur}>
                            {o.groupe !== 'nouveau' && (i === 0 || lignes[i - 1].groupe !== o.groupe) && <li className="choix-liste-groupe" role="presentation">{titreGroupe[o.groupe]}</li>}
                            <li role="option" aria-selected={i === actif} className={(i === actif ? 'actif ' : '') + o.groupe} onClick={() => choisir(o)} onMouseEnter={() => setActif(i)}>
                                {o.groupe === 'nouveau' ? <>+ Ajouter « {o.valeur} » à la liste</> : o.valeur}
                                {o.groupe === 'ajout' && <button type="button" className="btn discret petit" aria-label={`Retirer ${o.valeur} de la liste`} onClick={e => retirer(e, o)}>✕</button>}
                            </li>
                        </React.Fragment>
                    ))}
                </ul>
            )}
        </span>
    );
};
