// Fichier permanent des plongeurs : saisis une fois, repris à chaque secours
const FichierPlongeurs = ({ onRetour, montrer }) => {
    const [fichier, setFichier] = useState(null);
    const [edition, setEdition] = useState(null); // { id, fiche }
    const [filtre, setFiltre] = useState('');

    const charger = useCallback(() => api.plongeurs().then(setFichier).catch(e => montrer(e.message, 'erreur')), [montrer]);
    useEffect(() => { charger(); }, [charger]);

    const enregistrer = async () => {
        try {
            await api.enregistrerPlongeur(edition.id, edition.fiche);
            montrer(`${nomComplet(edition.fiche)} enregistré dans le fichier`);
            setEdition(null);
            charger();
        } catch (e) { montrer(e.message, 'erreur'); }
    };
    const supprimer = async (id, fiche) => {
        if (!(await confirmer(`Supprimer ${nomComplet(fiche)} du fichier des plongeurs ?\nLes secours où il a participé gardent sa fiche.`, { bouton: 'Supprimer', danger: true }))) return;
        try { await api.supprimerPlongeur(id); setEdition(null); montrer(`${nomComplet(fiche)} supprimé du fichier`); charger(); } catch (e) { montrer(e.message, 'erreur'); }
    };
    // Tout le fichier : une confirmation, puis SUPPRIMER à taper ; une copie datée du fichier est gardée sur le poste
    const vider = async () => {
        const n = fichier.plongeurs.length;
        if (!(await confirmer(`Supprimer les ${n} plongeur${n > 1 ? 's' : ''} du fichier ?\nLes secours gardent les fiches de leurs participants. Une copie du fichier actuel est gardée dans le dossier des données.`, { bouton: 'Continuer', danger: true }))) return;
        const mot = await demanderTexte('Dernière vérification : tapez SUPPRIMER pour vider le fichier des plongeurs.', { label: 'Tapez SUPPRIMER', bouton: 'Vider le fichier', danger: true });
        if (mot === null) return;
        if (mot.toUpperCase() !== 'SUPPRIMER') { montrer('Fichier non vidé : il fallait taper SUPPRIMER.', 'erreur'); return; }
        try { await api.viderFichier(); montrer('Fichier des plongeurs vidé'); charger(); } catch (e) { montrer(e.message, 'erreur'); }
    };

    const liste = (fichier ? fichier.plongeurs : []).filter(p =>
        !filtre || `${p.nom} ${p.prenom} ${p.club}`.toLowerCase().includes(filtre.toLowerCase()));

    return (
        <div className="page">
            <div className="page-entete">
                <div>
                    <h1>📇 Fichier des plongeurs</h1>
                    <p className="aide">Les plongeurs et porteurs du département, avec leurs qualifications et leur matériel. Ils sont repris à chaque secours. Ce fichier reste sur ce poste.</p>
                </div>
                <div className="boutons">
                    <button type="button" className="btn" onClick={onRetour}>← Accueil</button>
                    {fichier && fichier.plongeurs.length > 0 && <button type="button" className="btn danger" onClick={vider}>🗑 Vider le fichier</button>}
                    <button type="button" className="btn principal" onClick={() => setEdition({ id: null, fiche: ficheComplete() })}>+ Nouveau plongeur</button>
                </div>
            </div>
            <input className="recherche" placeholder="Rechercher un nom, un club…" value={filtre} onChange={e => setFiltre(e.target.value)} />
            {fichier && fichier.plongeurs.length === 0 && <p className="vide">Le fichier est vide. Ajoutez les plongeurs du département avec « + Nouveau plongeur ».</p>}
            {liste.length > 0 && (
                <table className="tableau">
                    <thead><tr><th>Nom</th><th>Club</th><th>Niveau</th><th>Qualifications</th><th>Certificat médical</th><th></th></tr></thead>
                    <tbody>
                        {liste.map(p => {
                            const c = etatCertificat(p.certificatMedical);
                            return (
                                <tr key={p.id}>
                                    <td><strong>{p.nom}</strong> {p.prenom}</td>
                                    <td>{p.club}</td>
                                    <td>{p.niveau}</td>
                                    <td>{libellesQualifs(p.qualifications).map(q => <Badge key={q}>{q}</Badge>)}</td>
                                    <td>{c ? <span className={c.expire ? 'alerte' : ''}>{dateCourte(p.certificatMedical)}{c.expire ? ' ⚠' : ''}</span> : <span className="discret-texte">—</span>}</td>
                                    <td className="droite actions-ligne">
                                        <button type="button" className="btn petit" onClick={() => setEdition({ id: p.id, fiche: ficheComplete(p) })}>Modifier</button>
                                        <button type="button" className="btn discret petit" title="Supprimer du fichier" aria-label={`Supprimer ${nomComplet(p)}`} onClick={() => supprimer(p.id, p)}>🗑</button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
            {edition && (
                <Fenetre titre={edition.id ? `Fiche de ${nomComplet(edition.fiche)}` : 'Nouveau plongeur'} large onFermer={() => setEdition(null)}
                    pied={<>
                        {edition.id && <button type="button" className="btn danger" onClick={() => supprimer(edition.id, edition.fiche)}>Supprimer du fichier</button>}
                        <span className="espace" />
                        <button type="button" className="btn" onClick={() => setEdition(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrer}>Enregistrer</button>
                    </>}>
                    <FichePlongeur fiche={edition.fiche} onChange={fiche => setEdition({ ...edition, fiche })} />
                </Fenetre>
            )}
        </div>
    );
};
