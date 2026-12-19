// Page d'un secours : en-tête, onglets, sauvegardes, export, impression, clôture
// Onglets en trois parties, chacune de sa couleur : ce qu'on vérifie avant d'engager, ce qu'on suit
// pendant le secours, ce qu'on consigne ou consulte
const GROUPES_ONGLETS = [
    ['controle', 'Contrôle', [
        ['participants', '🤿 Plongeurs et porteurs'],
        ['gaz', '🧪 Bouteilles et gaz'],
        ['materiel', '🧰 Matériel'],
    ]],
    ['operationnel', 'Opérationnel', [
        ['equipes', '🌊 Équipes plongée'],
        ['temps', '⏱ Temps des plongeurs'],
        ['charges', '📦 Charges'],
    ]],
    ['informations', 'Informations', [
        ['mc', '📋 Main courante'],
        ['caissons', '🏥 Caissons'],
    ]],
];
const ONGLETS = GROUPES_ONGLETS.flatMap(([, , o]) => o);

const Secours = ({ id, onRetour, montrer }) => {
    const [etat, setEtat] = useState(null);
    const [onglet, setOnglet] = useState(null);
    const [infos, setInfos] = useState(null);           // édition de l'en-tête
    const [sauvegardes, setSauvegardes] = useState(null);
    const maintenant = useMaintenant(15000);
    const [liaison, setLiaison] = useLiaison();
    const [fenetreLiaison, setFenetreLiaison] = useState(false);
    // Derniers appels des équipes depuis un point phone, notés au PC (liaison de ce secours)
    const contactsPC = (liaison && liaison.secoursId === id && liaison.contactsPC) || {};
    // Lignes parties au PC (ou en attente) : le serveur a changé leur état, on relit le secours
    const repere = liaison && liaison.secoursId === id ? `${liaison.enAttente}/${liaison.recues}/${liaison.statut}` : '';
    useEffect(() => { if (repere) api.secours(id).then(setEtat).catch(() => {}); }, [repere, id]);

    useEffect(() => { api.secours(id).then(setEtat).catch(e => { montrer(e.message, 'erreur'); onRetour(); }); }, [id, montrer, onRetour]);

    // Toute modification passe par une action envoyée au serveur, qui renvoie le nouvel état
    const agir = useCallback(async (action) => {
        const nouveau = await api.action(id, action);
        setEtat(nouveau);
        return nouveau;
    }, [id]);

    // À l'ouverture : les équipes si une est en plongée ou dans l'exondé, sinon les plongeurs et porteurs
    useEffect(() => {
        if (etat && !onglet) setOnglet((etat.equipes || []).some(q => q.entree && !q.sortie) ? 'equipes' : 'participants');
    }, [etat, onglet]);

    if (!etat || !onglet) return <div className="page"><p>Chargement…</p></div>;
    const s = etat.secours;
    const verrouille = !!s.cloture;

    const sauvegarder = () => api.sauvegarder(id).then(() => montrer('Sauvegarde faite')).catch(e => montrer(e.message, 'erreur'));
    const ouvrirSauvegardes = () => api.sauvegardes(id).then(setSauvegardes).catch(e => montrer(e.message, 'erreur'));
    const restaurer = async (nom) => {
        if (!(await confirmer('Remettre le secours dans l\'état de cette sauvegarde ?\nL\'état actuel est d\'abord sauvegardé.', { bouton: 'Remettre en place' }))) return;
        try { setEtat(await api.restaurer(id, nom)); setSauvegardes(null); montrer('Sauvegarde remise en place'); } catch (e) { montrer(e.message, 'erreur'); }
    };
    const cloturer = async () => {
        if (!(await confirmer('Clôturer le poste plongée ?\nPlus aucune saisie ne sera possible, sauf après « Rouvrir ».', { bouton: 'Clôturer', danger: true }))) return;
        agir({ type: 'cloturer' }).then(() => api.sauvegarder(id)).catch(e => montrer(e.message, 'erreur'));
    };
    const enregistrerInfos = () => agir({ type: 'secours-modifier', champs: infos }).then(() => setInfos(null)).catch(e => montrer(e.message, 'erreur'));
    const nomSauvegarde = (n) => { const iso = n.replace(/\.json$/, '').replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, 'T$1:$2:$3.$4Z'); return `${dateCourte(iso)} à ${heureCourte(iso)}`; };

    return (
        <div className={'page' + (s.exercice ? ' en-exercice' : '')}>
            <div className="page-entete">
                <div>
                    <h1>{s.nom}{s.commune && <span className="sous-titre"> — {s.commune}</span>}</h1>
                    <p className="aide">Secours du {dateCourte(s.dateDebut)} · gestionnaire plongée : <strong>{s.gestionnaire}</strong>
                        {!verrouille && <button type="button" className="lien" onClick={() => setInfos({ nom: s.nom, commune: s.commune, gestionnaire: s.gestionnaire })}>modifier</button>}
                    </p>
                    {s.exercice && <p className="marque-exercice">🎓 EXERCICE</p>}
                    {verrouille && <p><Badge type="clos">🔒 Clôturé le {dateCourte(s.cloture.le)} à {heureCourte(s.cloture.le)} par {s.cloture.par}</Badge></p>}
                </div>
                <div className="boutons non-imprime">
                    <button type="button" className="btn liaison" onClick={() => setFenetreLiaison(true)} title="Liaison avec le PC (application SSF)">📡 <Badge type={resumeLiaison(liaison, id)[1]}>{resumeLiaison(liaison, id)[0]}</Badge></button>
                    <button type="button" className="btn" onClick={onRetour}>← Accueil</button>
                    <button type="button" className="btn" onClick={sauvegarder}>💾 Sauvegarder</button>
                    <button type="button" className="btn" onClick={ouvrirSauvegardes}>Sauvegardes</button>
                    <a className="btn" href={api.adresseExport(id)} download>⬇ Exporter</a>
                    <button type="button" className="btn" onClick={() => window.print()}>🖨 Imprimer</button>
                    {verrouille
                        ? <button type="button" className="btn" onClick={() => agir({ type: 'rouvrir' }).catch(e => montrer(e.message, 'erreur'))}>Rouvrir</button>
                        : <button type="button" className="btn danger" onClick={cloturer}>Clôturer</button>}
                </div>
            </div>
            <div className="imprime-seulement entete-impression">SSF Plongée{s.exercice ? ' — EXERCICE' : ''} — {ONGLETS.find(o => o[0] === onglet)[1].replace(/^\S+ /, '')} — imprimé le {dateCourte(new Date().toISOString())} à {heureCourte(new Date().toISOString())}</div>
            {liaison && liaison.actif && liaison.secoursId === id && liaison.discordance && (
                <div className="bandeau-retard non-imprime" role="alert">
                    ⚠ {texteDiscordance(liaison)}
                    <button type="button" className="btn petit" onClick={() => setFenetreLiaison(true)}>Voir la liaison</button>
                </div>
            )}
            {(etat.equipes || []).map(q => [q, alerteEquipe(q, maintenant, contactsPC)]).filter(([, a]) => a).map(([q, a]) => (
                <div key={q.id} className="bandeau-retard non-imprime" role="alert">
                    ⚠ Équipe PL {q.numero} {a.texte}
                    {onglet !== 'equipes' && <button type="button" className="btn petit" onClick={() => setOnglet('equipes')}>Voir les équipes</button>}
                </div>
            ))}
            <div className="onglets groupes non-imprime">
                {GROUPES_ONGLETS.map(([g, titre, liste]) => (
                    <div key={g} className={`groupe-onglets ${g}${liste.some(([k]) => k === onglet) ? ' actif' : ''}`}>
                        <div className="titre-groupe">{titre}</div>
                        <div role="tablist" aria-label={titre}>
                            {liste.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)}>{l}</button>)}
                        </div>
                    </div>
                ))}
            </div>
            {onglet === 'participants' && <Participants etat={etat} agir={agir} montrer={montrer} verrouille={verrouille}
                sauveteursPC={liaison && liaison.actif && liaison.secoursId === id && liaison.statut === 'connectee' ? liaison.sauveteursPC : null}
                onActualiserPC={() => api.actualiserLiaison().then(setLiaison).then(() => setTimeout(() => api.liaison().then(setLiaison), 800)).catch(e => montrer(e.message, 'erreur'))} />}
            {onglet === 'gaz' && <Gaz etat={etat} agir={agir} montrer={montrer} verrouille={verrouille} />}
            {onglet === 'equipes' && <Equipes etat={etat} agir={agir} montrer={montrer} verrouille={verrouille} equipesPC={liaison && liaison.actif && liaison.secoursId === id ? liaison.equipesPC : []} contactsPC={contactsPC} />}
            {fenetreLiaison && <FenetreLiaison liaison={liaison} secoursId={id} nomSecours={s.nom} montrer={montrer} onChange={setLiaison} onFermer={() => setFenetreLiaison(false)} />}
            {onglet === 'temps' && <Temps etat={etat} agir={agir} montrer={montrer} verrouille={verrouille} />}
            {onglet === 'charges' && <Charges etat={etat} agir={agir} montrer={montrer} verrouille={verrouille} />}
            {onglet === 'materiel' && <Materiel etat={etat} agir={agir} montrer={montrer} verrouille={verrouille} />}
            {onglet === 'caissons' && <Caissons agir={agir} montrer={montrer} verrouille={verrouille} />}
            {onglet === 'mc' && <MainCourante etat={etat} agir={agir} montrer={montrer} verrouille={verrouille} />}

            {infos && (
                <Fenetre titre="Informations du secours" onFermer={() => setInfos(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setInfos(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrerInfos}>Enregistrer</button></>}>
                    <Champ label="Cavité"><input value={infos.nom} onChange={e => setInfos({ ...infos, nom: e.target.value })} /></Champ>
                    <Champ label="Commune"><input value={infos.commune} onChange={e => setInfos({ ...infos, commune: e.target.value })} /></Champ>
                    <Champ label="Gestionnaire plongée" aide="Un changement (relève) est noté dans la main courante plongée."><input value={infos.gestionnaire} onChange={e => setInfos({ ...infos, gestionnaire: e.target.value })} /></Champ>
                </Fenetre>
            )}
            {sauvegardes && (
                <Fenetre titre="Sauvegardes de ce secours" onFermer={() => setSauvegardes(null)}>
                    <p className="aide">Une sauvegarde est faite automatiquement toutes les 5 minutes s'il y a eu des changements, et à la fermeture du programme. Les 20 plus récentes sont gardées.</p>
                    {sauvegardes.length === 0 ? <p className="vide">Aucune sauvegarde pour l'instant.</p> : (
                        <table className="tableau"><tbody>
                            {sauvegardes.map(n => <tr key={n}><td>{nomSauvegarde(n)}</td><td className="droite"><button type="button" className="btn petit" onClick={() => restaurer(n)}>Remettre en place</button></td></tr>)}
                        </tbody></table>
                    )}
                </Fenetre>
            )}
        </div>
    );
};
