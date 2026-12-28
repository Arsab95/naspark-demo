/* NASPARK : section avis. Un avis trop long est raccourci, avec « Lire la suite ». Sans JavaScript, tout reste lisible. */
{
  for (const bouton of document.querySelectorAll('.avis__suite')) {
    const texte = document.getElementById(bouton.getAttribute('aria-controls'));
    texte.classList.add('est-court');
    if (texte.scrollHeight <= texte.clientHeight + 4) { texte.classList.remove('est-court'); continue; }
    bouton.hidden = false;
    bouton.addEventListener('click', () => {
      const court = texte.classList.toggle('est-court');
      bouton.setAttribute('aria-expanded', String(!court));
    });
  }

  // Bouton Google : les étoiles s'allument quand il devient visible
  const google = document.querySelector('.avis__google');
  if (google) new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { google.classList.add('est-vu'); obs.disconnect(); } }, { threshold: 1 }).observe(google);
}
