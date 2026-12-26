/* NASPARK : carte « Où voulez-vous qu'on intervienne ? » (Leaflet, chargée à l'approche par main.js)
   Chaque secteur (arrondissement ou ville) se clique : il s'allume et propose une demande de devis.
   Données : data/secteurs-contours.geojson (OpenStreetMap, généré par outils/secteurs-carte.py).
   Fond : entièrement vectoriel et local (data/carte-eau.geojson), aucune tuile distante, aucun texte sur la carte. */
(async () => {
  const zone = document.querySelector('[data-carte]');
  if (!zone || !window.L) return;
  const racine = zone.dataset.racine || '';
  const T = (k, d) => (window.NASPARK && window.NASPARK.t) ? window.NASPARK.t(k, d) : d;
  const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const boite = zone.querySelector('.carte-boite');
  const attente = zone.querySelector('.carte-attente');

  let contours, eau;
  try {
    [contours, eau] = await Promise.all([
      fetch(racine + 'data/secteurs-contours.geojson').then(r => r.json()),
      fetch(racine + 'data/carte-eau.geojson').then(r => r.json()).catch(() => null),
    ]);
    if (window.NASPARK && window.NASPARK.pret) await window.NASPARK.pret;
  } catch (e) { attente.textContent = T('carte.erreur', 'La carte n\'a pas pu être chargée.'); return; }

  const tactile = matchMedia('(hover: none)').matches && innerWidth <= 900;
  const div = document.createElement('div');
  boite.prepend(div);
  const limites = L.latLngBounds([45.15, -74.45], [45.95, -73.05]);
  const carte = L.map(div, { zoomControl: true, scrollWheelZoom: false, dragging: !tactile, touchZoom: !tactile, tap: false, zoomSnap: 0.25, minZoom: 9, maxZoom: 13, maxBounds: limites, maxBoundsViscosity: 0.8 });
  carte.attributionControl.setPrefix(false);
  carte.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>');
  attente.remove();

  const BASE = { color: '#F8D000', weight: 0.8, opacity: 0.28, fillColor: '#262A30', fillOpacity: 1 };
  const SURVOL = { color: '#F8D000', weight: 1.6, opacity: 0.9, fillColor: '#3a3a2a', fillOpacity: 1 };
  const CHOISI = { color: '#F8D000', weight: 2.4, opacity: 1, fillColor: '#F8D000', fillOpacity: 0.55 };
  let choisi = null;
  const parNom = new Map();

  const zones = L.geoJSON(contours, {
    style: () => BASE,
    onEachFeature: (f, couche) => {
      parNom.set(f.properties.nom, couche);
      couche.on('mouseover', () => { if (couche !== choisi) couche.setStyle(SURVOL); });
      couche.on('mouseout', () => { if (couche !== choisi) couche.setStyle(BASE); });
      couche.on('click', e => choisir(f.properties.nom, e.latlng));
    },
  }).addTo(carte);
  if (eau) L.geoJSON(eau, { interactive: false, style: { color: '#1d3a4c', weight: 0.8, fillColor: '#0F1E28', fillOpacity: 1 } }).addTo(carte);
  carte.fitBounds(zones.getBounds(), { padding: [6, 6] });

  const lienDevis = (ville) => `${racine}contact.html?ville=${encodeURIComponent(ville)}#formulaire`;
  // sur la page Contact : on remplit directement le formulaire au lieu de changer de page
  function versFormulaire(ville, ev) {
    try { sessionStorage.setItem('naspark-prerempli', JSON.stringify({ ville })); } catch (e) {}
    const form = document.querySelector('[data-formulaire]');
    if (!form) return;
    ev.preventDefault();
    if (window.NASPARK && window.NASPARK.choisirVille) window.NASPARK.choisirVille(ville);
    quitterPleinEcran();
    document.getElementById('formulaire').scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth' });
    setTimeout(() => form.nom.focus({ preventScroll: true }), 500);
  }

  /* ---------- fiche du secteur (textContent uniquement) ---------- */
  function fiche(nom) {
    const f = parNom.get(nom).feature.properties;
    const d = document.createElement('div'); d.className = 'pop';
    if (f.region !== nom) { const r = document.createElement('p'); r.className = 'pop__region'; r.textContent = f.region; d.append(r); }
    const h = document.createElement('h4'); h.textContent = nom; d.append(h);
    const a = document.createElement('a'); a.className = 'btn'; a.href = lienDevis(nom);
    a.textContent = T('carte.devis', 'Demander un devis pour ce secteur');
    a.addEventListener('click', ev => versFormulaire(nom, ev));
    d.append(a);
    return d;
  }

  function choisir(nom, ou) {
    const couche = parNom.get(nom); if (!couche) return;
    if (choisi && choisi !== couche) choisi.setStyle(BASE);
    choisi = couche; couche.setStyle(CHOISI); couche.bringToFront();
    const p = couche.feature.properties;
    const point = ou || L.latLng(p.lat, p.lng);
    L.popup({ maxWidth: 280, autoPanPadding: [20, 60], className: 'pop-secteur' }).setLatLng(point).setContent(fiche(nom)).openOn(carte);
    zone.querySelectorAll('[data-secteur]').forEach(b => b.setAttribute('aria-current', String(b.dataset.secteur === nom)));
    const st = document.getElementById('carte-statut'); if (st) st.textContent = `${T('carte.choisi', 'Secteur choisi :')} ${nom}`;
  }
  carte.on('popupclose', () => { if (choisi) { choisi.setStyle(BASE); choisi = null; } zone.querySelectorAll('[aria-current="true"]').forEach(b => b.setAttribute('aria-current', 'false')); });

  /* ---------- liste (alternative clavier), « autre secteur », plein écran ---------- */
  const st = document.createElement('p'); st.id = 'carte-statut'; st.className = 'sr-only'; st.setAttribute('aria-live', 'polite'); zone.append(st);
  zone.querySelectorAll('[data-secteur]').forEach(b => b.addEventListener('click', () => {
    if (tactile && !boite.classList.contains('is-plein')) boite.scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'center' });
    const c = parNom.get(b.dataset.secteur); if (!c) return;
    carte.fitBounds(c.getBounds(), { maxZoom: 12, animate: !reduit(), padding: [40, 40] });
    choisir(b.dataset.secteur);
  }));
  zone.querySelectorAll('[data-autre]').forEach(a => a.addEventListener('click', ev => versFormulaire('autre', ev)));
  const activer = zone.querySelector('.carte-activer'), fermer = zone.querySelector('.carte-fermer');
  function pleinEcran() { boite.classList.add('is-plein'); document.body.style.overflow = 'hidden'; carte.dragging.enable(); carte.touchZoom.enable(); setTimeout(() => carte.invalidateSize(), 50); fermer.focus(); }
  function quitterPleinEcran() { if (!boite.classList.contains('is-plein')) return; boite.classList.remove('is-plein'); document.body.style.overflow = ''; if (tactile) { carte.dragging.disable(); carte.touchZoom.disable(); } setTimeout(() => carte.invalidateSize(), 50); }
  activer.addEventListener('click', pleinEcran);
  fermer.addEventListener('click', () => { quitterPleinEcran(); activer.focus(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') quitterPleinEcran(); });
  document.addEventListener('naspark:langue', () => { if (choisi && carte._popup) carte._popup.setContent(fiche(choisi.feature.properties.nom)); });
})();
