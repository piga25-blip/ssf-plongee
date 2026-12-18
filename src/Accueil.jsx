// Accueil : liste des secours de ce poste, nouveau secours, import, fichier des plongeurs
const Accueil = ({ onOuvrir, onFichier, onCaissons, montrer, version }) => {
    const [liste, setListe] = useState(null);
    const [nouveau, setNouveau] = useState(null);
    const champFichier = useRef(null);

    useEffect(() => { api.listeSecours().then(setListe).catch(e => montrer(e.message, 'erreur')); }, [montrer]);

    const creer = async () => {
        try {
            const etat = await api.creerSecours(nouveau);
            localStorage.setItem('ssf_plongee_gestionnaire', nouveau.gestionnaire);
            onOuvrir(etat.secours.id);
        } catch (e) { montrer(e.message, 'erreur'); }
    };

    const importer = async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        try {
            const contenu = JSON.parse(await f.text());
            const etat = await api.importer(contenu);
            montrer(`Secours « ${etat.secours.nom} » importé`);
            onOuvrir(etat.secours.id);
        } catch (err) { montrer(err instanceof SyntaxError ? 'Ce fichier n\'est pas un export de SSF Plongée.' : err.message, 'erreur'); }
    };

    const ouverts = (liste || []).filter(s => !s.cloture);
    const clos = (liste || []).filter(s => s.cloture);
    const carte = (s) => (
        <button key={s.id} type="button" className="carte-secours" onClick={() => onOuvrir(s.id)}>
            <strong>{s.nom}</strong>{s.commune && <span> — {s.commune}</span>}
            <span className="discret-texte">du {dateCourte(s.dateDebut)} · {s.gestionnaire} · {s.nbParticipants} présents · {s.nbLignes} lignes</span>
            {s.cloture && <Badge type="clos">clôturé</Badge>}
        </button>
    );

    return (
        <div className="page">
            <div className="page-entete">
                <div>
                    <h1>🤿 SSF Plongée</h1>
                    <p className="aide">Préparation et contrôle des plongeurs, des gaz et des charges par le gestionnaire plongée. Version {version}.</p>
                </div>
                <div className="boutons">
                    <button type="button" className="btn" onClick={onFichier}>📇 Fichier des plongeurs</button>
                    <button type="button" className="btn" onClick={onCaissons}>🏥 Caissons hyperbares</button>
                    <button type="button" className="btn" onClick={() => champFichier.current.click()}>⬆ Importer un secours</button>
                    <input ref={champFichier} type="file" accept=".json,application/json" hidden onChange={importer} />
                    <button type="button" className="btn principal" onClick={() => setNouveau({ nom: '', commune: '', dateDebut: new Date().toISOString().slice(0, 10), gestionnaire: localStorage.getItem('ssf_plongee_gestionnaire') || '' })}>+ Nouveau secours</button>
                </div>
            </div>
            {liste && liste.length === 0 && <p className="vide">Aucun secours sur ce poste. Commencez par « + Nouveau secours ».</p>}
            {ouverts.length > 0 && <><h2>En cours</h2><div className="cartes">{ouverts.map(carte)}</div></>}
            {clos.length > 0 && <><h2>Clôturés</h2><div className="cartes">{clos.map(carte)}</div></>}

            {nouveau && (
                <Fenetre titre="Nouveau secours" onFermer={() => setNouveau(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setNouveau(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={creer}>Ouvrir le poste plongée</button></>}>
                    <Champ label="Cavité"><input autoFocus value={nouveau.nom} onChange={e => setNouveau({ ...nouveau, nom: e.target.value })} /></Champ>
                    <Champ label="Commune"><input value={nouveau.commune} onChange={e => setNouveau({ ...nouveau, commune: e.target.value })} /></Champ>
                    <Champ label="Date de début"><input type="date" value={nouveau.dateDebut} onChange={e => setNouveau({ ...nouveau, dateDebut: e.target.value })} /></Champ>
                    <Champ label="Gestionnaire plongée"><input value={nouveau.gestionnaire} onChange={e => setNouveau({ ...nouveau, gestionnaire: e.target.value })} /></Champ>
                </Fenetre>
            )}
        </div>
    );
};
