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
            <Dialogues />
            {message}
        </>
    );
};

ReactDOM.render(<App />, document.getElementById('racine'));
