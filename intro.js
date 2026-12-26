/* Due euro — schermata d'apertura. Il primo tocco apre il gioco e sblocca la musica. */
{
  const box = document.getElementById('apertura'); let gone = false, seen = false;
  try { seen = !!sessionStorage.getItem('due-euro-intro'); } catch (e) { /* memoria non disponibile: si mostra e basta */ }
  const leave = () => { if (gone) return; gone = true; try { sessionStorage.setItem('due-euro-intro', '1'); } catch (e) { /* va bene lo stesso */ } box.classList.add('bye'); setTimeout(() => box.remove(), 560); };
  if (seen) box.remove(); else box.addEventListener('click', leave);
}
