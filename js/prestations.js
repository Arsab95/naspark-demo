/* NASPARK : les cartes « Entretien général » et « Protection d'hiver » ouvrent leur détail, un seul à la fois. Sans JavaScript, les détails restent visibles. */
(() => {
  const boutons = [...document.querySelectorAll('.prestations button[aria-controls]')];
  const detail = b => document.getElementById(b.getAttribute('aria-controls'));
  const regler = ouvert => boutons.forEach(b => {
    b.setAttribute('aria-expanded', b === ouvert);
    detail(b).hidden = b !== ouvert;
  });
  regler(null);
  boutons.forEach(b => b.addEventListener('click', () => {
    regler(b.getAttribute('aria-expanded') === 'true' ? null : b);
    if (!detail(b).hidden) detail(b).scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
})();
