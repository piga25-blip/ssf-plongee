// Bouteilles et gaz : registre des blocs, analyses, fiches de fabrication SSF 090
const ETATS_BLOC = {
    'a-analyser': ['À analyser', 'attente'],
    'en-fabrication': ['En fabrication', 'attente'],
    pret: ['Prêt', 'ok'],
    retire: ['Hors service', 'clos'],
};
const ETAPES_090 = [
    ['remplissageO2', 'Remplissage O2', 'apresO2'], ['verifO2', 'Vérification O2'],
    ['remplissageHe', 'Remplissage He', 'apresHe'], ['verifO2He', 'Vérification O2 + He'],
    ['remplissageAir', 'Remplissage air', 'apresAir'], ['verifFinale', 'Vérification O2 + He + air'],
];
// Libellé de l'état : un bloc d'air pas encore testé est « à tester »
const etatDuBloc = (b) => (b.etat === 'a-analyser' && b.gonflageAir ? ['À tester', 'attente'] : ETATS_BLOC[b.etat]);
const melangeDuBloc = (b) => (b.o2 == null ? '—' : `${Melange.nomMelange(b.o2, b.he)}`);
const teneursDuBloc = (b) => (b.gonflageAir ? (b.derniereAnalyse && b.derniereAnalyse.he === 0 ? `compresseur · testé O2 ${b.derniereAnalyse.o2} %` : 'compresseur') : b.o2 == null ? '' : `O2 ${b.o2} % · He ${b.he || 0} %`);

// Nom du propriétaire : celui du plongeur à jour s'il est relié à un participant
const proprietaireDe = (etat, b) => {
    const p = b.participantId && etat.participants.find(x => x.id === b.participantId);
    return p ? nomComplet(p.fiche) : b.proprietaire;
};

// Choix du propriétaire : un plongeur (ou porteur) présent, ou un autre propriétaire (club, SSF…)
const ChoixProprietaire = ({ etat, valeur, onChange }) => {
    const presents = etat.participants.filter(p => !p.depart || p.id === valeur.participantId);
    return (
        <div className="ligne-champs">
            <Champ label="Propriétaire">
                <select value={valeur.participantId || ''} onChange={e => onChange({ ...valeur, participantId: e.target.value || null })}>
                    {presents.map(p => <option key={p.id} value={p.id}>{p.role === 'plongeur' ? '🤿' : '🎒'} {nomComplet(p.fiche)}</option>)}
                    <option value="">Autre (club, SSF, prêt…)</option>
                </select>
            </Champ>
            {!valeur.participantId && <Champ label="Nom du propriétaire"><input value={valeur.proprietaire} onChange={e => onChange({ ...valeur, proprietaire: e.target.value })} placeholder="club, SSF 25…" /></Champ>}
        </div>
    );
};

// Usage d'un bloc : le diluant et l'O2 d'un recycleur sont reliés à sa ligne dans l'équipe
const USAGES_BLOC = [['principal', 'Principal'], ['relais', 'Relais / déco'], ['bail-out', 'Bail-out'], ['diluant', 'Diluant recycleur'], ['o2', 'O2 recycleur']];
const libelleUsage = (u) => (USAGES_BLOC.find(([k]) => k === u) || USAGES_BLOC[0])[1];
const O2_RECYCLEUR_MIN = 98;
const ChoixUsage = ({ valeur, onChange, label }) => (
    <select aria-label={label} value={valeur || 'principal'} onChange={e => onChange(e.target.value)}>
        {USAGES_BLOC.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
);

// Ajout de plusieurs blocs d'un même propriétaire, une ligne par bloc
const LIGNE_BLOC = () => ({ numero: '', contenu: 'air', usage: 'principal', volume: '', pressionService: '', pression: '', notes: '' });
const AjoutBlocs = ({ etat, agir, montrer, participantId, onFermer }) => {
    const premier = participantId || (etat.participants.find(p => !p.depart && p.role === 'plongeur') || {}).id || null;
    const [proprio, setProprio] = useState({ participantId: premier, proprietaire: '' });
    const [lignes, setLignes] = useState([LIGNE_BLOC(), LIGNE_BLOC()]);
    const changer = (i, cle, v) => {
        // diluant et O2 d'un recycleur : bouteilles à analyser
        const l = lignes.map((x, j) => (j === i ? { ...x, [cle]: v, ...(cle === 'usage' && (v === 'diluant' || v === 'o2') ? { contenu: 'melange' } : {}) } : x));
        // une ligne vide est toujours proposée à la fin
        if (i === l.length - 1 && v && cle !== 'contenu' && cle !== 'usage') l.push(LIGNE_BLOC());
        setLignes(l);
    };
    const nbRemplies = lignes.filter(l => l.numero.trim()).length;
    const enregistrer = () => agir({ type: 'blocs-ajouter', ...proprio, blocs: lignes })
        .then(() => { montrer(`${nbRemplies} bloc${nbRemplies > 1 ? 's' : ''} ajouté${nbRemplies > 1 ? 's' : ''}`); onFermer(); })
        .catch(e => montrer(e.message, 'erreur'));
    return (
        <Fenetre large titre="Ajouter des blocs" onFermer={onFermer}
            pied={<><span className="espace" /><button type="button" className="btn" onClick={onFermer}>Annuler</button>
                <button type="button" className="btn principal" onClick={enregistrer} disabled={!nbRemplies}>Enregistrer {nbRemplies > 0 ? `${nbRemplies} bloc${nbRemplies > 1 ? 's' : ''}` : ''}</button></>}>
            <ChoixProprietaire etat={etat} valeur={proprio} onChange={setProprio} />
            <table className="tableau saisie-blocs">
                <thead><tr><th>N° du bloc</th><th>Contenu</th><th>Usage</th><th>Volume (L)</th><th>Pression de service (b)</th><th>Pression actuelle (b)</th><th>Remarques</th><th></th></tr></thead>
                <tbody>
                    {lignes.map((l, i) => (
                        <tr key={i}>
                            <td><input aria-label={`N° du bloc, ligne ${i + 1}`} value={l.numero} onChange={e => changer(i, 'numero', e.target.value)} autoFocus={i === 0} /></td>
                            <td><select aria-label={`Contenu, ligne ${i + 1}`} value={l.contenu} onChange={e => changer(i, 'contenu', e.target.value)}>
                                <option value="air">Air (compresseur) : à tester</option>
                                <option value="melange">Mélange : à analyser</option>
                            </select></td>
                            <td><ChoixUsage label={`Usage, ligne ${i + 1}`} valeur={l.usage} onChange={v => changer(i, 'usage', v)} /></td>
                            <td><input aria-label={`Volume, ligne ${i + 1}`} inputMode="decimal" value={l.volume} onChange={e => changer(i, 'volume', e.target.value)} /></td>
                            <td><input aria-label={`Pression de service, ligne ${i + 1}`} inputMode="decimal" value={l.pressionService} onChange={e => changer(i, 'pressionService', e.target.value)} /></td>
                            <td><input aria-label={`Pression actuelle, ligne ${i + 1}`} inputMode="decimal" value={l.pression} onChange={e => changer(i, 'pression', e.target.value)} /></td>
                            <td><input aria-label={`Remarques, ligne ${i + 1}`} value={l.notes} onChange={e => changer(i, 'notes', e.target.value)} /></td>
                            <td>{lignes.length > 1 && <button type="button" className="btn discret petit" aria-label={`Enlever la ligne ${i + 1}`} onClick={() => setLignes(lignes.filter((_, j) => j !== i))}>✕</button>}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="aide">Une nouvelle ligne apparaît dès que la dernière est commencée ; les lignes vides sont ignorées.
                « Air » : le bloc est testé une fois à son arrivée (bouton « Tester »), puis il est prêt ; ses regonflages au compresseur ne demandent plus de test.
                « Mélange » : il reste « à analyser » ; pour fabriquer un mélange, utilisez ensuite « Fabriquer » (fiche SSF 090).</p>
        </Fenetre>
    );
};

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
        const { utilisateur, initial, cible, pressionsRetenues, etapes, fabriqueLe, homogeneisation, dureeHomogeneisation, analyse1, analyse2, responsable, gestionnaire, verificateur, trsp } = f;
        return { utilisateur, initial, cible, pressionsRetenues, etapes, fabriqueLe, homogeneisation, dureeHomogeneisation, analyse1, analyse2, responsable, gestionnaire, verificateur, trsp };
    };
    const enregistrer = () => agir({ type: 'fabrication-modifier', id: f.id, champs: changes() }).then(() => { montrer('Fiche enregistrée'); onFermer(); }).catch(e => montrer(e.message, 'erreur'));
    const valider = () => agir({ type: 'fabrication-valider', id: f.id, champs: changes() }).then(() => { montrer(`Bloc ${bloc.numero} prêt`); onFermer(); }).catch(e => montrer(e.message, 'erreur'));
    const abandonner = async () => {
        const motif = await demanderTexte(`Abandonner la fabrication dans le bloc ${bloc.numero} ?\nLe bloc redeviendra « à analyser ».`, { label: 'Pourquoi ?', bouton: 'Abandonner', danger: true });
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
            <fieldset>
                <legend>Validation du mélange</legend>
                <div className="ligne-champs">
                    <Champ label="Gestionnaire"><input value={f.gestionnaire || ''} disabled={lectureSeule} onChange={e => setF({ ...f, gestionnaire: e.target.value })} /></Champ>
                    <Champ label="Vérificateur"><input value={f.verificateur || ''} disabled={lectureSeule} onChange={e => setF({ ...f, verificateur: e.target.value })} /></Champ>
                    <Champ label="TRSP"><input value={f.trsp || ''} disabled={lectureSeule} onChange={e => setF({ ...f, trsp: e.target.value })} /></Champ>
                </div>
            </fieldset>
            <p className="aide">« Valider » demande les six étapes à OUI, deux analyses concordantes (écart d'au plus 1 point d'O2 et 2 points d'hélium), le responsable du gonflage, le gestionnaire, le vérificateur et le TRSP. Le bloc prend alors la 2nde analyse et devient « prêt ».</p>
        </Fenetre>
    );
};

// --------------------------------------------------------------- onglet
const Gaz = ({ etat, agir, montrer, verrouille }) => {
    // Bloc réservé par une charge ou une équipe pas encore sortie
    const occupation = (b) => {
        const c = chargeActiveDuBloc(etat, b.id);
        if (c) return `📦 charge ${c.numero}`;
        const q = equipeActiveDuBloc(etat, b.id);
        return q ? `🤿 équipe PL ${q.numero}` : null;
    };
    const maintenant = useMaintenant();
    const [edition, setEdition] = useState(null);      // { id, numero, volume, participantId, proprietaire, pressionService, pression, notes }
    const [ajout, setAjout] = useState(false);
    const [analyse, setAnalyse] = useState(null);      // { id, o2, he, pression, par, controle? } ; controle 'air' = test de l'air
    const [gonflage, setGonflage] = useState(null);    // { id, pression } : regonflé à l'air
    const [fiche, setFiche] = useState(null);          // id de fabrication
    const [voirRetires, setVoirRetires] = useState(false);
    const blocs = etat.blocs || [];
    const fabrications = etat.fabrications || [];
    const compte = (e) => blocs.filter(b => b.etat === e).length;
    const visibles = blocs.filter(b => voirRetires || b.etat !== 'retire');
    const blocDe = (id) => blocs.find(b => b.id === id) || { numero: '?' };

    const enregistrerBloc = () => {
        const { id, ...champs } = edition;
        agir({ type: 'bloc-modifier', id, champs })
            .then(() => { montrer(`Bloc ${champs.numero} enregistré`); setEdition(null); }).catch(e => montrer(e.message, 'erreur'));
    };
    const enregistrerAnalyse = () => {
        const { id, ...reste } = analyse;
        agir({ type: 'bloc-analyser', id, ...reste }).then(() => { montrer('Analyse enregistrée : bloc prêt'); setAnalyse(null); }).catch(e => montrer(e.message, 'erreur'));
    };
    const fabriquer = (b) => {
        const enCours = fabrications.find(f => f.blocId === b.id && f.statut === 'en-cours');
        if (enCours) { setFiche(enCours.id); return; }
        agir({ type: 'fabrication-creer', blocId: b.id, champs: { gestionnaire: etat.secours.gestionnaire, ...nomsMelange() } }).then(e => setFiche(e.fabrications.at(-1).id)).catch(e => montrer(e.message, 'erreur'));
    };
    // Noms repris du dernier contrôle du même genre sur ce secours
    const dernier = (genre) => blocs.map(b => b.derniereAnalyse).filter(a => a && a.type === genre).sort((a, b) => (a.heure < b.heure ? 1 : -1))[0];
    const nomsAir = () => { const d = dernier('air'); return { responsable: d ? d.responsable : '' }; };
    const nomsMelange = () => { const d = dernier('melange'); return { verificateur: d ? d.verificateur : '', trsp: d ? d.trsp : '' }; };
    const supprimer = async (b) => {
        if (!(await confirmer(`Supprimer le bloc ${b.numero} du registre ?\nSeulement s'il a été saisi par erreur ; pour un bloc défectueux, utilisez « Hors service ».`, { bouton: 'Supprimer', danger: true }))) return;
        agir({ type: 'bloc-supprimer', id: b.id }).then(() => montrer(`Bloc ${b.numero} supprimé`)).catch(e => montrer(e.message, 'erreur'));
    };
    const gonfler = () => agir({ type: 'bloc-gonfler-air', id: gonflage.id, pression: gonflage.pression })
        .then(() => { montrer('Bloc gonflé à l\'air : prêt'); setGonflage(null); }).catch(e => montrer(e.message, 'erreur'));
    const retirer = async (b) => {
        const motif = await demanderTexte(`Mettre le bloc ${b.numero} hors service ?\nIl ne pourra plus servir ; c'est noté en Incident dans la main courante.`, { label: 'Pourquoi ? (fuite, épreuve dépassée…)', bouton: 'Mettre hors service', danger: true });
        if (motif == null) return;
        agir({ type: 'bloc-retirer', id: b.id, motif }).catch(e => montrer(e.message, 'erreur'));
    };
    const ficheOuverte = fiche && fabrications.find(f => f.id === fiche);

    return (
        <div>
            <div className="barre-outils">
                <div>
                    <strong>{compte('pret')}</strong> prêt{compte('pret') > 1 ? 's' : ''}
                    {' · '}<strong>{compte('a-analyser')}</strong> à tester ou analyser
                    {' · '}<strong>{compte('en-fabrication')}</strong> en fabrication
                    {compte('retire') > 0 && <> · <button type="button" className="lien" onClick={() => setVoirRetires(!voirRetires)}>{voirRetires ? 'cacher' : 'voir'} les {compte('retire')} hors service</button></>}
                </div>
                <span className="espace" />
                {!verrouille && <button type="button" className="btn principal" onClick={() => setAjout(true)}>+ Ajouter des blocs</button>}
            </div>
            {visibles.length === 0 ? <p className="vide">Aucun bloc dans le registre. Ajoutez les bouteilles arrivées sur le secours.</p> : (
                <table className="tableau blocs">
                    <thead><tr><th>Bloc</th><th>Propriétaire</th><th>Mélange</th><th>Pression</th><th>État</th><th>Gonflage ou analyse</th><th className="non-imprime"></th></tr></thead>
                    <tbody>
                        {visibles.map(b => {
                            const [libelle, type] = etatDuBloc(b);
                            return (
                                <tr key={b.id} className={b.etat === 'retire' ? 'parti' : ''}>
                                    <td><strong>{b.numero}</strong>{b.usage && b.usage !== 'principal' && <> <Badge type={b.usage === 'o2' || b.usage === 'diluant' ? 'eau' : ''}>{libelleUsage(b.usage)}</Badge></>}{b.volume && <div className="discret-texte">{b.volume} L{b.pressionService ? ` · ${b.pressionService} b service` : ''}</div>}</td>
                                    <td>{b.participantId ? '🤿 ' : ''}{proprietaireDe(etat, b)}</td>
                                    <td><strong>{melangeDuBloc(b)}</strong><div className="discret-texte">{teneursDuBloc(b)}</div></td>
                                    <td>{b.pression != null ? `${b.pression} b` : '—'}</td>
                                    <td><Badge type={type}>{libelle}</Badge>{occupation(b) && <div><Badge type="attente">{occupation(b)}</Badge></div>}{b.motifRetrait && <div className="discret-texte">{b.motifRetrait}</div>}</td>
                                    <td>{b.gonflageAir ? <>{heureEtJour(b.gonflageAir.heure, maintenant)}<div className="discret-texte">air, compresseur</div>
                                        {b.derniereAnalyse && b.derniereAnalyse.type === 'air' && <div className="discret-texte">testé par {b.derniereAnalyse.par}, resp. gonflage {b.derniereAnalyse.responsable}</div>}</>
                                        : b.derniereAnalyse ? <>{heureEtJour(b.derniereAnalyse.heure, maintenant)}<div className="discret-texte">{b.derniereAnalyse.trsp ? `gest. ${b.derniereAnalyse.par}, vérif. ${b.derniereAnalyse.verificateur}, TRSP ${b.derniereAnalyse.trsp}` : `analyse par ${b.derniereAnalyse.par}`}</div></> : '—'}</td>
                                    <td className="actions-ligne non-imprime">
                                        {!verrouille && occupation(b) && <span className="discret-texte">{occupation(b)} : bloc réservé</span>}
                                        {!verrouille && b.etat !== 'retire' && !occupation(b) && <>
                                            {b.etat !== 'en-fabrication' && <button type="button" className="btn petit" title="Gonflé (ou regonflé) à l'air au compresseur" onClick={() => setGonflage({ id: b.id, pression: b.pression ?? '' })}>Air</button>}
                                            {b.etat === 'a-analyser' && b.gonflageAir && <button type="button" className="btn petit principal" onClick={() => setAnalyse({ id: b.id, o2: '', he: '0', pression: b.pression ?? '', par: etat.secours.gestionnaire, controle: 'air', ...nomsAir() })}>Tester</button>}
                                            {b.etat === 'a-analyser' && !b.gonflageAir && <button type="button" className="btn petit" onClick={() => setAnalyse({ id: b.id, o2: '', he: '', pression: b.pression ?? '', par: etat.secours.gestionnaire, ...nomsMelange() })}>Analyser</button>}
                                            <button type="button" className="btn petit" onClick={() => fabriquer(b)}>{b.etat === 'en-fabrication' ? 'Fiche 090' : 'Fabriquer'}</button>
                                            <button type="button" className="btn petit" onClick={() => setEdition({ id: b.id, numero: b.numero, volume: b.volume ?? '', participantId: b.participantId || null, proprietaire: b.participantId ? '' : b.proprietaire, pressionService: b.pressionService ?? '', pression: b.pression ?? '', notes: b.notes, usage: b.usage || 'principal' })}>Modifier</button>
                                            {b.etat !== 'en-fabrication' && <button type="button" className="btn discret petit" title="Bloc défectueux, épreuve dépassée… (noté dans la main courante)" onClick={() => retirer(b)}>Hors service</button>}
                                        </>}
                                        {!verrouille && b.etat === 'retire' && <button type="button" className="btn petit" onClick={() => agir({ type: 'bloc-remettre', id: b.id }).catch(e => montrer(e.message, 'erreur'))}>Remettre en service</button>}
                                        {!verrouille && b.etat !== 'en-fabrication' && !occupation(b) && !fabrications.some(f => f.blocId === b.id) && <button type="button" className="btn discret petit" title="Supprimer (saisi par erreur)" aria-label={`Supprimer le bloc ${b.numero}`} onClick={() => supprimer(b)}>✕</button>}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
            <p className="aide">Bloc d'air : « Tester » à son arrivée, puis « Air » à chaque regonflage au compresseur. Mélange : « Fabriquer » (fiche SSF 090). Seul un bloc « prêt » pourra être donné à un plongeur ou mis dans une charge. Aucun calcul de décompression n'est fait.</p>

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
                <Fenetre titre={`Bloc ${edition.numero}`} onFermer={() => setEdition(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEdition(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrerBloc}>Enregistrer</button></>}>
                    <Champ label="N° du bloc"><input value={edition.numero} onChange={e => setEdition({ ...edition, numero: e.target.value })} autoFocus /></Champ>
                    <ChoixProprietaire etat={etat} valeur={edition} onChange={setEdition} />
                    <div className="ligne-champs">
                        <Champ label="Volume (L)"><input inputMode="decimal" value={edition.volume} onChange={e => setEdition({ ...edition, volume: e.target.value })} /></Champ>
                        <Champ label="Pression de service (b)"><input inputMode="decimal" value={edition.pressionService} onChange={e => setEdition({ ...edition, pressionService: e.target.value })} /></Champ>
                        <Champ label="Pression actuelle (b)"><input inputMode="decimal" value={edition.pression} onChange={e => setEdition({ ...edition, pression: e.target.value })} /></Champ>
                    </div>
                    <div className="ligne-champs">
                        <Champ label="Usage"><ChoixUsage label="Usage" valeur={edition.usage} onChange={v => setEdition({ ...edition, usage: v })} /></Champ>
                        <Champ label="Remarques"><input value={edition.notes} onChange={e => setEdition({ ...edition, notes: e.target.value })} /></Champ>
                    </div>
                </Fenetre>
            )}
            {gonflage && (
                <Fenetre titre={`Bloc ${blocDe(gonflage.id).numero} gonflé à l'air`} onFermer={() => setGonflage(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setGonflage(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={gonfler}>Enregistrer : bloc prêt</button></>}>
                    <Champ label="Pression après gonflage (b)"><input inputMode="decimal" value={gonflage.pression} onChange={e => setGonflage({ ...gonflage, pression: e.target.value })} autoFocus /></Champ>
                    <p className="aide">{blocDe(gonflage.id).derniereAnalyse ? 'Bloc déjà testé : il redevient « prêt » sans nouveau test.' : 'Bloc jamais testé : il sera « à tester ».'} Une ligne Gaz est ajoutée à la main courante.</p>
                </Fenetre>
            )}
            {ajout && <AjoutBlocs etat={etat} agir={agir} montrer={montrer} onFermer={() => setAjout(false)} />}
            {analyse && analyse.controle === 'air' && (
                <Fenetre titre={`Test de l'air du bloc ${blocDe(analyse.id).numero}`} onFermer={() => setAnalyse(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setAnalyse(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrerAnalyse}>Air conforme : bloc prêt</button></>}>
                    <div className="ligne-champs">
                        <Champ label="O2 mesuré (%)"><input inputMode="decimal" value={analyse.o2} onChange={e => setAnalyse({ ...analyse, o2: e.target.value })} autoFocus /></Champ>
                        <Champ label="Pression (b)"><input inputMode="decimal" value={analyse.pression} onChange={e => setAnalyse({ ...analyse, pression: e.target.value })} /></Champ>
                    </div>
                    <div className="ligne-champs">
                        <Champ label="Fait par"><input value={analyse.par} onChange={e => setAnalyse({ ...analyse, par: e.target.value })} /></Champ>
                        <Champ label="Responsable gonflage"><input value={analyse.responsable} onChange={e => setAnalyse({ ...analyse, responsable: e.target.value })} /></Champ>
                    </div>
                    <p className="aide">Air attendu : O2 entre 20,5 et 21,5 %. Ce test se fait une fois, à l'arrivée du bloc ; ensuite ses regonflages au compresseur ne demandent plus de test. Le responsable gonflage est repris du test précédent.</p>
                </Fenetre>
            )}
            {analyse && analyse.controle !== 'air' && (
                <Fenetre titre={`Analyse du bloc ${blocDe(analyse.id).numero}`} onFermer={() => setAnalyse(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setAnalyse(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={enregistrerAnalyse}>Enregistrer : bloc prêt</button></>}>
                    <div className="ligne-champs">
                        <Champ label="O2 (%)"><input inputMode="decimal" value={analyse.o2} onChange={e => setAnalyse({ ...analyse, o2: e.target.value })} autoFocus /></Champ>
                        <Champ label="He (%)"><input inputMode="decimal" value={analyse.he} onChange={e => setAnalyse({ ...analyse, he: e.target.value })} placeholder="0" /></Champ>
                        <Champ label="Pression (b)"><input inputMode="decimal" value={analyse.pression} onChange={e => setAnalyse({ ...analyse, pression: e.target.value })} /></Champ>
                    </div>
                    <div className="ligne-champs">
                        <Champ label="Gestionnaire"><input value={analyse.par} onChange={e => setAnalyse({ ...analyse, par: e.target.value })} /></Champ>
                        <Champ label="Vérificateur"><input value={analyse.verificateur} onChange={e => setAnalyse({ ...analyse, verificateur: e.target.value })} /></Champ>
                        <Champ label="TRSP"><input value={analyse.trsp} onChange={e => setAnalyse({ ...analyse, trsp: e.target.value })} /></Champ>
                    </div>
                    {analyse.o2 !== '' && <p className="aide">Mélange : <strong>{Melange.nomMelange(String(analyse.o2).replace(',', '.'), String(analyse.he).replace(',', '.'))}</strong></p>}
                    {blocDe(analyse.id).usage === 'o2' && analyse.o2 !== '' && Number(String(analyse.o2).replace(',', '.')) < O2_RECYCLEUR_MIN && (
                        <p className="alerte-douce" role="alert">⚠ Bloc « O2 recycleur » : {analyse.o2} % d'O2, moins de {O2_RECYCLEUR_MIN} % attendus. Vérifiez l'analyse ; si vous l'enregistrez, l'avertissement est noté dans la main courante.</p>
                    )}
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
