// Annuaire des caissons hyperbares (SSF 079), gardé sur ce poste d'un secours à l'autre.
// Au départ : la liste SSF 079 du 09/12/2017, chaque caisson « non vérifié ». Toute modification ou
// vérification garde la date et le nom de celui qui l'a faite. Dans un secours, « Noter un appel »
// écrit une ligne Incident dans la main courante plongée (envoyée au PC).

const VERIFICATION_PERIMEE_MS = 365 * 24 * 3600 * 1000;
const CHAMPS_FICHE_CAISSON = [
    ['ville', 'Ville'], ['region', 'Région'], ['etablissement', 'Établissement'], ['service', 'Service'],
    ['adresse', 'Adresse'], ['telephones', 'Téléphones'], ['mail', 'Mail'], ['horaires', 'Horaires et astreinte'], ['remarque', 'Remarque'],
];
const nomVerificateur = () => localStorage.getItem('ssf_plongee_gestionnaire') || '';

const Caissons = ({ montrer, agir, verrouille, onRetour }) => {
    const [annuaire, setAnnuaire] = useState(null);
    const [recherche, setRecherche] = useState('');
    const [fiche, setFiche] = useState(null); // { id?, ...champs }
    const maintenant = Date.now();
    useEffect(() => { api.caissons().then(setAnnuaire).catch(e => montrer(e.message, 'erreur')); }, [montrer]);
    if (!annuaire) return <p>Chargement…</p>;

    const demanderNom = (texte, bouton) => demanderTexte(texte, { label: 'Votre nom', bouton, valeur: nomVerificateur() });
    const verifier = async (c) => {
        const par = await demanderNom(`Caisson de ${c.ville} vérifié (téléphones, horaires, adresse) ?\nVotre nom et la date sont gardés dans l'annuaire.`, 'Vérifié');
        if (par) api.verifierCaisson(c.id, par).then(a => { setAnnuaire(a); montrer('Caisson marqué vérifié'); }).catch(e => montrer(e.message, 'erreur'));
    };
    const supprimer = async (c) => {
        const par = await demanderTexte(`Enlever le caisson de ${c.ville} (${c.etablissement}) de l'annuaire ?\nPar exemple s'il a fermé.`, { label: 'Votre nom', bouton: 'Enlever', danger: true, valeur: nomVerificateur() });
        if (par) api.supprimerCaisson(c.id, par).then(a => { setAnnuaire(a); montrer('Caisson enlevé'); }).catch(e => montrer(e.message, 'erreur'));
    };
    const enregistrer = async () => {
        const { id, ...champs } = fiche;
        const par = await demanderNom(id ? 'Enregistrer ces changements ?\nLe caisson sera noté vérifié à votre nom.' : 'Ajouter ce caisson ?', 'Enregistrer');
        if (par) api.enregistrerCaisson(id, champs, par).then(a => { setAnnuaire(a); setFiche(null); montrer('Annuaire mis à jour'); }).catch(e => montrer(e.message, 'erreur'));
    };
    const noterAppel = async (c) => {
        const texte = await demanderTexte(`Appel au caisson de ${c.ville} (${c.etablissement})`, { label: 'Ce qui a été dit (réponse, place, délai…)', bouton: 'Noter dans la main courante' });
        if (texte) agir({ type: 'mc-ajouter', categorie: 'Incident', texte: `Appel au caisson hyperbare de ${c.ville} (${c.etablissement}) : ${texte}` })
            .then(() => montrer('Appel noté dans la main courante (envoyé au PC)')).catch(e => montrer(e.message, 'erreur'));
    };

    const mot = recherche.trim().toLowerCase();
    const visibles = annuaire.caissons.filter(c => !mot || [c.ville, c.region, c.etablissement, c.adresse].join(' ').toLowerCase().includes(mot));
    const regions = [...new Set(visibles.map(c => c.region || 'Autres'))];
    const aVerifier = annuaire.caissons.filter(c => !c.verifieLe || maintenant - new Date(c.verifieLe) > VERIFICATION_PERIMEE_MS).length;

    return (
        <div className={onRetour ? 'page' : ''}>
            {onRetour && (
                <div className="page-entete non-imprime">
                    <div><h1>🏥 Caissons hyperbares (SSF 079)</h1></div>
                    <div className="boutons"><button type="button" className="btn" onClick={onRetour}>← Accueil</button></div>
                </div>
            )}
            <h2 className="imprime-seulement">Liste des caissons hyperbares (SSF 079)</h2>
            <p className="alerte-caisson">Accident de plongée : alerter le 15 (SAMU), qui oriente vers le caisson. Cet annuaire sert à joindre le caisson une fois le choix fait.</p>
            <p className="aide">Liste de départ : {annuaire.source}.{annuaire.majLe ? <> Dernière mise à jour de l'annuaire : <strong>{dateCourte(annuaire.majLe)}</strong> par <strong>{annuaire.majPar}</strong>.</> : ' Jamais mise à jour sur ce poste.'} {annuaire.outreMer}</p>
            {aVerifier > 0 && <p className="avertissement">⚠ {aVerifier} caisson{aVerifier > 1 ? 's' : ''} sur {annuaire.caissons.length} à vérifier (jamais vérifié{aVerifier > 1 ? 's' : ''} ou vérifié{aVerifier > 1 ? 's' : ''} il y a plus d'un an) : appelez, corrigez si besoin, puis « ✓ Vérifié ».</p>}
            <div className="barre-outils non-imprime">
                <input type="search" value={recherche} onChange={e => setRecherche(e.target.value)} placeholder="Ville, région, établissement…" aria-label="Chercher un caisson" />
                <span className="espace" />
                <button type="button" className="btn principal" onClick={() => setFiche(Object.fromEntries(CHAMPS_FICHE_CAISSON.map(([k]) => [k, ''])))}>+ Ajouter un caisson</button>
            </div>
            {visibles.length === 0 && <p className="vide">Aucun caisson ne correspond.</p>}
            {regions.map(r => (
                <section key={r}>
                    <h3>{r}</h3>
                    <div className="cartes">
                        {visibles.filter(c => (c.region || 'Autres') === r).map(c => {
                            const perime = !c.verifieLe || maintenant - new Date(c.verifieLe) > VERIFICATION_PERIMEE_MS;
                            return (
                                <div key={c.id} className={'carte-caisson' + (perime ? ' a-verifier' : '')}>
                                    <h4>{c.ville}</h4>
                                    <div><strong>{c.etablissement}</strong>{c.service && <> — {c.service}</>}</div>
                                    <div className="telephones">📞 {c.telephones}</div>
                                    {c.horaires && <div className="aide">{c.horaires}</div>}
                                    {c.adresse && <div className="aide">{c.adresse}</div>}
                                    {c.mail && <div className="aide">✉ {c.mail}</div>}
                                    {c.remarque && <div><em>{c.remarque}</em></div>}
                                    <div className="aide">{c.verifieLe ? <>Vérifié le {dateCourte(c.verifieLe)} par {c.verifiePar}{perime && ' — à revérifier'}</> : <span className="alerte">Non vérifié depuis la liste du {dateCourte(annuaire.dateSource)}</span>}</div>
                                    <div className="boutons non-imprime">
                                        {agir && !verrouille && <button type="button" className="btn petit principal" onClick={() => noterAppel(c)}>📞 Noter un appel</button>}
                                        <button type="button" className="btn petit" onClick={() => verifier(c)}>✓ Vérifié</button>
                                        <button type="button" className="btn petit" onClick={() => setFiche({ ...c })}>Modifier</button>
                                        <button type="button" className="btn discret petit" aria-label={`Enlever le caisson de ${c.ville}`} onClick={() => supprimer(c)}>✕</button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            ))}
            {fiche && (
                <Fenetre titre={fiche.id ? `Caisson de ${fiche.ville}` : 'Nouveau caisson'} onFermer={() => setFiche(null)} pied={<>
                    <button type="button" className="btn" onClick={() => setFiche(null)}>Annuler</button>
                    <button type="button" className="btn principal" onClick={enregistrer}>Enregistrer</button>
                </>}>
                    <div className="ligne-champs">
                        {CHAMPS_FICHE_CAISSON.map(([k, l]) => (
                            <Champ key={k} label={l} large={['adresse', 'telephones', 'horaires', 'remarque'].includes(k)}>
                                <input value={fiche[k] || ''} onChange={e => setFiche({ ...fiche, [k]: e.target.value })} autoFocus={k === 'ville'} />
                            </Champ>
                        ))}
                    </div>
                </Fenetre>
            )}
        </div>
    );
};
