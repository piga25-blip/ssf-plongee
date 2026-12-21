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
    // Mac : pas d'installation automatique, on passe par le programme d'installation
    if (maj.statut === 'manuelle') return (
        <div className="bandeau-maj pret non-imprime">
            ⬆ Version {maj.version} disponible : quittez le programme puis relancez « Installer SSF Plongée ». <a href="https://github.com/piga25-blip/ssf-plongee/releases/latest" target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>Page de téléchargement</a>
        </div>
    );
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

// Au lancement du programme : secours réels (opérationnel) ou exercices
const ChoixMode = ({ onChoisir, version }) => (
    <div className="page choix-mode">
        <h1>🤿 SSF Plongée</h1>
        <p className="aide">Version {version}. Que voulez-vous ouvrir ?</p>
        <div className="choix-mode-boutons">
            <button type="button" className="mode-bouton operationnel" onClick={() => onChoisir('operationnel')}>
                <span className="mode-icone">🚨</span><strong>Opérationnel</strong><span>Secours réels</span>
            </button>
            <button type="button" className="mode-bouton exercice" onClick={() => onChoisir('exercice')}>
                <span className="mode-icone">🎓</span><strong>Exercice</strong><span>Entraînements, formations, essais</span>
            </button>
        </div>
        <p className="aide">Le fichier des plongeurs et l'annuaire des caissons sont communs aux deux.</p>
    </div>
);

// Écran principal : choix du mode, accueil, fichier des plongeurs ou secours ouvert
const App = () => {
    const [vue, setVue] = useState(() => {
        const dernier = sessionStorage.getItem('ssf_plongee_vue');
        return dernier ? JSON.parse(dernier) : { page: 'accueil' };
    });
    const [version, setVersion] = useState('');
    // Mode choisi à chaque lancement (gardé si la fenêtre est seulement rechargée)
    const [mode, setMode] = useState(() => sessionStorage.getItem('ssf_plongee_mode'));
    const choisirMode = useCallback((m) => { if (m) sessionStorage.setItem('ssf_plongee_mode', m); else sessionStorage.removeItem('ssf_plongee_mode'); setMode(m); }, []);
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
            {!mode && <ChoixMode version={version} onChoisir={(m) => { choisirMode(m); setVue({ page: 'accueil' }); }} />}
            {mode && vue.page === 'accueil' && <Accueil version={version} montrer={montrer} mode={mode} onChangerMode={() => choisirMode(null)} onOuvrir={id => setVue({ page: 'secours', id })} onFichier={() => setVue({ page: 'fichier' })} onCaissons={() => setVue({ page: 'caissons' })} />}
            {mode && vue.page === 'caissons' && <Caissons montrer={montrer} onRetour={accueil} />}
            {mode && vue.page === 'fichier' && <FichierPlongeurs montrer={montrer} onRetour={accueil} />}
            {mode && vue.page === 'secours' && <Secours key={vue.id} id={vue.id} montrer={montrer} onRetour={accueil} />}
            <BandeauMiseAJour />
            <Dialogues />
            {message}
        </>
    );
};

ReactDOM.render(<App />, document.getElementById('racine'));
