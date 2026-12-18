// Bouteilles et gaz : registre des blocs, analyses, fiches de fabrication SSF 090
const ETATS_BLOC = {
    'a-analyser': ['À analyser', 'attente'],
    'en-fabrication': ['En fabrication', 'attente'],
    pret: ['Prêt', 'ok'],
    retire: ['Retiré', 'clos'],
};
const ETAPES_090 = [
    ['remplissageO2', 'Remplissage O2', 'apresO2'], ['verifO2', 'Vérification O2'],
    ['remplissageHe', 'Remplissage He', 'apresHe'], ['verifO2He', 'Vérification O2 + He'],
    ['remplissageAir', 'Remplissage air', 'apresAir'], ['verifFinale', 'Vérification O2 + He + air'],
];
const melangeDuBloc = (b) => (b.o2 == null ? '—' : `${Melange.nomMelange(b.o2, b.he)}`);
const teneursDuBloc = (b) => (b.o2 == null ? '' : `O2 ${b.o2} % · He ${b.he || 0} %`);

// --------------------------------------------------------------- fiche SSF 090
const Fiche090 = ({ fabrication, bloc, agir, montrer, onFermer, lectureSeule }) => {
    const [f, setF] = useState(fabrication);
    const champ = (groupe, cle) => ({
        value: f[groupe][cle] ?? '',
        onChange: (e) => setF({ ...f, [groupe]: { ...f[groupe], [cle]: e.target.value } }),
        disabled: lectureSeule,
    });
    const etape = (k, v) => setF({ ...f, etapes: { ...f.etapes, [k]: { ...f.etapes[k], ...v } } });
    const calcul = Melange.calculer(f.initial, f.cible);
    const changes = () => {
        const { utilisateur, initial, cible, pressionsRetenues, etapes, fabriqueLe, homogeneisation, dureeHomogeneisation, analyse1, analyse2, responsable } = f;
        return { utilisateur, initial, cible, pressionsRetenues, etapes, fabriqueLe, homogeneisation, dureeHomogeneisation, analyse1, analyse2, responsable };
    };
    const enregistrer = () => agir({ type: 'fabrication-modifier', id: f.id, champs: changes() }).then(() => { montrer('Fiche enregistrée'); onFermer(); }).catch(e => montrer(e.message, 'erreur'));
    const valider = () => agir({ type: 'fabrication-valider', id: f.id, champs: changes() }).then(() => { montrer(`Bloc ${bloc.numero} prêt`); onFermer(); }).catch(e => montrer(e.message, 'erreur'));
    const abandonner = () => {
        const motif = window.prompt('Pourquoi la fabrication est-elle abandonnée ?');
        if (motif == null) return;
        agir({ type: 'fabrication-abandonner', id: f.id, motif }).then(() => { montrer('Fabrication abandonnée'); onFermer(); }).catch(e => montrer(e.message, 'erreur'));
    };
    const reprendreCalcul = () => calcul.possible && setF({ ...f, pressionsRetenues: { o2: String(calcul.ajout.o2), he: String(calcul.ajout.he), air: String(calcul.ajout.air) } });
    const imprimer = () => { document.body.classList.add('imprime-fenetre'); window.print(); document.body.classList.remove('imprime-fenetre'); };
    const statut = { 'en-cours': null, validee: ['Validée : bloc prêt', 'ok'], abandonnee: [`Abandonnée : ${f.motifAbandon || ''}`, 'clos'] }[f.statut];

    return (
        <Fenetre large titre={`Fiche de fabrication / recyclage des gaz (SSF 090) — bloc ${bloc.numero}`} onFermer={onFermer}
            pied={<>
                <button type="button" className="btn" onClick={imprimer}>🖨 Imprimer la fiche</button>
                {!lectureSeule && <button type="button" className="btn danger" onClick={abandonner}>Abandonner</button>}
                <span className="espace" />
                <button type="button" className="btn" onClick={onFermer}>{lectureSeule ? 'Fermer' : 'Annuler'}</button>
                {!lectureSeule && <button type="button" className="btn" onClick={enregistrer}>Enregistrer</button>}
                {!lectureSeule && <button type="button" className="btn principal" onClick={valider}>Valider : bloc prêt</button>}
            </>}>
            {statut && <p><Badge type={statut[1]}>{statut[0]}</Badge></p>}
            <div className="ligne-champs">
                <Champ label="N° bloc"><input value={bloc.numero} disabled /></Champ>
                <Champ label="Nom utilisateur"><input value={f.utilisateur} disabled={lectureSeule} onChange={e => setF({ ...f, utilisateur: e.target.value })} /></Champ>
            </div>
            <div className="ligne-champs">
                <fieldset className="demi">
                    <legend>Mélange initial <small>(ce qui reste dans le bloc)</small></legend>
                    <div className="ligne-champs">
                        <Champ label="Pression (b)"><input inputMode="decimal" {...champ('initial', 'pression')} /></Champ>
                        <Champ label="O2 (%)"><input inputMode="decimal" {...champ('initial', 'o2')} /></Champ>
                        <Champ label="He (%)"><input inputMode="decimal" {...champ('initial', 'he')} /></Champ>
                    </div>
                </fieldset>
                <fieldset className="demi">
                    <legend>Mélange à obtenir</legend>
                    <div className="ligne-champs">
                        <Champ label="Pression finale (b)"><input inputMode="decimal" {...champ('cible', 'pression')} /></Champ>
                        <Champ label="O2 (%)"><input inputMode="decimal" {...champ('cible', 'o2')} /></Champ>
                        <Champ label="He (%)"><input inputMode="decimal" {...champ('cible', 'he')} /></Champ>
                    </div>
                </fieldset>
            </div>
            {!lectureSeule && (
                <div className={'calcul' + (calcul.erreur ? ' erreur' : '')} role="note">
                    <strong>Calcul d'aide, à vérifier</strong>
                    {calcul.erreur ? <span> : {f.cible.pression === '' ? 'indiquez le mélange à obtenir.' : calcul.erreur}</span> : (
                        <>
                            <span> : {Melange.nomMelange(f.cible.o2, f.cible.he)} —
                                {calcul.vidangeJusqua != null && <strong> vider d'abord le bloc jusqu'à {calcul.vidangeJusqua} b, puis</strong>}
                                {' '}O2 + {calcul.ajout.o2} b (lire {calcul.lectures.apresO2} b), He + {calcul.ajout.he} b (lire {calcul.lectures.apresHe} b), air + {calcul.ajout.air} b (lire {calcul.lectures.apresAir} b).
                            </span>
                            <button type="button" className="btn petit" onClick={reprendreCalcul}>Reprendre ces pressions</button>
                        </>
                    )}
                    <div className="discret-texte">Gaz parfaits, à température constante : l'hélium s'en écarte à haute pression. Seules les analyses font foi.</div>
                </div>
            )}
            <fieldset>
                <legend>Pressions à mélanger</legend>
                <div className="ligne-champs">
                    <Champ label="O2 (b)"><input inputMode="decimal" {...champ('pressionsRetenues', 'o2')} /></Champ>
                    <Champ label="He (b)"><input inputMode="decimal" {...champ('pressionsRetenues', 'he')} /></Champ>
                    <Champ label="Air (b)"><input inputMode="decimal" {...champ('pressionsRetenues', 'air')} /></Champ>
                </div>
            </fieldset>
            <fieldset>
                <legend>Suivi de fabrication <small>(pression lue au manomètre, puis OUI quand l'étape est faite)</small></legend>
                <div className="etapes-090">
                    {ETAPES_090.map(([k, libelle]) => (
                        <div key={k} className="etape" role="group" aria-label={libelle}>
                            <span className="etape-nom">{libelle}</span>
                            <input inputMode="decimal" aria-label={`${libelle} (b)`} placeholder="b" value={f.etapes[k].bars} disabled={lectureSeule} onChange={e => etape(k, { bars: e.target.value })} />
                            <span className="bascule">
                                <button type="button" aria-pressed={f.etapes[k].ok === true} disabled={lectureSeule} onClick={() => etape(k, { ok: true })}>OUI</button>
                                <button type="button" aria-pressed={f.etapes[k].ok === false} disabled={lectureSeule} onClick={() => etape(k, { ok: false })}>NON</button>
                            </span>
                        </div>
                    ))}
                </div>
            </fieldset>
            <fieldset>
                <legend>Réalisation</legend>
                <div className="ligne-champs">
                    <Champ label="Date et heure de fabrication"><input type="datetime-local" value={f.fabriqueLe} disabled={lectureSeule} onChange={e => setF({ ...f, fabriqueLe: e.target.value })} /></Champ>
                    <Champ label="Homogénéisation mécanique" groupe>
                        <span className="bascule">
                            <button type="button" aria-pressed={f.homogeneisation === true} disabled={lectureSeule} onClick={() => setF({ ...f, homogeneisation: true })}>OUI</button>
                            <button type="button" aria-pressed={f.homogeneisation === false} disabled={lectureSeule} onClick={() => setF({ ...f, homogeneisation: false })}>NON</button>
                        </span>
                    </Champ>
                    <Champ label="Durée d'homogénéisation"><input value={f.dureeHomogeneisation} disabled={lectureSeule} placeholder="ex. : 30 min" onChange={e => setF({ ...f, dureeHomogeneisation: e.target.value })} /></Champ>
                </div>
                <div className="ligne-champs">
                    <Champ label="Heure de 1re analyse"><input type="time" {...champ('analyse1', 'heure')} /></Champ>
                    <Champ label="1re analyse O2 (%)"><input inputMode="decimal" {...champ('analyse1', 'o2')} /></Champ>
                    <Champ label="1re analyse He (%)"><input inputMode="decimal" {...champ('analyse1', 'he')} /></Champ>
                </div>
                <div className="ligne-champs">
                    <Champ label="Heure de 2nde analyse"><input type="time" {...champ('analyse2', 'heure')} /></Champ>
                    <Champ label="2nde analyse O2 (%)"><input inputMode="decimal" {...champ('analyse2', 'o2')} /></Champ>
                    <Champ label="2nde analyse He (%)"><input inputMode="decimal" {...champ('analyse2', 'he')} /></Champ>
                </div>
                <Champ label="Responsable gonflage"><input value={f.responsable} disabled={lectureSeule} onChange={e => setF({ ...f, responsable: e.target.value })} /></Champ>
            </fieldset>
            <p className="aide">« Valider » demande les six étapes à OUI, deux analyses concordantes (écart d'au plus 1 point d'O2 et 2 points d'hélium) et le responsable du gonflage. Le bloc prend alors la 2nde analyse et devient « prêt ».</p>
        </Fenetre>
    );
};

// --------------------------------------------------------------- onglet
const Gaz = ({ etat, agir, montrer, verrouille }) => {
    const maintenant = useMaintenant();
    const [edition, setEdition] = useState(null);      // { id?, numero, volume, proprietaire, pressionService, pression, notes }
    const [analyse, setAnalyse] = useState(null);      // { id, o2, he, pression, par }
    const [fiche, setFiche] = useState(null);          // id de fabrication
    const [voirRetires, setVoirRetires] = useState(false);
    const blocs = etat.blocs || [];
    const fabrications = etat.fabrications || [];
    const compte = (e) => blocs.filter(b => b.etat === e).length;
    const visibles = blocs.filter(b => voirRetires || b.etat !== 'retire');
    const blocDe = (id) => blocs.find(b => b.id === id) || { numero: '?' };

    const enregistrerBloc = () => {
        const { id, ...champs } = edition;
        agir(id ? { type: 'bloc-modifier', id, champs } : { type: 'bloc-ajouter', champs })
            .then(() => { montrer(`Bloc ${champs.numero} enregistré`); setEdition(null); }).catch(e => montrer(e.message, 'erreur'));
    };
    const enregistrerAnalyse = () => {
        const { id, ...reste } = analyse;
        agir({ type: 'bloc-analyser', id, ...reste }).then(() => { montrer('Analyse enregistrée : bloc prêt'); setAnalyse(null); }).catch(e => montrer(e.message, 'erreur'));
    };
    const fabriquer = (b) => {
        const enCours = fabrications.find(f => f.blocId === b.id && f.statut === 'en-cours');
        if (enCours) { setFiche(enCours.id); return; }
        agir({ type: 'fabrication-creer', blocId: b.id }).then(e => setFiche(e.fabrications.at(-1).id)).catch(e => montrer(e.message, 'erreur'));
    };
    const retirer = (b) => {
        const motif = window.prompt(`Pourquoi retirer le bloc ${b.numero} ?`);
        if (motif == null) return;
        agir({ type: 'bloc-retirer', id: b.id, motif }).catch(e => montrer(e.message, 'erreur'));
    };
    const ficheOuverte = fiche && fabrications.find(f => f.id === fiche);

    return (
        <div>
            <div className="barre-outils">
                <div>
                    <strong>{compte('pret')}</strong> prêt{compte('pret') > 1 ? 's' : ''}
                    {' · '}<strong>{compte('a-analyser')}</strong> à analyser
                    {' · '}<strong>{compte('en-fabrication')}</strong> en fabrication
                    {compte('retire') > 0 && <> · <button type="button" className="lien" onClick={() => setVoirRetires(!voirRetires)}>{voirRetires ? 'cacher' : 'voir'} les {compte('retire')} retirés</button></>}
                </div>
                <span className="espace" />
                {!verrouille && <button type="button" className="btn principal" onClick={() => setEdition({ numero: '', volume: '', proprietaire: '', pressionService: '', pression: '', notes: '' })}>+ Ajouter un bloc</button>}
            </div>
            {visibles.length === 0 ? <p className="vide">Aucun bloc dans le registre. Ajoutez les bouteilles arrivées sur le secours.</p> : (
                <table className="tableau blocs">
                    <thead><tr><th>Bloc</th><th>Propriétaire</th><th>Mélange</th><th>Pression</th><th>État</th><th>Dernière analyse</th><th className="non-imprime"></th></tr></thead>
                    <tbody>
                        {visibles.map(b => {
                            const [libelle, type] = ETATS_BLOC[b.etat];
                            return (
                                <tr key={b.id} className={b.etat === 'retire' ? 'parti' : ''}>
                                    <td><strong>{b.numero}</strong>{b.volume && <div className="discret-texte">{b.volume} L{b.pressionService ? ` · ${b.pressionService} b service` : ''}</div>}</td>
                                    <td>{b.proprietaire}</td>
                                    <td><strong>{melangeDuBloc(b)}</strong><div className="discret-texte">{teneursDuBloc(b)}</div></td>
                                    <td>{b.pression != null ? `${b.pression} b` : '—'}</td>
                                    <td><Badge type={type}>{libelle}</Badge>{b.motifRetrait && <div className="discret-texte">{b.motifRetrait}</div>}</td>
                                    <td>{b.derniereAnalyse ? <>{heureEtJour(b.derniereAnalyse.heure, maintenant)}<div className="discret-texte">par {b.derniereAnalyse.par}</div></> : '—'}</td>
                                    <td className="actions-ligne non-imprime">
                                        {!verrouille && b.etat !== 'retire' && <>
                                            {b.etat !== 'en-fabrication' && <button type="button" className="btn petit" onClick={() => setAnalyse({ id: b.id, o2: '', he: '', pression: b.pression ?? '', par: etat.secours.gestionnaire })}>Analyser</button>}
                                            <button type="button" className="btn petit" onClick={() => fabriquer(b)}>{b.etat === 'en-fabrication' ? 'Fiche 090' : 'Fabriquer'}</button>
                                            <button type="button" className="btn petit" onClick={() => setEdition({ id: b.id, numero: b.numero, volume: b.volume ?? '', proprietaire: b.proprietaire, pressionService: b.pressionService ?? '', pression: b.pression ?? '', notes: b.notes })}>Modifier</button>
                                            {b.etat !== 'en-fabrication' && <button type="button" className="btn discret petit" title="Retirer ce bloc (défaut, épreuve…)" onClick={() => retirer(b)}>Retirer</button>}
                                        </>}
                                        {!verrouille && b.etat === 'retire' && <button type="button" className="btn petit" onClick={() => agir({ type: 'bloc-remettre', id: b.id }).catch(e => montrer(e.message, 'erreur'))}>Remettre en service</button>}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
            <p className="aide">Seul un bloc « prêt » (analyse validée) pourra être donné à un plongeur ou mis dans une charge. Aucun calcul de décompression n'est fait.</p>

            {fabrications.length > 0 && <>
                <h2>Fiches de fabrication (SSF 090)</h2>
                <table className="tableau">
                    <thead><tr><th>Fiche</th><th>Bloc</th><th>Utilisateur</th><th>Mélange à obtenir</th><th>État</th><th></th></tr></thead>
                    <tbody>
                        {fabrications.slice().reverse().map(f => (
                            <tr key={f.id}>
                                <td>{f.id}<div className="discret-texte">{heureEtJour(f.creeLe, maintenant)}</div></td>
                                <td><strong>{blocDe(f.blocId).numero}</strong></td>
                                <td>{f.utilisateur}</td>
                                <td>{f.cible.o2 !== '' ? `${Melange.nomMelange(f.cible.o2, f.cible.he)}${f.cible.pression ? ` à ${f.cible.pression} b` : ''}` : '—'}</td>
                                <td>{f.statut === 'en-cours' ? <Badge type="attente">En cours</Badge> : f.statut === 'validee' ? <Badge type="ok">Validée</Badge> : <Badge type="clos">Abandonnée</Badge>}</td>
                                <td className="droite"><button type="button" className="btn petit" onClick={() => setFiche(f.id)}>{f.statut === 'en-cours' && !verrouille ? 'Continuer' : 'Voir'}</button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </>}

            {edition && (
                <Fenetre titre={edition.id ? `Bloc ${edition.numero}` : 'Nouveau bloc'} onFermer={() => setEdition(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEdition(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrerBloc}>Enregistrer</button></>}>
                    <div className="ligne-champs">
                        <Champ label="N° du bloc"><input value={edition.numero} onChange={e => setEdition({ ...edition, numero: e.target.value })} autoFocus /></Champ>
                        <Champ label="Propriétaire"><input value={edition.proprietaire} onChange={e => setEdition({ ...edition, proprietaire: e.target.value })} placeholder="plongeur, club, SSF…" /></Champ>
                    </div>
                    <div className="ligne-champs">
                        <Champ label="Volume (L)"><input inputMode="decimal" value={edition.volume} onChange={e => setEdition({ ...edition, volume: e.target.value })} /></Champ>
                        <Champ label="Pression de service (b)"><input inputMode="decimal" value={edition.pressionService} onChange={e => setEdition({ ...edition, pressionService: e.target.value })} /></Champ>
                        <Champ label="Pression actuelle (b)"><input inputMode="decimal" value={edition.pression} onChange={e => setEdition({ ...edition, pression: e.target.value })} /></Champ>
                    </div>
                    <Champ label="Remarques"><input value={edition.notes} onChange={e => setEdition({ ...edition, notes: e.target.value })} /></Champ>
                    {!edition.id && <p className="aide">Un nouveau bloc est « à analyser » : son contenu n'est pas connu tant qu'il n'a pas été analysé.</p>}
                </Fenetre>
            )}
            {analyse && (
                <Fenetre titre={`Analyse du bloc ${blocDe(analyse.id).numero}`} onFermer={() => setAnalyse(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setAnalyse(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrerAnalyse}>Enregistrer : bloc prêt</button></>}>
                    <div className="ligne-champs">
                        <Champ label="O2 (%)"><input inputMode="decimal" value={analyse.o2} onChange={e => setAnalyse({ ...analyse, o2: e.target.value })} autoFocus /></Champ>
                        <Champ label="He (%)"><input inputMode="decimal" value={analyse.he} onChange={e => setAnalyse({ ...analyse, he: e.target.value })} placeholder="0" /></Champ>
                        <Champ label="Pression (b)"><input inputMode="decimal" value={analyse.pression} onChange={e => setAnalyse({ ...analyse, pression: e.target.value })} /></Champ>
                    </div>
                    <Champ label="Analyse faite par"><input value={analyse.par} onChange={e => setAnalyse({ ...analyse, par: e.target.value })} /></Champ>
                    {analyse.o2 !== '' && <p className="aide">Mélange : <strong>{Melange.nomMelange(String(analyse.o2).replace(',', '.'), String(analyse.he).replace(',', '.'))}</strong></p>}
                    <p className="aide">Pour un bloc déjà rempli. Pour une fabrication, utilisez « Fabriquer » (fiche SSF 090, deux analyses).</p>
                </Fenetre>
            )}
            {ficheOuverte && (
                <Fiche090 key={ficheOuverte.id} fabrication={ficheOuverte} bloc={blocDe(ficheOuverte.blocId)} agir={agir} montrer={montrer}
                    lectureSeule={verrouille || ficheOuverte.statut !== 'en-cours'} onFermer={() => setFiche(null)} />
            )}
        </div>
    );
};
