// Composants communs : fenêtre, message, champ
const Fenetre = ({ titre, onFermer, children, pied, large }) => {
    useEffect(() => {
        const touche = (e) => { if (e.key === 'Escape') onFermer(); };
        window.addEventListener('keydown', touche);
        return () => window.removeEventListener('keydown', touche);
    }, [onFermer]);
    return (
        <div className="voile" onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer(); }}>
            <div className={'fenetre' + (large ? ' large' : '')} role="dialog" aria-modal="true" aria-label={titre}>
                <div className="fenetre-haut">
                    <h2>{titre}</h2>
                    <button type="button" className="btn discret" onClick={onFermer} aria-label="Fermer">✕</button>
                </div>
                <div className="fenetre-corps">{children}</div>
                {pied && <div className="fenetre-pied">{pied}</div>}
            </div>
        </div>
    );
};

// Message en bas de l'écran (info ou erreur), effacé après quelques secondes
const useMessage = () => {
    const [message, setMessage] = useState(null);
    const minuterie = useRef(null);
    const montrer = useCallback((texte, type = 'info') => {
        setMessage({ texte, type });
        clearTimeout(minuterie.current);
        minuterie.current = setTimeout(() => setMessage(null), type === 'erreur' ? 8000 : 3500);
    }, []);
    const vue = message && <div className={'message ' + message.type} role="status">{message.texte}</div>;
    return [vue, montrer];
};

// groupe : pour des boutons (une étiquette <label> leur donnerait un faux nom)
const Champ = ({ label, children, aide, large, groupe }) => {
    const Balise = groupe ? 'div' : 'label';
    return (
        <Balise className={'champ' + (large ? ' large' : '')} {...(groupe ? { role: 'group', 'aria-label': label } : {})}>
            <span className="champ-label">{label}</span>
            {children}
            {aide && <span className="champ-aide">{aide}</span>}
        </Balise>
    );
};

const Badge = ({ type, children, titre }) => <span className={'badge ' + (type || '')} title={titre}>{children}</span>;

// ---------------------------------------------------------------- questions à l'utilisateur
// Remplacent window.confirm et window.prompt : sous Windows, après une boîte du système, Electron
// ne rend plus le clavier aux cases de saisie (et prompt n'existe pas dans Electron).
// confirmer(texte, { bouton, danger }) → Promise<booléen> ; demanderTexte(question, { label, bouton }) → Promise<texte | null>
let ouvrirDialogue = null;
const confirmer = (texte, options = {}) => new Promise(resolve => ouvrirDialogue({ type: 'confirmer', texte, ...options, resolve }));
const demanderTexte = (texte, options = {}) => new Promise(resolve => ouvrirDialogue({ type: 'texte', texte, ...options, resolve }));

const Dialogues = () => {
    const [d, setD] = useState(null);
    const [valeur, setValeur] = useState('');
    useEffect(() => { ouvrirDialogue = (x) => { setValeur(x.valeur || ''); setD(x); }; return () => { ouvrirDialogue = null; }; }, []);
    const finir = useCallback((reponse) => { d.resolve(reponse); setD(null); }, [d]);
    useEffect(() => {
        if (!d) return undefined;
        // Échap ferme seulement cette question, pas la fenêtre ouverte dessous
        const touche = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); finir(d.type === 'texte' ? null : false); } };
        window.addEventListener('keydown', touche, true);
        return () => window.removeEventListener('keydown', touche, true);
    }, [d, finir]);
    if (!d) return null;
    const annuler = () => finir(d.type === 'texte' ? null : false);
    const ok = () => { if (d.type === 'texte') { if (valeur.trim()) finir(valeur.trim()); } else finir(true); };
    return (
        <div className="voile dialogue" onMouseDown={(e) => { if (e.target === e.currentTarget) annuler(); }}>
            <form className="fenetre" role="alertdialog" aria-modal="true" aria-label={d.titre || 'Question'} onSubmit={(e) => { e.preventDefault(); ok(); }}>
                <div className="fenetre-corps">
                    {d.texte.split('\n').map((l, i) => <p key={i} className={i ? 'aide' : 'question'}>{l}</p>)}
                    {d.type === 'texte' && <Champ label={d.label || 'Motif'}><input value={valeur} onChange={e => setValeur(e.target.value)} autoFocus /></Champ>}
                </div>
                <div className="fenetre-pied">
                    <span className="espace" />
                    <button type="button" className="btn" onClick={annuler} autoFocus={d.type !== 'texte'}>Annuler</button>
                    <button type="submit" className={'btn ' + (d.danger ? 'danger-plein' : 'principal')} disabled={d.type === 'texte' && !valeur.trim()}>{d.bouton || 'OK'}</button>
                </div>
            </form>
        </div>
    );
};
