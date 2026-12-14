// plus.js : outils avances des trois simulations (visualisation, incertitudes, export).
// Seul l'onglet ouvert est calcule et dessine. Les fonctions communes ($, css, vg, tracer, toile...) viennent de index.html.
"use strict";
const PLUS = (() => {
  const RAC2 = Math.SQRT2, arg = z => Math.atan2(z.im, z.re), abs = z => Math.hypot(z.re, z.im);
  const gras = v => "<b>" + v + "</b>";

  // titre, onglets et zone de contenu (construits une fois)
  function panneau(zone, titre, onglets, actif, choisir) {
    if (!zone.dataset.pret) {
      zone.dataset.pret = 1;
      zone.innerHTML = "<h3>" + titre + '</h3><div class="segment">' + onglets.map(([v, t]) => '<button data-v="' + v + '">' + t + "</button>").join("") + '</div><div class="corps"></div>';
      $$(".segment button", zone).forEach(b => b.addEventListener("click", () => choisir(b.dataset.v)));
    }
    $$(".segment button", zone).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === actif));
    return $(".corps", zone);
  }
  // le contenu d'un onglet n'est reconstruit que si l'on change d'onglet
  function contenu(corps, cle, html) { if (corps.dataset.cle !== cle) { corps.dataset.cle = cle; corps.innerHTML = html; return true; } return false; }

  /* ---------- Export CSV (tableur francais : point-virgule, virgule decimale) ---------- */
  const ENTETE = "SIMULATION : valeurs calculees par un modele, a ne pas presenter comme des mesures de seance";
  const cellule = v => typeof v === "number" ? (Number.isFinite(v) ? String(+v.toPrecision(6)).replace(".", ",") : "") : String(v);
  const csv = blocs => [ENTETE].concat(...blocs.map(([titre, colonnes, lignes]) => ["", titre, colonnes.join(";")].concat(lignes.map(l => l.map(cellule).join(";"))))).join("\r\n") + "\r\n";
  function telecharger(nom, texte) {
    const url = URL.createObjectURL(new Blob(["﻿" + texte], { type: "text/csv;charset=utf-8" })), a = el("a", { href: url, download: nom });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ======================= TP1 : transformateur ======================= */
  let o1 = "fresnel", d1 = null;
  const etatTransfo = E => {
    const troisV = E.m === "pertes" || E.m === "rendement", charge = E.m === "vide" || E.m === "pertes" ? null : 100;
    return { troisV, charge, t: troisV ? ELEC.troisVoltmetres(E.V, 50, charge) : ELEC.transfo(E.V1, charge) };
  };
  function fleche(ctx, x0, y0, x1, y1, couleur, tirets) {
    const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); if (l < 1) return;
    ctx.strokeStyle = ctx.fillStyle = couleur; ctx.lineWidth = 2; ctx.setLineDash(tirets || []);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
    const p = Math.min(9, l / 2);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - p * Math.cos(a - 0.4), y1 - p * Math.sin(a - 0.4)); ctx.lineTo(x1 - p * Math.cos(a + 0.4), y1 - p * Math.sin(a + 0.4)); ctx.closePath(); ctx.fill();
  }
  function fresnel(corps, E) {
    contenu(corps, "fresnel", '<p class="aide">Les tensions et les courants en vecteurs de Fresnel (V₁ pris comme origine des phases). Déplacez le curseur ou changez de montage.</p><div class="graphe"><canvas aria-label="Diagramme de Fresnel"></canvas></div><div class="legende"></div><div class="lire"></div>');
    const g = $(".graphe", corps), W = g.clientWidth; if (!W) return;
    const { troisV, t } = etatTransfo(E), H = Math.min(340, Math.max(230, W * 0.55)), ctx = toile($("canvas", g), W, H);
    const rI = troisV ? { re: 50 * t.I1c.re, im: 50 * t.I1c.im } : null, Vg = troisV ? { re: t.V1 + rI.re, im: rI.im } : null;
    const vmax = Math.max(t.V1, Vg ? Vg.re : 0), imax = Math.max(abs(t.I1c), abs(t.I2pc), abs(t.Imc));
    if (!vmax) { $(".lire", corps).textContent = "Montez la tension pour tracer le diagramme."; $(".legende", corps).innerHTML = ""; return; }
    const ox = 30, oy = H * 0.34, ev = (W - 80) / vmax, ei = Math.min((W - 80) * 0.6, (H - oy - 24) * 1.6) / imax;
    const P = (z, k) => [ox + z.re * k, oy - z.im * k], seg = (a, b, k, c, tir) => { const p = P(a, k), q = P(b, k); fleche(ctx, p[0], p[1], q[0], q[1], c, tir); }, O = { re: 0, im: 0 };
    ctx.strokeStyle = css("--line"); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8, oy); ctx.lineTo(W - 8, oy); ctx.stroke();
    const bleu = css("--blue"), vert = css("--green"), gris = css("--ink-2"), orange = css("--orange"), violet = css("--violet"), rouge = css("--red"), or = css("--gold");
    const V1 = { re: t.V1, im: 0 };
    seg(O, t.E1c, ev, vert); seg(t.E1c, V1, ev, gris, [4, 3]); seg(O, V1, ev, bleu);
    if (troisV) { seg(V1, Vg, ev, orange); seg(O, Vg, ev, rouge); }
    seg(O, t.I1c, ei, orange); seg(O, t.I2pc, ei, violet); seg(O, t.Imc, ei, or);
    ctx.font = "600 12px system-ui,Segoe UI,Arial"; ctx.textBaseline = "bottom";
    const nom = (z, k, txt, c, dy) => { const p = P(z, k); ctx.fillStyle = c; ctx.fillText(txt, Math.min(W - 26, p[0] + 4), p[1] + (dy || -2)); };
    nom(V1, ev, "V₁", bleu, 14); nom(t.E1c, ev, "E₁", vert, 14); if (troisV) nom(Vg, ev, "V", rouge); nom(t.I1c, ei, "I₁", orange, 12); nom(t.I2pc, ei, "I₂′", violet, 12); if (abs(t.Imc) * ei > 14) nom(t.Imc, ei, "I₁₀", or, 14);
    const lg = [["V₁", bleu], ["E₁ (flux)", vert], ["r₁I₁ + jX₁I₁", gris], [troisV ? "I₁ et V₃ = r·I₁ (en phase)" : "I₁", orange], ["I₂′ (ramené au primaire)", violet], ["courant magnétisant", or]].concat(troisV ? [["V (générateur)", rouge]] : []);
    $(".legende", corps).innerHTML = lg.map(([n, c]) => '<span><i style="background:' + c + '"></i>' + n + "</span>").join("");
    const phi = -arg(t.I1c) * 180 / Math.PI;
    $(".lire", corps).innerHTML = "Déphasage de I₁ sur V₁ : " + gras("φ₁ = " + vg(phi, 1) + "°") + " (cos φ₁ = " + vg(t.cosphi, 3) + ") · P₁ = V₁ I₁ cos φ₁ = " + gras(vg(t.P1, 3) + " W") +
      (troisV ? "<br>Triangle des trois voltmètres (V, V₃ = r I₁, V₁) : (V² − V₃² − V₁²)/(2r) = " + gras(vg(t.P1formule, 3) + " W") + " : c'est la même puissance, mesurée sans wattmètre." : "");
  }
  function signaux(corps, E) {
    contenu(corps, "signaux", '<p class="aide">Deux périodes à 50 Hz. i₂ est compté sortant vers la charge ; avec la convention du manuel (deux bobines en récepteur), il est en opposition de phase.</p><div class="graphe a"><canvas aria-label="Tensions v1 et v2"></canvas></div><div class="graphe b"><canvas aria-label="Courants i1 et i2"></canvas></div><div class="legende"></div>');
    const { t } = etatTransfo(E), w = 2 * Math.PI * 50;
    const onde = (amp, ph) => Array.from({ length: 241 }, (_, k) => { const ms = k / 6; return [ms, RAC2 * amp * Math.sin(w * ms / 1000 + ph)]; });
    const g = (sel, series, max, yl) => { const m = Math.max(max * RAC2 * 1.15, 1e-3); tracer($(sel, corps), { hauteur: 180, x: [0, 40], y: [-m, m], xl: "t (ms)", yl, xt: ticks(0, 40, 8), yt: ticks(-m, m, 4), series }); };
    g(".graphe.a", [{ pts: onde(t.V1, 0), c: css("--blue") }, { pts: onde(t.V2, arg(t.V2c)), c: css("--red") }], Math.max(t.V1, t.V2), "v (V)");
    g(".graphe.b", [{ pts: onde(t.I1 * 1000, arg(t.I1c)), c: css("--orange") }, { pts: onde(t.I2 * 1000, arg(t.I2pc)), c: css("--violet") }], Math.max(t.I1, t.I2) * 1000, "i (mA)");
    $(".legende", corps).innerHTML = [["v₁", "--blue"], ["v₂", "--red"], ["i₁", "--orange"], ["i₂", "--violet"]].map(([n, c]) => '<span><i style="background:' + css(c) + '"></i>' + n + "</span>").join("");
  }
  function rendement(corps) {
    contenu(corps, "rho", '<p class="aide">Le manuel mesure le rendement avec R = 100 Ω. Et avec une autre charge ? Le modèle donne ρ = P₂/P₁ pour chaque valeur de R.</p><div class="graphe"><canvas aria-label="Rendement en fonction de la charge"></canvas></div><div class="lire"></div>');
    const eta = R => { const t = ELEC.transfo(10, R); return { R, rho: t.P2 / t.P1, PJ: t.PJ, Pf: t.Pf }; };
    const pts = Array.from({ length: 121 }, (_, k) => eta(5 * Math.pow(400, k / 120))), best = pts.reduce((a, b) => b.rho > a.rho ? b : a), r100 = eta(100), lx = Math.log10;
    tracer($(".graphe", corps), { hauteur: 230, x: [lx(5), lx(2000)], y: [0, 100], xl: "R (Ω), échelle logarithmique", yl: "ρ (%)", xt: [5, 10, 20, 50, 100, 200, 500, 1000, 2000].map(v => [lx(v), String(v)]), yt: ticks(0, 100, 5),
      series: [{ pts: pts.map(p => [lx(p.R), 100 * p.rho]), c: css("--blue"), l: 2.5 }], vert: [{ x: lx(100), c: css("--orange"), tir: [5, 4] }],
      points: [{ x: lx(100), y: 100 * r100.rho, c: css("--orange"), r: 5 }, { x: lx(best.R), y: 100 * best.rho, c: css("--green"), r: 5 }] });
    $(".lire", corps).innerHTML = "À R = 100 Ω : " + gras("ρ = " + vg(100 * r100.rho, 1) + " %") + " (pertes Joule " + vg(100 * r100.PJ / (r100.PJ + r100.Pf), 0) + " % des pertes, fer " + vg(100 * r100.Pf / (r100.PJ + r100.Pf), 0) + " %).<br>Maximum : " +
      gras("ρ = " + vg(100 * best.rho, 1) + " % vers R ≈ " + vg(best.R, 0) + " Ω") + ", là où les pertes Joule (" + vg(1000 * best.PJ, 0) + " mW à V₁ = 10 V) sont du même ordre que les pertes fer (" + vg(1000 * best.Pf, 0) + " mW).";
  }
  const RAPPORTS = [["vide", "V₂ / V₁ à vide", "V1", "V2"], ["charge", "V₂ / V₁ en charge", "V1", "V2"], ["intensites", "I₂ / I₁", "I1", "I2"]];
  function analyse1(rel, cle, x, y) {
    const L = rel[cle].filter(m => m[x].x > 0); if (L.length < 2) return null;
    const q = L.map(m => m[y].x / m[x].x), A = ELEC.stats(q);
    const uB = ELEC.stats(L.map((m, i) => q[i] * Math.hypot(m[x].u / m[x].x, m[y].u / m[y].x))).moy;    // type B (appareils), loi de propagation du manuel
    return { A, uB, uc: Math.hypot(A.u, uB), reg: ELEC.regOrigine(L.map(m => [m[x].x, m[y].x])) };
  }
  function incertitudes(corps, E) {
    contenu(corps, "u", '<p class="aide">Calcul du chapitre « incertitudes » du manuel sur vos relevés (au moins deux par ligne) : type A (dispersion), type B (appareils de classe 1, loi de propagation), et droite passant par l\'origine.</p><div class="defile"></div><div class="lire"></div>');
    const lignes = RAPPORTS.map(([c, nom, x, y]) => {
      const a = analyse1(E.rel, c, x, y);
      return a ? ligneTab([nom, a.A.n, vg(a.A.moy, 3), vg(a.A.u, 4), vg(a.uB, 3), gras(vg(a.A.moy, 2) + " ± " + vg(2 * a.uc, 2)), vg(a.reg.m, 3) + " ± " + vg(a.reg.um, 4)])
        : ligneTab([nom, E.rel[c].length, "—", "—", "—", "—", "—"]);
    });
    $(".defile", corps).innerHTML = '<table class="tableau">' + ligneTab(["Rapport", "n", "moyenne", "u<sub>A</sub>", "u<sub>B</sub>", "résultat (k = 2)", "pente ± u"], 1) + lignes.join("") + "</table>";
    $(".lire", corps).innerHTML = "u<sub>B</sub> l'emporte largement sur u<sub>A</sub> : l'appareil limite la précision, pas la répétition. Mesurer près du haut du calibre réduit u<sub>B</sub> en valeur relative.";
  }
  function csv1(E) {
    const v = (m, k) => m[k] ? m[k].x : "";
    return csv(RAPPORTS.map(([c, nom, x, y]) => [nom, [x === "V1" ? "V1 (V)" : "I1 (mA)", y === "V2" ? "V2 (V)" : "I2 (mA)", "rapport"], E.rel[c].map(m => [v(m, x), v(m, y), m[y].x / m[x].x])])
      .concat([["Pertes a vide (r = 50 ohms)", ["V (V)", "V3 (V)", "V1 (V)", "I10 (mA)", "P1 (W)"], E.rel.pertes.map(m => [v(m, "V"), v(m, "V3"), v(m, "V1"), v(m, "I1"), (m.V.x ** 2 - m.V3.x ** 2 - m.V1.x ** 2) / 100])],
        ["Rendement en charge", ["V (V)", "V3 (V)", "V1 (V)", "V2 (V)", "I1 (mA)", "I2 (mA)", "P1 (W)", "P2 (W)"], E.rel.rendement.map(m => [v(m, "V"), v(m, "V3"), v(m, "V1"), v(m, "V2"), v(m, "I1"), v(m, "I2"), (m.V.x ** 2 - m.V3.x ** 2 - m.V1.x ** 2) / 100, m.V2.x * m.I2.x / 1000])]]));
  }
  function maj1(E, R) {
    d1 = E;
    const corps = panneau($("#j1-avance"), "🔬 Voir à l'intérieur du transformateur", [["fresnel", "Fresnel"], ["signaux", "Signaux"], ["rho", "Rendement ρ(R)"], ["u", "Incertitudes"]], o1, v => { o1 = v; maj1(d1, R); });
    ({ fresnel, signaux, rho: rendement, u: incertitudes })[o1](corps, E);
    let b = $("#j1-avance .export");
    if (!b) { b = el("button", { class: "btn sec petit export", texte: "⬇ Mes relevés (CSV)", onclick: () => telecharger("TP1_transformateur_simulation.csv", csv1(d1)) }); $("#j1-avance").append(b); }
    b.disabled = !Object.values(E.rel).some(l => l.length);
  }

  /* ======================= TP2 : bobine ======================= */
  const notes = {};              // points (f, UC) notes par l'etudiant, par valeur de C
  const balaye = {};             // balayage automatique affiche, par valeur de C
  let ctx2 = null;
  const nomC = C => String(+(C * 1e6).toFixed(2)).replace(".", ",") + " µF";
  function outilsOsc(E, ctrl) {
    const z = $("#j2-outils");
    if (!z.dataset.pret) {
      z.dataset.pret = 1;
      z.innerHTML = '<button class="btn sec petit" data-o="xy">Mode X-Y</button><button class="btn sec petit" data-o="curseurs">Curseurs</button><button class="btn sec petit" data-o="math"><span>(L/R)·dU<sub>AB</sub>/dt</span></button>' +
        '<label class="lmath">L = <input class="saisie" type="number" step="0.1" min="0" placeholder="mH" style="width:90px"> mH</label><span class="aide" style="margin:0;flex-basis:100%"></span>';
      $$("button", z).forEach(b => b.addEventListener("click", () => { const E2 = ctx2.E, k = b.dataset.o; E2[k] = !E2[k]; if (k === "curseurs") E2.tc = E2.ta = null; ctx2.ctrl.calculer(false); }));
      $("input", z).addEventListener("input", e => { ctx2.E.Lmath = e.target.value; ctx2.ctrl.oscillo(); });
    }
    $$("button", z).forEach(b => b.setAttribute("aria-pressed", !!E[b.dataset.o]));
    $('[data-o="math"]', z).hidden = E.m !== "c";
    $(".lmath", z).hidden = E.m !== "c" || !E.math;
    $(".aide", z).innerHTML = E.xy ? "Voie 1 en X, voie 2 en Y. Au montage (a), l'ellipse se redresse (axes horizontal et vertical) exactement à la résonance."
      : E.math && E.m === "c" ? "Entrez votre valeur de L : la courbe en tirets (L/R)·dU<sub>AB</sub>/dt doit recouvrir la voie 2. C'est la loi de Faraday."
      : E.curseurs ? "Survolez l'écran pour lire t, CH1 et CH2 ; un clic pose un repère pour mesurer un écart." : "";
  }
  function pointsNotes(E) { return notes[E.C] || (notes[E.C] = []); }
  function csv2() {
    return csv(Object.keys(notes).filter(C => notes[C].length).map(C => ["Resonance, C = " + nomC(+C), ["f (Hz)", "UC (V)", "amplitude du generateur (V)"], notes[C].slice().sort((a, b) => a[0] - b[0])]));
  }
  function courbeResonance(E, D, BOB, ctrl) {
    const zone = $("#j2-avance");
    if (!zone.dataset.pret) {
      zone.dataset.pret = 1;
      zone.innerHTML = '<h3>📈 La courbe de résonance</h3><p class="aide">Notez des points (f, U<sub>C</sub>) comme en séance, au montage (a). Après la mission 1, le balayage automatique trace la courbe complète.</p>' +
        '<div class="actions" style="margin-top:0"><button class="btn petit" data-a="noter">📌 Noter le point affiché</button><button class="btn sec petit" data-a="balayer">⚡ Balayage automatique</button><button class="btn sec petit" data-a="csv">⬇ CSV</button><button class="btn sec petit" data-a="effacer">🗑</button></div><div class="graphe"><canvas aria-label="Courbe de résonance"></canvas></div><div class="lire"></div>';
      $$("button", zone).forEach(b => b.addEventListener("click", () => {
        const { E: e, D: d } = ctx2;
        if (b.dataset.a === "noter" && e.m === "a") { const L = pointsNotes(e), i = L.findIndex(p => p[0] === e.f); if (i >= 0) L.splice(i, 1); L.push([e.f, +d.a2.toFixed(3), e.A]); }
        if (b.dataset.a === "balayer") balaye[e.C] = !balaye[e.C];
        if (b.dataset.a === "effacer") { notes[e.C] = []; balaye[e.C] = false; }
        if (b.dataset.a === "csv") { telecharger("TP2_resonance_simulation.csv", csv2()); return; }
        courbeResonance(e, d, ctx2.BOB, ctx2.ctrl);
      }));
    }
    const libre = !!(ctrl.MM && ctrl.MM.E.faites.has(0)), L = pointsNotes(E), a = E.m === "a";
    $('[data-a="noter"]', zone).disabled = !a;
    const bb = $('[data-a="balayer"]', zone); bb.disabled = !a || !libre; bb.title = libre ? "" : "Disponible après la mission 1"; bb.setAttribute("aria-pressed", !!balaye[E.C]);
    $('[data-a="csv"]', zone).disabled = !Object.values(notes).some(l => l.length);
    const g = $(".graphe", zone), lire = $(".lire", zone), auto = libre && balaye[E.C] ? ELEC.resonance(BOB.L, BOB.r, E.C, E.A) : null;
    g.hidden = !auto && !L.length;
    if (g.hidden) { lire.textContent = a ? "C = " + nomC(E.C) + " : aucun point noté." : "La courbe de résonance se trace au montage (a)."; return; }
    const fs = L.map(p => p[0]).concat(auto ? [Math.max(50, auto.f0 - 6 * auto.df), auto.f0 + 6 * auto.df] : []);
    const marge = Math.max(5, (Math.max(...fs) - Math.min(...fs)) * 0.05), x = [Math.max(0, Math.min(...fs) - marge), Math.max(...fs) + marge];
    const courbe = auto ? Array.from({ length: 401 }, (_, k) => { const f = x[0] + (x[1] - x[0]) * k / 400; return [f, ELEC.rlc(BOB.L, BOB.r, E.C, f || 1e-6, E.A).UC]; }) : [];
    const ymax = Math.max(1, ...L.map(p => p[1]), auto ? auto.Umax : 0) * 1.12;
    tracer(g, { hauteur: 240, x, y: [0, ymax], xl: "f (Hz)", yl: "Uc (V)", xt: ticks(x[0], x[1], 6), yt: ticks(0, ymax, 5),
      series: auto ? [{ pts: courbe, c: css("--blue"), l: 2 }] : [], horiz: auto ? [{ y: auto.Umax / RAC2, c: css("--ink-2"), tir: [5, 4], l: 1 }] : [],
      vert: auto ? [{ x: auto.f1, c: css("--ink-2"), tir: [2, 4], l: 1 }, { x: auto.f2, c: css("--ink-2"), tir: [2, 4], l: 1 }] : [],
      points: L.map(p => ({ x: p[0], y: p[1], c: css("--orange"), r: 4.5 })) });
    lire.innerHTML = "C = " + nomC(E.C) + " · " + L.length + " point(s) noté(s)." + (auto ? "<br>Balayage : " + gras("f₀ = " + vg(auto.fm, 1) + " Hz") + ", U<sub>max</sub> = " + vg(auto.Umax, 2) + " V, largeur à U<sub>max</sub>/√2 : Δf = " + vg(auto.df, 1) + " Hz, soit " +
      gras("Q = f₀/Δf = " + vg(auto.Q, 1)) + " (théorie : Q = (1/r)·√(L/C)). Plus r est petit, plus le pic est étroit et haut." : "");
  }
  function maj2(E, D, BOB, ctrl) { ctx2 = { E, D, BOB, ctrl }; outilsOsc(E, ctrl); courbeResonance(E, D, BOB, ctrl); }

  /* ======================= TP3 : spheres ======================= */
  let o3 = "tab", d3 = null;
  const valides = (E, k) => E.rel[k].filter(p => !p.faux);
  function capa(E, k) {
    const g = ELEC.regOrigine(valides(E, k).map(p => [p.U, p.dV])); if (!g.n) return null;
    return { C: g.m * ELEC.CA / 1000, u: g.um * ELEC.CA / 1000, Cth: ELEC.capaTheo(ELEC.OBJETS[k]), n: g.n };
  }
  function tableauManuel(corps, E) {
    contenu(corps, "tab", '<p class="aide">Le tableau du manuel : répétez chaque tension trois fois (charger, mesurer, décharger), la moyenne et son incertitude se calculent seules.</p><div class="defile"></div><div class="lire"></div>');
    const L = valides(E, E.o), Us = Array.from(new Set([1, 2, 3, 4].concat(L.map(p => p.U)))).sort((a, b) => a - b);
    const lignes = Us.map(U => { const v = L.filter(p => p.U === U).map(p => p.dV), s = ELEC.stats(v), c = k => v[k] === undefined ? "—" : vg(v[k], 3);
      return ligneTab([vg(U, 1), c(0), c(1), c(2), s.n ? gras(vg(s.moy, 3)) : "—", s.n > 1 ? vg(s.u, 4) : "—", s.n]); });
    $(".defile", corps).innerHTML = '<table class="tableau">' + ligneTab(["U (kV)", "ΔV₁ (V)", "ΔV₂ (V)", "ΔV₃ (V)", "ΔV moyen (V)", "u (V)", "n"], 1) + lignes.join("") + "</table>";
    const a = capa(E, E.o);
    $(".lire", corps).innerHTML = a ? "C = C<sub>A</sub>·m = " + gras(vg(a.C * 1e12, 2) + (a.n > 1 ? " ± " + vg(2 * a.u * 1e12, 2) : "") + " pF") + " (k = 2) ; théorie " + vg(a.Cth * 1e12, 2) + " pF." +
      (a.n > 1 && Math.abs(a.C - a.Cth) > 2 * a.u ? " L'écart dépasse l'incertitude de la droite : il est <b>systématique</b> (capacités parasites), répéter les mesures ne le supprimera pas." : "") : "Aucune mesure valide pour cet objet.";
  }
  function champPot(corps, E) {
    contenu(corps, "champ", '<p class="aide">Champ et potentiel en fonction de la distance au centre, pour l\'objet et la tension choisis (théorie du manuel). Survolez une courbe pour lire les valeurs.</p><div class="graphe a"><canvas aria-label="Champ électrique"></canvas></div><div class="graphe b"><canvas aria-label="Potentiel"></canvas></div><div class="lire"></div><div class="lire sonde"></div>');
    const o = ELEC.OBJETS[E.o], rs = o.R1 ? [o.R1, o.R2] : [o.R], rmax = rs[rs.length - 1] * (o.R1 ? 1.5 : 3), N = 300;
    const rr = Array.from({ length: N + 1 }, (_, k) => rmax * k / N).concat(...rs.map(r => [r * 0.9999, r * 1.0001])).sort((a, b) => a - b);
    const vals = rr.map(r => [r, ELEC.champ(o, E.U, r)]), Emax = Math.max(...vals.map(v => v[1].E)) / 1000, Vmax = E.U * 1000;
    const trace = (sel, pts, ymax, yl, c) => tracer($(sel, corps), { hauteur: 170, x: [0, rmax * 100], y: [0, ymax * 1.12], xl: "r (cm)", yl, xt: ticks(0, rmax * 100, 6), yt: ticks(0, ymax * 1.12, 4),
      series: [{ pts, c, l: 2.5 }], vert: rs.map(r => ({ x: r * 100, c: css("--ink-2"), tir: [5, 4], l: 1 })) });
    const ga = trace(".graphe.a", vals.map(([r, v]) => [r * 100, v.E / 1000]), Emax, "E (kV/m)", css("--red"));
    const gb = trace(".graphe.b", vals.map(([r, v]) => [r * 100, v.V]), Vmax, "V (volts)", css("--blue"));
    const Q = ELEC.capaTheo(o) * E.U * 1000;
    $(".lire:not(.sonde)", corps).innerHTML = "Sous " + vg(E.U, 1) + " kV : charge Q = C U = " + gras(vg(Q * 1e9, 2) + " nC") + ", champ maximal " + gras(vg(Emax, 0) + " kV/m") + " à la surface" + (o.R1 ? " de la sphère intérieure" : "") + " (l'air claque vers 3000 kV/m).";
    [[".graphe.a", ga], [".graphe.b", gb]].forEach(([sel, g]) => { const cv = $(sel + " canvas", corps); cv.onpointermove = ev => { if (!g) return; const r = Math.max(0, Math.min(rmax, g.inverse(ev.clientX - cv.getBoundingClientRect().left, 0)[0] / 100)), v = ELEC.champ(o, E.U, r);
      $(".sonde", corps).innerHTML = "À r = " + vg(r * 100, 2) + " cm : E = " + vg(v.E / 1000, 1) + " kV/m, V = " + vg(v.V, 0) + " V"; }; });
  }
  function capaRayon(corps, E) {
    contenu(corps, "cr", '<p class="aide">Vos capacités mesurées en fonction du rayon des sphères. La pente de la droite redonne ε₀, l\'ordonnée à l\'origine estime les capacités parasites.</p><div class="graphe"><canvas aria-label="Capacité en fonction du rayon"></canvas></div><div class="lire"></div>');
    const pts = ["s2", "s4", "s12"].map(k => { const a = capa(E, k); return a && [ELEC.OBJETS[k].R * 100, a.C * 1e12]; }).filter(Boolean), d = ELEC.regAffine(pts);
    const theo = R => 4 * Math.PI * ELEC.EPS0 * R / 100 * 1e12, ymax = Math.max(theo(7), ...pts.map(p => p[1])) * 1.1;
    tracer($(".graphe", corps), { hauteur: 230, x: [0, 7], y: [0, ymax], xl: "R (cm)", yl: "C (pF)", xt: ticks(0, 7, 7), yt: ticks(0, ymax, 5),
      series: [{ pts: [[0, 0], [7, theo(7)]], c: css("--ink-2"), tir: [5, 4], l: 1.5 }].concat(d ? [{ pts: [[0, d.b], [7, d.a * 7 + d.b]], c: css("--blue"), l: 2 }] : []),
      points: pts.map(p => ({ x: p[0], y: p[1], c: css("--green"), r: 5.5 })), textes: [{ t: "théorie 4πε₀R", x: 6.9, y: theo(6.9), align: "right", dy: 14 }] });
    $(".lire", corps).innerHTML = d ? "Droite C = a·R + b : " + gras("ε₀ = a/4π = " + vg(d.a * 1e-10 / (4 * Math.PI) * 1e12, 2) + " × 10⁻¹² F/m") + " (manuel : 8,86), capacité parasite " + gras("b = " + vg(d.b, 2) + " pF") + "."
      : "Mesurez au moins deux sphères de rayons différents (" + pts.length + " pour l'instant).";
  }
  function csv3(E) {
    return csv(Object.keys(E.rel).filter(k => E.rel[k].length).map(k => [ELEC.OBJETS[k].nom.replace(/è/g, "e").replace(/é/g, "e"), ["U (kV)", "Delta V (V)", "valide"], E.rel[k].map(p => [p.U, p.dV, p.faux ? "non" : "oui"])]));
  }
  function maj3(E) {
    d3 = E;
    const corps = panneau($("#j3-avance"), "🔬 Aller plus loin avec vos mesures", [["tab", "Tableau du manuel"], ["champ", "Champ et potentiel"], ["cr", "C en fonction de R"]], o3, v => { o3 = v; maj3(d3); });
    ({ tab: tableauManuel, champ: champPot, cr: capaRayon })[o3](corps, E);
    let b = $("#j3-avance .export");
    if (!b) { b = el("button", { class: "btn sec petit export", texte: "⬇ Mes mesures (CSV)", onclick: () => telecharger("TP3_spheres_simulation.csv", csv3(d3)) }); $("#j3-avance").append(b); }
    b.disabled = !Object.values(E.rel).some(l => l.length);
  }

  return { maj1, maj2, maj3, csv1, csv2, csv3 };
})();
