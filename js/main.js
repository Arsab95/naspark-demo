/* NASPARK — comportements partagés de toutes les pages */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = (k, d) => (window.NASPARK && window.NASPARK.t) ? window.NASPARK.t(k, d) : d;
  const racine = (window.NASPARK && window.NASPARK.racine) || '';

  /* ---------- Année du copyright ---------- */
  $$('[data-annee]').forEach(el => (el.textContent = new Date().getFullYear()));

  /* ---------- Navigation ---------- */
  const nav = $('#nav');
  const burger = $('.nav__burger');
  // en-tête : opaque dès qu'on quitte le haut, compact quand on descend, de nouveau plein quand on remonte
  let yPrec = scrollY, navTic = false;
  const majNav = () => {
    navTic = false; if (!nav) return;
    const y = scrollY, accueil = document.body.classList.contains('page-accueil');
    nav.classList.toggle('is-solide', y > 24 || !accueil && y > 4);
    if (Math.abs(y - yPrec) > 6) { nav.classList.toggle('is-compact', y > 120 && y > yPrec); yPrec = y; }
    if (y < 120) nav.classList.remove('is-compact');
  };
  addEventListener('scroll', () => { if (!navTic) { navTic = true; requestAnimationFrame(majNav); } }, { passive: true }); majNav();
  const fermerMenu = () => { nav.classList.remove('is-ouvert'); burger?.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
  burger?.addEventListener('click', () => {
    const o = !nav.classList.contains('is-ouvert');
    nav.classList.toggle('is-ouvert', o); burger.setAttribute('aria-expanded', String(o));
    // sur téléphone le menu couvre l'écran : la page derrière ne défile pas ; sur ordinateur c'est un panneau déroulant
    document.body.style.overflow = o && innerWidth <= 1080 ? 'hidden' : '';
  });
  document.addEventListener('click', e => { if (nav?.classList.contains('is-ouvert') && !nav.contains(e.target)) fermerMenu(); });
  $$('.nav__menu > li > button[aria-controls]').forEach(b => {
    const d = document.getElementById(b.getAttribute('aria-controls'));
    const basculer = (o) => { b.setAttribute('aria-expanded', String(o)); d.classList.toggle('is-ouvert', o); };
    b.addEventListener('click', () => basculer(b.getAttribute('aria-expanded') !== 'true'));
    const li = b.parentElement;
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    $$('.deroulant.is-ouvert').forEach(d => { d.classList.remove('is-ouvert'); $(`[aria-controls="${d.id}"]`)?.setAttribute('aria-expanded', 'false'); });
    if (nav?.classList.contains('is-ouvert')) { fermerMenu(); burger.focus(); }
  });
  $$('.nav__menu a').forEach(a => a.addEventListener('click', fermerMenu));

  /* ---------- Apparitions + compteurs ---------- */
  const compter = (el) => {
    const cible = parseInt(el.dataset.compteur, 10);
    if (!Number.isFinite(cible)) return; // placeholder « à compléter » conservé
    const depart = parseInt(el.dataset.depart || '0', 10);
    const fmt = 'brut' in el.dataset ? { format: n => String(n) } : new Intl.NumberFormat(document.documentElement.lang);
    if (reduit) { el.textContent = fmt.format(cible); return; }
    const t0 = performance.now(), d = 1800;
    el.style.fontVariantNumeric = 'tabular-nums';
    const pas = (t) => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt.format(Math.round(depart + (cible - depart) * e)); if (k < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  };
  const obsVu = new IntersectionObserver((ents) => ents.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-vu');
    $$('[data-compteur]', e.target).forEach(compter);
    obsVu.unobserve(e.target);
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  // cascade : les éléments frères apparaissent l'un après l'autre
  $$('.rv').forEach(el => {
    const freres = [...el.parentElement.children].filter(c => c.classList.contains('rv'));
    if (freres.length > 1 && !/rv-d\d/.test(el.className)) el.style.transitionDelay = Math.min(freres.indexOf(el), 6) * 70 + 'ms';
    obsVu.observe(el);
  });
  // chaque section : son titre se dévoile, un filet lumineux la parcourt, et tout bloc sans animation en reçoit une
  $$('main > section:not(.scene), .pied').forEach(sec => {
    sec.classList.add('sec-anim'); obsVu.observe(sec);
    if (!sec.matches('.pied')) $$('.wrap > *', sec).forEach(el => { if (!el.classList.contains('rv') && !el.querySelector('.rv') && !el.closest('.rv')) el.classList.add('rv'), obsVu.observe(el); });
  });
  // titres de section : le trait jaune du surtitre se dessine
  $$('.surtitre').forEach(el => obsVu.observe(el));

  /* ---------- Étapes : la ligne se dessine au rythme du défilement, chaque étape s'allume quand elle est atteinte ---------- */
  const epingleMQ = matchMedia('(min-width: 861px) and (min-height: 640px)');
  $$('[data-trace]').forEach(bloc => {
    const etapes = $$('.etape', bloc);
    let dernier = -1, tic = false;
    const maj = () => {
      tic = false;
      const r = bloc.getBoundingClientRect(), repere = innerHeight * 0.62;
      // ordinateur : la section reste fixée à l'écran, le défilement fait avancer les étapes une à une
      const sec = bloc.closest('[data-epingle]'), epingle = sec && epingleMQ.matches;
      let v, pEp = 0;
      if (epingle) {
        const rs = sec.getBoundingClientRect(), course = Math.max(1, rs.height - innerHeight);
        pEp = Math.max(0, Math.min(1, -rs.top / course));
        v = reduit ? 1 : Math.min(1, pEp * 1.08);
      } else v = reduit ? 1 : Math.max(0, Math.min(1, (repere - r.top) / r.height));
      if (Math.abs(v - dernier) < 0.002 && bloc._actif !== undefined) return; // on n'écrit dans la page que si ça change
      dernier = v; bloc.style.setProperty('--trace', v.toFixed(3));
      let actif = 0;
      if (epingle) {
        actif = Math.min(etapes.length - 1, Math.floor(pEp * etapes.length * 0.999));
        etapes.forEach((e, k) => e.classList.toggle('is-atteint', reduit || k <= actif));
      } else etapes.forEach((e, k) => { const ok = reduit || e.offsetTop <= v * r.height + 4; e.classList.toggle('is-atteint', ok); if (e.getBoundingClientRect().top < innerHeight * 0.5) actif = k; });
      if (actif !== bloc._actif) {
        bloc._actif = actif;
        const duo = bloc.closest('.etapes-duo');
        $$('.etapes-scene [data-etape-visuel]', duo).forEach((f, k) => f.classList.toggle('is-actif', k === actif));
        etapes.forEach((e, k) => e.classList.toggle('is-courant', k === actif));
      }
    };
    addEventListener('scroll', () => { if (!tic) { tic = true; requestAnimationFrame(maj); } }, { passive: true });
    addEventListener('resize', maj, { passive: true }); epingleMQ.addEventListener?.('change', maj); maj();
  });


  /* ---------- Pied de page : un seul volet ouvert à la fois ; sur téléphone les trois titres tiennent sur une ligne ---------- */
  const voletsPied = $$('.pied__volet');
  const grillePied = $('.pied__grille');
  const majPied = () => {
    const ouvert = voletsPied.find(d => d.open);
    const h = ouvert && innerWidth <= 560 ? ouvert.querySelector('ul').scrollHeight + 12 : 0;
    grillePied?.style.setProperty('--pied-liste', h + 'px');
  };
  voletsPied.forEach(d => d.addEventListener('toggle', () => {
    if (d.open) voletsPied.forEach(o => { if (o !== d) o.open = false; });
    majPied();
  }));
  addEventListener('resize', majPied, { passive: true });

  /* ---------- Sections à l'écran : leurs boucles discrètes tournent, les autres sont en pause ---------- */
  const obsVue = new IntersectionObserver(ents => ents.forEach(e => e.target.classList.toggle('en-vue', e.isIntersecting)), { threshold: 0 });
  $$('.sec-anim').forEach(s => obsVue.observe(s));
  // la cascade d'apparition terminée, on retire les délais pour que les survols répondent tout de suite
  $$('.rv').forEach(el => el.addEventListener('transitionend', () => { if (el.classList.contains('is-vu')) el.style.transitionDelay = '0s'; }, { once: true }));

  /* ---------- Catalogue de la galerie : défilement latéral, flèches et barre de progression ---------- */
  $$('[data-catalogue]').forEach(cat => {
    const piste = $('.catalogue__piste', cat), barre = $('[data-catalogue-barre]', cat);
    const prec = $('[data-catalogue-prec]', cat), suiv = $('[data-catalogue-suiv]', cat);
    const pas = () => { const f = $$('figure', piste).find(x => !x.hidden); return f ? (f.getBoundingClientRect().width + 16) * Math.max(1, Math.floor(piste.clientWidth / (f.getBoundingClientRect().width + 16))) : piste.clientWidth; };
    let tic = false;
    const maj = () => {
      tic = false;
      const max = piste.scrollWidth - piste.clientWidth, v = max > 0 ? piste.scrollLeft / max : 1;
      const part = Math.min(1, piste.clientWidth / Math.max(1, piste.scrollWidth));
      barre.style.width = (part * 100).toFixed(1) + '%';
      barre.style.transform = `translateX(${(v * (1 / part - 1) * 100).toFixed(1)}%)`;
      prec.disabled = piste.scrollLeft < 4; suiv.disabled = piste.scrollLeft > max - 4;
    };
    piste.addEventListener('scroll', () => { if (!tic) { tic = true; requestAnimationFrame(maj); } }, { passive: true });
    addEventListener('resize', maj, { passive: true });
    prec.addEventListener('click', () => piste.scrollBy({ left: -pas(), behavior: reduit ? 'auto' : 'smooth' }));
    suiv.addEventListener('click', () => piste.scrollBy({ left: pas(), behavior: reduit ? 'auto' : 'smooth' }));
    piste.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); suiv.click(); } if (e.key === 'ArrowLeft') { e.preventDefault(); prec.click(); } });
    // un filtre change le nombre de photos : on revient au début
    $$('[data-filtre]').forEach(b => b.addEventListener('click', () => requestAnimationFrame(() => { piste.scrollLeft = 0; maj(); })));
    maj();
  });

  /* ---------- Vitrine : le grand mot occupe toute la largeur, sans jamais être coupé ---------- */
  $$('[data-ajuster]').forEach(mot => {
    const boite = mot.closest('.vitrine__mot'), scene = mot.closest('.vitrine__scene');
    let dernier = '';
    const ajuster = () => {
      const largeur = scene.clientWidth * (innerWidth <= 860 ? 0.94 : 0.9);
      boite.style.setProperty('--taille-mot', '100px');
      const w = mot.getBoundingClientRect().width;
      if (!w) return;
      const v = Math.min(innerWidth <= 860 ? 400 : 380, 100 * largeur / w).toFixed(1) + 'px';
      boite.style.setProperty('--taille-mot', v); dernier = mot.textContent;
    };
    ajuster();
    if (document.fonts) document.fonts.ready.then(ajuster);
    addEventListener('resize', ajuster, { passive: true });
    new MutationObserver(() => { if (mot.textContent !== dernier) ajuster(); }).observe(mot, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- Vitrine de la machine : entrée une seule fois en descendant, puis la machine suit la souris ou le doigt ---------- */
  const vit = $('[data-vitrine]');
  if (vit) {
    if (reduit) vit.classList.add('is-entree');
    else {
      const obsEntree = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { vit.classList.add('is-entree'); obsEntree.disconnect(); }
      }, { threshold: 0.2 });
      // déjà dépassée (retour en arrière, ancre) : on l'affiche directement, sans rejouer d'entrée
      if (vit.getBoundingClientRect().bottom < 0) vit.classList.add('is-entree'); else obsEntree.observe(vit);
      const scene = $('.vitrine__scene', vit);
      let cible = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, rq = 0, saisi = null, dernier = 0;
      const tick = (t) => {
        const dt = Math.min(50, t - (dernier || t)); dernier = t;
        const k = 1 - Math.pow(1 - 0.12, dt / 16.667); // même douceur à 60 et à 120 Hz
        cur.x += (cible.x - cur.x) * k; cur.y += (cible.y - cur.y) * k;
        if (!saisi && !scene.matches(':hover')) { cible.x *= 0.94; cible.y *= 0.94; }
        vit.style.setProperty('--tx', cur.x.toFixed(4));
        vit.style.setProperty('--ty', cur.y.toFixed(4));
        if (saisi || Math.abs(cible.x - cur.x) + Math.abs(cible.y - cur.y) + Math.abs(cible.x) > 0.002) rq = requestAnimationFrame(tick);
        else { rq = 0; dernier = 0; }
      };
      const go = () => { if (!rq) rq = requestAnimationFrame(tick); };
      scene.addEventListener('pointermove', e => {
        const r = scene.getBoundingClientRect();
        if (saisi) cible.x = Math.max(-1, Math.min(1, saisi.x0 + (e.clientX - saisi.x) / (r.width * 0.35)));
        else if (e.pointerType === 'mouse') { cible.x = ((e.clientX - r.left) / r.width - 0.5) * 1.2; cible.y = ((e.clientY - r.top) / r.height - 0.5) * 1.2; }
        go();
      });
      scene.addEventListener('pointerdown', e => { saisi = { x: e.clientX, x0: cible.x }; scene.classList.add('is-saisi'); go(); });
      const lacher = () => { saisi = null; scene.classList.remove('is-saisi'); go(); };
      scene.addEventListener('pointerup', lacher); scene.addEventListener('pointercancel', lacher);
      scene.addEventListener('pointerleave', () => { if (!saisi) { cible.x = cible.y = 0; go(); } });
    }
  }

  /* ---------- Projets récents : exposition (titres cliquables, défilement automatique en pause hors écran) ---------- */
  const expo = $('.expo');
  if (expo) {
    const images = $$('[data-expo-image]', expo), titres = $$('button[data-expo]', expo), compte = $('[data-expo-compte]', expo);
    const DUREE = 6000;
    let i = 0, minuterie = 0, visible = false, survol = false;
    expo.style.setProperty('--duree', DUREE + 'ms');
    const pause = () => expo.classList.toggle('is-pause', !visible || survol);
    const planifier = () => {
      clearTimeout(minuterie);
      if (!reduit && visible && !survol) minuterie = setTimeout(() => montrer((i + 1) % images.length), DUREE);
    };
    const montrer = (n) => {
      if (n === i) return;
      images.forEach((im, k) => { im.classList.toggle('is-sortie', k === i); im.classList.toggle('is-actif', k === n); });
      titres.forEach((b, k) => { b.classList.toggle('is-actif', k === n); b.setAttribute('aria-pressed', String(k === n)); });
      const barre = $('.expo__barre', titres[n]); // relancer la barre de progression
      if (barre) { barre.style.animation = 'none'; void barre.offsetWidth; barre.style.animation = ''; }
      i = n; if (compte) compte.textContent = String(n + 1).padStart(2, '0');
      planifier();
    };
    titres.forEach((b, k) => b.addEventListener('click', () => montrer(k)));
    expo.addEventListener('mouseenter', () => { survol = true; pause(); clearTimeout(minuterie); });
    expo.addEventListener('mouseleave', () => { survol = false; pause(); planifier(); });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; pause(); planifier(); }, { threshold: 0.3 }).observe(expo);
  }

  /* ---------- Parallaxe légère des bannières ---------- */
  const fonds = $$('.banniere img.fond');
  if (!reduit && fonds.length) {
    let tic = false;
    const maj = () => { tic = false; fonds.forEach(im => { const y = Math.min(scrollY, innerHeight); im.style.transform = `translate3d(0, ${y * 0.25}px, 0) scale(1.06)`; }); };
    addEventListener('scroll', () => { if (!tic) { tic = true; requestAnimationFrame(maj); } }, { passive: true }); maj();
  }

  /* largeur des cartes pour l'effet raclette */
  const majCartes = () => $$('.carte-svc').forEach(c => c.style.setProperty('--l', c.offsetWidth + 'px'));
  majCartes(); addEventListener('resize', majCartes);

  /* ---------- Carrousel (défilement natif) ---------- */
  $$('[data-carrousel]').forEach(c => {
    const piste = $('.carrousel__piste', c), prec = $('[data-prec]', c), suiv = $('[data-suiv]', c);
    const items = $$('.carrousel__item', piste);
    const courant = () => { const x = piste.scrollLeft; let i = 0; items.forEach((it, k) => { if (it.offsetLeft - piste.offsetLeft <= x + 10) i = k; }); return i; };
    const aller = (i) => items[Math.max(0, Math.min(items.length - 1, i))].scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'nearest', inline: 'start' });
    const maj = () => { prec.disabled = piste.scrollLeft < 8; suiv.disabled = piste.scrollLeft + piste.clientWidth >= piste.scrollWidth - 8; };
    prec.addEventListener('click', () => aller(courant() - 1));
    suiv.addEventListener('click', () => aller(courant() + 1));
    piste.addEventListener('scroll', maj, { passive: true }); maj();
    piste.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); aller(courant() + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); aller(courant() - 1); } });
  });

  /* ---------- Avant / après ---------- */
  $$('[data-avap]').forEach(b => {
    const r = $('input', b);
    const maj = () => b.style.setProperty('--pos', r.value + '%');
    r.addEventListener('input', maj); maj();
    // glisser au doigt n'importe où sur l'image
    let actif = false;
    const pos = (e) => { const rc = b.getBoundingClientRect(); r.value = Math.round(Math.max(0, Math.min(1, (e.clientX - rc.left) / rc.width)) * 100); maj(); };
    b.addEventListener('pointerdown', e => { actif = true; pos(e); });
    addEventListener('pointermove', e => actif && pos(e));
    addEventListener('pointerup', () => (actif = false));
  });

  /* ---------- Visionneuse (lightbox) ---------- */
  const lb = $('#lightbox');
  if (lb) {
    const im = $('[data-lb-img]', lb), leg = $('[data-lb-legende]', lb), cpt = $('[data-lb-compte]', lb);
    let liste = [], i = 0, retour = null;
    const visibles = () => $$('[data-lb]').filter(b => !b.closest('[hidden]'));
    const montrer = () => {
      const b = liste[i], src = b.querySelector('img');
      im.src = b.dataset.lbSrc; im.alt = src?.alt || ''; leg.textContent = src?.alt || ''; cpt.textContent = `${i + 1} / ${liste.length}`;
    };
    const ouvrir = (b) => { liste = visibles(); i = liste.indexOf(b); retour = b; lb.hidden = false; document.body.style.overflow = 'hidden'; montrer(); $('[data-lb-fermer]', lb).focus(); };
    const fermer = () => { lb.hidden = true; document.body.style.overflow = ''; im.removeAttribute('src'); retour?.focus(); };
    const dep = (d) => { i = (i + d + liste.length) % liste.length; montrer(); };
    document.addEventListener('click', e => { const b = e.target.closest('[data-lb]'); if (b) ouvrir(b); });
    $('[data-lb-fermer]', lb).addEventListener('click', fermer);
    $('[data-lb-prec]', lb).addEventListener('click', () => dep(-1));
    $('[data-lb-suiv]', lb).addEventListener('click', () => dep(1));
    lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lightbox__img')) fermer(); });
    addEventListener('keydown', e => {
      if (lb.hidden) return;
      if (e.key === 'Escape') fermer(); if (e.key === 'ArrowLeft') dep(-1); if (e.key === 'ArrowRight') dep(1);
      if (e.key === 'Tab') { const f = $$('button', lb); const k = f.indexOf(document.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    });
    let x0 = null;
    lb.addEventListener('touchstart', e => (x0 = e.touches[0].clientX), { passive: true });
    lb.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) dep(dx < 0 ? 1 : -1); x0 = null; });
  }

  /* ---------- Filtres de la galerie ---------- */
  const filtres = $('[data-galerie-filtres]');
  if (filtres) filtres.addEventListener('click', e => {
    const b = e.target.closest('[data-filtre]'); if (!b) return;
    $$('[data-filtre]', filtres).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const f = b.dataset.filtre;
    $$('[data-galerie] figure').forEach(fig => (fig.hidden = !(f === 'tous' || fig.dataset.cat === f)));
  });

  /* ---------- Envoi vers le point d'accès (Formspree ou équivalent) ---------- */
  // Sans point d'accès configuré, la demande s'ouvre toute rédigée dans l'application de courriel du visiteur,
  // adressée à NASPARK : rien ne se perd. Dès qu'une adresse Formspree est collée dans data-endpoint, l'envoi devient direct.
  function parCourriel(form, donnees) {
    const champs = [];
    for (const [k, v] of donnees.entries()) {
      if (!String(v).trim() || k.startsWith('_')) continue;
      const ch = form.elements[k];
      const lib = form.querySelector(`label[for="${ch?.id}"]`)?.textContent.replace(/\(.*?\)|\*/g, '').trim() || k;
      const val = ch?.tagName === 'SELECT' ? ch.selectedOptions[0]?.textContent || v : v;
      champs.push(`${lib} : ${val}`);
    }
    const sujet = `${T('form.courriel.sujet', 'Demande de soumission')} | NASPARK`;
    location.href = `mailto:Info@naspark.ca?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(champs.join('\n'))}`;
    return 'courriel';
  }
  async function envoyer(form, donnees) {
    const url = form.dataset.endpoint;
    if (!url) return parCourriel(form, donnees); // pas encore de service de formulaire : la demande part par courriel
    if (donnees.get('courriel')) donnees.set('email', donnees.get('courriel')); // champ reconnu par Formspree : « Répondre » écrit au client
    donnees.set('_subject', form.matches('[data-inscription]') ? 'Inscription au lancement | NASPARK' : 'Demande de soumission | NASPARK');
    const r = await fetch(url, { method: 'POST', headers: { Accept: 'application/json' }, body: donnees });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return 'ok';
  }

  /* ---------- Formulaire de soumission ---------- */
  const form = $('[data-formulaire]');
  if (form) {
    // préremplissage : ?sujet=…&ville=… ou sessionStorage (venant de la carte ou d'une page service)
    let pre = {};
    try { pre = JSON.parse(sessionStorage.getItem('naspark-prerempli') || '{}'); sessionStorage.removeItem('naspark-prerempli'); } catch (e) {}
    const q = new URLSearchParams(location.search);
    const sujet = q.get('sujet') || pre.sujet, ville = q.get('ville') || pre.ville;
    if (sujet && form.sujet.querySelector(`option[value="${CSS.escape(sujet)}"]`)) form.sujet.value = sujet;
    // ville : liste des secteurs de la carte, ou « Autre secteur » avec un champ à préciser
    const blocAutre = $('[data-ville-autre]', form);
    const majAutre = () => { if (blocAutre) blocAutre.hidden = form.ville.value !== 'autre'; };
    const choisirVille = (v) => {
      if (!v) return;
      const opt = [...form.ville.options].find(o => o.value.toLowerCase() === String(v).toLowerCase());
      if (opt) form.ville.value = opt.value;
      else { form.ville.value = 'autre'; if (form.ville_autre) form.ville_autre.value = v; }
      majAutre();
      if (form.ville.value === 'autre' && form.ville_autre && !form.ville_autre.value) setTimeout(() => form.ville_autre.focus({ preventScroll: true }), 650);
    };
    window.NASPARK = window.NASPARK || {}; window.NASPARK.choisirVille = choisirVille;
    form.ville.addEventListener('change', majAutre);
    if (ville) choisirVille(ville);
    if ((sujet || ville) && !location.hash) setTimeout(() => $('#formulaire')?.scrollIntoView({ block: 'start' }), 60);

    const regles = {
      nom: v => v.trim().length >= 2 || 'form.err.nom',
      courriel: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'form.err.courriel',
      telephone: v => !v.trim() || v.replace(/\D/g, '').replace(/^1/, '').length === 10 || 'form.err.tel',
      sujet: v => !!v || 'form.err.sujet',
      message: v => v.trim().length >= 10 || 'form.err.message',
    };
    const DEF = { 'form.err.nom': 'Indiquez votre nom.', 'form.err.courriel': 'Indiquez un courriel valide.', 'form.err.tel': 'Indiquez un numéro de téléphone valide (10 chiffres).', 'form.err.sujet': 'Choisissez un sujet.', 'form.err.message': 'Décrivez votre besoin en quelques mots (10 caractères minimum).' };
    const errId = { nom: 'e-nom', courriel: 'e-courriel', telephone: 'e-tel', sujet: 'e-sujet', message: 'e-message' };
    const verifier = (nom) => {
      const ch = form.elements[nom], res = regles[nom](ch.value), err = document.getElementById(errId[nom]);
      const ok = res === true;
      ch.closest('.champ').classList.toggle('is-erreur', !ok);
      ch.setAttribute('aria-invalid', String(!ok));
      if (!ok) ch.setAttribute('aria-describedby', errId[nom]); else ch.removeAttribute('aria-describedby');
      err.textContent = ok ? '' : T(res, DEF[res]);
      return ok;
    };
    Object.keys(regles).forEach(n => {
      form.elements[n].addEventListener('blur', () => form.elements[n].value && verifier(n));
      form.elements[n].addEventListener('input', () => form.elements[n].closest('.champ').classList.contains('is-erreur') && verifier(n));
    });
    const etat = $('.form-etat', form), merci = $('[data-merci]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ko = Object.keys(regles).filter(n => !verifier(n));
      etat.classList.remove('is-erreur');
      if (ko.length) { etat.textContent = T('form.err.global', 'Vérifiez les champs signalés.'); etat.classList.add('is-erreur'); form.elements[ko[0]].focus(); return; }
      const btn = $('button[type=submit]', form); btn.disabled = true; etat.textContent = T('form.envoi', 'Envoi en cours…');
      try {
        const res = await envoyer(form, new FormData(form));
        form.hidden = true; merci.hidden = false;
        const cle = res === 'ok' ? 'form.ok' : 'form.courriel';
        $('[data-merci-titre]', merci).textContent = T(cle + '.titre', 'Merci');
        const p = $('[data-merci-texte]', merci);
        p.className = '';
        p.textContent = T(cle + '.texte', '');
        merci.focus();
      } catch (err) {
        etat.textContent = T('form.erreur', 'Une erreur est survenue.'); etat.classList.add('is-erreur');
      } finally { btn.disabled = false; if (etat.textContent === T('form.envoi', 'Envoi en cours…')) etat.textContent = ''; }
    });
    $('[data-merci-nouveau]')?.addEventListener('click', () => { form.reset(); form.hidden = false; merci.hidden = true; form.elements.nom.focus(); });
  }

  /* ---------- Inscription « Être averti du lancement » ---------- */
  $$('[data-inscription]').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const etat = $('.form-etat', f), c = f.courriel;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.value.trim())) { etat.textContent = T('form.err.courriel', 'Indiquez un courriel valide.'); c.focus(); return; }
    try { const r = await envoyer(f, new FormData(f)); etat.textContent = T(r === 'ok' ? 's.gestion-places.ok' : 'form.courriel.court', ''); }
    catch (err) { etat.textContent = T('form.erreur', ''); }
  }));

  /* ---------- Bouton d'appel flottant : caché sur le pied de page ---------- */
  const appel = $('.appel-flottant'), pied = $('.pied');
  if (appel && pied) new IntersectionObserver(([e]) => appel.classList.toggle('is-cache', e.isIntersecting)).observe(pied);

  /* ---------- Carte : chargée seulement à l'approche ---------- */
  const zone = $('[data-carte]');
  if (zone) {
    const charger = (src, css) => new Promise((ok, ko) => {
      const el = document.createElement(css ? 'link' : 'script');
      if (css) { el.rel = 'stylesheet'; el.href = src; } else { el.src = src; }
      el.onload = ok; el.onerror = ko; document.head.appendChild(el);
    });
    const obsCarte = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; obsCarte.disconnect();
      try {
        await charger(racine + 'assets/vendor/leaflet/leaflet.css', true);
        await charger(racine + 'assets/vendor/leaflet/leaflet.js');
        await charger(racine + 'js/carte.js');
      } catch (err) { $('.carte-attente', zone).textContent = T('carte.erreur', 'La carte n\'a pas pu être chargée.'); }
    }, { rootMargin: '400px 0px' });
    obsCarte.observe(zone);
  }

  /* ---------- Onglet caché : toutes les boucles CSS se mettent en pause ---------- */
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('en-pause', document.hidden));

  /* ---------- « Réduire les animations » activé ou coupé pendant la visite ---------- */
  const mqReduit = matchMedia('(prefers-reduced-motion: reduce)');
  mqReduit.addEventListener('change', e => {
    if (e.matches) {
      // tout se fige dans son état final : blocs visibles, compteurs à leur valeur, effets JS retirés
      $$('.rv, .sec-anim, .surtitre').forEach(el => { el.classList.add('is-vu'); el.style.transitionDelay = '0s'; });
      $$('[data-compteur]').forEach(el => {
        const c = parseInt(el.dataset.compteur, 10); if (!Number.isFinite(c)) return;
        el.textContent = 'brut' in el.dataset ? String(c) : new Intl.NumberFormat(document.documentElement.lang).format(c);
      });
      $$('.btn, .rond, .lien-fleche, img.fond').forEach(el => (el.style.transform = ''));
      $('[data-vitrine]')?.classList.add('is-entree');
    } else {
      // les animations reviennent : on recharge à la même position pour tout réarmer proprement
      try { sessionStorage.setItem('naspark-y', String(scrollY)); } catch (err) {}
      location.reload();
    }
  });
  try { const y = sessionStorage.getItem('naspark-y'); if (y) { sessionStorage.removeItem('naspark-y'); requestAnimationFrame(() => scrollTo(0, +y)); } } catch (err) {}
})();

/* Barre : boutons téléphone / courriel qui ouvrent une petite bulle */
(() => {
  const boutons = [...document.querySelectorAll('.joindre__btn')];
  if (!boutons.length) return;
  const fermer = (sauf) => boutons.forEach(b => { if (b === sauf) return; b.setAttribute('aria-expanded', 'false'); document.getElementById(b.getAttribute('aria-controls')).hidden = true; });
  boutons.forEach(b => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const bulle = document.getElementById(b.getAttribute('aria-controls'));
    const ouvrir = bulle.hidden;
    fermer(b);
    bulle.hidden = !ouvrir; b.setAttribute('aria-expanded', String(ouvrir));
    if (ouvrir) { const nav = document.getElementById('nav'); if (nav && nav.classList.contains('is-ouvert')) document.querySelector('.nav__burger')?.click(); }
  }));
  document.addEventListener('click', (e) => { if (!e.target.closest('.joindre')) fermer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
  document.querySelector('.nav__burger')?.addEventListener('click', () => fermer());
})();
