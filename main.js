// ============================================
// SSF PLONGÉE — programme principal (Electron)
// ============================================
// Démarre le serveur intégré puis ouvre la fenêtre sur ses écrans.
// Données : <dossier utilisateur>/donnees (ou SSF_PLONGEE_DONNEES, pour les essais).

const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('path');
const { demarrerServeur } = require('./serveur/serveur');
const { autoUpdater } = require('electron-updater');

let fenetre = null;
let serveur = null;

// Mise à jour automatique (lot 7) : versions publiées sur GitHub (piga25-blip/ssf-plongee).
// Vérifiée au démarrage, téléchargée en arrière-plan ; installée seulement quand le gestionnaire
// clique sur le bandeau (jamais de redémarrage imposé pendant une préparation de plongée).
// État lu par les écrans : GET /api/mise-a-jour.
const etatMaj = { statut: 'aucune', version: null, pourcent: 0 };
// Sur Mac, un programme non signé par Apple ne peut pas se remplacer lui-même : la nouvelle version
// est seulement annoncée (statut « manuelle »), et installée avec « Installer SSF Plongée ».
const SUR_MAC = process.platform === 'darwin';
autoUpdater.autoDownload = !SUR_MAC;
autoUpdater.autoInstallOnAppQuit = !SUR_MAC;
const miseAJour = {
    etat: () => ({ ...etatMaj }),
    installer: () => {
        if (etatMaj.statut !== 'prete') return false;
        setTimeout(() => autoUpdater.quitAndInstall(false, true), 1500);
        return true;
    },
};
autoUpdater.on('update-available', (info) => { etatMaj.statut = SUR_MAC ? 'manuelle' : 'telechargement'; etatMaj.version = info.version; });
autoUpdater.on('download-progress', (p) => { etatMaj.pourcent = Math.round(p.percent); });
autoUpdater.on('update-downloaded', (info) => { etatMaj.statut = 'prete'; etatMaj.version = info.version; });
autoUpdater.on('error', (e) => { console.log('Mise à jour :', e.message); if (etatMaj.statut === 'telechargement') etatMaj.statut = 'aucune'; });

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
            serveur = await demarrerServeur({ racine, version: app.getVersion(), miseAJour });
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
        // Pas de vérification pendant les essais (données à part) ni hors du programme installé
        if (app.isPackaged && !process.env.SSF_PLONGEE_DONNEES) {
            fenetre.webContents.once('did-finish-load', () => autoUpdater.checkForUpdates().catch(e => console.log('Vérification de mise à jour échouée :', e.message)));
        }
    });

    app.on('window-all-closed', async () => {
        if (serveur) await serveur.fermer();
        app.quit();
    });
}
