/* NASPARK — bascule FR | EN.
   Le HTML contient le français (référencement). Chaque élément traduisible porte
   data-i18n="clé" (contenu) ou data-i18n-attr="attribut:clé;attribut:clé".
   Les traductions viennent de data/textes-fr.json et data/textes-en.json.
   Nécessite un serveur web (fetch) : en ouvrant le fichier directement, seul le français s'affiche. */
(() => {
  const CLE_STOCK = 'naspark-langue';
  const racine = (document.querySelector('script[src$="js/i18n.js"]')?.getAttribute('src') || 'js/i18n.js').replace('js/i18n.js', '');
  const dicos = {};
  const origine = new Map(); // valeurs françaises lues dans le DOM
  let langue = 'fr';

  const lire = (lg) => dicos[lg] ? Promise.resolve(dicos[lg]) :
    fetch(`${racine}data/textes-${lg}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => (dicos[lg] = d));

  function memoriser() {
    if (origine.size) return;
    document.querySelectorAll('[data-i18n]').forEach(el => origine.set(el, { html: el.innerHTML }));
    document.querySelectorAll('[data-i18n-attr]').forEach(el => {
      const o = origine.get(el) || {};
      o.attrs = {};
      el.dataset.i18nAttr.split(';').forEach(p => { const a = p.split(':')[0]; o.attrs[a] = el.getAttribute(a); });
      origine.set(el, o);
    });
  }

  function appliquer(lg, d) {
    memoriser();
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const v = lg === 'fr' ? origine.get(el)?.html : d[el.dataset.i18n];
      if (v != null) el.innerHTML = v;
    });
    document.querySelectorAll('[data-i18n-attr]').forEach(el => {
      el.dataset.i18nAttr.split(';').forEach(p => {
        const [a, k] = p.split(':');
        const v = lg === 'fr' ? origine.get(el)?.attrs?.[a] : (d[k] || '').replace(/<[^>]+>/g, '');
        if (v != null) el.setAttribute(a, v);
      });
    });
    document.documentElement.lang = lg === 'fr' ? 'fr-CA' : 'en-CA';
    document.querySelectorAll('[data-langue]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.langue === lg)));
    langue = lg;
    document.dispatchEvent(new CustomEvent('naspark:langue', { detail: { langue: lg } }));
  }

  async function changer(lg) {
    try {
      const d = await lire(lg);
      appliquer(lg, d);
      try { localStorage.setItem(CLE_STOCK, lg); } catch (e) {}
    } catch (e) {
      console.warn('NASPARK i18n : traductions indisponibles (ouvrez le site par un serveur web).', e);
    }
  }

  /* Traduction pour les textes générés en JavaScript (carte, formulaire…) */
  window.NASPARK = window.NASPARK || {};
  window.NASPARK.t = (cle, defaut = '') => (dicos[langue] && dicos[langue][cle]) || (dicos.fr && dicos.fr[cle]) || defaut || cle;
  window.NASPARK.langue = () => langue;
  window.NASPARK.racine = racine;
  window.NASPARK.pret = lire('fr').catch(() => ({}));

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-langue]');
    if (b && b.dataset.langue !== langue) changer(b.dataset.langue);
  });

  let pref = 'fr';
  try { pref = localStorage.getItem(CLE_STOCK) || 'fr'; } catch (e) {}
  if (pref === 'en') changer('en');
})();
