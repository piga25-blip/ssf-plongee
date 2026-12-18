// ============================================
// CALCUL D'AIDE AU MÉLANGE (fiche SSF 090) — commun aux écrans et aux essais
// ============================================
// Gonflage par pressions partielles, dans l'ordre de la fiche : O2 pur, puis hélium, puis air.
// Calcul en gaz parfaits : c'est une AIDE, à vérifier. À haute pression l'hélium s'écarte du gaz parfait ;
// seule l'analyse fait foi.
//
// Pressions en bars, teneurs en % (O2 et He ; le reste est de l'azote).
(function (racine) {
    'use strict';
    const AIR_O2 = 0.21;
    const AIR_N2 = 0.79;
    const arrondi = (x) => Math.round(x * 10) / 10;
    // Accepte « 18,4 » comme « 18.4 » ; vide = NaN
    const num = (v) => (v === '' || v == null ? NaN : Number(String(v).replace(',', '.')));

    // Nom usuel d'un mélange : Air, Nitrox 32, Trimix 18/45, Héliox 21/79, O2
    const nomMelange = (o2, he) => {
        o2 = num(o2); he = num(he) || 0;
        if (!isFinite(o2)) return '?';
        if (o2 >= 99.5) return 'O2';
        if (he <= 0) return Math.abs(o2 - 21) < 0.5 ? 'Air' : `Nitrox ${Math.round(o2)}`;
        if (o2 + he >= 99.5) return `Héliox ${Math.round(o2)}/${Math.round(he)}`;
        return `Trimix ${Math.round(o2)}/${Math.round(he)}`;
    };

    // Pressions à ajouter selon la pression initiale gardée dans le bloc
    const ajouts = (pi, i, pt, c) => {
        const air = (pt * c.n2 - pi * i.n2) / AIR_N2;
        const he = pt * c.he - pi * i.he;
        const o2 = pt * c.o2 - pi * i.o2 - AIR_O2 * air;
        return { o2, he, air };
    };

    const valider = (m, nom) => {
        const o2 = num(m.o2), he = num(m.he) || 0, p = num(m.pression);
        if (!isFinite(o2) || o2 < 0 || o2 > 100) return `${nom} : teneur en O2 invalide.`;
        if (!isFinite(he) || he < 0 || he > 100) return `${nom} : teneur en hélium invalide.`;
        if (o2 + he > 100) return `${nom} : O2 et hélium dépassent 100 %.`;
        if (!isFinite(p) || p < 0) return `${nom} : pression invalide.`;
        return null;
    };

    // initial, cible : { pression, o2, he } ; renvoie { erreur } ou
    // { possible, vidangeJusqua, ajout: {o2, he, air}, lectures: {apresO2, apresHe, apresAir} }
    const calculer = (initial, cible) => {
        const erreur = valider(initial, 'Mélange initial') || valider(cible, 'Mélange à obtenir');
        if (erreur) return { erreur };
        const f = (m) => { const o2 = num(m.o2) / 100, he = (num(m.he) || 0) / 100; return { o2, he, n2: 1 - o2 - he }; };
        const i = f(initial), c = f(cible);
        const pt = num(cible.pression);
        let pi = num(initial.pression);
        if (pt <= 0) return { erreur: 'Indiquez la pression finale voulue.' };
        if (pi > pt) return { erreur: 'Le bloc contient déjà plus que la pression finale voulue : videz-le d\'abord.' };

        // Si un ajout serait négatif, il faut d'abord vider le bloc (sa composition ne change pas)
        let vidangeJusqua = null;
        const eps = 1e-9;
        let a = ajouts(pi, i, pt, c);
        if (a.o2 < -eps || a.he < -eps || a.air < -eps) {
            // Chaque ajout est linéaire en pi : on cherche la plus grande pression gardée qui les rend tous positifs
            const a0 = ajouts(0, i, pt, c);
            if (a0.o2 < -eps || a0.he < -eps || a0.air < -eps) {
                return { erreur: 'Mélange impossible à obtenir avec de l\'O2 pur, de l\'hélium et de l\'air.' };
            }
            const pente = { o2: (a.o2 - a0.o2) / pi, he: (a.he - a0.he) / pi, air: (a.air - a0.air) / pi };
            let max = pi;
            ['o2', 'he', 'air'].forEach(g => { if (pente[g] < 0) max = Math.min(max, a0[g] / -pente[g]); });
            pi = Math.max(0, Math.floor(max));
            vidangeJusqua = pi;
            a = ajouts(pi, i, pt, c);
        }
        const net = (x) => Math.max(0, arrondi(x));
        const ajout = { o2: net(a.o2), he: net(a.he), air: net(a.air) };
        return {
            possible: true,
            vidangeJusqua,
            pressionDepart: pi,
            ajout,
            lectures: {
                apresO2: arrondi(pi + ajout.o2),
                apresHe: arrondi(pi + ajout.o2 + ajout.he),
                apresAir: arrondi(pt),
            },
        };
    };

    const Melange = { calculer, nomMelange };
    if (typeof module !== 'undefined' && module.exports) module.exports = Melange;
    else racine.Melange = Melange;
})(typeof window !== 'undefined' ? window : this);
