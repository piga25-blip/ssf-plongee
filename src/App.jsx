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
    if (maj.statut === 'telechargement') return <div className="bandeau-maj non-imprime">⬇ Téléchargement de la version {maj.version} ({maj.pourcent} %)…</div>;
    const installer = async () => {
        if (!(await confirmer(`Installer la version ${maj.version} maintenant ?\nLe programme se ferme puis redémarre (environ une minute). Vos données sont gardées.`, { bouton: 'Installer' }))) return;
        setInstallation(true);
        api.installerMiseAJour().catch(() => setInstallation(false));
    };
    return (
        <div className="bandeau-maj pret non-imprime">
            {installation ? 'Installation en cours… le programme va redémarrer.' : <>✓ Version {maj.version} prête. <button type="button" className="btn petit principal" onClick={installer}>Installer et redémarrer</button></>}
        </div>
    );
};

// Écran principal : accueil, fichier des plongeurs ou secours ouvert
const App = () => {
    const [vue, setVue] = useState(() => {
        const dernier = sessionStorage.getItem('ssf_plongee_vue');
        return dernier ? JSON.parse(dernier) : { page: 'accueil' };
    });
    const [version, setVersion] = useState('');
    const [message, montrer] = useMessage();

    useEffect(() => { sessionStorage.setItem('ssf_plongee_vue', JSON.stringify(vue)); }, [vue]);
    useEffect(() => { api.etat().then(e => setVersion(e.version)).catch(() => {}); }, []);
    useEffect(() => {
        const s = vue.page === 'secours' ? ` — ${vue.id}` : '';
        document.title = `SSF Plongée${s}`;
    }, [vue]);

    const accueil = useCallback(() => setVue({ page: 'accueil' }), []);
    return (
        <>
            {vue.page === 'accueil' && <Accueil version={version} montrer={montrer} onOuvrir={id => setVue({ page: 'secours', id })} onFichier={() => setVue({ page: 'fichier' })} onCaissons={() => setVue({ page: 'caissons' })} />}
            {vue.page === 'caissons' && <Caissons montrer={montrer} onRetour={accueil} />}
            {vue.page === 'fichier' && <FichierPlongeurs montrer={montrer} onRetour={accueil} />}
            {vue.page === 'secours' && <Secours key={vue.id} id={vue.id} montrer={montrer} onRetour={accueil} />}
            <BandeauMiseAJour />
            <Dialogues />
            {message}
        </>
    );
};

ReactDOM.render(<App />, document.getElementById('racine'));
