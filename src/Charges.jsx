// Charges plongée (fiche SSF 086) : n°, description, destination, action, heure d'entrée, heure sur objectif, sortie
const ETAPES_CHARGE = [['entree', 'Entrée'], ['objectif', 'Sur objectif'], ['sortie', 'Sortie']];
const ETAT_CHARGE = {
    preparee: ['Préparée', ''],
    entree: ['Entrée', 'attente'],
    objectif: ['Sur objectif', 'attente'],
    sortie: ['Sortie', 'ok'],
};
const ACTIONS_PROPOSEES = ['Déposer', 'Récupérer', 'Relais', 'Aller-retour'];
const etapeDe = (c) => (c.sortie ? 'sortie' : c.objectif ? 'objectif' : c.entree ? 'entree' : 'preparee');
const chargeActiveDuBloc = (etat, blocId) => (etat.charges || []).find(c => !c.sortie && c.blocIds.includes(blocId));

const Charges = ({ etat, agir, montrer, verrouille }) => {
    const maintenant = useMaintenant();
    const [edition, setEdition] = useState(null); // { id?, description, destination, action, blocIds }
    const [etape, setEtape] = useState(null);     // { id, etape, libelle, heure }
    const [voirSorties, setVoirSorties] = useState(true);
    const charges = etat.charges || [];
    const blocs = etat.blocs || [];
    const bloc = (id) => blocs.find(b => b.id === id) || { numero: '?' };
    const destinations = [...new Set(charges.map(c => c.destination).filter(Boolean))];
    const visibles = charges.filter(c => voirSorties || !c.sortie);
    const enCours = charges.filter(c => !c.sortie).length;

    const enregistrer = () => {
        const { id, ...champs } = edition;
        agir(id ? { type: 'charge-modifier', id, champs } : { type: 'charge-ajouter', champs })
            .then(() => { montrer(id ? 'Charge modifiée' : 'Charge préparée'); setEdition(null); }).catch(e => montrer(e.message, 'erreur'));
    };
    const avancer = () => agir({ type: 'charge-etape', id: etape.id, etape: etape.etape, heure: depuisChampHeure(etape.heure) })
        .then(() => setEtape(null)).catch(e => montrer(e.message, 'erreur'));
    const annulerEtape = async (c) => {
        const derniere = [...ETAPES_CHARGE].reverse().find(([k]) => c[k]);
        if (!(await confirmer(`Annuler l'étape « ${derniere[1]} » de la charge ${c.numero} (${heureCourte(c[derniere[0]])}) ?\nSeulement si elle a été saisie par erreur ; l'annulation est notée dans la main courante.`, { bouton: 'Annuler l\'étape', danger: true }))) return;
        agir({ type: 'charge-annuler-etape', id: c.id }).catch(e => montrer(e.message, 'erreur'));
    };
    const supprimer = async (c) => {
        if (!(await confirmer(`Supprimer la charge ${c.numero} ?\nSeulement si elle a été saisie par erreur.`, { bouton: 'Supprimer', danger: true }))) return;
        agir({ type: 'charge-supprimer', id: c.id }).catch(e => montrer(e.message, 'erreur'));
    };

    // Blocs proposés : prêts, pas déjà dans une autre charge (et ceux déjà dans la charge modifiée)
    const proposables = edition ? blocs.filter(b => (edition.id && charges.find(c => c.id === edition.id).blocIds.includes(b.id))
        || (b.etat === 'pret' && !chargeActiveDuBloc(etat, b.id))) : [];
    const blocsFiges = edition && edition.id && !!charges.find(c => c.id === edition.id).entree;
    const basculerBloc = (id) => setEdition({ ...edition, blocIds: edition.blocIds.includes(id) ? edition.blocIds.filter(x => x !== id) : [...edition.blocIds, id] });

    return (
        <div>
            <div className="barre-outils">
                <div><strong>{enCours}</strong> charge{enCours > 1 ? 's' : ''} en cours · <strong>{charges.length - enCours}</strong> sortie{charges.length - enCours > 1 ? 's' : ''}
                    {charges.some(c => c.sortie) && <> · <button type="button" className="lien" onClick={() => setVoirSorties(!voirSorties)}>{voirSorties ? 'cacher' : 'voir'} les charges sorties</button></>}
                </div>
                <span className="espace" />
                {!verrouille && <button type="button" className="btn principal" onClick={() => setEdition({ description: '', destination: '', action: '', blocIds: [] })}>+ Nouvelle charge</button>}
            </div>
            {visibles.length === 0 ? <p className="vide">Aucune charge. Préparez les charges à transporter (blocs, sacs de matériel…).</p> : (
                <table className="tableau charges">
                    <thead><tr><th>N°</th><th>Description</th><th>Destination</th><th>Action</th><th>Heure d'entrée</th><th>Heure sur objectif</th><th>Sortie</th><th className="non-imprime"></th></tr></thead>
                    <tbody>
                        {visibles.map(c => {
                            const et = etapeDe(c);
                            const suivante = ETAPES_CHARGE.find(([k]) => !c[k]);
                            return (
                                <tr key={c.id} className={c.sortie ? 'parti' : ''}>
                                    <td className="numero-charge">{c.numero}</td>
                                    <td>{c.description}
                                        {c.blocIds.length > 0 && <div className="discret-texte">🧪 {c.blocIds.map(id => { const b = bloc(id); return `${b.numero}${b.o2 != null ? ` (${Melange.nomMelange(b.o2, b.he)})` : ''}`; }).join(', ')}</div>}
                                        <div className="non-imprime"><Badge type={ETAT_CHARGE[et][1]}>{ETAT_CHARGE[et][0]}</Badge></div>
                                    </td>
                                    <td>{c.destination}</td>
                                    <td>{c.action}</td>
                                    <td>{c.entree ? heureEtJour(c.entree, maintenant) : ''}</td>
                                    <td>{c.objectif ? heureEtJour(c.objectif, maintenant) : ''}</td>
                                    <td>{c.sortie ? heureEtJour(c.sortie, maintenant) : ''}</td>
                                    <td className="actions-ligne non-imprime">
                                        {!verrouille && <>
                                            {suivante && <button type="button" className="btn petit principal" onClick={() => setEtape({ id: c.id, numero: c.numero, etape: suivante[0], libelle: suivante[1], heure: versChampHeure() })}>{suivante[1]}</button>}
                                            {!c.sortie && <button type="button" className="btn petit" onClick={() => setEdition({ id: c.id, description: c.description, destination: c.destination, action: c.action, blocIds: c.blocIds })}>Modifier</button>}
                                            {c.entree && <button type="button" className="btn discret petit" title="Annuler la dernière étape (saisie par erreur)" onClick={() => annulerEtape(c)}>↶</button>}
                                            {!c.entree && <button type="button" className="btn discret petit" aria-label={`Supprimer la charge ${c.numero}`} title="Supprimer (saisie par erreur)" onClick={() => supprimer(c)}>✕</button>}
                                        </>}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
            <p className="aide">Chaque étape (entrée, sur objectif, sortie) est notée dans la main courante et sera transmise au PC. Seuls les blocs « prêts » peuvent être mis dans une charge ; ils y restent jusqu'à sa sortie.</p>

            {edition && (
                <Fenetre large titre={edition.id ? `Charge ${charges.find(c => c.id === edition.id).numero}` : 'Nouvelle charge'} onFermer={() => setEdition(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEdition(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrer}>Enregistrer</button></>}>
                    <Champ label="Description"><input value={edition.description} onChange={e => setEdition({ ...edition, description: e.target.value })} placeholder="ex. : 2 blocs relais + sac de dévidoirs" autoFocus /></Champ>
                    <div className="ligne-champs">
                        <Champ label="Destination"><input list="destinations-charges" value={edition.destination} onChange={e => setEdition({ ...edition, destination: e.target.value })} placeholder="ex. : siphon 1, vasque, relais S2" /></Champ>
                        <Champ label="Action"><input list="actions-charges" value={edition.action} onChange={e => setEdition({ ...edition, action: e.target.value })} placeholder="ex. : déposer, récupérer" /></Champ>
                    </div>
                    <datalist id="destinations-charges">{destinations.map(d => <option key={d} value={d} />)}</datalist>
                    <datalist id="actions-charges">{ACTIONS_PROPOSEES.map(a => <option key={a} value={a} />)}</datalist>
                    <fieldset>
                        <legend>Blocs de la charge <small>{blocsFiges ? '(charge entrée : les blocs ne changent plus)' : '(seulement les blocs prêts et libres)'}</small></legend>
                        {proposables.length === 0 ? <p className="aide">Aucun bloc prêt et libre. Un bloc doit être testé ou analysé (onglet Bouteilles et gaz) avant d'aller dans une charge.</p> : (
                            <div className="liste-blocs-charge">
                                {proposables.map(b => (
                                    <label key={b.id} className="case">
                                        <input type="checkbox" checked={edition.blocIds.includes(b.id)} disabled={blocsFiges} onChange={() => basculerBloc(b.id)} />
                                        <strong>{b.numero}</strong> {Melange.nomMelange(b.o2, b.he)}{b.pression != null ? ` · ${b.pression} b` : ''}{b.volume ? ` · ${b.volume} L` : ''}
                                        <span className="discret-texte">{b.proprietaire}</span>
                                    </label>
                                ))}
                            </div>
                        )}
                    </fieldset>
                </Fenetre>
            )}
            {etape && (
                <Fenetre titre={`Charge ${etape.numero} : ${etape.libelle.toLowerCase()}`} onFermer={() => setEtape(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEtape(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={avancer}>Enregistrer</button></>}>
                    <Champ label="Heure" aide="Maintenant par défaut ; modifiable si l'étape a eu lieu plus tôt."><input type="datetime-local" value={etape.heure} onChange={e => setEtape({ ...etape, heure: e.target.value })} /></Champ>
                </Fenetre>
            )}
        </div>
    );
};
