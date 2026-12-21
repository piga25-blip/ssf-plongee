// Étape « afterPack » d'electron-builder : signature locale (« ad hoc ») de la version Mac.
// Sans elle, une puce Apple refuse le programme téléchargé (« endommagé »), sans possibilité de l'autoriser.
const { execFileSync } = require('child_process');
const path = require('path');

module.exports = async ({ electronPlatformName, appOutDir, packager }) => {
    if (electronPlatformName !== 'darwin') return;
    const programme = path.join(appOutDir, `${packager.appInfo.productFilename}.app`);
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', programme], { stdio: 'inherit' });
    execFileSync('codesign', ['--verify', '--deep', '--strict', programme], { stdio: 'inherit' });
};
