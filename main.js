// ============================================
// SSF PLONGÉE — programme principal (Electron)
// ============================================
// Démarre le serveur intégré puis ouvre la fenêtre sur ses écrans.
// Données : <dossier utilisateur>/donnees (ou SSF_PLONGEE_DONNEES, pour les essais).

const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('path');
const { demarrerServeur } = require('./serveur/serveur');

let fenetre = null;
let serveur = null;

// Essais : profil à part, pour tourner même quand le programme est déjà ouvert
if (process.env.SSF_PLONGEE_DONNEES) app.setPath('userData', path.join(process.env.SSF_PLONGEE_DONNEES, 'profil'));

if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (fenetre) { if (fenetre.isMinimized()) fenetre.restore(); fenetre.focus(); }
    });

    app.whenReady().then(async () => {
        const racine = process.env.SSF_PLONGEE_DONNEES || path.join(app.getPath('userData'), 'donnees');
        try {
            serveur = await demarrerServeur({ racine, version: app.getVersion() });
        } catch (e) {
            dialog.showErrorBox('SSF Plongée', `Le programme n'a pas pu démarrer :\n${e.message}`);
            app.quit();
            return;
        }
        fenetre = new BrowserWindow({
            width: 1280, height: 860, minWidth: 900, minHeight: 600,
            title: 'SSF Plongée',
            icon: path.join(__dirname, 'assets', 'SSF.ico'),
            autoHideMenuBar: true,
            webPreferences: { contextIsolation: true, nodeIntegration: false, spellcheck: true },
        });
        fenetre.webContents.session.setSpellCheckerLanguages(['fr']);
        // Les liens extérieurs s'ouvrent dans le navigateur
        fenetre.webContents.setWindowOpenHandler(({ url }) => {
            if (!url.startsWith(serveur.url)) shell.openExternal(url);
            return { action: 'deny' };
        });
        fenetre.loadURL(serveur.url);
    });

    app.on('window-all-closed', async () => {
        if (serveur) await serveur.fermer();
        app.quit();
    });
}
