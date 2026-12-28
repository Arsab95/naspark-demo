/* NASPARK — intro immersive (accueil), pilotée par le défilement ou le glissement.
   Le visiteur « conduit » le nettoyage : chaque cran de défilement fait avancer la vidéo
   (autolaveuse, jet, traçage des lignes), et le pointeur ou le doigt projette de l'eau
   qui laisse une trace mouillée et brillante sur le sol.
     0 → 82 %   vidéo HF-01 image par image (fondu entre images voisines, inertie)
     82 → 100 % l'intro monte et l'image de base (hero) arrive par le bas, au rythme du défilement ;
                le logo rejoint la barre. L'image de base reste ensuite fixe pendant un écran.
   Images : assets/higgsfield/hf-01-intro/ (16:9) et hf-01-intro-9x16/ (mobile), produites par outils/video-intro.sh.
   prefers-reduced-motion : aucune animation, le hero s'affiche directement. */
(() => {
  const VIDEO = {
    dossier: 'assets/higgsfield/hf-01-intro/',
    dossierPortrait: 'assets/higgsfield/hf-01-intro-9x16/',
    images: 96,
    nom: n => `frame_${String(n).padStart(4, '0')}.webp`,
    fin: 0.82,
  };
  const SON = 'assets/higgsfield/hf-16-ambiance.mp3';
  const CLE_SESSION = 'naspark-intro-vue';

  const scene = document.getElementById('intro');
  if (!scene) return;
  const cv = scene.querySelector('.scene__canvas');
  const ctx = cv.getContext('2d', { alpha: false });
  const logo = scene.querySelector('.scene__logo');
  const passer = scene.querySelector('.scene__passer');
  const btnSon = scene.querySelector('.scene__son');
  const barre = scene.querySelector('.proprete');
  const indice = scene.querySelector('.scene__indice');
  const jet = scene.querySelector('.scene__jet');
  const nav = document.getElementById('nav');
  const hero = document.getElementById('hero');
  const navLogo = document.querySelector('[data-logo-nav]');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finPointeur = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let vue = false;
  try { vue = sessionStorage.getItem(CLE_SESSION) === '1'; } catch (e) {}

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const lisse = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  let W = 0, H = 0, DPR = 1, portrait = false, images = [], charge = 0;
  let p = 0, pCible = 0, raf = 0, actif = false, fini = false, dernier = performance.now(), audio = null;
  // pointeur (coordonnées écran) + version lissée pour la caméra
  const ptr = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, px: -1, py: -1, vitesse: 0, dedans: false };
  const gouttes = [];
  const trace = document.createElement('canvas'); const tctx = trace.getContext('2d');
  const vignette = document.createElement('canvas'); let traceT = -1e9; // dernière projection d'eau (ms)

  function dimensionner() {
    DPR = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    trace.width = Math.round(W / 2); trace.height = Math.round(H / 2);
    // vignette calculée une fois par taille d'écran
    vignette.width = cv.width; vignette.height = cv.height;
    const vc = vignette.getContext('2d'), v = vc.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * .3, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * .75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
    vc.fillStyle = v; vc.fillRect(0, 0, cv.width, cv.height);
    const p2 = H > W * 1.05;
    if (p2 !== portrait || !images.length) { portrait = p2; chargerImages(); }
  }

  const chargement = document.createElement('div');
  chargement.className = 'scene__chargement'; chargement.setAttribute('aria-hidden', 'true');
  chargement.innerHTML = '<svg viewBox="0 0 48 48"><circle class="fond" cx="24" cy="24" r="20"/><circle class="plein" cx="24" cy="24" r="20"/></svg>';
  scene.querySelector('.scene__ui')?.append(chargement);

  /* -------- chargement progressif : l'affiche d'abord, puis toutes les images dans l'ordre -------- */
  function chargerImages() {
    const dossier = portrait ? VIDEO.dossierPortrait : VIDEO.dossier;
    const lot = Array.from({ length: VIDEO.images }, () => null);
    images = lot; charge = 0;
    const affiche = new Image(); affiche.src = dossier + 'poster.jpg';
    affiche.onload = () => { if (images === lot && !lot[0]) { lot[0] = affiche; dessiner(); } };
    let i = 0, finis = 0, dernierAnneau = 0;
    // anneau de chargement honnête : il se remplit au rythme réel des images reçues (écrit au plus 10 fois par seconde)
    const anneau = () => {
      const now = performance.now(), frac = finis / VIDEO.images;
      if (now - dernierAnneau < 100 && frac < 1) return;
      dernierAnneau = now;
      if (chargement) { chargement.style.setProperty('--ld', Math.round(126 * (1 - frac))); if (frac >= 1) chargement.classList.add('is-fait'); }
      // aucune image n'a pu venir : l'intro s'efface et la page reste complète avec son héros fixe
      if (frac >= 1 && !charge && !lot[0] && !fini) terminer(true);
    };
    const suivant = () => {
      if (images !== lot || i >= VIDEO.images) return;
      const k = i++, im = new Image(); im.decoding = 'async'; im.src = dossier + VIDEO.nom(k + 1);
      (im.decode ? im.decode() : new Promise(r => { im.onload = r; })).then(() => { lot[k] = im; charge++; if (!actif) dessiner(); }).catch(() => {}).finally(() => { if (images === lot) { finis++; anneau(); } suivant(); });
    };
    for (let n = 0; n < 6; n++) suivant(); // 6 téléchargements en parallèle
  }
  const proche = i => { for (let d = 0; d < images.length; d++) { if (images[i - d]) return images[i - d]; if (images[i + d]) return images[i + d]; } return null; };

  /* -------- rendu -------- */
  function couvrir(im, alpha, zoom, dx, dy) {
    if (!im) return;
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const s = Math.max(cv.width / iw, cv.height / ih) * zoom;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, (cv.width - iw * s) / 2 + dx, (cv.height - ih * s) / 2 + dy, iw * s, ih * s);
  }
  function dessiner() {
    const pv = clamp(p / VIDEO.fin), f = pv * (VIDEO.images - 1), i = Math.floor(f), t = f - i;
    // caméra : légère descente (zoom) + parallaxe vers le pointeur
    const zoom = lerp(1.1, 1.02, lisse(pv)) + 0.04 * lisse(seg(p, VIDEO.fin, 1));
    const dx = (ptr.sx - 0.5) * -22 * DPR, dy = (ptr.sy - 0.5) * -16 * DPR;
    ctx.globalAlpha = 1; ctx.fillStyle = '#121416'; ctx.fillRect(0, 0, cv.width, cv.height);
    couvrir(proche(i), 1, zoom, dx, dy);
    if (t > 0.02 && images[i + 1]) couvrir(images[i + 1], t, zoom, dx, dy);
    // trace mouillée laissée par le visiteur (reflet clair)
    const mouille = performance.now() - traceT < 4500;
    if (mouille) {
      ctx.globalAlpha = 0.55; ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(trace, 0, 0, cv.width, cv.height);
      ctx.globalCompositeOperation = 'source-over';
    }
    // gouttes
    ctx.globalAlpha = 1;
    for (const g of gouttes) {
      ctx.globalAlpha = clamp(g.vie) * 0.85;
      ctx.fillStyle = g.c;
      ctx.beginPath(); ctx.arc(g.x * DPR, g.y * DPR, g.r * DPR, 0, Math.PI * 2); ctx.fill();
    }
    // lumière du jet sous le pointeur
    if (ptr.dedans && p < VIDEO.fin) {
      const gx = ptr.sx * cv.width, gy = ptr.sy * cv.height, R = 160 * DPR;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
      g.addColorStop(0, 'rgba(210,240,255,.16)'); g.addColorStop(1, 'rgba(210,240,255,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(gx - R, gy - R, R * 2, R * 2);
    }
    // vignette + assombrissement final
    ctx.globalAlpha = 1;
    ctx.drawImage(vignette, 0, 0);
    const fonce = 0.25 * lisse(seg(p, 0.82, 1));
    if (fonce > 0) { ctx.fillStyle = `rgba(12,13,15,${fonce})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  }

  /* -------- eau projetée par le visiteur -------- */
  function projeter(x, y, force) {
    const n = Math.min(6, 1 + Math.round(force * 4));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 140 * (0.4 + force);
      gouttes.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.8 + Math.random() * 2.2, vie: 0.5 + Math.random() * 0.5, c: Math.random() < .7 ? '#dff4ff' : '#9fd8f0' });
    }
    if (gouttes.length > 260) gouttes.splice(0, gouttes.length - 260);
    // trace : ligne douce entre la position précédente et la nouvelle
    tctx.globalCompositeOperation = 'source-over';
    tctx.strokeStyle = 'rgba(190,225,240,.20)'; tctx.lineCap = 'round'; tctx.lineWidth = 34;
    if (ptr.px >= 0) { tctx.beginPath(); tctx.moveTo(ptr.px / 2, ptr.py / 2); tctx.lineTo(x / 2, y / 2); tctx.stroke(); }
    ptr.px = x; ptr.py = y; traceT = performance.now();
  }
  function majEau(dt) {
    for (let k = gouttes.length - 1; k >= 0; k--) {
      const g = gouttes[k];
      g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= 1 - 3.2 * dt; g.vy *= 1 - 3.2 * dt; g.vie -= dt * 1.4;
      if (g.vie <= 0) gouttes.splice(k, 1);
    }
    // la trace sèche lentement
    if (performance.now() - traceT > 4500) return;
    tctx.globalCompositeOperation = 'destination-out';
    tctx.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 0.9)})`; tctx.fillRect(0, 0, trace.width, trace.height);
  }

  /* -------- interface : progression, logo, navigation, balayage -------- */
  function interface_() {
    const pv = clamp(p / VIDEO.fin);
    barre.querySelector('i').style.setProperty('--p', pv);
    indice.style.opacity = 1 - seg(p, 0, 0.05);
    barre.style.opacity = 1 - seg(p, 0.82, 0.88);
    passer.style.visibility = p > 0.86 ? 'hidden' : '';
    const w = seg(p, VIDEO.fin, 1);
    scene.style.setProperty('--wipe', ((1 - w) * 100) + '%');
    scene.style.setProperty('--raclette-o', w > 0 && w < 1 ? 1 : 0);
    hero.classList.toggle('is-visible', w > 0.45);
    const k = lisse(seg(p, .82, .95));
    const lw = logo.offsetWidth, lh = logo.offsetHeight;
    const x0 = W < 700 ? 18 : W / 2 - lw / 2, y0 = W < 700 ? 18 : 22;
    const cible = navLogo.getBoundingClientRect(), sc = lerp(1, cible.height / lh, k);
    logo.style.transform = `translate3d(${lerp(x0, cible.left, k)}px, ${lerp(y0, cible.top, k)}px, 0) scale(${sc})`;
    logo.style.opacity = p >= 0.95 ? 0 : 1;
    const enIntro = p < 0.95;
    nav.classList.toggle('is-intro', enIntro);
    document.documentElement.classList.toggle('en-intro', enIntro);
    navLogo.style.opacity = enIntro ? 0 : 1;
    if (jet) jet.style.opacity = ptr.dedans && p < VIDEO.fin ? 1 : 0;
  }

  /* -------- boucle 60 i/s (seulement quand l'intro est à l'écran) -------- */
  function lireDefilement() {
    // course : vidéo, puis un écran pour glisser vers l'image de base, puis un écran où elle reste fixe
    const r = scene.getBoundingClientRect(), ecran = scene.querySelector('.scene__collant').offsetHeight;
    const video = scene.offsetHeight - ecran * 3, y = -r.top;
    if (video <= 0) { pCible = 1; return; }
    pCible = y < video ? clamp(y / video) * VIDEO.fin : VIDEO.fin + (1 - VIDEO.fin) * clamp((y - video) / ecran);
  }
  function boucle(t) {
    const dt = Math.min(0.05, (t - dernier) / 1000); dernier = t;
    lireDefilement();
    const avant = p;
    p += (pCible - p) * Math.min(1, dt * 7); // inertie : la machine « glisse » au rythme du doigt
    if (Math.abs(pCible - p) < 0.0003) p = pCible;
    // pendant le défilement, le jet travaille tout seul sous le pointeur
    const dp = Math.abs(p - avant);
    if (dp > 0.0004 && p < VIDEO.fin) projeter(ptr.x * W + (Math.random() - .5) * 20, ptr.y * H + (Math.random() - .5) * 20, clamp(dp * 120));
    ptr.sx += (ptr.x - ptr.sx) * Math.min(1, dt * 4); ptr.sy += (ptr.y - ptr.sy) * Math.min(1, dt * 4);
    majEau(dt);
    if (dp > 0 || gouttes.length || Math.abs(ptr.x - ptr.sx) + Math.abs(ptr.y - ptr.sy) > 0.0005 || performance.now() - traceT < 4500) { dessiner(); interface_(); }
    if (jet) jet.style.transform = `translate3d(${ptr.x * W}px, ${ptr.y * H}px, 0)`;
    if (p >= 0.995 && !vue) { vue = true; try { sessionStorage.setItem(CLE_SESSION, '1'); } catch (e) {} }
    if (audio && !audio.paused) audio.volume = clamp(dp * 60, 0.15, 0.9);
    raf = actif ? requestAnimationFrame(boucle) : 0;
  }
  function lancer() { if (!raf && !fini) { dernier = performance.now(); raf = requestAnimationFrame(boucle); } }

  // l intro terminée se replie à la hauteur d un écran ; on compense le défilement pour que rien ne saute
  function replier() {
    if (fini) return;
    vue = true; try { sessionStorage.setItem(CLE_SESSION, '1'); } catch (e) {}
    const avant = scene.offsetHeight, y = scrollY, html = document.documentElement, sb = html.style.scrollBehavior;
    terminer(false);
    html.style.scrollBehavior = 'auto';
    scrollTo(0, Math.max(0, y - (avant - scene.offsetHeight)));
    html.style.scrollBehavior = sb;
  }
  function terminer(fondu) {
    fini = true; cancelAnimationFrame(raf); raf = 0;
    scene.classList.add('is-fini'); if (fondu) scene.classList.add('is-fondu');
    nav.classList.remove('is-intro'); navLogo.style.opacity = ''; document.documentElement.classList.remove('en-intro');
    logo.style.opacity = 0; if (jet) jet.remove();
  }

  /* -------- démarrage -------- */
  document.documentElement.classList.remove('intro-active');
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { if (e.matches && !fini) terminer(true); });
  const telephoneCouche = matchMedia('(orientation: landscape) and (pointer: coarse) and (max-height: 560px)').matches;
  if (reduit || vue || telephoneCouche) { terminer(true); return; } // l intro ne joue qu'une fois par visite : ni au rafraîchissement, ni en remontant
  dimensionner();
  nav.classList.add('is-intro');
  logo.style.left = '0'; logo.style.top = '0';
  ptr.x = 0.5; ptr.y = portrait ? 0.55 : 0.6; ptr.sx = ptr.x; ptr.sy = ptr.y;
  interface_(); dessiner();
  // HF-16 (ambiance sonore) : passer SON_PRET à true quand le fichier existe, pour afficher le bouton son
  const SON_PRET = false;
  if (SON_PRET) btnSon.hidden = false;

  new IntersectionObserver(([e]) => {
    actif = e.isIntersecting;
    if (actif) lancer();
    else if (e.boundingClientRect.top < 0) { p = pCible = 1; interface_(); replier(); } // intro dépassée : elle se replie pour ne pas rejouer en remontant
  }).observe(scene);

  const bouger = (x, y, toucher) => {
    const ax = ptr.x * W, ay = ptr.y * H;
    ptr.x = clamp(x / W); ptr.y = clamp(y / H); ptr.dedans = true;
    const d = Math.hypot(x - ax, y - ay);
    if (p < VIDEO.fin && d > 2) projeter(x, y, clamp(d / (toucher ? 40 : 60)));
  };
  const collant = scene.querySelector('.scene__collant');
  if (finPointeur) {
    collant.addEventListener('pointermove', e => bouger(e.clientX, e.clientY, false), { passive: true });
    collant.addEventListener('pointerleave', () => { ptr.dedans = false; ptr.px = -1; });
    collant.classList.add('a-jet');
  } else {
    collant.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) bouger(t.clientX, t.clientY, true); }, { passive: true });
    collant.addEventListener('touchend', () => { ptr.dedans = false; ptr.px = -1; }, { passive: true });
  }

  passer.addEventListener('click', () => {
    try { sessionStorage.setItem(CLE_SESSION, '1'); } catch (e) {}
    vue = true; terminer(true); scrollTo({ top: 0 });
    const h = document.getElementById('hero-titre'); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true });
  });
  btnSon.addEventListener('click', () => {
    if (!audio) { audio = new Audio(SON); audio.loop = true; }
    const on = audio.paused;
    if (on) audio.play().catch(() => {}); else audio.pause();
    btnSon.setAttribute('aria-pressed', String(on));
  });
  let lw0 = innerWidth, lh0 = innerHeight;
  addEventListener('resize', () => {
    if (Math.abs(innerWidth - lw0) < 2 && Math.abs(innerHeight - lh0) < 150) return; // barre d'adresse mobile
    lw0 = innerWidth; lh0 = innerHeight;
    clearTimeout(dimensionner.t); dimensionner.t = setTimeout(() => { dimensionner(); dessiner(); }, 150);
  });
})();
