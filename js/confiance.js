/* NASPARK : section confiance. Répète la liste de logos assez de fois pour un défilement sans trou ni saut. */
{
  const bande = document.querySelector('.confiance__bande'), liste = bande.querySelector('.confiance__liste');
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const VITESSE = 45; // pixels par seconde
  const preparer = () => {
    bande.querySelectorAll('[aria-hidden]').forEach(copie => copie.remove());
    bande.classList.toggle('est-anime', !calme.matches);
    if (calme.matches || !liste.offsetWidth) return;
    const copies = Math.ceil(bande.clientWidth / liste.offsetWidth);
    for (let i = 0; i < copies; i++) {
      const copie = liste.cloneNode(true);
      copie.setAttribute('aria-hidden', 'true');
      bande.append(copie);
    }
    bande.style.setProperty('--confiance-duree', liste.offsetWidth / VITESSE + 's');
  };
  let largeur = 0;
  new ResizeObserver(() => { const l = bande.clientWidth + liste.offsetWidth; if (l !== largeur) { preparer(); largeur = bande.clientWidth + liste.offsetWidth; } }).observe(bande);
  for (const img of liste.querySelectorAll('img')) if (!img.complete) img.addEventListener('load', preparer);
  calme.addEventListener('change', preparer);
  preparer();
}
