// Équipes de plongée (fiche SSF 087) : composition, matériel contrôlé, entrée, sortie estimée, sortie
const LIGNE_EQUIPE = () => ({ blocId: null, kit: '', diluantId: null, o2Id: null, pression: '', melange: '', equipement: '', autonomie: '', tempsEstime: '', controle: false, remarque: '' });
// Blocs d'une ligne : le bloc, ou le diluant et l'O2 d'un recycleur
const blocsDeLigne = (l) => [l.blocId, l.diluantId, l.o2Id].filter(Boolean);
const equipeActiveDuBloc = (etat, blocId, sauf) => (etat.equipes || []).find(q => !q.sortie && q.id !== sauf && q.membres.some(m => m.lignes.some(l => blocsDeLigne(l).includes(blocId))));
const DU_RECYCLEUR = ['diluant', 'o2'];
// Pression et mélange d'une ligne recycleur, d'après ses deux bouteilles : « 200 / 190 », « Dil. Trimix 10/50 · O2 99 % »
const gazRecycleur = (blocs, l) => {
    const d = l.diluantId && blocs.find(b => b.id === l.diluantId), o = l.o2Id && blocs.find(b => b.id === l.o2Id);
    if (!d && !o) return null;
    return {
        pression: [d, o].filter(Boolean).map(b => (b.pression != null ? b.pression : '?')).join(' / '),
        melange: [d && `Dil. ${d.o2 != null ? Melange.nomMelange(d.o2, d.he) : 'à analyser'}`, o && `O2 ${o.o2 != null ? `${o.o2} %` : 'à analyser'}`].filter(Boolean).join(' · '),
    };
};
const equipeActiveDuPlongeur = (etat, pid, sauf) => (etat.equipes || []).find(q => !q.sortie && q.id !== sauf && q.membres.some(m => m.participantId === pid));
const nombreMinutes = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return String(v ?? '').trim() !== '' && isFinite(n) ? n : null; };
// Parcours siphon par siphon (S1 = premier siphon depuis le départ). Où est l'équipe :
// { ou: 'preparee' | 'finie' | 'eau' (siphon, sens 'aller'|'retour') | 'exonde' (apres : entre le S apres et le suivant) }
const positionEquipe = (q) => {
    if (!q || !q.entree) return { ou: 'preparee' };
    if (q.sortie) return { ou: 'finie' };
    const e = (q.etapes || []).length ? q.etapes[q.etapes.length - 1] : null;
    if (!e || e.type !== 'sort') return { ou: 'eau', siphon: e ? e.siphon : 1, sens: e ? e.sens : 'aller' };
    return { ou: 'exonde', apres: e.apres, depuis: e.heure, contactAvant: e.contactAvant, repere: e.repere || e.heure, nouvelles: e.nouvelles || null };
};
const dansLExonde = (q) => positionEquipe(q).ou === 'exonde';
const nomSiphon = (etat, n) => `S${n}${((etat && etat.siphons) || {})[n] ? ` (${etat.siphons[n]})` : ''}`;
const ouEstLEquipe = (etat, pos) => (pos.ou === 'eau' ? `🌊 Dans le ${nomSiphon(etat, pos.siphon)}, ${pos.sens === 'aller' ? 'à l\'aller' : 'au retour'}`
    : pos.ou === 'exonde' ? `⛰ Dans l'exondé ${pos.apres === 0 ? 'au départ' : `après le ${nomSiphon(etat, pos.apres)}`}` : '');
const etatEquipe = (q) => (q.sortie ? ['Plongée finie', 'ok'] : dansLExonde(q) ? ['Dans l\'exondé', 'attente'] : q.entree ? ['En plongée', 'eau'] : ['Préparée', '']);
// Contact noté au PC (appel depuis un point phone) depuis la sortie de l'eau
const contactDepuis = (contact, iso) => !!(contact && iso && contact.heure >= iso);
// Alerte d'une équipe : retard de plongée (dans l'eau), ou sans nouvelles (dans l'exondé, heure limite du premier appel
// dépassée sans appel noté au PC depuis la sortie de l'eau). contacts : n° → { heure, point } (liaison avec le PC)
const alerteEquipe = (q, maintenant, contacts = {}) => {
    if (!q.entree || q.sortie) return null;
    const t = Math.max(Number(maintenant), Date.now());
    const pos = positionEquipe(q);
    if (pos.ou === 'exonde') {
        if (!pos.contactAvant || t <= new Date(pos.contactAvant) || contactDepuis(contacts[q.numero], pos.repere)) return null;
        return { type: 'nouvelles', depuis: t - new Date(pos.contactAvant), texte: pos.nouvelles
            ? `sans nouvelles depuis ${heureCourte(pos.repere)} (dans l'exondé après le S${pos.apres}), appel attendu avant ${heureCourte(pos.contactAvant)}`
            : `sans nouvelles depuis la sortie de l'eau de ${heureCourte(pos.depuis)} (après le S${pos.apres}), premier appel attendu avant ${heureCourte(pos.contactAvant)}` };
    }
    if (!q.heureSortieEstimee || t <= new Date(q.heureSortieEstimee)) return null;
    return { type: 'retard', depuis: t - new Date(q.heureSortieEstimee), texte: `en retard de ${duree(t - new Date(q.heureSortieEstimee))} (fin de plongée estimée ${heureCourte(q.heureSortieEstimee)})` };
};
// Schéma du parcours : Départ ═ S1 ═ ⛰ ═ S2 ═ ⛰ …, la position de l'équipe en évidence
const Parcours = ({ etat, q }) => {
    const pos = positionEquipe(q);
    const loin = Math.max(1, ...(q.etapes || []).map(e => (e.type === 'sort' ? e.apres : e.siphon)));
    const cases = [{ cle: 'd', texte: 'Départ', ici: pos.ou === 'exonde' && pos.apres === 0 }];
    for (let k = 1; k <= loin; k++) {
        cases.push({ cle: 's' + k, texte: `S${k}`, titre: nomSiphon(etat, k), eau: true, ici: pos.ou === 'eau' && pos.siphon === k, sens: pos.sens });
        if (k < loin || (q.etapes || []).some(e => e.type === 'sort' && e.apres === k)) cases.push({ cle: 'x' + k, texte: 'exondé', titre: `exondé après le S${k}`, ici: pos.ou === 'exonde' && pos.apres === k });
    }
    return (
        <div className="parcours" aria-label="Parcours de l'équipe">
            {cases.map((c, i) => (
                <React.Fragment key={c.cle}>
                    {i > 0 && <span className="parcours-trait">═</span>}
                    <span className={'parcours-case' + (c.eau ? ' eau' : '') + (c.ici ? ' ici' : '')} title={c.titre}>
                        {c.ici && c.eau ? (c.sens === 'aller' ? '🤿→ ' : '←🤿 ') : c.ici ? '🤿 ' : ''}{c.texte}
                    </span>
                </React.Fragment>
            ))}
        </div>
    );
};
// ---------------------------------------------------------------- mesures lues sur les ordinateurs
// Profondeur et durée de la plongée qui se termine, lues sur l'ordinateur de chaque plongeur (facultatives)
const MesuresPlongee = ({ etat, q, mesures, onChange }) => (
    <fieldset className="mesures-plongee"><legend>Lu sur l'ordinateur de chaque plongeur (facultatif)</legend>
        {q.membres.map(m => {
            const p = etat.participants.find(x => x.id === m.participantId);
            const nom = p ? nomComplet(p.fiche) : '?';
            const v = mesures[m.participantId] || { profondeur: '', duree: '' };
            const changer = (k, val) => onChange({ ...mesures, [m.participantId]: { ...v, [k]: val } });
            return (
                <div key={m.participantId} className="ligne-mesure">
                    <span>{nom}</span>
                    <label>Prof. max <input inputMode="decimal" aria-label={`Profondeur max de ${nom}`} value={v.profondeur} onChange={e => changer('profondeur', e.target.value)} /> m</label>
                    <label>Durée <input inputMode="numeric" aria-label={`Durée de plongée de ${nom}`} value={v.duree} onChange={e => changer('duree', e.target.value)} /> min</label>
                </div>
            );
        })}
        <p className="aide">Sinon, la profondeur connue du siphon est reprise dans l'onglet « Temps des plongeurs ».</p>
    </fieldset>
);

// ---------------------------------------------------------------- check-liste de départ
// Points facultatifs cochés à la main (fenêtre « Points à cocher »)
const POINTS_EQUIPE = [['briefing', 'Briefing fait (objectif, consignes, conduite à tenir)'], ['communication', 'Moyens de communication prévus (téléphone, fil)'],
    ['consignes-pc', 'Heure limite et consignes de retour annoncées au PC'], ['porteurs', 'Porteurs prévus pour le matériel']];
const POINTS_PLONGEUR = [['equipement', 'Équipement personnel vérifié (combinaison, éclairages, ordinateur ou tables)'], ['apte', 'Apte et en forme ce jour']];
// Points vérifiés par l'application (le feu vert en dépend) et informations à regarder (sans effet sur le feu)
// Points ajoutés par l'utilisateur (etat.pointsAjoutes) : ceux « feu vert » s'ajoutent aux points vérifiés,
// cochés à la main (cle : 'A3' pour l'équipe, 'P2:A3' pour un plongeur)
const pointsAjoutes = (etat, pour, feu) => (etat.pointsAjoutes || []).filter(x => x.pour === pour && !!x.feu === feu);
const checkListe = (etat, q, maintenant) => {
    const chefs = q.membres.filter(m => m.role === 'chef').length;
    const verifs = q.verifs || {};
    const manuel = (x, cle) => ({ texte: x.texte, fait: !!verifs[cle], cle });
    const equipe = [
        { texte: 'Au moins un plongeur', fait: q.membres.length > 0 },
        { texte: 'Un chef d\'équipe, et un seul', fait: chefs === 1 },
        { texte: 'Objectif renseigné', fait: !!(q.objectif || '').trim() },
        ...pointsAjoutes(etat, 'equipe', true).map(x => manuel(x, x.id)),
    ];
    const infos = [];
    const plongeurs = q.membres.map(m => {
        const p = etat.participants.find(x => x.id === m.participantId);
        const nom = p ? nomComplet(p.fiche) : '?';
        const blocs = m.lignes.flatMap(blocsDeLigne).map(id => (etat.blocs || []).find(b => b.id === id)).filter(Boolean);
        const pasPrets = blocs.filter(b => b.etat !== 'pret');
        m.lignes.forEach(l => { const t = nombreMinutes(l.tempsEstime), au = nombreMinutes(l.autonomie); if (t != null && au != null && t > au) infos.push(`${nom} : temps estimé (${t} min) supérieur à l'autonomie (${au} min)`); });
        if (p && p.derniereSortie) infos.push(`${nom} : sorti de l'eau il y a ${duree(maintenant - new Date(p.derniereSortie))}`);
        return { id: m.participantId, nom, points: [
            { texte: 'Bouteille ou kit', fait: m.lignes.length > 0 },
            { texte: blocs.length ? `Bloc${blocs.length > 1 ? 's' : ''} analysé${blocs.length > 1 ? 's' : ''} et validé${blocs.length > 1 ? 's' : ''}${pasPrets.length ? ` (manque : ${pasPrets.map(b => b.numero).join(', ')})` : ''}` : 'Blocs analysés et validés', fait: m.lignes.length > 0 && pasPrets.length === 0 },
            { texte: 'Contrôle du matériel fait', fait: m.lignes.length > 0 && m.lignes.every(l => l.controle) },
            ...pointsAjoutes(etat, 'plongeur', true).map(x => manuel(x, `${m.participantId}:${x.id}`)),
        ] };
    });
    const tous = [...equipe, ...plongeurs.flatMap(p => p.points)];
    const cles = [...POINTS_EQUIPE.map(([c]) => c), ...pointsAjoutes(etat, 'equipe', false).map(x => x.id),
        ...q.membres.flatMap(m => [...POINTS_PLONGEUR.map(([c]) => c), ...pointsAjoutes(etat, 'plongeur', false).map(x => x.id)].map(c => `${m.participantId}:${c}`))];
    const coches = cles.filter(c => verifs[c]).length;
    return { equipe, plongeurs, infos, faits: tous.filter(x => x.fait).length, total: tous.length, pret: tous.every(x => x.fait), coches, cles: cles.length };
};
const PointListe = ({ point, onBasculer }) => (point.cle && onBasculer
    ? <li className={'manuel' + (point.fait ? ' fait' : '')}><label><input type="checkbox" checked={point.fait} onChange={e => onBasculer(point.cle, e.target.checked)} /> {point.texte}</label></li>
    : <li className={point.fait ? 'fait' : ''}>{point.fait ? '✓' : '○'} {point.texte}</li>);
const CheckListe = ({ liste, onCocher, onBasculer }) => (
    <div className={'check-liste' + (liste.pret ? ' prete' : '')}>
        <div className="feu" role="status">
            {liste.pret ? '🟢 Équipe prête pour le départ' : `🟠 ${liste.total - liste.faits} point${liste.total - liste.faits > 1 ? 's' : ''} restant${liste.total - liste.faits > 1 ? 's' : ''}`}
            <span className="discret-texte"> · {liste.faits} / {liste.total}</span>
            <span className="espace" />
            {onCocher && <button type="button" className="btn discret petit" onClick={onCocher}>☑ Points à cocher (facultatif){liste.coches ? ` · ${liste.coches} / ${liste.cles}` : ''}</button>}
        </div>
        <div className="check-colonnes">
            <div><strong>Équipe</strong><ul>{liste.equipe.map(x => <PointListe key={x.cle || x.texte} point={x} onBasculer={onBasculer} />)}</ul></div>
            {liste.plongeurs.map(p => <div key={p.id}><strong>{p.nom}</strong><ul>{p.points.map(x => <PointListe key={x.cle || x.texte} point={x} onBasculer={onBasculer} />)}</ul></div>)}
        </div>
        {liste.infos.length > 0 && <p className="discret-texte">À regarder : {liste.infos.join(' · ')}</p>}
    </div>
);

const ETAPE_LISIBLE = (e) => (e.type === 'plonge' ? `${e.sens === 'aller' ? 'plonge' : 'replonge'} le S${e.siphon} (${e.sens})`
    : e.apres === 0 ? 'ressort au départ' : e.cote === 'apres' ? `sort après le S${e.siphon}` : `ressort avant le S${e.siphon}`);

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
        && !q.membres.some(m => m.lignes.some(l => blocsDeLigne(l).includes(b.id)))))
        .sort((a, b) => (b.participantId === pid) - (a.participantId === pid));
    // bouteilles proposées sur la ligne d'un recycleur : celles notées diluant ou O2 recycleur
    const bouteillesRecycleur = (pid, usage, actuel) => blocsPossibles(pid, actuel).filter(b => b.id === actuel || b.usage === usage);
    const recycleurDe = (pid) => { const p = participant(pid); return (p && p.fiche.materiel && p.fiche.materiel.recycleur) || ''; };
    // ligne « recycleur » : kit de la fiche, diluant et O2 choisis d'office s'il n'y en a qu'un de chaque
    const ligneRecycleur = (pid, l = LIGNE_EQUIPE()) => {
        const seul = (usage) => { const x = bouteillesRecycleur(pid, usage).filter(b => b.participantId === pid); return x.length === 1 ? x[0].id : null; };
        return { ...l, blocId: null, kit: l.kit || recycleurDe(pid), diluantId: l.diluantId || seul('diluant'), o2Id: l.o2Id || seul('o2') };
    };

    const changerMembre = (i, m) => setQ({ ...q, membres: q.membres.map((x, j) => (j === i ? m : x)) });
    const changerLigne = (i, k, l) => { const m = q.membres[i]; changerMembre(i, { ...m, lignes: m.lignes.map((x, j) => (j === k ? l : x)) }); };
    const ajouterMembre = (pid) => {
        if (!pid) return;
        // ses blocs prêts et libres sont proposés d'office
        const a = blocsPossibles(pid).filter(b => b.participantId === pid);
        const siens = [
            ...(a.some(b => DU_RECYCLEUR.includes(b.usage)) ? [ligneRecycleur(pid)] : []),
            ...a.filter(b => !DU_RECYCLEUR.includes(b.usage)).map(b => ({ ...LIGNE_EQUIPE(), blocId: b.id })),
        ];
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
                                    const rec = !l.blocId && gazRecycleur(blocs, l);
                                    const auto = !!(b || rec);
                                    const pression = entree ? l.pression : b ? (b.pression ?? '') : rec ? rec.pression : l.pression;
                                    const melange = entree ? l.melange : b ? Melange.nomMelange(b.o2, b.he) : rec ? rec.melange : l.melange;
                                    const dils = bouteillesRecycleur(m.participantId, 'diluant', l.diluantId), o2s = bouteillesRecycleur(m.participantId, 'o2', l.o2Id);
                                    const optionBloc = (x) => <option key={x.id} value={x.id}>Bloc {x.numero}{x.volume ? ` · ${x.volume} L` : ''}{x.participantId === m.participantId ? '' : ` (${x.proprietaire || '?'})`}</option>;
                                    const alerte = nombreMinutes(l.tempsEstime) != null && nombreMinutes(l.autonomie) != null && nombreMinutes(l.tempsEstime) > nombreMinutes(l.autonomie);
                                    const nom = p ? nomComplet(p.fiche) : '';
                                    return (
                                        <tr key={k}>
                                            <td>
                                                <select aria-label={`Bouteille ou kit ${k + 1} de ${nom}`} value={l.blocId || ''} disabled={compositionFigee}
                                                    onChange={e => changerLigne(i, k, e.target.value ? { ...l, blocId: e.target.value, diluantId: null, o2Id: null } : ligneRecycleur(m.participantId, l))}>
                                                    {blocsPossibles(m.participantId, l.blocId).filter(x => x.id === l.blocId || !DU_RECYCLEUR.includes(x.usage)).map(optionBloc)}
                                                    <option value="">Autre (kit, recycleur…)</option>
                                                </select>
                                                {!l.blocId && <ChoixListe liste="recycleur" label={`Kit ${k + 1} de ${nom}`} value={l.kit} disabled={compositionFigee} placeholder="ex. : recycleur JJ"
                                                    enTete={p && p.fiche.materiel && p.fiche.materiel.recycleur ? [p.fiche.materiel.recycleur] : []} onChange={v => changerLigne(i, k, { ...l, kit: v })} />}
                                                {!l.blocId && (dils.length > 0 || o2s.length > 0 || l.diluantId || l.o2Id) && (
                                                    <div className="bouteilles-recycleur">
                                                        <label>Diluant <select aria-label={`Diluant ${k + 1} de ${nom}`} value={l.diluantId || ''} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, diluantId: e.target.value || null })}>
                                                            <option value="">—</option>{dils.map(optionBloc)}</select></label>
                                                        <label>O2 <select aria-label={`O2 ${k + 1} de ${nom}`} value={l.o2Id || ''} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, o2Id: e.target.value || null })}>
                                                            <option value="">—</option>{o2s.map(optionBloc)}</select></label>
                                                    </div>
                                                )}
                                            </td>
                                            <td><input aria-label={`Équipement ${k + 1} de ${nom}`} value={l.equipement} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, equipement: e.target.value })} /></td>
                                            <td>{auto ? <span>{pression !== '' ? `${pression} b` : '—'}</span> : <input aria-label={`Pression ${k + 1} de ${nom}`} value={l.pression} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, pression: e.target.value })} className="court" />}</td>
                                            <td>{auto ? <span>{melange}</span> : <input aria-label={`Mélange ${k + 1} de ${nom}`} value={l.melange} disabled={compositionFigee} onChange={e => changerLigne(i, k, { ...l, melange: e.target.value })} />}</td>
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
                        {!compositionFigee && <button type="button" className="btn petit" onClick={() => changerMembre(i, { ...m, lignes: [...m.lignes, { ...LIGNE_EQUIPE(), blocId: (blocsPossibles(m.participantId).filter(x => !DU_RECYCLEUR.includes(x.usage))[0] || {}).id || null }] })}>+ Bouteille ou kit</button>}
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
    const [nouvelles, setNouvelles] = useState(null); // { id, heure, texte, prochainAvant }
    const [points, setPoints] = useState(null);     // id de l'équipe dont on coche les points facultatifs
    const [nouveauPoint, setNouveauPoint] = useState(null); // { texte, pour, feu, garder } : point ajouté à la check-liste
    const [sortEau, setSortEau] = useState(null);   // { id, cote, titre, heure, contactAvant } : sortie de l'eau en cours de parcours
    const [plonge, setPlonge] = useState(null);     // { id, sens, siphon, titre, heure, sortieEstimee, nomSiphon }
    const equipes = etat.equipes || [];
    const participant = (id) => etat.participants.find(p => p.id === id);
    const ordre = (q) => (q.sortie ? 2 : q.entree ? 0 : 1);
    const triees = equipes.slice().sort((a, b) => ordre(a) - ordre(b) || b.numero - a.numero);
    const dansLEau = equipes.filter(q => q.entree && !q.sortie && !dansLExonde(q));
    const exonde = equipes.filter(dansLExonde);

    const ouvrirEntree = (q) => {
        const temps = Math.max(0, ...q.membres.flatMap(m => m.lignes.map(l => nombreMinutes(l.tempsEstime) || 0)));
        const prevue = q.heureSortieEstimee || (temps ? new Date(Date.now() + temps * 60000).toISOString() : null);
        setEntree({ id: q.id, heure: versChampHeure(), sortieEstimee: prevue ? versChampHeure(prevue) : '', nomSiphon: (etat.siphons || {})[1] || '', profondeurSiphon: String((etat.profondeurs || {})[1] ?? '') });
    };
    const entrer = () => agir({ type: 'equipe-entree', id: entree.id, heure: depuisChampHeure(entree.heure), heureSortieEstimee: depuisChampHeure(entree.sortieEstimee), nomSiphon: entree.nomSiphon, profondeurSiphon: entree.profondeurSiphon })
        .then(() => setEntree(null)).catch(e => montrer(e.message, 'erreur'));
    const sortir = () => agir({ type: 'equipe-sortie', id: sortie.id, heure: depuisChampHeure(sortie.heure), conclusion: sortie.conclusion, mesures: sortie.mesures })
        .then(() => { montrer('Fin de plongée : intervalle de surface démarré'); setSortie(null); }).catch(e => montrer(e.message, 'erreur'));
    const sortirEau = () => agir({ type: 'equipe-sort', id: sortEau.id, cote: sortEau.cote, heure: depuisChampHeure(sortEau.heure), contactAvant: sortEau.contactAvant ? depuisChampHeure(sortEau.contactAvant) : null, mesures: sortEau.mesures })
        .then(() => { montrer('Sortie de l\'eau notée : l\'équipe est dans l\'exondé'); setSortEau(null); }).catch(e => montrer(e.message, 'erreur'));
    const plonger = () => agir({ type: 'equipe-plonge', id: plonge.id, sens: plonge.sens, heure: depuisChampHeure(plonge.heure), heureSortieEstimee: depuisChampHeure(plonge.sortieEstimee), nomSiphon: plonge.nomSiphon, profondeurSiphon: plonge.profondeurSiphon })
        .then(() => { montrer('Plongée notée'); setPlonge(null); }).catch(e => montrer(e.message, 'erreur'));
    const noterNouvelles = () => agir({ type: 'equipe-nouvelles', id: nouvelles.id, heure: depuisChampHeure(nouvelles.heure), texte: nouvelles.texte, prochainAvant: nouvelles.prochainAvant ? depuisChampHeure(nouvelles.prochainAvant) : null })
        .then(() => { montrer('Nouvelles notées'); setNouvelles(null); }).catch(e => montrer(e.message, 'erreur'));
    const ouvrirSortEau = (q, cote, titre) => setSortEau({ id: q.id, cote, titre, heure: versChampHeure(), contactAvant: '', mesures: {} });
    const ouvrirPlonge = (q, sens, siphon, titre) => setPlonge({ id: q.id, sens, siphon, titre, heure: versChampHeure(), sortieEstimee: '', nomSiphon: (etat.siphons || {})[siphon] || '', profondeurSiphon: String((etat.profondeurs || {})[siphon] ?? '') });
    // Boutons du parcours selon l'endroit où est l'équipe : [libellé, action, principal]
    const boutonsParcours = (q) => {
        const pos = positionEquipe(q);
        const fin = ['🏁 Ressort au départ (fin de plongée)', () => setSortie({ id: q.id, heure: versChampHeure(), conclusion: q.conclusion || '', mesures: {} })];
        if (pos.ou === 'preparee') return [[`🤿 Plonge le S1 (aller)`, () => ouvrirEntree(q), true]];
        if (pos.ou === 'eau') {
            const k = pos.siphon;
            if (pos.sens === 'aller') {
                const apres = `⛰ Sort de l'eau après le S${k}`;
                return [[apres, () => ouvrirSortEau(q, 'apres', apres), true],
                    k === 1 ? [...fin, false] : [`↩ Ressort avant le S${k} (demi-tour)`, () => ouvrirSortEau(q, 'avant', `Ressort avant le S${k} (demi-tour)`), false]];
            }
            if (k === 1) return [[...fin, true]];
            const entre = `⛰ Ressort entre le S${k - 1} et le S${k}`;
            return [[entre, () => ouvrirSortEau(q, 'avant', entre), true]];
        }
        if (pos.ou === 'exonde') {
            const k = pos.apres;
            return [['📞 Nouvelles reçues', () => setNouvelles({ id: q.id, heure: versChampHeure(), texte: '', prochainAvant: '' }), !!alerteEquipe(q, maintenant, contactsPC)],
                [`🤿 Replonge le S${k} (retour)`, () => ouvrirPlonge(q, 'retour', k, `Replonge le S${k} (retour)`), !alerteEquipe(q, maintenant, contactsPC)],
                [`🤿 Plonge le S${k + 1} (aller)`, () => ouvrirPlonge(q, 'aller', k + 1, `Plonge le S${k + 1} (aller)`), false]];
        }
        return [];
    };
    const annulerEtape = async (q) => {
        const et = q.etapes || [];
        const e = et.length > 1 ? et[et.length - 1] : null;
        const quoi = q.sortie ? `la fin de plongée de ${heureCourte(q.sortie)}` : e ? `l'étape « ${ETAPE_LISIBLE(e)} » de ${heureCourte(e.heure)}` : `le début de plongée de ${heureCourte(q.entree)}`;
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
        if (p.derniereSortie) a.push(`${nom} : sorti de l'eau il y a ${duree(maintenant - new Date(p.derniereSortie))}`);
        m.lignes.forEach(l => { const t = nombreMinutes(l.tempsEstime), au = nombreMinutes(l.autonomie); if (t != null && au != null && t > au) a.push(`${nom} : temps estimé (${t} min) supérieur à l'autonomie (${au} min)`); });
        return a;
    });

    const ficheOuverte = fiche && (fiche.nouvelle ? null : equipes.find(q => q.id === fiche.id));
    const qEntree = entree && equipes.find(q => q.id === entree.id);
    const qPoints = points && equipes.find(q => q.id === points);
    // Point ajouté : pour toutes les équipes de ce secours, et si demandé pour les prochains secours (liste du poste)
    const ajouterPoint = async () => {
        try {
            const { texte, pour, feu, garder } = nouveauPoint;
            await agir({ type: 'point-ajouter', texte, pour, feu });
            if (garder) {
                const t = await api.pointsType();
                await api.enregistrerPointsType([...t.points, { texte, pour, feu }]);
            }
            setNouveauPoint(null);
            montrer('Point ajouté à la check-liste');
        } catch (e) { montrer(e.message, 'erreur'); }
    };
    const retirerPoint = async (x) => {
        if (!(await confirmer(`Retirer « ${x.texte} » de la check-liste de ce secours ?`, { bouton: 'Retirer', danger: true }))) return;
        try {
            await agir({ type: 'point-retirer', id: x.id });
            const t = await api.pointsType();
            const meme = (y) => y.texte.toLowerCase() === x.texte.toLowerCase() && y.pour === x.pour;
            if (t.points.some(meme) && await confirmer(`Le retirer aussi pour les prochains secours ?`, { bouton: 'Retirer aussi' })) {
                await api.enregistrerPointsType(t.points.filter(y => !meme(y)));
            }
        } catch (e) { montrer(e.message, 'erreur'); }
    };
    const LignePoint = ({ q, x, cle }) => (
        <div className="point-ajoute">
            <label><input type="checkbox" checked={!!(q.verifs || {})[cle]} onChange={e => cocher(q, cle, e.target.checked)} /> {x.texte}</label>
            {x.feu && <Badge type="ok">feu vert</Badge>}
            <button type="button" className="btn discret petit" title="Retirer ce point de la check-liste" aria-label={`Retirer ${x.texte}`} onClick={() => retirerPoint(x)}>✕</button>
        </div>
    );
    const cocher = (q, cle, fait) => agir({ type: 'equipe-verifier', id: q.id, cle, fait }).catch(e => montrer(e.message, 'erreur'));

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
                        const pos = positionEquipe(q);
                        const contact = contactsPC[q.numero];
                        return (
                            <div key={q.id} className={'carte-equipe' + (retard ? ' retard' : '') + (q.sortie ? ' sortie' : '')}>
                                <div className="carte-haut">
                                    <h3>Équipe PL {q.numero}</h3><span className="discret-texte">Équipe {q.numero} au PC</span>
                                    <Badge type={type}>{libelle}</Badge>
                                    {alerte && <span className="alerte-retard" role="alert">⚠ {alerte.type === 'retard' ? `En retard de ${duree(alerte.depuis)}` : 'Sans nouvelles'}</span>}
                                    <span className="espace" />
                                    {q.entree && <span className="horaires">début {heureCourte(q.entree)}{!exondee && !q.sortie ? ` · fin estimée ${heureCourte(q.heureSortieEstimee)}` : ''}{q.sortie ? ` · fin ${heureCourte(q.sortie)}` : ''}</span>}
                                    {reste != null && !retard && <span className="reste">reste {duree(reste)}</span>}
                                </div>
                                {q.entree && (
                                    <div className="position-equipe">
                                        <Parcours etat={etat} q={q} />
                                        {!q.sortie && <p className={'ou-equipe' + (exondee ? ' exonde' : '')}>{ouEstLEquipe(etat, pos)}{exondee ? ` depuis ${heureCourte(pos.depuis)}${pos.contactAvant ? ` · ${pos.nouvelles ? 'prochain' : 'premier'} appel attendu avant ${heureCourte(pos.contactAvant)}` : ''}` : ''}</p>}
                                        {exondee && pos.nouvelles && <p className="contact-pc recent">📞 Nouvelles reçues à {heureCourte(pos.nouvelles.heure)}{pos.nouvelles.texte ? ` : ${pos.nouvelles.texte}` : ''}</p>}
                                        {(q.etapes || []).length > 1 && <p className="discret-texte etapes-equipe">{q.etapes.map(e => `${heureCourte(e.heure)} ${ETAPE_LISIBLE(e)}`).join(' · ')}</p>}
                                    </div>
                                )}
                                {q.entree && contact && (!q.sortie || contact.heure >= q.entree) && contact.heure >= q.entree && (
                                    <p className={'contact-pc' + (exondee && contactDepuis(contact, pos.depuis) ? ' recent' : '')}>📞 Dernier contact noté au PC : {contact.point} à {heureCourte(contact.heure)}</p>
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
                                                    const rec = !b && !q.entree && gazRecycleur(etat.blocs || [], l);
                                                    const mel = rec ? rec.melange : l.melange;
                                                    return b ? `bloc ${b.numero} (${q.entree ? l.melange : Melange.nomMelange(b.o2, b.he)})` : `${l.kit || '?'}${mel ? ` (${mel})` : ''}`;
                                                }).join(', ') || 'aucun matériel'}{m.lignes.length > 0 && !q.entree && m.lignes.some(l => !l.controle) ? ' · contrôle à faire' : ''}</span>
                                            </li>
                                        );
                                    })}
                                </ul>
                                {!q.entree && <CheckListe liste={checkListe(etat, q, maintenant)} onCocher={verrouille ? null : () => setPoints(q.id)} onBasculer={verrouille ? null : (cle, fait) => cocher(q, cle, fait)} />}
                                {q.conclusion && <p className="discret-texte">Conclusion : {q.conclusion}</p>}
                                <div className="boutons non-imprime">
                                    <button type="button" className="btn petit" onClick={() => setFiche({ id: q.id })}>Fiche 087</button>
                                    {!verrouille && boutonsParcours(q).map(([libelle, faire, principal]) => (
                                        <button key={libelle} type="button" className={'btn petit' + (principal ? ' principal' : '')} onClick={faire}>{libelle}</button>
                                    ))}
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
                <Fenetre titre={`Équipe PL ${qEntree.numero} : début de plongée, plonge le S1 (aller)`} onFermer={() => setEntree(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setEntree(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={entrer}>Enregistrer le début</button></>}>
                    <div className="ligne-champs">
                        <Champ label="Heure de début de plongée"><input type="datetime-local" value={entree.heure} onChange={e => setEntree({ ...entree, heure: e.target.value })} /></Champ>
                        <Champ label="Fin de plongée estimée"><input type="datetime-local" value={entree.sortieEstimee} onChange={e => setEntree({ ...entree, sortieEstimee: e.target.value })} /></Champ>
                    </div>
                    <div className="ligne-champs">
                        <Champ label="Nom du S1 (facultatif)"><input value={entree.nomSiphon} onChange={e => setEntree({ ...entree, nomSiphon: e.target.value })} placeholder="ex. : Siphon de la Doux" /></Champ>
                        <Champ label="Profondeur max du S1 (m, facultatif)"><input inputMode="decimal" value={entree.profondeurSiphon} onChange={e => setEntree({ ...entree, profondeurSiphon: e.target.value })} placeholder="ex. : 25" /></Champ>
                    </div>
                    {avertissements(qEntree).length > 0 && (
                        <div className="avertissements" role="note"><strong>À vérifier :</strong><ul>{avertissements(qEntree).map((a, i) => <li key={i}>{a}</li>)}</ul></div>
                    )}
                    <p className="aide">Passé la fin de plongée estimée, l'équipe est signalée « en retard ». Seule la plongée est notée ici : l'entrée en cavité et les points phone restent notés par le PC.</p>
                </Fenetre>
            )}
            {nouvelles && (
                <Fenetre titre={`Équipe PL ${equipes.find(q => q.id === nouvelles.id).numero} : nouvelles reçues`} onFermer={() => setNouvelles(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setNouvelles(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={noterNouvelles}>Enregistrer les nouvelles</button></>}>
                    <div className="ligne-champs">
                        <Champ label="Heure des nouvelles"><input type="datetime-local" value={nouvelles.heure} onChange={e => setNouvelles({ ...nouvelles, heure: e.target.value })} /></Champ>
                        <Champ label="Prochain appel attendu avant (facultatif)"><input type="datetime-local" value={nouvelles.prochainAvant} onChange={e => setNouvelles({ ...nouvelles, prochainAvant: e.target.value })} /></Champ>
                    </div>
                    <Champ label="Nouvelles (facultatif)"><input value={nouvelles.texte} onChange={e => setNouvelles({ ...nouvelles, texte: e.target.value })} placeholder="ex. : appel du point phone C, tout va bien, poursuit vers le S2" /></Champ>
                    <p className="aide">L'alerte « sans nouvelles » s'éteint. Si vous fixez un prochain appel, elle reprendra s'il n'arrive pas à temps. Avec la liaison, un appel de l'équipe noté au PC depuis un point phone fait le même effet tout seul.</p>
                </Fenetre>
            )}
            {qPoints && (
                <Fenetre titre={`Équipe PL ${qPoints.numero} : points à cocher`} onFermer={() => { setPoints(null); setNouveauPoint(null); }}
                    pied={<><span className="espace" /><button type="button" className="btn principal" onClick={() => { setPoints(null); setNouveauPoint(null); }}>Terminé</button></>}>
                    <p className="aide">À utiliser si vous le souhaitez : ces points ne changent pas le feu vert, sauf ceux ajoutés avec « compte pour le feu vert ».</p>
                    <fieldset className="points-cocher"><legend>Équipe</legend>
                        {POINTS_EQUIPE.map(([cle, texte]) => (
                            <label key={cle}><input type="checkbox" checked={!!(qPoints.verifs || {})[cle]} onChange={e => cocher(qPoints, cle, e.target.checked)} /> {texte}</label>
                        ))}
                        {(etat.pointsAjoutes || []).filter(x => x.pour === 'equipe').map(x => <LignePoint key={x.id} q={qPoints} x={x} cle={x.id} />)}
                    </fieldset>
                    {qPoints.membres.map(m => {
                        const p = participant(m.participantId);
                        return (
                            <fieldset key={m.participantId} className="points-cocher"><legend>{p ? nomComplet(p.fiche) : '?'}</legend>
                                {POINTS_PLONGEUR.map(([c, texte]) => { const cle = `${m.participantId}:${c}`; return (
                                    <label key={cle}><input type="checkbox" checked={!!(qPoints.verifs || {})[cle]} onChange={e => cocher(qPoints, cle, e.target.checked)} /> {texte}</label>
                                ); })}
                                {(etat.pointsAjoutes || []).filter(x => x.pour === 'plongeur').map(x => <LignePoint key={x.id} q={qPoints} x={x} cle={`${m.participantId}:${x.id}`} />)}
                            </fieldset>
                        );
                    })}
                    {nouveauPoint ? (
                        <fieldset className="points-cocher ajout-point"><legend>Nouveau point</legend>
                            <Champ label="Point à vérifier"><input autoFocus value={nouveauPoint.texte} onChange={e => setNouveauPoint({ ...nouveauPoint, texte: e.target.value })} placeholder="ex. : Fil d'Ariane vérifié jusqu'au S2" /></Champ>
                            <div className="bascule" role="group" aria-label="Pour qui">
                                <button type="button" aria-pressed={nouveauPoint.pour === 'equipe'} onClick={() => setNouveauPoint({ ...nouveauPoint, pour: 'equipe' })}>Pour l'équipe</button>
                                <button type="button" aria-pressed={nouveauPoint.pour === 'plongeur'} onClick={() => setNouveauPoint({ ...nouveauPoint, pour: 'plongeur' })}>Pour chaque plongeur</button>
                            </div>
                            <label><input type="checkbox" checked={nouveauPoint.feu} onChange={e => setNouveauPoint({ ...nouveauPoint, feu: e.target.checked })} /> Compte pour le feu vert « équipe prête »</label>
                            <label><input type="checkbox" checked={nouveauPoint.garder} onChange={e => setNouveauPoint({ ...nouveauPoint, garder: e.target.checked })} /> Le garder aussi pour les prochains secours</label>
                            <div className="boutons">
                                <button type="button" className="btn" onClick={() => setNouveauPoint(null)}>Annuler</button>
                                <button type="button" className="btn principal" disabled={!nouveauPoint.texte.trim()} onClick={ajouterPoint}>Ajouter le point</button>
                            </div>
                        </fieldset>
                    ) : (
                        <button type="button" className="btn" onClick={() => setNouveauPoint({ texte: '', pour: 'equipe', feu: false, garder: true })}>+ Ajouter un point à la check-liste</button>
                    )}
                </Fenetre>
            )}
            {sortEau && (
                <Fenetre titre={`Équipe PL ${equipes.find(q => q.id === sortEau.id).numero} : ${sortEau.titre.replace(/^⛰ /, '').replace(/^S/, 's')}`} onFermer={() => setSortEau(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setSortEau(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={sortirEau}>Enregistrer la sortie de l'eau</button></>}>
                    <div className="ligne-champs">
                        <Champ label="Heure de sortie de l'eau"><input type="datetime-local" value={sortEau.heure} onChange={e => setSortEau({ ...sortEau, heure: e.target.value })} /></Champ>
                        <Champ label="Premier appel attendu avant (facultatif)"><input type="datetime-local" value={sortEau.contactAvant} onChange={e => setSortEau({ ...sortEau, contactAvant: e.target.value })} /></Champ>
                    </div>
                    <MesuresPlongee etat={etat} q={equipes.find(q => q.id === sortEau.id)} mesures={sortEau.mesures} onChange={mesures => setSortEau({ ...sortEau, mesures })} />
                    <p className="aide">L'équipe est dans l'exondé : l'alerte de retard de plongée s'arrête et l'intervalle de surface des plongeurs démarre. Pour l'heure du premier appel, laissez le temps d'installer la communication : passé cette heure sans appel de l'équipe noté au PC depuis un point phone, elle est signalée « sans nouvelles ».</p>
                </Fenetre>
            )}
            {plonge && (
                <Fenetre titre={`Équipe PL ${equipes.find(q => q.id === plonge.id).numero} : ${plonge.titre.toLowerCase()}`} onFermer={() => setPlonge(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setPlonge(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={plonger}>Enregistrer la plongée</button></>}>
                    <div className="ligne-champs">
                        <Champ label="Heure de début de la plongée"><input type="datetime-local" value={plonge.heure} onChange={e => setPlonge({ ...plonge, heure: e.target.value })} /></Champ>
                        <Champ label="Fin de plongée estimée"><input type="datetime-local" value={plonge.sortieEstimee} onChange={e => setPlonge({ ...plonge, sortieEstimee: e.target.value })} /></Champ>
                    </div>
                    <div className="ligne-champs">
                        <Champ label={`Nom du S${plonge.siphon} (facultatif)`}><input value={plonge.nomSiphon} onChange={e => setPlonge({ ...plonge, nomSiphon: e.target.value })} /></Champ>
                        <Champ label={`Profondeur max du S${plonge.siphon} (m, facultatif)`}><input inputMode="decimal" value={plonge.profondeurSiphon} onChange={e => setPlonge({ ...plonge, profondeurSiphon: e.target.value })} /></Champ>
                    </div>
                    <p className="aide">Passé la fin de plongée estimée, l'équipe est signalée « en retard ».</p>
                </Fenetre>
            )}
            {sortie && (
                <Fenetre titre={`Équipe PL ${equipes.find(q => q.id === sortie.id).numero} : ressort au départ, fin de plongée`} onFermer={() => setSortie(null)}
                    pied={<><span className="espace" /><button type="button" className="btn" onClick={() => setSortie(null)}>Annuler</button>
                        <button type="button" className="btn principal" onClick={sortir}>Enregistrer la fin</button></>}>
                    <Champ label="Heure de fin de plongée (sortie de l'eau)"><input type="datetime-local" value={sortie.heure} onChange={e => setSortie({ ...sortie, heure: e.target.value })} /></Champ>
                    <Champ label="Conclusion"><textarea rows="2" value={sortie.conclusion} onChange={e => setSortie({ ...sortie, conclusion: e.target.value })} placeholder="ex. : objectif atteint, S2 équipé" /></Champ>
                    <MesuresPlongee etat={etat} q={equipes.find(q => q.id === sortie.id)} mesures={sortie.mesures} onChange={mesures => setSortie({ ...sortie, mesures })} />
                    <p className="aide">L'intervalle de surface de chaque plongeur de l'équipe démarre à cette heure.</p>
                </Fenetre>
            )}
        </div>
    );
};
