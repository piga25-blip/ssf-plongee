// Construit app/js/app.js à partir des écrans écrits en JSX (src/), dans l'ordre ci-dessous.
// Rien n'est compilé au démarrage du programme : il lit directement le fichier construit.
const fs = require('fs');
const path = require('path');
const Babel = require('./babel.min.js');

const ORDRE = [
    'outils.jsx', 'api.jsx', 'composants.jsx', 'Listes.jsx', 'FichePlongeur.jsx', 'FichierPlongeurs.jsx',
    'Participants.jsx', 'MainCourante.jsx', 'Gaz.jsx', 'Charges.jsx', 'Equipes.jsx', 'Temps.jsx', 'Materiel.jsx', 'Caissons.jsx', 'Liaison.jsx', 'Secours.jsx', 'Accueil.jsx', 'App.jsx',
];
const src = path.join(__dirname, '..', 'src');
const presents = fs.readdirSync(src).filter(f => f.endsWith('.jsx'));
const oublies = presents.filter(f => !ORDRE.includes(f));
if (oublies.length) { console.error('Fichiers absents de l\'ordre de construction :', oublies.join(', ')); process.exit(1); }

const morceaux = ORDRE.map(f => {
    const code = fs.readFileSync(path.join(src, f), 'utf8');
    try {
        return `// ---- ${f}\n` + Babel.transform(code, { presets: ['react'], filename: f }).code;
    } catch (e) {
        console.error(`Erreur dans ${f} :\n${e.message}`);
        process.exit(1);
    }
});
const sortie = path.join(__dirname, '..', 'app', 'js', 'app.js');
fs.mkdirSync(path.dirname(sortie), { recursive: true });
fs.writeFileSync(sortie, '// Fichier construit par outils/construire.js à partir de src/ : ne pas le modifier à la main.\n"use strict";\n' + morceaux.join('\n'));
console.log(`✅ app/js/app.js construit (${ORDRE.length} fichiers)`);
