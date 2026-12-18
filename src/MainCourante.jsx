// Main courante plongée (SSF 092) : lignes PLG-001, PLG-002…
const CATEGORIES_MC = ['Plongeurs', 'Équipes', 'Gaz', 'Charges', 'Incident', 'Divers'];
const POUR_LE_PC = ['Équipes', 'Gaz', 'Charges', 'Incident'];
const LIBELLE_ENVOI = { local: ['Ce poste', ''], 'a-envoyer': ['À envoyer au PC', 'attente'], envoyee: ['Envoyée au PC', 'ok'] };

const MainCourante = ({ etat, agir, montrer, verrouille }) => {
    const maintenant = useMaintenant();
    const [saisie, setSaisie] = useState({ categorie: 'Incident', texte: '', heure: '', autreHeure: false });
    const [filtre, setFiltre] = useState('');
    const [correction, setCorrection] = useState(null); // { numero, texte }
    const lignes = etat.mainCourante.lignes;

    const ajouter = async (e) => {
        e.preventDefault();
        try {
            await agir({ type: 'mc-ajouter', categorie: saisie.categorie, texte: saisie.texte, heure: saisie.autreHeure ? depuisChampHeure(saisie.heure) : null });
            setSaisie({ ...saisie, texte: '', autreHeure: false });
        } catch (err) { montrer(err.message, 'erreur'); }
    };

    const visibles = lignes.filter(l => !filtre || l.categorie === filtre).slice().reverse();
    const enAttente = lignes.filter(l => l.envoi === 'a-envoyer').length;

    return (
        <div>
            {!verrouille && (
                <form className="saisie-mc" onSubmit={ajouter}>
                    <select value={saisie.categorie} onChange={e => setSaisie({ ...saisie, categorie: e.target.value })} aria-label="Catégorie">
                        {CATEGORIES_MC.map(c => <option key={c}>{c}</option>)}
                    </select>
                    <input className="texte-mc" value={saisie.texte} onChange={e => setSaisie({ ...saisie, texte: e.target.value })} placeholder="Ce qui se passe…" spellCheck="true" />
                    {saisie.autreHeure
                        ? <input type="datetime-local" value={saisie.heure} onChange={e => setSaisie({ ...saisie, heure: e.target.value })} aria-label="Heure" />
                        : <button type="button" className="btn discret" onClick={() => setSaisie({ ...saisie, autreHeure: true, heure: versChampHeure() })} title="Noter un événement passé">🕑 Autre heure</button>}
                    <button type="submit" className="btn principal" disabled={!saisie.texte.trim()}>Enregistrer</button>
                    <div className="aide pleine">{POUR_LE_PC.includes(saisie.categorie)
                        ? `Ligne « ${saisie.categorie} » : elle est transmise au PC quand la liaison est active.`
                        : `Ligne « ${saisie.categorie} » : elle reste sur ce poste.`}</div>
                </form>
            )}
            <div className="barre-outils">
                <div>{lignes.length} lignes{enAttente > 0 && <> · <Badge type="attente">{enAttente} à envoyer au PC</Badge></>}</div>
                <span className="espace" />
                <select value={filtre} onChange={e => setFiltre(e.target.value)} aria-label="Filtrer">
                    <option value="">Toutes les catégories</option>
                    {CATEGORIES_MC.map(c => <option key={c}>{c}</option>)}
                </select>
            </div>
            <table className="tableau mc">
                <thead><tr><th>N°</th><th>Heure</th><th>Catégorie</th><th>Texte</th><th>Par</th><th>Envoi</th><th className="non-imprime"></th></tr></thead>
                <tbody>
                    {visibles.map(l => {
                        const [libelle, type] = LIBELLE_ENVOI[l.envoi] || LIBELLE_ENVOI.local;
                        return (
                            <tr key={l.numero} className={'cat-' + l.categorie.toLowerCase()}>
                                <td className="numero">{l.numero}</td>
                                <td>{heureEtJour(l.heure, maintenant)}</td>
                                <td>{l.categorie}</td>
                                <td>{l.texte}{l.corrections && l.corrections.length > 0 && <div className="discret-texte" title={l.corrections.map(c => `${heureEtJour(c.le)} : « ${c.ancien} »`).join('\n')}>corrigée ({l.corrections.length})</div>}</td>
                                <td>{l.auteur}</td>
                                <td><Badge type={type}>{libelle}</Badge></td>
                                <td className="non-imprime droite">{!verrouille && <button type="button" className="btn petit discret" onClick={() => setCorrection({ numero: l.numero, texte: l.texte })}>Corriger</button>}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            {correction && (
                <Fenetre titre={`Corriger la ligne ${correction.numero}`} onFermer={() => setCorrection(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setCorrection(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={() => agir({ type: 'mc-corriger', numero: correction.numero, texte: correction.texte }).then(() => setCorrection(null)).catch(e => montrer(e.message, 'erreur'))}>Enregistrer la correction</button></>}>
                    <Champ label="Texte" large aide="L'ancien texte reste conservé dans l'historique de la ligne."><textarea rows="3" autoFocus value={correction.texte} onChange={e => setCorrection({ ...correction, texte: e.target.value })} /></Champ>
                </Fenetre>
            )}
        </div>
    );
};
