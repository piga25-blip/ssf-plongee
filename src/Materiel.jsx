// Matériel commun (fiche SSF 088) : ✔, matériel, quantité, au PC (o/n), sur site (o/n), commentaire.
// La liste type (la malle plongée) est gardée sur ce poste et reprise d'un secours à l'autre.

// Choix o / n de l'imprimé : un second clic sur le même choix l'efface
const OuiNon = ({ valeur, onChange, disabled, nom }) => (
    <span className="oui-non" role="group" aria-label={nom}>
        {['o', 'n'].map(v => (
            <button key={v} type="button" className={'btn petit' + (valeur === v ? ' actif' : '')} aria-pressed={valeur === v} disabled={disabled}
                onClick={() => onChange(valeur === v ? '' : v)}>{v}</button>
        ))}
    </span>
);

// Une ligne de la fiche, modifiable sur place (enregistrée en quittant la case)
const LigneMateriel = ({ m, agir, montrer, verrouille }) => {
    const [t, setT] = useState(m);
    // Nouvelle version de la ligne reçue du serveur : une case en cours de frappe (différente de la
    // version précédente) garde ce qui est tapé
    const precedent = useRef(m);
    useEffect(() => {
        const avant = precedent.current;
        precedent.current = m;
        setT(x => Object.fromEntries(Object.keys(m).map(k => [k, ['materiel', 'quantite', 'commentaire'].includes(k) && x[k] !== avant[k] ? x[k] : m[k]])));
    }, [m]);
    const changer = (champs) => agir({ type: 'materiel-modifier', id: m.id, champs }).catch(e => { montrer(e.message, 'erreur'); setT(m); });
    const quitter = (k) => { if (t[k] !== m[k]) changer({ [k]: t[k] }); };
    const supprimer = async () => {
        if (!(await confirmer(`Enlever « ${m.materiel} » de la fiche matériel ?`, { bouton: 'Enlever', danger: true }))) return;
        agir({ type: 'materiel-supprimer', id: m.id }).catch(e => montrer(e.message, 'erreur'));
    };
    return (
        <tr className={m.verifie ? 'verifie' : ''}>
            <td><input type="checkbox" checked={!!t.verifie} disabled={verrouille} aria-label={`${m.materiel} vérifié`} onChange={e => { setT({ ...t, verifie: e.target.checked }); changer({ verifie: e.target.checked }); }} /></td>
            <td><input value={t.materiel} disabled={verrouille} aria-label="Matériel" onChange={e => setT({ ...t, materiel: e.target.value })} onBlur={() => quitter('materiel')} /></td>
            <td><input className="court" value={t.quantite} disabled={verrouille} aria-label={`Quantité de ${m.materiel}`} onChange={e => setT({ ...t, quantite: e.target.value })} onBlur={() => quitter('quantite')} /></td>
            <td><OuiNon nom={`${m.materiel} au PC`} valeur={m.auPC} disabled={verrouille} onChange={v => changer({ auPC: v })} /><span className="imprime-seulement">{m.auPC}</span></td>
            <td><OuiNon nom={`${m.materiel} sur site`} valeur={m.surSite} disabled={verrouille} onChange={v => changer({ surSite: v })} /><span className="imprime-seulement">{m.surSite}</span></td>
            <td><input value={t.commentaire} disabled={verrouille} aria-label={`Commentaire sur ${m.materiel}`} onChange={e => setT({ ...t, commentaire: e.target.value })} onBlur={() => quitter('commentaire')} /></td>
            <td className="non-imprime">{!verrouille && <button type="button" className="btn discret petit" aria-label={`Enlever ${m.materiel}`} onClick={supprimer}>✕</button>}</td>
        </tr>
    );
};

const Materiel = ({ etat, agir, montrer, verrouille }) => {
    const materiel = etat.materiel || [];
    const [type, setType] = useState(null);
    const [nouveau, setNouveau] = useState({ materiel: '', quantite: '', commentaire: '' });
    const champNouveau = useRef(null);
    const champQuantite = useRef(null);
    useEffect(() => { api.materielType().then(setType).catch(() => {}); }, []);

    const ajouter = (e) => {
        e.preventDefault();
        if (!nouveau.materiel.trim()) return;
        // Case vidée tout de suite : on peut taper le matériel suivant sans attendre ; rendue si refus
        const saisi = nouveau;
        setNouveau({ materiel: '', quantite: '', commentaire: '' });
        if (champNouveau.current) champNouveau.current.focus();
        agir({ type: 'materiel-ajouter', lignes: [saisi] })
            .catch(er => { montrer(er.message, 'erreur'); setNouveau(n => (n.materiel || n.quantite || n.commentaire ? n : saisi)); });
    };
    const reprendreType = () => {
        const avant = materiel.length;
        agir({ type: 'materiel-ajouter', lignes: type.articles })
            .then(r => montrer(`${r.materiel.length - avant} matériel${r.materiel.length - avant > 1 ? 's' : ''} repris de la liste type`))
            .catch(er => montrer(er.message === 'Ce matériel est déjà dans la liste.' ? 'Toute la liste type est déjà sur la fiche.' : er.message, 'erreur'));
    };
    const enregistrerType = async () => {
        const n = type ? type.articles.length : 0;
        if (!(await confirmer(`Enregistrer ces ${materiel.length} matériels comme liste type de ce poste ?\n${n ? `Elle remplace la liste type actuelle (${n} matériels). ` : ''}Seuls le matériel, la quantité et le commentaire sont gardés.`, { bouton: 'Enregistrer la liste type' }))) return;
        api.enregistrerMaterielType(materiel).then(t => { setType(t); montrer('Liste type enregistrée'); }).catch(er => montrer(er.message, 'erreur'));
    };
    const nb = (f) => materiel.filter(f).length;

    return (
        <div>
            <div className="barre-outils non-imprime">
                <div><strong>{materiel.length}</strong> matériel{materiel.length > 1 ? 's' : ''} · <strong>{nb(m => m.verifie)}</strong> vérifié{nb(m => m.verifie) > 1 ? 's' : ''} · <strong>{nb(m => m.auPC === 'o')}</strong> au PC · <strong>{nb(m => m.surSite === 'o')}</strong> sur site</div>
                <span className="espace" />
                {!verrouille && type && type.articles.length > 0 && <button type="button" className="btn" onClick={reprendreType}>📥 Reprendre la liste type ({type.articles.length})</button>}
                {materiel.length > 0 && <button type="button" className="btn" onClick={enregistrerType}>📤 Enregistrer comme liste type</button>}
            </div>
            <h2 className="imprime-seulement">Fiche de gestion du matériel (SSF 088) — {etat.secours.nom}</h2>
            {materiel.length === 0 && <p className="vide non-imprime">Aucun matériel. Saisissez le matériel commun ci-dessous{type && type.articles.length ? ', ou reprenez la liste type de ce poste' : ''}.</p>}
            <table className="tableau materiel">
                <thead><tr><th>✔</th><th>Matériel</th><th>Qté</th><th>Au PC (o/n)</th><th>Sur site (o/n)</th><th>Commentaire</th><th className="non-imprime"></th></tr></thead>
                <tbody>
                    {materiel.map(m => <LigneMateriel key={m.id} m={m} agir={agir} montrer={montrer} verrouille={verrouille} />)}
                </tbody>
            </table>
            {!verrouille && (
                <form className="ajout-materiel non-imprime" onSubmit={ajouter}>
                    <ChoixListe liste="commun" inputRef={champNouveau} value={nouveau.materiel} onChange={v => setNouveau(n => ({ ...n, materiel: v }))}
                        onChoisir={() => setTimeout(() => champQuantite.current && champQuantite.current.focus(), 0)} placeholder="Matériel (▾ pour la liste)" label="Nouveau matériel" className="large" />
                    <input ref={champQuantite} className="court" value={nouveau.quantite} onChange={e => setNouveau({ ...nouveau, quantite: e.target.value })} placeholder="Qté" aria-label="Quantité du nouveau matériel" />
                    <input value={nouveau.commentaire} onChange={e => setNouveau({ ...nouveau, commentaire: e.target.value })} placeholder="Commentaire" aria-label="Commentaire du nouveau matériel" />
                    <button type="submit" className="btn principal" disabled={!nouveau.materiel.trim()}>Ajouter</button>
                </form>
            )}
        </div>
    );
};
