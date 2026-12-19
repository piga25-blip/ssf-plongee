// Équipes de plongée (fiche SSF 087) : composition, matériel contrôlé, entrée, sortie estimée, sortie
const LIGNE_EQUIPE = () => ({ blocId: null, kit: '', pression: '', melange: '', equipement: '', autonomie: '', tempsEstime: '', controle: false, remarque: '' });
const equipeActiveDuBloc = (etat, blocId, sauf) => (etat.equipes || []).find(q => !q.sortie && q.id !== sauf && q.membres.some(m => m.lignes.some(l => l.blocId === blocId)));
const equipeActiveDuPlongeur = (etat, pid, sauf) => (etat.equipes || []).find(q => !q.sortie && q.id !== sauf && q.membres.some(m => m.participantId === pid));
const nombreMinutes = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return String(v ?? '').trim() !== '' && isFinite(n) ? n : null; };
// Équipe sortie de l'eau au-delà d'un siphon (dernière étape = émersion)
const derniereEtape = (q) => ((q.etapes || []).length ? q.etapes[q.etapes.length - 1] : null);
const dansLExonde = (q) => !!(q && q.entree && !q.sortie && derniereEtape(q) && derniereEtape(q).type === 'emersion');
const etatEquipe = (q) => (q.sortie ? ['Plongée finie', 'ok'] : dansLExonde(q) ? ['Dans l\'exondé', 'attente'] : q.entree ? ['En plongée', 'eau'] : ['Préparée', '']);
// Contact noté au PC (appel depuis un point phone) depuis l'émersion
const contactDepuis = (contact, iso) => !!(contact && iso && contact.heure >= iso);
// Alerte d'une équipe : retard de plongée (dans l'eau), ou sans nouvelles (dans l'exondé, heure limite du premier contact
// dépassée sans appel noté au PC depuis l'émersion). contacts : n° → { heure, point } (liaison avec le PC)
const alerteEquipe = (q, maintenant, contacts = {}) => {
    if (!q.entree || q.sortie) return null;
    const t = Math.max(Number(maintenant), Date.now());
    if (dansLExonde(q)) {
        const e = derniereEtape(q);
        if (!e.contactAvant || t <= new Date(e.contactAvant) || contactDepuis(contacts[q.numero], e.heure)) return null;
        return { type: 'nouvelles', depuis: t - new Date(e.contactAvant), texte: `sans nouvelles depuis l'émersion de ${heureCourte(e.heure)}${e.lieu ? ` (${e.lieu})` : ''}, premier contact attendu avant ${heureCourte(e.contactAvant)}` };
    }
    if (!q.heureSortieEstimee || t <= new Date(q.heureSortieEstimee)) return null;
    return { type: 'retard', depuis: t - new Date(q.heureSortieEstimee), texte: `en retard de ${duree(t - new Date(q.heureSortieEstimee))} (fin de plongée estimée ${heureCourte(q.heureSortieEstimee)})` };
};

// ---------------------------------------------------------------- fiche SSF 087 (édition)
const FicheEquipe = ({ etat, equipe, agir, montrer, onFermer, verrouille, equipesPC = [] }) => {
    const [saisieLibre, setSaisieLibre] = useState(false);
    const [q, setQ] = useState(() => ({
        numero: '', objectif: '', tableDeco: false, heureSortieEstimee: null, informations: '', conclusion: '', membres: [],
        ...(equipe || {}),
    }));
    const entree = !!(equipe && equipe.entree);
    const sortie = !!(equipe && equipe.sortie);
    const compositionFigee = verrouille || entree;
    const blocs = etat.blocs || [];
    const participant = (id) => etat.participants.find(p => p.id === id);
    const plongeursLibres = etat.participants.filter(p => p.role === 'plongeur' && !p.depart && !equipeActiveDuPlongeur(etat, p.id, equipe && equipe.id));
    const blocsPossibles = (pid, blocActuel) => blocs.filter(b => b.id === blocActuel || (b.etat === 'pret' && !chargeActiveDuBloc(etat, b.id) && !equipeActiveDuBloc(etat, b.id, equipe && equipe.id)
        && !q.membres.some(m => m.lignes.some(l => l.blocId === b.id))))
        .sort((a, b) => (b.participantId === pid) - (a.participantId === pid));

    const changerMembre = (i, m) => setQ({ ...q, membres: q.membres.map((x, j) => (j === i ? m : x)) });
    const changerLigne = (i, k, l) => { const m = q.membres[i]; changerMembre(i, { ...m, lignes: m.lignes.map((x, j) => (j === k ? l : x)) }); };
    const ajouterMembre = (pid) => {
        if (!pid) return;
        // ses blocs prêts et libres sont proposés d'office
        const siens = blocsPossibles(pid).filter(b => b.participantId === pid).map(b => ({ ...LIGNE_EQUIPE(), blocId: b.id }));
        setQ({ ...q, membres: [...q.membres, { participantId: pid, role: q.membres.some(m => m.role === 'chef') ? 'equipier' : 'chef', lignes: siens.length ? siens : [LIGNE_EQUIPE()] }] });
    };
    const choisirChef = (i) => setQ({ ...q, membres: q.membres.map((m, j) => ({ ...m, role: j === i ? 'chef' : 'equipier' })) });

    const enregistrer = () => {
        const champs = sortie ? { informations: q.informations, conclusion: q.conclusion }
            : entree ? { objectif: q.objectif, tableDeco: q.tableDeco, informations: q.informations, conclusion: q.conclusion, heureSortieEstimee: q.heureSortieEstimee }
                : { numero: q.numero, objectif: q.objectif, tableDeco: q.tableDeco, informations: q.informations, conclusion: q.conclusion, heureSortieEstimee: q.heureSortieEstimee, membres: q.membres };
        agir(equipe ? { type: 'equipe-modifier', id: equipe.id, champs } : { type: 'equipe-ajouter', champs })
            .then(() => { montrer(equipe ? 'Équipe enregistrée' : 'Équipe préparée'); onFermer(); }).catch(e => montrer(e.message, 'erreur'));
    };
    const imprimer = () => { document.body.classList.add('imprime-fenetre'); window.print(); document.body.classList.remove('imprime-fenetre'); };

    return (
        <Fenetre large titre={`Fiche de gestion des plongeurs (SSF 087) — ${equipe ? `équipe PL ${equipe.numero}` : 'nouvelle équipe plongée'}`} onFermer={onFermer}
            pied={<>
                {equipe && <button type="button" className="btn" onClick={imprimer}>🖨 Imprimer la fiche</button>}
                <span className="espace" />
                <button type="button" className="btn" onClick={onFermer}>{verrouille ? 'Fermer' : 'Annuler'}</button>
                {!verrouille && <button type="button" className="btn principal" onClick={enregistrer}>Enregistrer</button>}
            </>}>
            <p className="entete-fiche">Cavité : <strong>{etat.secours.nom}</strong>{etat.secours.commune ? ` (${etat.secours.commune})` : ''} · Date : {dateCourte(etat.secours.dateDebut)}
                {equipe && <> · Début de plongée : <strong>{equipe.entree ? heureCourte(equipe.entree) : '—'}</strong> · Fin : <strong>{equipe.sortie ? heureCourte(equipe.sortie) : '—'}</strong></>}</p>
            <div className="ligne-champs">
                <Champ label="N° d'équipe" aide={equipesPC.length ? 'Choisissez l\'équipe du PC (application SSF) : Équipe 2 → PL 2.' : 'Le même que l\'équipe dans l\'application SSF (Équipe 2 → PL 2).'}><span className="numero-pl"><span>PL</span>
                    {equipesPC.length > 0 && !saisieLibre
                        ? <select aria-label="Équipe du PC" value={q.numero} disabled={verrouille || entree} onChange={e => (e.target.value === 'autre' ? setSaisieLibre(true) : setQ({ ...q, numero: e.target.value }))} autoFocus={!equipe}>
                            <option value="">— équipe du PC —</option>
                            {equipesPC.filter(t => t.active || String(t.numero) === String(q.numero)).map(t => <option key={t.id} value={String(t.numero)}>{t.numero} — {t.nom}{t.mission ? ` (${t.mission})` : ''}</option>)}
                            {q.numero !== '' && !equipesPC.some(t => String(t.numero) === String(q.numero)) && <option value={String(q.numero)}>{q.numero} — pas au PC</option>}
                            <option value="autre">Autre n°…</option>
                        </select>
                        : <input inputMode="numeric" value={q.numero} disabled={verrouille || entree} onChange={e => setQ({ ...q, numero: e.target.value.replace(/\D/g, '') })} autoFocus={!equipe} />}
                </span></Champ>
                <Champ label="Objectif"><input value={q.objectif} disabled={verrouille || sortie} onChange={e => setQ({ ...q, objectif: e.target.value })} placeholder="ex. : équiper le S2, relais de blocs" /></Champ>
            </div>
            <div className="ligne-champs">
                <Champ label="Fin de plongée estimée" aide="Peut aussi être donnée au début de la plongée."><input type="datetime-local" value={versChampHeure(q.heureSortieEstimee) && q.heureSortieEstimee ? versChampHeure(q.heureSortieEstimee) : ''} disabled={verrouille || sortie} onChange={e => setQ({ ...q, heureSortieEstimee: depuisChampHeure(e.target.value) })} /></Champ>
                <Champ label="Table de décompression associée" groupe>
                    <span className="bascule">
                        <button type="button" aria-pressed={q.tableDeco === true} disabled={verrouille || sortie} onClick={() => setQ({ ...q, tableDeco: true })}>Oui</button>
                        <button type="button" aria-pressed={q.tableDeco === false} disabled={verrouille || sortie} onClick={() => setQ({ ...q, tableDeco: false })}>Non</button>
                    </span>
                </Champ>
            </div>

            {q.membres.map((m, i) => {
                const p = participant(m.participantId);
                return (
                    <fieldset key={m.participantId} className="membre-equipe">
                        <legend>
                            {p ? <><strong>{p.fiche.nom}</strong> {p.fiche.prenom}</> : '?'} — {m.role === 'chef' ? 'chef d\'équipe' : 'équipier'}
                        </legend>
                        {!compositionFigee && (
                            <div className="boutons-membre">
                                {m.role !== 'chef' && <button type="button" className="btn petit" onClick={() => choisirChef(i)}>Nommer chef d'équipe</button>}
                                <button type="button" className="btn discret petit" onClick={() => setQ({ ...q, membres: q.membres.filter((_, j) => j !== i) })}>Enlever de l'équipe</button>
                            </div>
                        )}
                        <table className="tableau lignes-087">
                            <thead><tr><th>Bouteille / kit</th><th>Équipement spécifique</th><th>Pression</th><th>Mélange</th><th>Autonomie maxi (min)</th><th>Temps de plongée estimé (min)</th><th>Contrôle matériel</th>{!compositionFigee && <th></th>}</tr></thead>
                            <tbody>
                                {m.lignes.map((l, k) => {
                                    const b = l.blocId && blocs.find(x => x.id === l.blocId);
                                    const pression = entree ? l.pression : b ? (b.pression ?? '') : l.pression;
                                    const melange = entree ? l.melange : b ? Melange.nomMelange(b.o2, b.he) : l.melange;
                                    const alerte = nombreMinutes(l.tempsEstime) != null && nombreMinutes(l.autonomie) != null && nombreMinutes(l.tempsEstime) > nombreMinutes(l.autonomie);
                                    const nom = p ? nomComplet(p.fiche) : '';
                                    return (
                                        <tr key={k}>
                                            <td>
                                                <select aria-label={`Bouteille ou kit ${k + 1} de ${nom}`} value={l.blocId || ''} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, blocId: e.target.value || null })}>
                                                    {blocsPossibles(m.participantId, l.blocId).map(x => <option key={x.id} value={x.id}>Bloc {x.numero}{x.volume ? ` · ${x.volume} L` : ''}{x.participantId === m.participantId ? '' : ` (${x.proprietaire || '?'})`}</option>)}
                                                    <option value="">Autre (kit, recycleur…)</option>
                                                </select>
                                                {!l.blocId && <input aria-label={`Kit ${k + 1} de ${nom}`} value={l.kit} disabled={compositionFigee} placeholder="ex. : recycleur JJ" onChange={e => changerLigne(i, k, { ...l, kit: e.target.value })} />}
                                            </td>
                                            <td><input aria-label={`Équipement ${k + 1} de ${nom}`} value={l.equipement} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, equipement: e.target.value })} /></td>
                                            <td>{l.blocId ? <span>{pression !== '' ? `${pression} b` : '—'}</span> : <input aria-label={`Pression ${k + 1} de ${nom}`} value={l.pression} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, pression: e.target.value })} className="court" />}</td>
                                            <td>{l.blocId ? <span>{melange}</span> : <input aria-label={`Mélange ${k + 1} de ${nom}`} value={l.melange} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, melange: e.target.value })} />}</td>
                                            <td><input aria-label={`Autonomie ${k + 1} de ${nom}`} inputMode="numeric" className="court" value={l.autonomie} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, autonomie: e.target.value })} /></td>
                                            <td><input aria-label={`Temps estimé ${k + 1} de ${nom}`} inputMode="numeric" className={'court' + (alerte ? ' champ-alerte' : '')} title={alerte ? 'Temps estimé supérieur à l\'autonomie' : ''} value={l.tempsEstime} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, tempsEstime: e.target.value })} /></td>
                                            <td className="controle">
                                                <label className="case"><input type="checkbox" aria-label={`Contrôle ${k + 1} de ${nom}`} checked={l.controle} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, controle: e.target.checked })} /> fait</label>
                                                <input aria-label={`Remarque contrôle ${k + 1} de ${nom}`} value={l.remarque} disabled={compositionFigee} placeholder="remarque" onChange={e => changerLigne(i, k, { ...l, remarque: e.target.value })} />
                                            </td>
                                            {!compositionFigee && <td><button type="button" className="btn discret petit" aria-label={`Enlever la ligne ${k + 1} de ${nom}`} onClick={() => changerMembre(i, { ...m, lignes: m.lignes.filter((_, j) => j !== k) })}>✕</button></td>}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        {!compositionFigee && <button type="button" className="btn petit" onClick={() => changerMembre(i, { ...m, lignes: [...m.lignes, { ...LIGNE_EQUIPE(), blocId: (blocsPossibles(m.participantId)[0] || {}).id || null }] })}>+ Bouteille ou kit</button>}
                    </fieldset>
                );
            })}
            {!compositionFigee && (
                <div className="ligne-champs">
                    <Champ label="Ajouter un plongeur à l'équipe">
                        <select value="" onChange={e => ajouterMembre(e.target.value)}>
                            <option value="">— choisir —</option>
                            {plongeursLibres.filter(p => !q.membres.some(m => m.participantId === p.id)).map(p => <option key={p.id} value={p.id}>{nomComplet(p.fiche)}</option>)}
                        </select>
                    </Champ>
                </div>
            )}
            <div className="ligne-champs">
                <Champ label="Informations diverses" large><textarea rows="2" value={q.informations} disabled={verrouille} onChange={e => setQ({ ...q, informations: e.target.value })} /></Champ>
                <Champ label="Conclusion" large><textarea rows="2" value={q.conclusion} disabled={verrouille} onChange={e => setQ({ ...q, conclusion: e.target.value })} /></Champ>
            </div>
            <p className="aide">Le début de plongée demande un seul chef d'équipe, au moins une bouteille ou un kit par plongeur, tous les contrôles faits et des blocs prêts. Aucun calcul de décompression n'est fait.</p>
        </Fenetre>
    );
};

// ---------------------------------------------------------------- onglet
const Equipes = ({ etat, agir, montrer, verrouille, equipesPC = [], contactsPC = {} }) => {
    const maintenant = useMaintenant(15000);
    const [fiche, setFiche] = useState(null);     // { id } ou { nouvelle: true }
    const [entree, setEntree] = useState(null);   // { id, heure, sortieEstimee }
    const [sortie, setSortie] = useState(null);   // { id, heure, conclusion }
    const [emersion, setEmersion] = useState(null);   // { id, heure, lieu, contactAvant }
    const [replongee, setReplongee] = useState(null); // { id, heure, lieu, sortieEstimee }
    const equipes = etat.equipes || [];
    const participant = (id) => etat.participants.find(p => p.id === id);
    const ordre = (q) => (q.sortie ? 2 : q.entree ? 0 : 1);
    const triees = equipes.slice().sort((a, b) => ordre(a) - ordre(b) || b.numero - a.numero);
    const dansLEau = equipes.filter(q => q.entree && !q.sortie && !dansLExonde(q));
    const exonde = equipes.filter(dansLExonde);

    const ouvrirEntree = (q) => {
        const temps = Math.max(0, ...q.membres.flatMap(m => m.lignes.map(l => nombreMinutes(l.tempsEstime) || 0)));
        const prevue = q.heureSortieEstimee || (temps ? new Date(Date.now() + temps * 60000).toISOString() : null);
        setEntree({ id: q.id, heure: versChampHeure(), sortieEstimee: prevue ? versChampHeure(prevue) : '' });
    };
    const entrer = () => agir({ type: 'equipe-entree', id: entree.id, heure: depuisChampHeure(entree.heure), heureSortieEstimee: depuisChampHeure(entree.sortieEstimee) })
        .then(() => setEntree(null)).catch(e => montrer(e.message, 'erreur'));
    const sortir = () => agir({ type: 'equipe-sortie', id: sortie.id, heure: depuisChampHeure(sortie.heure), conclusion: sortie.conclusion })
        .then(() => { montrer('Fin de plongée : intervalle de surface démarré'); setSortie(null); }).catch(e => montrer(e.message, 'erreur'));
    const emerger = () => agir({ type: 'equipe-emersion', id: emersion.id, heure: depuisChampHeure(emersion.heure), lieu: emersion.lieu, contactAvant: emersion.contactAvant ? depuisChampHeure(emersion.contactAvant) : null })
        .then(() => { montrer('Émersion notée : l\'équipe poursuit dans l\'exondé'); setEmersion(null); }).catch(e => montrer(e.message, 'erreur'));
    const replonger = () => agir({ type: 'equipe-replongee', id: replongee.id, heure: depuisChampHeure(replongee.heure), lieu: replongee.lieu, heureSortieEstimee: depuisChampHeure(replongee.sortieEstimee) })
        .then(() => { montrer('Replongée notée'); setReplongee(null); }).catch(e => montrer(e.message, 'erreur'));
    const annulerEtape = async (q) => {
        const e = derniereEtape(q);
        const quoi = q.sortie ? `la fin de plongée de ${heureCourte(q.sortie)}` : e ? `${e.type === 'emersion' ? 'l\'émersion' : 'la replongée'} de ${heureCourte(e.heure)}` : `le début de plongée de ${heureCourte(q.entree)}`;
        if (!(await confirmer(`Annuler ${quoi} de l'équipe PL ${q.numero} ?\nSeulement si elle a été saisie par erreur ; l'annulation est notée dans la main courante.`, { bouton: 'Annuler l\'étape', danger: true }))) return;
        agir({ type: 'equipe-annuler-etape', id: q.id }).catch(e => montrer(e.message, 'erreur'));
    };
    const supprimer = async (q) => {
        if (!(await confirmer(`Supprimer l'équipe PL ${q.numero} ?\nElle n'a pas commencé sa plongée ; ses blocs redeviennent libres.`, { bouton: 'Supprimer', danger: true }))) return;
        agir({ type: 'equipe-supprimer', id: q.id }).catch(e => montrer(e.message, 'erreur'));
    };

    // Points à vérifier avant l'entrée (aide seulement, ne bloque pas)
    const avertissements = (q) => q.membres.flatMap(m => {
        const p = participant(m.participantId);
        if (!p) return [];
        const nom = nomComplet(p.fiche);
        const a = [];
        const c = etatCertificat(p.fiche.certificatMedical, maintenant);
        if (!c) a.push(`${nom} : certificat médical non renseigné`);
        else if (c.expire) a.push(`${nom} : certificat médical de plus d'un an`);
        if (p.derniereSortie) a.push(`${nom} : sorti de l'eau il y a ${duree(maintenant - new Date(p.derniereSortie))}`);
        m.lignes.forEach(l => { const t = nombreMinutes(l.tempsEstime), au = nombreMinutes(l.autonomie); if (t != null && au != null && t > au) a.push(`${nom} : temps estimé (${t} min) supérieur à l'autonomie (${au} min)`); });
        return a;
    });

    const ficheOuverte = fiche && (fiche.nouvelle ? null : equipes.find(q => q.id === fiche.id));
    const qEntree = entree && equipes.find(q => q.id === entree.id);

    return (
        <div>
            <div className="barre-outils">
                <div><strong>{dansLEau.length}</strong> équipe{dansLEau.length > 1 ? 's' : ''} en plongée · {exonde.length > 0 && <><strong>{exonde.length}</strong> dans l'exondé · </>}<strong>{equipes.filter(q => !q.entree).length}</strong> préparée{equipes.filter(q => !q.entree).length > 1 ? 's' : ''} · <strong>{equipes.filter(q => q.sortie).length}</strong> plongée{equipes.filter(q => q.sortie).length > 1 ? 's' : ''} finie{equipes.filter(q => q.sortie).length > 1 ? 's' : ''}</div>
                <span className="espace" />
                {!verrouille && <button type="button" className="btn principal" onClick={() => setFiche({ nouvelle: true })}>+ Nouvelle équipe plongée</button>}
            </div>
            {triees.length === 0 ? <p className="vide">Aucune équipe plongée. Composez l'équipe qui part : plongeurs, bouteilles, contrôle du matériel.</p> : (
                <div className="cartes-equipes">
                    {triees.map(q => {
                        const [libelle, type] = etatEquipe(q);
                        const alerte = alerteEquipe(q, maintenant, contactsPC);
                        const exondee = dansLExonde(q);
                        const retard = !!alerte;
                        const reste = q.entree && !q.sortie && !exondee && q.heureSortieEstimee ? new Date(q.heureSortieEstimee) - maintenant : null;
                        const contact = contactsPC[q.numero];
                        return (
                            <div key={q.id} className={'carte-equipe' + (retard ? ' retard' : '') + (q.sortie ? ' sortie' : '')}>
                                <div className="carte-haut">
                                    <h3>Équipe PL {q.numero}</h3><span className="discret-texte">Équipe {q.numero} au PC</span>
                                    <Badge type={type}>{libelle}</Badge>
                                    {alerte && <span className="alerte-retard" role="alert">⚠ {alerte.type === 'retard' ? `En retard de ${duree(alerte.depuis)}` : 'Sans nouvelles'}</span>}
                                    <span className="espace" />
                                    {q.entree && <span className="horaires">début {heureCourte(q.entree)}{(q.etapes || []).map((e, i) => ` · ${e.type === 'emersion' ? 'émersion' : 'replongée'} ${heureCourte(e.heure)}`).join('')}{!exondee && !q.sortie ? ` · fin estimée ${heureCourte(q.heureSortieEstimee)}` : ''}{q.sortie ? ` · fin ${heureCourte(q.sortie)}` : ''}</span>}
                                    {reste != null && !retard && <span className="reste">reste {duree(reste)}</span>}
                                </div>
                                {exondee && (() => { const e = derniereEtape(q); return (
                                    <p className="exonde">⛰ Sortie de l'eau {e.lieu ? `après ${e.lieu} ` : ''}à {heureCourte(e.heure)} : l'équipe poursuit dans l'exondé{e.contactAvant ? ` · premier contact attendu avant ${heureCourte(e.contactAvant)}` : ''}</p>
                                ); })()}
                                {q.entree && contact && (!q.sortie || contact.heure >= q.entree) && contact.heure >= q.entree && (
                                    <p className={'contact-pc' + (exondee && contactDepuis(contact, derniereEtape(q).heure) ? ' recent' : '')}>📞 Dernier contact noté au PC : {contact.point} à {heureCourte(contact.heure)}</p>
                                )}
                                {q.objectif && <p className="objectif">🎯 {q.objectif}</p>}
                                <ul className="membres">
                                    {q.membres.map(m => {
                                        const p = participant(m.participantId);
                                        return (
                                            <li key={m.participantId}>
                                                <strong>{p ? nomComplet(p.fiche) : '?'}</strong>{m.role === 'chef' && <Badge>chef d'équipe</Badge>}
                                                <span className="discret-texte"> — {m.lignes.map(l => {
                                                    const b = l.blocId && (etat.blocs || []).find(x => x.id === l.blocId);
                                                    return b ? `bloc ${b.numero} (${q.entree ? l.melange : Melange.nomMelange(b.o2, b.he)})` : `${l.kit || '?'}${l.melange ? ` (${l.melange})` : ''}`;
                                                }).join(', ') || 'aucun matériel'}{m.lignes.length > 0 && !q.entree && m.lignes.some(l => !l.controle) ? ' · contrôle à faire' : ''}</span>
                                            </li>
                                        );
                                    })}
                                </ul>
                                {q.conclusion && <p className="discret-texte">Conclusion : {q.conclusion}</p>}
                                <div className="boutons non-imprime">
                                    <button type="button" className="btn petit" onClick={() => setFiche({ id: q.id })}>Fiche 087</button>
                                    {!verrouille && !q.entree && <button type="button" className="btn petit principal" onClick={() => ouvrirEntree(q)}>Début de plongée</button>}
                                    {!verrouille && q.entree && !q.sortie && !exondee && <button type="button" className="btn petit" onClick={() => setEmersion({ id: q.id, heure: versChampHeure(), lieu: '', contactAvant: '' })}>🫧 Émersion au-delà d'un siphon</button>}
                                    {!verrouille && exondee && <button type="button" className="btn petit principal" onClick={() => setReplongee({ id: q.id, heure: versChampHeure(), lieu: '', sortieEstimee: '' })}>🤿 Replongée</button>}
                                    {!verrouille && q.entree && !q.sortie && <button type="button" className={'btn petit' + (exondee ? '' : ' principal')} onClick={() => setSortie({ id: q.id, heure: versChampHeure(), conclusion: q.conclusion || '' })}>Fin de plongée</button>}
                                    {!verrouille && q.entree && <button type="button" className="btn discret petit" title="Annuler la dernière étape (saisie par erreur)" onClick={() => annulerEtape(q)}>↶</button>}
                                    {!verrouille && !q.entree && <button type="button" className="btn discret petit" aria-label={`Supprimer l'équipe PL ${q.numero}`} onClick={() => supprimer(q)}>✕</button>}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {fiche && <FicheEquipe key={fiche.id || 'nouvelle'} etat={etat} equipe={ficheOuverte} agir={agir} montrer={montrer} verrouille={verrouille} equipesPC={equipesPC} onFermer={() => setFiche(null)} />}
            {entree && qEntree && (
                <Fenetre titre={`Équipe PL ${qEntree.numero} : début de plongée`} onFermer={() => setEntree(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEntree(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={entrer}>Enregistrer le début</button></>}>
                    <div className="ligne-champs">
                        <Champ label="Heure de début de plongée"><input type="datetime-local" value={entree.heure} onChange={e => setEntree({ ...entree, heure: e.target.value })} /></Champ>
                        <Champ label="Fin de plongée estimée"><input type="datetime-local" value={entree.sortieEstimee} onChange={e => setEntree({ ...entree, sortieEstimee: e.target.value })} /></Champ>
                    </div>
                    {avertissements(qEntree).length > 0 && (
                        <div className="avertissements" role="note"><strong>À vérifier :</strong><ul>{avertissements(qEntree).map((a, i) => <li key={i}>{a}</li>)}</ul></div>
                    )}
                    <p className="aide">Passé la fin de plongée estimée, l'équipe est signalée « en retard ». Seule la plongée est notée ici : l'entrée en cavité et les points phone restent notés par le PC.</p>
                </Fenetre>
            )}
            {emersion && (
                <Fenetre titre={`Équipe PL ${equipes.find(q => q.id === emersion.id).numero} : émersion au-delà d'un siphon`} onFermer={() => setEmersion(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEmersion(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={emerger}>Enregistrer l'émersion</button></>}>
                    <div className="ligne-champs">
                        <Champ label="Heure d'émersion (sortie de l'eau)"><input type="datetime-local" value={emersion.heure} onChange={e => setEmersion({ ...emersion, heure: e.target.value })} /></Champ>
                        <Champ label="Après (siphon, lieu)"><input value={emersion.lieu} onChange={e => setEmersion({ ...emersion, lieu: e.target.value })} placeholder="ex. : S1" /></Champ>
                    </div>
                    <Champ label="Premier contact attendu avant (facultatif)"><input type="datetime-local" value={emersion.contactAvant} onChange={e => setEmersion({ ...emersion, contactAvant: e.target.value })} /></Champ>
                    <p className="aide">L'équipe sort de l'eau et poursuit sa mission dans l'exondé : l'alerte de retard de plongée s'arrête et l'intervalle de surface des plongeurs démarre. Laissez le temps d'installer la communication : passé l'heure du premier contact sans appel noté au PC depuis un point phone, l'équipe est signalée « sans nouvelles ». Le passage au point phone reste noté par le PC.</p>
                </Fenetre>
            )}
            {replongee && (
                <Fenetre titre={`Équipe PL ${equipes.find(q => q.id === replongee.id).numero} : replongée`} onFermer={() => setReplongee(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setReplongee(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={replonger}>Enregistrer la replongée</button></>}>
                    <div className="ligne-champs">
                        <Champ label="Heure de replongée"><input type="datetime-local" value={replongee.heure} onChange={e => setReplongee({ ...replongee, heure: e.target.value })} /></Champ>
                        <Champ label="Fin de plongée estimée"><input type="datetime-local" value={replongee.sortieEstimee} onChange={e => setReplongee({ ...replongee, sortieEstimee: e.target.value })} /></Champ>
                    </div>
                    <Champ label="Siphon (facultatif)"><input value={replongee.lieu} onChange={e => setReplongee({ ...replongee, lieu: e.target.value })} placeholder="ex. : retour par le S1, ou S2" /></Champ>
                    <p className="aide">Pour le retour ou pour le siphon suivant. L'alerte de retard reprend avec cette nouvelle fin estimée.</p>
                </Fenetre>
            )}
            {sortie && (
                <Fenetre titre={`Équipe PL ${equipes.find(q => q.id === sortie.id).numero} : fin de plongée`} onFermer={() => setSortie(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setSortie(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={sortir}>Enregistrer la fin</button></>}>
                    <Champ label="Heure de fin de plongée (sortie de l'eau)"><input type="datetime-local" value={sortie.heure} onChange={e => setSortie({ ...sortie, heure: e.target.value })} /></Champ>
                    <Champ label="Conclusion"><textarea rows="2" value={sortie.conclusion} onChange={e => setSortie({ ...sortie, conclusion: e.target.value })} placeholder="ex. : objectif atteint, S2 équipé" /></Champ>
                    <p className="aide">L'intervalle de surface de chaque plongeur de l'équipe démarre à cette heure.</p>
                </Fenetre>
            )}
        </div>
    );
};
