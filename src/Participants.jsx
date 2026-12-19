// Plongeurs et porteurs présents sur le secours. sauveteursPC : sauveteurs arrivés au PC (liaison
// connectée), null sinon ; ils peuvent être inscrits directement, plusieurs à la fois.
const sansAccents = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const Participants = ({ etat, agir, montrer, verrouille, sauveteursPC = null, onActualiserPC }) => {
    const [blocsDe, setBlocsDe] = useState(null);     // participant dont on ajoute les blocs
    const nbBlocs = (id) => (etat.blocs || []).filter(b => b.participantId === id && b.etat !== 'retire').length;
    const maintenant = useMaintenant();
    const [ajout, setAjout] = useState(null);       // { onglet, filtre, choisi, fiche, role, garder }
    const [edition, setEdition] = useState(null);   // { id, fiche, role, reporter, plongeurId }
    const [sortie, setSortie] = useState(null);     // { id, heure }
    const [fichier, setFichier] = useState(null);
    const [voirPartis, setVoirPartis] = useState(false);

    const ouvrirAjout = async () => {
        try { setFichier(await api.plongeurs()); } catch (e) { montrer(e.message, 'erreur'); }
        setAjout({ onglet: sauveteursPC && sauveteursPC.length ? 'pc' : 'fichier', filtre: '', choisi: null, fiche: ficheComplete(), role: 'plongeur', garder: true, choisisPC: [], plongeursSeuls: true });
    };

    const presents = etat.participants.filter(p => !p.depart);
    const partis = etat.participants.filter(p => p.depart);
    const dejaLa = new Set(presents.map(p => p.plongeurId).filter(Boolean));

    const valider = async () => {
        try {
            if (ajout.onglet === 'pc') {
                if (!ajout.choisisPC.length) return montrer('Cochez une ou plusieurs personnes dans la liste.', 'erreur');
                let n = 0;
                for (const s of sauveteursPC.filter(x => ajout.choisisPC.includes(x.id))) {
                    // Déjà dans le fichier des plongeurs (même nom et prénom) : sa fiche est reprise
                    const connu = fichier && fichier.plongeurs.find(p => sansAccents(p.nom) === sansAccents(s.nom) && sansAccents(p.prenom) === sansAccents(s.prenom));
                    let plongeurId = connu ? connu.id : null;
                    let fiche;
                    if (connu) { const { id, majLe, ...f } = connu; fiche = f; }
                    else {
                        fiche = ficheComplete({ nom: s.nom, prenom: s.prenom, club: s.ssf ? `SSF ${s.ssf}` : '' });
                        if (ajout.garder) plongeurId = (await api.enregistrerPlongeur(null, fiche)).id;
                    }
                    await agir({ type: 'participant-ajouter', plongeurId, idPC: s.id, fiche, role: ajout.role });
                    n++;
                }
                montrer(`${n} ${ajout.role === 'plongeur' ? 'plongeur' : 'porteur'}${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}`);
            } else if (ajout.onglet === 'fichier') {
                if (!ajout.choisi) return montrer('Choisissez un plongeur dans la liste.', 'erreur');
                const { id, majLe, ...fiche } = ajout.choisi;
                await agir({ type: 'participant-ajouter', plongeurId: id, fiche, role: ajout.role });
            } else {
                let plongeurId = null;
                if (ajout.garder) plongeurId = (await api.enregistrerPlongeur(null, ajout.fiche)).id;
                await agir({ type: 'participant-ajouter', plongeurId, fiche: ajout.fiche, role: ajout.role });
            }
            setAjout(null);
        } catch (e) { montrer(e.message, 'erreur'); }
    };

    const enregistrerEdition = async () => {
        try {
            await agir({ type: 'participant-modifier', id: edition.id, fiche: edition.fiche, role: edition.role });
            if (edition.reporter && edition.plongeurId) {
                try { await api.enregistrerPlongeur(edition.plongeurId, edition.fiche); }
                catch (e) { montrer('Fiche modifiée sur ce secours, mais pas dans le fichier : ' + e.message, 'erreur'); }
            }
            setEdition(null);
        } catch (e) { montrer(e.message, 'erreur'); }
    };

    const confirmerPuis = async (texte, action, options) => { if (await confirmer(texte, options)) agir(action).catch(e => montrer(e.message, 'erreur')); };

    const ligne = (p) => {
        const c = etatCertificat(p.fiche.certificatMedical, maintenant);
        const intervalle = p.derniereSortie ? maintenant - new Date(p.derniereSortie) : null;
        return (
            <tr key={p.id} className={p.depart ? 'parti' : ''}>
                <td>{p.role === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur'}</td>
                <td><strong>{p.fiche.nom}</strong> {p.fiche.prenom}<div className="discret-texte">{p.fiche.club}</div></td>
                <td>{p.fiche.niveau}<div>{libellesQualifs(p.fiche.qualifications).map(q => <Badge key={q}>{q}</Badge>)}</div></td>
                <td>{c ? <span className={c.expire ? 'alerte' : ''}>{dateCourte(p.fiche.certificatMedical)}{c.expire ? ' ⚠ plus d\'un an' : ''}</span> : <span className="alerte">non renseigné</span>}</td>
                <td>{heureEtJour(p.arrivee, maintenant)}{equipeActiveDuPlongeur(etat, p.id) && <div><Badge type={equipeActiveDuPlongeur(etat, p.id).entree ? 'eau' : ''}>{dansLExonde(equipeActiveDuPlongeur(etat, p.id)) ? '⛰ dans l\'exondé' : equipeActiveDuPlongeur(etat, p.id).entree ? '🌊 en plongée' : '🤿'} · équipe PL {equipeActiveDuPlongeur(etat, p.id).numero}</Badge></div>}{p.depart && <div className="discret-texte">parti à {heureEtJour(p.depart, maintenant)}</div>}</td>
                <td>{p.role !== 'plongeur' ? <span className="discret-texte">—</span>
                    : intervalle === null ? <span className="discret-texte">pas encore plongé</span>
                        : <span title={`Sortie de l'eau à ${heureEtJour(p.derniereSortie, maintenant)}`}><strong>{duree(intervalle)}</strong><div className="discret-texte">depuis {heureEtJour(p.derniereSortie, maintenant)}</div></span>}</td>
                <td className="droite actions-ligne">
                    {!verrouille && <>
                        <button type="button" className="btn petit" onClick={() => setEdition({ id: p.id, fiche: ficheComplete(p.fiche), role: p.role, reporter: true, plongeurId: p.plongeurId })}>Fiche</button>
                        {!p.depart && <button type="button" className="btn petit" title="Ajouter les blocs de cette personne" onClick={() => setBlocsDe(p.id)}>Blocs{nbBlocs(p.id) ? ` (${nbBlocs(p.id)})` : ''}</button>}
                        {!p.depart && p.role === 'plongeur' && <button type="button" className="btn petit" onClick={() => setSortie({ id: p.id, nom: nomComplet(p.fiche), heure: versChampHeure() })}>Sortie de l'eau</button>}
                        {!p.depart
                            ? <button type="button" className="btn petit" onClick={() => confirmerPuis(`Enregistrer le départ de ${nomComplet(p.fiche)} du secours ?`, { type: 'participant-depart', id: p.id }, { bouton: 'Départ' })}>Départ</button>
                            : <button type="button" className="btn petit" onClick={() => agir({ type: 'participant-retour', id: p.id }).catch(e => montrer(e.message, 'erreur'))}>Revenu</button>}
                        <button type="button" className="btn petit discret" title="Inscrit par erreur" onClick={() => confirmerPuis(`Retirer ${nomComplet(p.fiche)} de la liste ?\nSeulement s'il a été inscrit par erreur.`, { type: 'participant-retirer', id: p.id }, { bouton: 'Retirer', danger: true })}>✕</button>
                    </>}
                </td>
            </tr>
        );
    };

    const nbPlongeurs = presents.filter(p => p.role === 'plongeur').length;
    // Arrivés au PC pas encore inscrits ici (même identifiant du PC, ou même nom et prénom)
    const inscrits = new Set(presents.map(p => p.idPC).filter(Boolean));
    const nomsInscrits = new Set(presents.map(p => `${sansAccents(p.fiche.nom)}|${sansAccents(p.fiche.prenom)}`));
    const arrivesPC = (sauveteursPC || []).filter(s => !inscrits.has(s.id) && !nomsInscrits.has(`${sansAccents(s.nom)}|${sansAccents(s.prenom)}`));
    const choixPC = ajout ? arrivesPC.filter(s => (!ajout.plongeursSeuls || s.plongeur)
        && (!ajout.filtre || sansAccents(`${s.nomComplet} ${s.ssf} ${s.fonctions}`).includes(sansAccents(ajout.filtre)))) : [];
    const basculerPC = (id) => setAjout({ ...ajout, choisisPC: ajout.choisisPC.includes(id) ? ajout.choisisPC.filter(x => x !== id) : [...ajout.choisisPC, id] });
    const fiche = (s) => fichier && fichier.plongeurs.find(p => sansAccents(p.nom) === sansAccents(s.nom) && sansAccents(p.prenom) === sansAccents(s.prenom));
    const choixFichier = ajout && fichier ? fichier.plongeurs.filter(p => !dejaLa.has(p.id) &&
        (!ajout.filtre || `${p.nom} ${p.prenom} ${p.club}`.toLowerCase().includes(ajout.filtre.toLowerCase()))) : [];

    return (
        <div>
            <div className="barre-outils">
                <div><strong>{nbPlongeurs}</strong> plongeur{nbPlongeurs > 1 ? 's' : ''} et <strong>{presents.length - nbPlongeurs}</strong> porteur{presents.length - nbPlongeurs > 1 ? 's' : ''} présents</div>
                <span className="espace" />
                {partis.length > 0 && <label className="case"><input type="checkbox" checked={voirPartis} onChange={e => setVoirPartis(e.target.checked)} /> Voir les {partis.length} partis</label>}
                {!verrouille && <button type="button" className="btn principal" onClick={ouvrirAjout}>+ Ajouter un plongeur ou un porteur</button>}
            </div>
            {presents.length === 0 && !voirPartis
                ? <p className="vide">Personne n'est encore inscrit au poste plongée.</p>
                : (
                    <table className="tableau">
                        <thead><tr><th>Rôle</th><th>Nom</th><th>Niveau et qualifications</th><th>Certificat médical</th><th>Arrivée</th><th>Intervalle de surface</th><th></th></tr></thead>
                        <tbody>{presents.map(ligne)}{voirPartis && partis.map(ligne)}</tbody>
                    </table>
                )}
            <p className="aide">L'intervalle de surface court depuis la dernière sortie de l'eau enregistrée. Aucun calcul de décompression n'est fait.</p>

            {ajout && (
                <Fenetre titre="Ajouter un plongeur ou un porteur" large onFermer={() => setAjout(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setAjout(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={valider}>Ajouter au secours</button></>}>
                    <div className="onglets petits">
                        <button type="button" aria-pressed={ajout.onglet === 'pc'} onClick={() => setAjout({ ...ajout, onglet: 'pc' })}>📡 Arrivés au PC{sauveteursPC ? ` (${arrivesPC.length})` : ''}</button>
                        <button type="button" aria-pressed={ajout.onglet === 'fichier'} onClick={() => setAjout({ ...ajout, onglet: 'fichier' })}>📇 Depuis le fichier des plongeurs</button>
                        <button type="button" aria-pressed={ajout.onglet === 'nouveau'} onClick={() => setAjout({ ...ajout, onglet: 'nouveau' })}>+ Nouvelle personne</button>
                    </div>
                    {ajout.onglet === 'pc' ? (
                        !sauveteursPC ? <p className="vide">Pas de liaison avec le PC. Connectez-vous avec le bouton « 📡 PC » en haut de la page : la liste des sauveteurs arrivés sur site apparaîtra ici.</p> : (
                            <div>
                                <div className="ligne-champs">
                                    <Champ label="Rôle sur ce secours" groupe>
                                        <div className="bascule">
                                            {['plongeur', 'porteur'].map(r => <button key={r} type="button" aria-pressed={ajout.role === r} onClick={() => setAjout({ ...ajout, role: r, plongeursSeuls: r === 'plongeur' })}>{r === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur'}</button>)}
                                        </div>
                                    </Champ>
                                    <Champ label="Rechercher"><input autoFocus value={ajout.filtre} onChange={e => setAjout({ ...ajout, filtre: e.target.value })} placeholder="Nom, département, spécialité…" /></Champ>
                                </div>
                                <div className="barre-outils">
                                    <label className="case"><input type="checkbox" checked={ajout.plongeursSeuls} onChange={e => setAjout({ ...ajout, plongeursSeuls: e.target.checked })} /> Plongeurs seulement (spécialité « Plongeur » au PC)</label>
                                    <span className="espace" />
                                    {onActualiserPC && <button type="button" className="btn petit" onClick={onActualiserPC}>↻ Actualiser la liste</button>}
                                </div>
                                {arrivesPC.length === 0 && <p className="vide">Aucun sauveteur arrivé au PC qui ne soit déjà inscrit ici.</p>}
                                {arrivesPC.length > 0 && choixPC.length === 0 && <p className="vide">{ajout.plongeursSeuls ? 'Aucun sauveteur arrivé n\'a la spécialité « Plongeur » au PC (liste saisie à la main ?) : décochez « Plongeurs seulement ».' : 'Personne ne correspond à la recherche.'}</p>}
                                <div className="liste-choix">
                                    {choixPC.map(s => (
                                        <label key={s.id} className={'choix' + (ajout.choisisPC.includes(s.id) ? ' choisi' : '')}>
                                            <input type="checkbox" checked={ajout.choisisPC.includes(s.id)} onChange={() => basculerPC(s.id)} aria-label={s.nomComplet} />
                                            <strong>{s.nom}</strong> {s.prenom} {s.ssf && <span className="discret-texte">SSF {s.ssf}</span>}
                                            <span className="espace" />{s.plongeur && <Badge type="eau">🤿 Plongeur</Badge>}{fiche(s) && <Badge type="ok" titre="Sa fiche du fichier des plongeurs sera reprise">📇 au fichier</Badge>}
                                            <span className="discret-texte fonctions-pc">{s.fonctions}</span>
                                        </label>
                                    ))}
                                </div>
                                {ajout.choisisPC.length > 0 && <p className="aide"><strong>{ajout.choisisPC.length}</strong> personne{ajout.choisisPC.length > 1 ? 's' : ''} cochée{ajout.choisisPC.length > 1 ? 's' : ''}, ajoutée{ajout.choisisPC.length > 1 ? 's' : ''} comme {ajout.role === 'plongeur' ? 'plongeurs' : 'porteurs'}.</p>}
                                <label className="case"><input type="checkbox" checked={ajout.garder} onChange={e => setAjout({ ...ajout, garder: e.target.checked })} /> Enregistrer dans le fichier des plongeurs celles qui n'y sont pas encore</label>
                            </div>
                        )
                    ) : ajout.onglet === 'fichier' ? (
                        <div>
                            <div className="ligne-champs">
                                <Champ label="Rôle sur ce secours" groupe>
                                    <div className="bascule">
                                        {['plongeur', 'porteur'].map(r => <button key={r} type="button" aria-pressed={ajout.role === r} onClick={() => setAjout({ ...ajout, role: r })}>{r === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur'}</button>)}
                                    </div>
                                </Champ>
                                <Champ label="Rechercher"><input autoFocus value={ajout.filtre} onChange={e => setAjout({ ...ajout, filtre: e.target.value })} placeholder="Nom, prénom, club…" /></Champ>
                            </div>
                            {fichier && fichier.plongeurs.length === 0 && <p className="vide">Le fichier des plongeurs est vide : utilisez « Nouvelle personne ».</p>}
                            <div className="liste-choix">
                                {choixFichier.map(p => (
                                    <button key={p.id} type="button" className={'choix' + (ajout.choisi && ajout.choisi.id === p.id ? ' choisi' : '')}
                                        onClick={() => setAjout({ ...ajout, choisi: p })} onDoubleClick={() => { setAjout({ ...ajout, choisi: p }); }}>
                                        <strong>{p.nom}</strong> {p.prenom} <span className="discret-texte">{p.club}</span>
                                        <span className="espace" />{libellesQualifs(p.qualifications).map(q => <Badge key={q}>{q}</Badge>)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div>
                            <FichePlongeur fiche={ajout.fiche} onChange={fiche => setAjout({ ...ajout, fiche })} avecRole role={ajout.role} onRole={role => setAjout({ ...ajout, role })} />
                            <label className="case"><input type="checkbox" checked={ajout.garder} onChange={e => setAjout({ ...ajout, garder: e.target.checked })} /> Enregistrer aussi cette personne dans le fichier des plongeurs</label>
                        </div>
                    )}
                </Fenetre>
            )}

            {edition && (
                <Fenetre titre={`Fiche de ${nomComplet(edition.fiche)}`} large onFermer={() => setEdition(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEdition(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrerEdition}>Enregistrer</button></>}>
                    <FichePlongeur fiche={edition.fiche} onChange={fiche => setEdition({ ...edition, fiche })} avecRole role={edition.role} onRole={role => setEdition({ ...edition, role })} />
                    {edition.plongeurId && <label className="case"><input type="checkbox" checked={edition.reporter} onChange={e => setEdition({ ...edition, reporter: e.target.checked })} /> Reporter aussi les modifications dans le fichier des plongeurs</label>}
                </Fenetre>
            )}

            {blocsDe && <AjoutBlocs etat={etat} agir={agir} montrer={montrer} participantId={blocsDe} onFermer={() => setBlocsDe(null)} />}
            {sortie && (
                <Fenetre titre={`Sortie de l'eau de ${sortie.nom}`} onFermer={() => setSortie(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setSortie(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={() => agir({ type: 'plongee-sortie', id: sortie.id, heure: depuisChampHeure(sortie.heure) }).then(() => setSortie(null)).catch(e => montrer(e.message, 'erreur'))}>Enregistrer</button></>}>
                    <Champ label="Heure de sortie de l'eau" aide="Début de l'intervalle de surface.">
                        <input type="datetime-local" value={sortie.heure} onChange={e => setSortie({ ...sortie, heure: e.target.value })} />
                    </Champ>
                </Fenetre>
            )}
        </div>
    );
};
