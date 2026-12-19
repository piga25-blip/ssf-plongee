// Fiche d'un plongeur ou d'un porteur : identité, renseignements plongée, matériel personnel.
// Sert au fichier permanent et aux participants d'un secours.
const FichePlongeur = ({ fiche, onChange, avecRole, role, onRole }) => {
    const f = ficheComplete(fiche);
    const maj = (champ, valeur) => onChange({ ...f, [champ]: valeur });
    const majDans = (groupe, champ, valeur) => onChange({ ...f, [groupe]: { ...f[groupe], [champ]: valeur } });
    const certif = etatCertificat(f.certificatMedical);

    return (
        <div className="fiche">
            {avecRole && (
                <div className="ligne-champs">
                    <Champ label="Rôle sur ce secours" groupe>
                        <div className="bascule">
                            {['plongeur', 'porteur'].map(r => (
                                <button key={r} type="button" aria-pressed={role === r} onClick={() => onRole(r)}>
                                    {r === 'plongeur' ? '🤿 Plongeur' : '🎒 Porteur'}
                                </button>
                            ))}
                        </div>
                    </Champ>
                </div>
            )}
            <fieldset>
                <legend>Identité</legend>
                <div className="ligne-champs">
                    <Champ label="Nom"><input value={f.nom} onChange={e => maj('nom', e.target.value)} autoFocus /></Champ>
                    <Champ label="Prénom"><input value={f.prenom} onChange={e => maj('prenom', e.target.value)} /></Champ>
                    <Champ label="Téléphone"><input value={f.telephone} onChange={e => maj('telephone', e.target.value)} /></Champ>
                    <Champ label="Club ou département"><input value={f.club} onChange={e => maj('club', e.target.value)} /></Champ>
                </div>
            </fieldset>
            <fieldset>
                <legend>Plongée</legend>
                <div className="ligne-champs">
                    <Champ label="Niveau" aide="ex. : moniteur, plongeur souterrain confirmé">
                        <input value={f.niveau} onChange={e => maj('niveau', e.target.value)} />
                    </Champ>
                    <Champ label="Autres qualifications"><input value={f.qualifications.autres} onChange={e => majDans('qualifications', 'autres', e.target.value)} /></Champ>
                </div>
                <div className="cases">
                    {QUALIFICATIONS.map(([k, l]) => (
                        <label key={k} className="case">
                            <input type="checkbox" checked={!!f.qualifications[k]} onChange={e => majDans('qualifications', k, e.target.checked)} /> {l}
                        </label>
                    ))}
                </div>
            </fieldset>
            <fieldset>
                <legend>Médical et personne à prévenir <small>(reste sur ce poste, jamais envoyé au PC)</small></legend>
                <div className="ligne-champs">
                    <Champ label="Date du certificat médical" aide={certif ? (certif.expire ? '⚠ plus d\'un an' : `valable jusqu'au ${dateCourte(certif.fin.toISOString())} (aide, à vérifier)`) : ''}>
                        <input type="date" value={f.certificatMedical} onChange={e => maj('certificatMedical', e.target.value)} />
                    </Champ>
                    <Champ label="Personne à prévenir"><input value={f.prevenir.nom} onChange={e => majDans('prevenir', 'nom', e.target.value)} /></Champ>
                    <Champ label="Son téléphone"><input value={f.prevenir.telephone} onChange={e => majDans('prevenir', 'telephone', e.target.value)} /></Champ>
                </div>
            </fieldset>
            <fieldset>
                <legend>Matériel personnel <small>(▾ : choisir dans la liste ; ce qui n'y est pas peut y être ajouté)</small></legend>
                <div className="ligne-champs">
                    {MATERIEL.map(([k, l]) => (
                        <Champ key={k} label={l}><ChoixListe liste={k} label={l} value={f.materiel[k]} onChange={v => majDans('materiel', k, v)} /></Champ>
                    ))}
                </div>
            </fieldset>
            <Champ label="Remarques" large><textarea rows="2" value={f.notes} onChange={e => maj('notes', e.target.value)} /></Champ>
        </div>
    );
};
