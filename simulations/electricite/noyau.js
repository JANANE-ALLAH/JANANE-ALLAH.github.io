// noyau.js : modeles physiques des trois manipulations du TP d'electricite (FSTM, modules P121 / P221).
//  1) transformateur monophase (schema equivalent en T, 50 Hz) ; 2) bobine (L, r) : resonance LC et loi de Faraday ;
//  3) capacite de spheres conductrices et d'un condensateur spherique (amplificateur de charge C_A = 10 nF).
(function (racine) {
  "use strict";
  // ---- petits nombres complexes ----
  const C = (re, im) => ({ re, im: im || 0 });
  const add = (a, b) => C(a.re + b.re, a.im + b.im), sub = (a, b) => C(a.re - b.re, a.im - b.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
  const mod = a => Math.hypot(a.re, a.im), par = (a, b) => div(mul(a, b), add(a, b));

  /* ================= 1) Transformateur ================= */
  // Valeurs du manuel : N1 = 500, N2 = 1000 spires, r1 = 2,3 ohms, r2 = 9,5 ohms, charge R = 100 ohms, r = 20 ou 50 ohms.
  // Valeurs du modele (non donnees dans le manuel) : fuites X1 = 3 ohms, X2 = 12 ohms, magnetisation Xm = 250 ohms, pertes fer Rf = 1200 ohms.
  const TR = { N1: 500, N2: 1000, r1: 2.3, r2: 9.5, X1: 3, X2: 12, Xm: 250, Rf: 1200, R: 100 };
  // primaire alimente sous V1 (efficace, phase 0) ; charge : null (a vide) ou R en ohms
  function transfo(V1, charge) {
    const a = TR.N2 / TR.N1, Z1 = C(TR.r1, TR.X1), Zm = par(C(TR.Rf), C(0, TR.Xm));
    const Z2p = charge ? div(C(TR.r2 + charge, TR.X2), C(a * a)) : null;            // secondaire ramene au primaire
    const Zin = add(Z1, Z2p ? par(Zm, Z2p) : Zm), I1 = div(C(V1), Zin), E1 = sub(C(V1), mul(Z1, I1));
    const I2p = Z2p ? div(E1, Z2p) : C(0), I2 = mod(I2p) / a, E2 = mod(E1) * a;
    const V2 = charge ? I2 * charge : E2 * 1;                                           // a vide : V2 = E2
    const P1 = V1 * I1.re, P2 = charge ? V2 * I2 : 0, PJ = TR.r1 * mod(I1) ** 2 + TR.r2 * I2 * I2, Pf = mod(E1) ** 2 / TR.Rf;
    const V2c = charge ? mul(I2p, C(charge / a)) : mul(E1, C(a));                         // secondaire (valeurs reelles, non ramenees)
    return { V1, I1: mod(I1), V2, I2, P1, P2, PJ, Pf, I1c: I1, E1c: E1, I2pc: I2p, Imc: sub(I1, I2p), V2c, a, cosphi: I1.re / mod(I1) };
  }
  // methode des trois voltmetres : generateur V (efficace) en serie avec r ; on cherche V1 tel que |V1 + r I1| = V
  function troisVoltmetres(V, r, charge) {
    const unit = transfo(1, charge), k = mod(add(C(1), mul(C(r), unit.I1c)));            // lineaire : V = k V1
    const V1 = V / k, t = transfo(V1, charge);
    return Object.assign(t, { V, V3: r * t.I1, r, P1formule: (V * V - (r * t.I1) ** 2 - V1 * V1) / (2 * r) });
  }

  /* ================= 2) Bobine : resonance et loi de Faraday ================= */
  // serie (L, r) - C sous tension sinusoidale d'amplitude E (generateur ideal, comme le suppose le manuel)
  function rlc(L, r, Cap, f, E) {
    const w = 2 * Math.PI * f, Z = C(r, L * w - 1 / (Cap * w)), I = E / mod(Z), phi = Math.atan2(Z.im, Z.re);
    return { I, phi, UC: I / (Cap * w), f0: 1 / (2 * Math.PI * Math.sqrt(L * Cap)) };
  }
  // signal triangulaire d'amplitude A (crete) et de frequence f ; circuit serie R - (L, r)
  const triangle = (t, A, f) => { const x = ((t * f) % 1 + 1) % 1; return x < 0.5 ? A * (-1 + 4 * x) : A * (3 - 4 * x); };
  // regime permanent EXACT de L di/dt + Rt i = u(t), u triangulaire a alternances symetriques : i(t + T/2) = - i(t).
  // Sur la demi-periode montante (u = -A + k t, k = 4 A f) : i = u/Rt - k tau/Rt + B exp(-t/tau), tau = L/Rt.
  function courantTriangle(L, Rt, A, f) {
    const T = 1 / f, tau = L / Rt, k = 4 * A * f, B = 2 * k * tau / (Rt * (1 + Math.exp(-T / (2 * tau))));
    return t => {
      let x = ((t % T) + T) % T, s = 1;
      if (x >= T / 2) { x -= T / 2; s = -1; }
      return s * ((-A + k * x - k * tau) / Rt + B * Math.exp(-x / tau));
    };
  }
  // circuit serie R - (L, r) : montage "b" : U_AC aux bornes de R, "c" : aux bornes de la bobine
  function faraday(L, r, R, A, f, montage, nPer, nPts) {
    nPer = nPer || 2; nPts = nPts || 800;
    const i = courantTriangle(L, R + r, A, f), dt = nPer / f / nPts, out = new Array(nPts + 1);
    for (let n = 0; n <= nPts; n++) {
      const t = n * dt, u = triangle(t, A, f), ri = R * i(t);
      out[n] = { t, u, uac: montage === "b" ? ri : u - ri };
    }
    return out;
  }
  // amplitude du creneau au montage (c) : tension de la bobine au MILIEU du palier (u = 0), la ou le terme r i est negligeable.
  // (Le maximum de |U_AC| contient r i en plus et fausse L = R U / (4 A f).)
  const palier = (L, r, R, A, f) => Math.abs(R * courantTriangle(L, R + r, A, f)(0.25 / f));
  // courbe de resonance U_C(f) et largeur de bande a -3 dB (U_max / racine(2)) par dichotomie
  function resonance(L, r, Cap, E) {
    const u = f => rlc(L, r, Cap, f, E).UC, f0 = 1 / (2 * Math.PI * Math.sqrt(L * Cap));
    let a = f0 * 0.5, b = f0 * 1.5;                                                        // maximum (section doree)
    for (let n = 0; n < 60; n++) { const c = b - 0.618034 * (b - a), d = a + 0.618034 * (b - a); if (u(c) > u(d)) b = d; else a = c; }
    const fm = (a + b) / 2, seuil = u(fm) / Math.SQRT2;
    const bord = (x, y) => { for (let n = 0; n < 60; n++) { const m = (x + y) / 2; if (u(m) > seuil) y = m; else x = m; } return (x + y) / 2; };
    const f1 = bord(f0 * 0.05, fm), f2 = bord(f0 * 4, fm);
    return { f0, fm, Umax: u(fm), f1, f2, df: f2 - f1, Q: fm / (f2 - f1) };
  }

  /* ================= 3) Spheres et condensateur spherique ================= */
  const EPS0 = 8.86e-12, CA = 10e-9;                                                   // valeur de epsilon_0 du manuel
  const OBJETS = {
    s2: { nom: "sphère 2R = 2 cm", R: 0.01, par: 0.45e-12 }, s4: { nom: "sphère 2R = 4 cm", R: 0.02, par: 0.5e-12 },
    s12: { nom: "sphère 2R = 12 cm", R: 0.06, par: 0.7e-12 }, cs: { nom: "condensateur sphérique (R1 = 2 cm, R2 = 6 cm)", R1: 0.02, R2: 0.06, par: 0.4e-12 },
  };
  const capaTheo = o => o.R1 ? 4 * Math.PI * EPS0 * o.R1 * o.R2 / (o.R2 - o.R1) : 4 * Math.PI * EPS0 * o.R;
  // lecture de l'amplificateur pour une charge sous U (kV) : Q = C U, partagee avec C_A ; capacites parasites incluses
  function lecture(o, UkV, bruit) {
    const Cv = capaTheo(o) + o.par, U = UkV * 1000, Q = Cv * U;
    return Q / (CA + Cv) * (1 + (bruit || 0));
  }
  // pente des moindres carres d'une droite y = m x passant par l'origine : m = somme(x y) / somme(x^2)
  const pente = pts => pts.reduce((s, p) => s + p[0] * p[1], 0) / pts.reduce((s, p) => s + p[0] * p[0], 0);

  /* ================= Statistiques (chapitre « incertitudes » du manuel) ================= */
  // moyenne, ecart-type experimental (type A) et incertitude-type sur la moyenne
  function stats(v) {
    const n = v.length; if (!n) return { n: 0 };
    const moy = v.reduce((s, x) => s + x, 0) / n, s = n > 1 ? Math.sqrt(v.reduce((t, x) => t + (x - moy) ** 2, 0) / (n - 1)) : 0;
    return { n, moy, s, u: s / Math.sqrt(n) };
  }
  // droite y = m x par l'origine, avec l'incertitude-type sur la pente (residus)
  function regOrigine(pts) {
    const n = pts.length, sxx = pts.reduce((s, p) => s + p[0] * p[0], 0); if (!n || !sxx) return { n: 0 };
    const m = pente(pts), sr = pts.reduce((s, p) => s + (p[1] - m * p[0]) ** 2, 0);
    return { n, m, um: n > 1 ? Math.sqrt(sr / (n - 1) / sxx) : NaN };
  }
  // droite y = a x + b (au moins deux abscisses distinctes)
  function regAffine(pts) {
    const n = pts.length; if (n < 2) return null;
    const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
    const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0); if (!sxx) return null;
    const a = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
    return { a, b: my - a * mx };
  }
  // champ E (V/m) et potentiel V (volts) a la distance r du centre ; sphere isolee ou condensateur (armature externe a la terre)
  function champ(o, UkV, r) {
    const U = UkV * 1000;
    if (!o.R1) return r < o.R ? { E: 0, V: U } : { E: U * o.R / (r * r), V: U * o.R / r };
    if (r < o.R1) return { E: 0, V: U };
    if (r > o.R2) return { E: 0, V: 0 };
    const k = U * o.R1 / (o.R2 - o.R1);
    return { E: k * o.R2 / (r * r), V: k * (o.R2 / r - 1) };
  }

  // gaussienne (Box-Muller) pour le bruit de mesure
  function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  const api = { TR, transfo, troisVoltmetres, rlc, triangle, courantTriangle, faraday, palier, resonance, EPS0, CA, OBJETS, capaTheo, lecture, pente, stats, regOrigine, regAffine, champ, gauss };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else racine.ELEC = api;
})(this);
