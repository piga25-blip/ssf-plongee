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
