// Liaison avec le PC (lot 5) : bouton d'état dans l'en-tête du secours et fenêtre de réglage.
// Les lignes Équipes, Gaz, Charges et Incident partent seules vers la main courante du PC
// (catégorie « 🤿 Plongée ») ; la liste des équipes du PC sert au n° d'équipe PL.

// État de la liaison, relu toutes les 3 secondes
const useLiaison = () => {
    const [liaison, setLiaison] = useState(null);
    useEffect(() => {
        let fini = false;
        const lire = () => api.liaison().then(l => { if (!fini) setLiaison(l); }).catch(() => {});
        lire();
        const t = setInterval(lire, 3000);
        return () => { fini = true; clearInterval(t); };
    }, []);
    return [liaison, setLiaison];
};

// Exercice relié à un secours réel au PC, ou l'inverse : texte de l'alerte (rien ne part)
const LIBELLE_TYPE = { exercice: 'un EXERCICE', reel: 'un SECOURS RÉEL' };
const texteDiscordance = (l) => `Le PC est sur ${LIBELLE_TYPE[l.typePC]}, ce poste sur ${LIBELLE_TYPE[l.typeIci]} : rien n'est envoyé au PC.`;

// Résumé de l'état pour le secours affiché : [texte, type de badge]
const resumeLiaison = (l, secoursId) => {
    if (!l || !l.actif) return ['PC : pas de liaison', ''];
    if (l.secoursId !== secoursId) return ['PC : liaison sur un autre secours', ''];
    const attente = l.enAttente ? ` · ${l.enAttente} ligne${l.enAttente > 1 ? 's' : ''} en attente` : '';
    if (l.statut === 'connectee' && l.discordance) return [`PC : ${l.typePC === 'reel' ? 'secours réel' : 'exercice'} ≠ ${l.typeIci === 'reel' ? 'secours réel' : 'exercice'} ici` + attente, 'alerte'];
    if (l.statut === 'connectee' && l.role !== 'saisie') return ['PC : connecté en consultation' + attente, 'attente'];
    if (l.statut === 'connectee') return [(l.refus.length ? 'PC : ligne refusée' : 'PC : connecté') + attente, l.refus.length ? 'alerte' : 'ok'];
    if (l.statut === 'code') return ['PC : code de session refusé', 'alerte'];
    if (l.statut === 'connexion') return ['PC : connexion…' + attente, 'attente'];
    return ['PC : hors de portée' + attente, 'alerte'];
};

const FenetreLiaison = ({ liaison, secoursId, nomSecours, onFermer, onChange, montrer }) => {
    const [adresse, setAdresse] = useState((liaison && liaison.adresse) || '');
    const [code, setCode] = useState((liaison && liaison.code) || '');
    const l = liaison || {};
    const autreSecours = l.actif && l.secoursId && l.secoursId !== secoursId;
    const ici = l.actif && l.secoursId === secoursId;
    const executer = (promesse, message) => promesse.then(r => { onChange(r); if (message) montrer(message); }).catch(e => montrer(e.message, 'erreur'));
    const connecter = () => executer(api.connecterLiaison({ adresse, code, secoursId }), 'Liaison avec le PC lancée');
    const [resume, type] = resumeLiaison(l, secoursId);

    return (
        <Fenetre titre="Liaison avec le PC (application SSF)" onFermer={onFermer} pied={<>
            {ici && <button type="button" className="btn" onClick={() => executer(api.arreterLiaison(), 'Liaison arrêtée')}>Arrêter la liaison</button>}
            <button type="button" className="btn" onClick={onFermer}>Fermer</button>
            <button type="button" className="btn principal" onClick={connecter}>{ici ? 'Se reconnecter' : 'Se connecter au PC'}</button>
        </>}>
            <p><Badge type={type}>{resume}</Badge>{ici && l.statut === 'connectee' && l.secoursPC && <> · secours ouvert au PC : <strong>{l.secoursPC}</strong></>}</p>
            {ici && l.discordance && <p className="avertissement">⚠ {texteDiscordance(l)} Ouvrez au PC le bon dossier, ou reliez ce PC à un autre secours de SSF Plongée. Les lignes attendent et partiront dès que les deux correspondent.</p>}
            {ici && l.statut === 'connectee' && l.role !== 'saisie' && <p className="avertissement">Au PC, ouvrez « 🌐 Mode réseau » et mettez le poste « SSF Plongée » en <strong>Saisie</strong> : les lignes partiront aussitôt.</p>}
            {ici && l.statut === 'code' && <p className="avertissement">{l.erreur || 'Code incorrect.'} Le code a peut-être changé au PC (nouveau dossier) : saisissez le nouveau.</p>}
            {ici && l.refus.length > 0 && (
                <div className="avertissement">
                    {l.refus.map(r => <div key={r.numero}>{r.numero} refusée par le PC : {r.raison}</div>)}
                    <button type="button" className="btn petit" onClick={() => executer(api.reessayerLiaison())}>Réessayer</button>
                </div>
            )}
            {autreSecours && <p className="avertissement">La liaison sert un autre secours de ce poste. « Se connecter » la reporte sur <strong>{nomSecours}</strong>.</p>}
            <div className="ligne-champs">
                <Champ label="Adresse du PC" aide="Affichée au PC dans « 🌐 Mode réseau » (ex. : 192.168.1.20:8080). Sur le même ordinateur : localhost:8080.">
                    <input value={adresse} onChange={e => setAdresse(e.target.value)} placeholder="192.168.1.20:8080" autoFocus />
                </Champ>
                <Champ label="Code de session" aide="Les 6 chiffres affichés au PC, sous l'adresse.">
                    <input value={code} inputMode="numeric" maxLength={6} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
                </Champ>
            </div>
            <p className="aide">Partent vers la main courante du PC, catégorie « 🤿 Plongée » : les lignes Équipes, Gaz, Charges et Incident (les incidents comme messages importants). Les corrections suivent. Hors de portée, les lignes attendent et partent au retour du PC. L'entrée en cavité et les points phone restent notés par le PC.</p>
            {ici && l.statut === 'connectee' && (
                <>
                    <h3>Équipes du PC</h3>
                    {l.equipesPC.length === 0 ? <p className="vide">Aucune équipe au PC pour l'instant.</p> : (
                        <ul className="equipes-pc">
                            {l.equipesPC.map(t => <li key={t.id}><strong>{t.nom}</strong> — {t.mission || 'sans mission'}{!t.active && ' (dissoute)'}</li>)}
                        </ul>
                    )}
                </>
            )}
        </Fenetre>
    );
};
