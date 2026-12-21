#!/bin/bash
# Installer SSF Plongée (Mac) : télécharge la dernière version publiée sur GitHub et l'installe
# dans /Applications. Repris du bootstrapper Mac de l'Application SSF. Sert aussi aux mises à jour.
# Essai automatique : SSF_PLONGEE_DMG=<fichier .dmg> installe ce fichier, sans fenêtre ni téléchargement.
set -euo pipefail

NOM="SSF Plongée"
API="https://api.github.com/repos/piga25-blip/ssf-plongee/releases/latest"
# Sans accent : Electron plante au démarrage si le nom du fichier en contient un
CIBLE="/Applications/SSF Plongee.app"
NOUVEAU="/Applications/.SSF Plongee.nouveau.app"
TRAVAIL="$(mktemp -d /tmp/ssf_plongee.XXXXXX)"
MONTAGE="$TRAVAIL/disque"
CHOISIR="$(cd "$(dirname "$0")" && pwd)/../Resources/choisir-fichier.js"
DMG="${SSF_PLONGEE_DMG:-}"
ESSAI="$DMG"

nettoyer() {
    hdiutil detach "$MONTAGE" -quiet -force >/dev/null 2>&1 || true
    rm -rf "$TRAVAIL" "$NOUVEAU"
}
trap nettoyer EXIT

annoncer() {
    echo "$1"
    [ -n "$ESSAI" ] || osascript -e "display notification \"$1\" with title \"$NOM\"" >/dev/null 2>&1 || true
}
arreter() {
    echo "ERREUR : $1" >&2
    [ -n "$ESSAI" ] || osascript -e "display dialog \"$1\" with title \"$NOM\" buttons {\"OK\"} default button 1 with icon stop" >/dev/null 2>&1 || true
    exit 1
}

if [ -z "$ESSAI" ]; then
    osascript -e "display dialog \"La dernière version de $NOM va être téléchargée puis installée (environ 100 Mo). Vos données sont gardées.\" with title \"Installer $NOM\" buttons {\"Annuler\", \"Installer\"} default button \"Installer\" cancel button \"Annuler\"" >/dev/null 2>&1 || exit 0
fi

# Jamais remplacer le programme pendant qu'il est ouvert
if pgrep -f "$CIBLE/Contents/MacOS/" >/dev/null 2>&1; then
    arreter "$NOM est ouvert. Quittez-le, puis relancez l'installation."
fi

if [ -z "$DMG" ]; then
    # hw.optional.arm64 : vrai sur une puce Apple, même si ce script tourne sous Rosetta
    PUCE_APPLE=false
    [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = "1" ] && PUCE_APPLE=true
    curl -fsSL --connect-timeout 15 -H "User-Agent: SSF-Plongee-Installateur" -H "Accept: application/vnd.github+json" "$API" -o "$TRAVAIL/version.json" \
        || arreter "Impossible de contacter GitHub. Vérifiez la connexion Internet et réessayez."
    CHOIX="$(osascript -l JavaScript "$CHOISIR" "$TRAVAIL/version.json" "$PUCE_APPLE" 2>/dev/null || true)"
    case "$CHOIX" in
        "") arreter "Réponse de GitHub illisible." ;;
        ERROR::*) arreter "${CHOIX#ERROR::}" ;;
    esac
    URL="$(printf '%s\n' "$CHOIX" | sed -n '1p')"
    annoncer "Téléchargement de $(printf '%s\n' "$CHOIX" | sed -n '2p')… Une fenêtre s'affichera à la fin."
    DMG="$TRAVAIL/version.dmg"
    curl -fsSL -H "User-Agent: SSF-Plongee-Installateur" "$URL" -o "$DMG" \
        || arreter "Le téléchargement a échoué. Vérifiez la connexion Internet et réessayez."
fi

annoncer "Installation…"
mkdir -p "$MONTAGE"
hdiutil attach "$DMG" -nobrowse -readonly -mountpoint "$MONTAGE" >/dev/null 2>&1 || arreter "Impossible d'ouvrir le fichier téléchargé."
SOURCE="$(find "$MONTAGE" -maxdepth 1 -name '*.app' | head -n 1)"
[ -n "$SOURCE" ] || arreter "Aucun programme trouvé dans le fichier téléchargé."

# Copie complète d'abord : en cas d'échec, la version déjà installée reste en place
rm -rf "$NOUVEAU"
ditto "$SOURCE" "$NOUVEAU" 2>/dev/null || arreter "Impossible d'écrire dans le dossier Applications. Utilisez un compte administrateur du Mac."
# Téléchargé sur demande de l'utilisateur, non signé par Apple : retire la marque qui en bloquerait l'ouverture
xattr -dr com.apple.quarantine "$NOUVEAU" 2>/dev/null || true
rm -rf "$CIBLE" || arreter "Impossible de remplacer l'ancienne version. Utilisez un compte administrateur du Mac."
mv "$NOUVEAU" "$CIBLE"

[ -z "$ESSAI" ] || { echo "Installé : $CIBLE"; exit 0; }
osascript -e "display dialog \"$NOM est installé dans le dossier Applications.\" with title \"Installer $NOM\" buttons {\"Ouvrir\"} default button 1 with icon note" >/dev/null 2>&1 || true
for _ in 1 2 3; do open "$CIBLE" 2>/dev/null && exit 0; sleep 1; done
arreter "$NOM est installé, mais ne s'est pas ouvert. Ouvrez-le depuis le dossier Applications."
