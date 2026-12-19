// Temps des plongeurs : pour chaque plongeur, ses plongées (siphon, sens, durée, profondeur), son temps dans
// l'exondé entre deux plongées et à la surface, d'après les étapes des équipes. Frise de la journée, détail
// par plongeur (profondeur et durée lues sur l'ordinateur, note sur l'exondé) et siphons de la cavité
// (nom, profondeur maximale connue). Aucun calcul de décompression.

// Profondeur affichée : « 25 m »
const metres = (m) => (m == null ? '' : `${String(m).replace('.', ',')} m`);
const minutesEntre = (debut, fin, maintenant) => Math.max(0, ((fin ? new Date(fin) : maintenant) - new Date(debut)) / 60000);
const enDuree = (min) => duree(min * 60000);

// Plongées et passages dans l'exondé d'un plongeur, dans l'ordre
const journeePlongeur = (etat, pid) => {
    const segments = [];
    (etat.equipes || []).filter(q => q.entree && q.membres.some(m => m.participantId === pid)).forEach(q => {
        const etapes = q.etapes || [];
        etapes.forEach((e, i) => {
            const fin = etapes[i + 1] ? etapes[i + 1].heure : (q.sortie || null);
            if (e.type === 'plonge') {
                const lu = (e.mesures || {})[pid] || null;
                const duSiphon = (etat.profondeurs || {})[e.siphon];
                segments.push({ type: 'eau', q, index: i, siphon: e.siphon, sens: e.sens, debut: e.heure, fin,
                    profondeur: lu && lu.profondeur != null ? lu.profondeur : (duSiphon ?? null), profondeurLue: !!(lu && lu.profondeur != null),
                    dureeLue: lu && lu.duree != null ? lu.duree : null });
            } else if (e.type === 'sort' && e.apres > 0) {
                segments.push({ type: 'exonde', q, index: i, apres: e.apres, debut: e.heure, fin, note: e.note || '' });
            }
        });
    });
    return segments.sort((a, b) => a.debut.localeCompare(b.debut));
};

// Totaux d'un plongeur
const bilanPlongeur = (etat, p, maintenant) => {
    const segments = journeePlongeur(etat, p.id);
    const eau = segments.filter(s => s.type === 'eau');
    const exonde = segments.filter(s => s.type === 'exonde');
    const dureeEau = (s) => (s.dureeLue != null ? s.dureeLue : minutesEntre(s.debut, s.fin, maintenant));
    const q = (etat.equipes || []).find(x => x.entree && !x.sortie && x.membres.some(m => m.participantId === p.id));
    const pos = q ? positionEquipe(q) : null;
    return {
        segments,
        plongees: eau.length,
        tempsEau: eau.reduce((t, s) => t + dureeEau(s), 0),
        tempsExonde: exonde.reduce((t, s) => t + minutesEntre(s.debut, s.fin, maintenant), 0),
        profondeurMax: eau.reduce((m, s) => (s.profondeur != null && (m == null || s.profondeur > m) ? s.profondeur : m), null),
        ou: pos ? (pos.ou === 'eau' ? `🌊 dans le ${nomSiphon(etat, pos.siphon)}, ${pos.sens === 'aller' ? 'aller' : 'retour'}` : `⛰ exondé après le S${pos.apres}`) : (eau.length ? '✓ au départ' : 'pas encore plongé'),
        dansLEau: !!(pos && pos.ou === 'eau'),
        equipe: q,
        dureeEau,
    };
};

// Frise : une barre par plongeur, de la première plongée du secours à maintenant
const Frise = ({ segments, debut, fin, maintenant, heures = [], etiquettes = false }) => {
    const total = Math.max(1, fin - debut);
    const x = (iso) => Math.min(100, Math.max(0, ((iso ? new Date(iso) : maintenant) - debut) / total * 100));
    return (
        <div className={'frise' + (etiquettes ? ' avec-heures' : '')} aria-hidden="true">
            {heures.map(h => <span key={+h} className="frise-heure" style={{ left: `${x(h.toISOString())}%` }}>{etiquettes ? heureCourte(h.toISOString()) : ''}</span>)}
            {segments.map((s, i) => (
                <span key={i} className={'frise-bloc ' + s.type + (s.fin ? '' : ' en-cours')} style={{ left: `${x(s.debut)}%`, width: `${Math.max(0.6, x(s.fin) - x(s.debut))}%` }}
                    title={`${heureCourte(s.debut)} – ${s.fin ? heureCourte(s.fin) : 'en cours'} · ${s.type === 'eau' ? `S${s.siphon} ${s.sens}${s.profondeur != null ? `, ${metres(s.profondeur)}` : ''}` : `exondé après le S${s.apres}`}`}>
                    {s.type === 'eau' ? `S${s.siphon}${s.profondeur != null ? ` · ${metres(s.profondeur)}` : ''}` : ''}
                </span>
            ))}
        </div>
    );
};

const Temps = ({ etat, agir, montrer, verrouille }) => {
    const maintenant = useMaintenant(15000);
    const [ouverts, setOuverts] = useState({});      // participantId → détail affiché
    const [edition, setEdition] = useState(null);    // { type: 'mesure' | 'note' | 'siphon', … }
    const plongeurs = etat.participants.filter(p => p.role === 'plongeur');
    const bilans = plongeurs.map(p => [p, bilanPlongeur(etat, p, maintenant)]);
    const tous = bilans.flatMap(([, b]) => b.segments);
    const debut = tous.length ? new Date(tous.map(s => s.debut).sort()[0]) : null;
    const debutFrise = debut ? new Date(Math.floor(debut / 1800000) * 1800000) : null; // à la demi-heure
    const finFrise = debut ? new Date(Math.max(maintenant, ...tous.filter(s => s.fin).map(s => new Date(s.fin)))) : null;
    const heures = [];
    if (debutFrise) for (let h = new Date(Math.ceil(debutFrise / 3600000) * 3600000); h <= finFrise; h = new Date(+h + 3600000)) heures.push(h);

    // Siphons de la cavité : ceux plongés, nommés ou de profondeur connue
    const numeros = [...new Set([
        ...(etat.equipes || []).flatMap(q => (q.etapes || []).map(e => e.siphon)).filter(Boolean),
        ...Object.keys(etat.siphons || {}).map(Number), ...Object.keys(etat.profondeurs || {}).map(Number),
    ])].sort((a, b) => a - b);

    const enregistrer = async () => {
        try {
            const e = edition;
            if (e.type === 'mesure') await agir({ type: 'equipe-mesures', id: e.q.id, index: e.index, mesures: { [e.pid]: { profondeur: e.profondeur, duree: e.duree } } });
            if (e.type === 'note') await agir({ type: 'equipe-note-exonde', id: e.q.id, index: e.index, note: e.note });
            if (e.type === 'siphon') await agir({ type: 'siphon-modifier', numero: e.numero, nom: e.nom, profondeur: e.profondeur });
            setEdition(null);
        } catch (err) { montrer(err.message, 'erreur'); }
    };

    return (
        <div className="temps-plongeurs">
            <p className="aide">Pour chaque plongeur : ses plongées, le temps passé dans l'eau et dans l'exondé entre deux plongées, et la profondeur (lue sur son ordinateur, sinon celle du siphon). Aucun calcul de décompression n'est fait.</p>
            {plongeurs.length === 0 && <p className="vide">Aucun plongeur inscrit sur ce secours.</p>}
            {plongeurs.length > 0 && (
                <table className="tableau temps">
                    <thead><tr><th>Plongeur</th><th>Où il est</th><th className="droite">Plongées</th><th className="droite">Dans l'eau</th><th className="droite">Dans l'exondé</th><th className="droite">Prof. max</th><th>Dernière sortie</th><th className="non-imprime"></th></tr></thead>
                    <tbody>
                        {bilans.map(([p, b]) => (
                            <React.Fragment key={p.id}>
                                <tr className={b.dansLEau ? 'dans-l-eau' : ''}>
                                    <td><strong>{(p.fiche.nom || '').toUpperCase()}</strong> {p.fiche.prenom}{b.equipe && <span className="discret-texte"> · PL {b.equipe.numero}</span>}</td>
                                    <td>{b.ou}</td>
                                    <td className="droite">{b.plongees}</td>
                                    <td className="droite">{b.plongees ? enDuree(b.tempsEau) : '—'}</td>
                                    <td className="droite">{b.tempsExonde ? enDuree(b.tempsExonde) : '—'}</td>
                                    <td className="droite">{metres(b.profondeurMax) || '—'}</td>
                                    <td>{p.derniereSortie ? <>{heureCourte(p.derniereSortie)}{!b.dansLEau && <span className="discret-texte"> · depuis {duree(maintenant - new Date(p.derniereSortie))}</span>}</> : '—'}</td>
                                    <td className="droite non-imprime">{b.segments.length > 0 && <button type="button" className="btn petit" aria-expanded={!!ouverts[p.id]} onClick={() => setOuverts({ ...ouverts, [p.id]: !ouverts[p.id] })}>{ouverts[p.id] ? 'Masquer' : 'Détail'}</button>}</td>
                                </tr>
                                {debut && b.segments.length > 0 && (
                                    <tr className="ligne-frise"><td colSpan="8"><Frise segments={b.segments} debut={debutFrise} fin={finFrise} maintenant={maintenant} heures={heures} etiquettes /></td></tr>
                                )}
                                {ouverts[p.id] && (
                                    <tr className="ligne-detail"><td colSpan="8">
                                        <table className="detail-temps">
                                            <thead><tr><th>De</th><th>À</th><th>Durée</th><th>Où</th><th>Profondeur</th><th>Équipe</th><th></th></tr></thead>
                                            <tbody>
                                                {b.segments.map((s, i) => (
                                                    <tr key={i} className={s.type}>
                                                        <td>{heureCourte(s.debut)}</td>
                                                        <td>{s.fin ? heureCourte(s.fin) : 'en cours'}</td>
                                                        <td>{s.type === 'eau' && s.dureeLue != null ? `${s.dureeLue} min (lue)` : enDuree(minutesEntre(s.debut, s.fin, maintenant))}</td>
                                                        <td>{s.type === 'eau' ? `🌊 ${nomSiphon(etat, s.siphon)}, ${s.sens}` : <>⛰ exondé après le S{s.apres}{s.note && <span className="discret-texte"> · {s.note}</span>}</>}</td>
                                                        <td>{s.type === 'eau' ? (s.profondeur != null ? `${metres(s.profondeur)} ${s.profondeurLue ? '(lue)' : '(siphon)'}` : '—') : ''}</td>
                                                        <td>PL {s.q.numero}</td>
                                                        <td className="droite non-imprime">{!verrouille && (s.type === 'eau'
                                                            ? <button type="button" className="btn petit" onClick={() => { const lu = (s.q.etapes[s.index].mesures || {})[p.id] || {}; setEdition({ type: 'mesure', q: s.q, index: s.index, pid: p.id, nom: nomComplet(p.fiche), siphon: s.siphon, profondeur: String(lu.profondeur ?? ''), duree: String(lu.duree ?? '') }); }}>Profondeur lue</button>
                                                            : <button type="button" className="btn petit" onClick={() => setEdition({ type: 'note', q: s.q, index: s.index, apres: s.apres, note: s.note })}>Note</button>)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </td></tr>
                                )}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
            )}
            {debut && (
                <div className="frise-legende">
                    <span><span className="pastille eau" /> dans l'eau</span>
                    <span><span className="pastille exonde" /> dans l'exondé</span>
                    <span><span className="pastille surface" /> à la surface</span>
                    <span className="espace" />
                    <span className="discret-texte">de {heureCourte(debutFrise.toISOString())} à {heureCourte(finFrise.toISOString())}</span>
                </div>
            )}

            <h2>Siphons de la cavité</h2>
            <p className="aide">La profondeur maximale connue de chaque siphon est reprise pour chaque passage, sauf si la profondeur lue sur l'ordinateur du plongeur est notée.</p>
            <table className="tableau siphons">
                <thead><tr><th>Siphon</th><th>Nom</th><th>Profondeur max</th><th className="non-imprime"></th></tr></thead>
                <tbody>
                    {numeros.map(n => (
                        <tr key={n}>
                            <td><strong>S{n}</strong></td>
                            <td>{(etat.siphons || {})[n] || <span className="discret-texte">—</span>}</td>
                            <td>{metres((etat.profondeurs || {})[n]) || <span className="discret-texte">non renseignée</span>}</td>
                            <td className="droite non-imprime">{!verrouille && <button type="button" className="btn petit" onClick={() => setEdition({ type: 'siphon', numero: n, nom: (etat.siphons || {})[n] || '', profondeur: String((etat.profondeurs || {})[n] ?? '') })}>Modifier</button>}</td>
                        </tr>
                    ))}
                    {numeros.length === 0 && <tr><td colSpan="4" className="discret-texte">Aucun siphon encore plongé ni renseigné.</td></tr>}
                </tbody>
            </table>
            {!verrouille && <button type="button" className="btn non-imprime" onClick={() => { const n = (numeros[numeros.length - 1] || 0) + 1; setEdition({ type: 'siphon', numero: n, nom: '', profondeur: '' }); }}>+ Renseigner le S{(numeros[numeros.length - 1] || 0) + 1}</button>}

            {edition && (
                <Fenetre titre={edition.type === 'mesure' ? `${edition.nom} : plongée du S${edition.siphon}` : edition.type === 'note' ? `Équipe PL ${edition.q.numero} : exondé après le S${edition.apres}` : `Siphon S${edition.numero}`}
                    onFermer={() => setEdition(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEdition(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrer}>Enregistrer</button></>}>
                    {edition.type === 'mesure' && <div className="ligne-champs">
                        <Champ label="Profondeur max lue (m)"><input autoFocus inputMode="decimal" value={edition.profondeur} onChange={e => setEdition({ ...edition, profondeur: e.target.value })} /></Champ>
                        <Champ label="Durée lue (min)"><input inputMode="numeric" value={edition.duree} onChange={e => setEdition({ ...edition, duree: e.target.value })} /></Champ>
                    </div>}
                    {edition.type === 'mesure' && <p className="aide">Lues sur l'ordinateur du plongeur. Laissez vide pour reprendre la profondeur connue du siphon et la durée entre les étapes.</p>}
                    {edition.type === 'note' && <Champ label="Ce que fait l'équipe dans l'exondé (facultatif)"><input autoFocus value={edition.note} onChange={e => setEdition({ ...edition, note: e.target.value })} placeholder="ex. : équipement du S2, attente du relais" /></Champ>}
                    {edition.type === 'siphon' && <div className="ligne-champs">
                        <Champ label="Nom (facultatif)"><input autoFocus value={edition.nom} onChange={e => setEdition({ ...edition, nom: e.target.value })} placeholder="ex. : Siphon de la Doux" /></Champ>
                        <Champ label="Profondeur max connue (m)"><input inputMode="decimal" value={edition.profondeur} onChange={e => setEdition({ ...edition, profondeur: e.target.value })} placeholder="ex. : 25" /></Champ>
                    </div>}
                </Fenetre>
            )}
        </div>
    );
};
