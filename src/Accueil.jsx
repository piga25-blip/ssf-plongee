// Accueil : liste des secours de ce poste (réels ou exercices selon le mode), nouveau secours, import,
// suppression, fichier des plongeurs
const Accueil = ({ onOuvrir, onFichier, onCaissons, montrer, version, mode, onChangerMode }) => {
    const [liste, setListe] = useState(null);
    const [nouveau, setNouveau] = useState(null);
    const champFichier = useRef(null);
    const exercice = mode === 'exercice';

    const charger = useCallback(() => api.listeSecours().then(setListe).catch(e => montrer(e.message, 'erreur')), [montrer]);
    useEffect(() => { charger(); }, [charger]);

    // Exercice : une confirmation. Secours réel : une confirmation, puis le nom de la cavité à taper.
    const supprimer = async (s) => {
        const nomS = `${s.nom}${s.commune ? ` (${s.commune})` : ''}`;
        let confirmation = '';
        if (s.exercice) {
            if (!(await confirmer(`Supprimer l'exercice « ${nomS} » ?\nIl part dans la corbeille du dossier des données (récupérable à la main), avec ses sauvegardes.`, { bouton: 'Supprimer', danger: true }))) return;
        } else {
            if (!(await confirmer(`⚠ Supprimer le SECOURS RÉEL « ${nomS} » du ${dateCourte(s.dateDebut)} ?\n${s.cloture ? 'Il est clôturé.' : 'Il n\'est PAS clôturé : il est peut-être encore en cours.'} Pensez à l'exporter avant : la main courante et les fiches sont des documents du secours.\nIl part dans la corbeille du dossier des données (récupérable à la main), avec ses sauvegardes.`, { bouton: 'Continuer', danger: true }))) return;
            confirmation = await demanderTexte(`Dernière vérification : tapez le nom de la cavité pour supprimer ce secours réel.\nNom attendu : ${s.nom}`, { label: 'Nom de la cavité', bouton: 'Supprimer définitivement', danger: true });
            if (!confirmation) return;
        }
        try {
            await api.supprimerSecours(s.id, confirmation);
            montrer(`${s.exercice ? 'Exercice' : 'Secours'} « ${s.nom} » supprimé`);
            charger();
        } catch (e) { montrer(e.message, 'erreur'); }
    };

    const creer = async () => {
        try {
            const etat = await api.creerSecours({ ...nouveau, exercice });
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

    const duMode = (liste || []).filter(s => !!s.exercice === exercice);
    const autres = (liste || []).length - duMode.length;
    const ouverts = duMode.filter(s => !s.cloture);
    const clos = duMode.filter(s => s.cloture);
    const carte = (s) => (
        <div key={s.id} className="carte-secours-cadre">
            <button type="button" className="carte-secours" onClick={() => onOuvrir(s.id)}>
                <strong>{s.nom}</strong>{s.commune && <span> — {s.commune}</span>}
                <span className="discret-texte">du {dateCourte(s.dateDebut)} · {s.gestionnaire} · {s.nbParticipants} présents · {s.nbLignes} lignes</span>
                {s.cloture && <Badge type="clos">clôturé</Badge>}
            </button>
            <button type="button" className="btn discret petit supprimer-secours" title={`Supprimer ${s.exercice ? 'cet exercice' : 'ce secours'}`} aria-label={`Supprimer ${s.nom}`} onClick={() => supprimer(s)}>🗑</button>
        </div>
    );

    return (
        <div className="page">
            <div className={`bandeau-mode ${mode}`}>
                {exercice ? '🎓 EXERCICE' : '🚨 OPÉRATIONNEL — secours réels'}
                <span className="espace" />
                <button type="button" className="btn petit" onClick={onChangerMode}>Changer</button>
            </div>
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
                    <button type="button" className="btn principal" onClick={() => setNouveau({ nom: '', commune: '', dateDebut: new Date().toISOString().slice(0, 10), gestionnaire: localStorage.getItem('ssf_plongee_gestionnaire') || '' })}>{exercice ? '+ Nouvel exercice' : '+ Nouveau secours'}</button>
                </div>
            </div>
            {liste && duMode.length === 0 && <p className="vide">{exercice ? 'Aucun exercice sur ce poste. Commencez par « + Nouvel exercice ».' : 'Aucun secours sur ce poste. Commencez par « + Nouveau secours ».'}</p>}
            {ouverts.length > 0 && <><h2>En cours</h2><div className="cartes">{ouverts.map(carte)}</div></>}
            {clos.length > 0 && <><h2>Clôturés</h2><div className="cartes">{clos.map(carte)}</div></>}
            {autres > 0 && <p className="aide">{autres} {exercice ? `secours réel${autres > 1 ? 's' : ''}` : `exercice${autres > 1 ? 's' : ''}`} aussi sur ce poste : bouton « Changer » en haut.</p>}

            {nouveau && (
                <Fenetre titre={exercice ? 'Nouvel exercice' : 'Nouveau secours (réel)'} onFermer={() => setNouveau(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setNouveau(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={creer}>Ouvrir le poste plongée</button></>}>
                    {exercice && <p className="aide">🎓 Exercice : il sera marqué EXERCICE partout, et rangé à part des secours réels.</p>}
                    <Champ label="Cavité"><input autoFocus value={nouveau.nom} onChange={e => setNouveau({ ...nouveau, nom: e.target.value })} /></Champ>
                    <Champ label="Commune"><input value={nouveau.commune} onChange={e => setNouveau({ ...nouveau, commune: e.target.value })} /></Champ>
                    <Champ label="Date de début"><input type="date" value={nouveau.dateDebut} onChange={e => setNouveau({ ...nouveau, dateDebut: e.target.value })} /></Champ>
                    <Champ label="Gestionnaire plongée"><input value={nouveau.gestionnaire} onChange={e => setNouveau({ ...nouveau, gestionnaire: e.target.value })} /></Champ>
                </Fenetre>
            )}
        </div>
    );
};
