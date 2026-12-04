(() => {
  const card = document.querySelector('#arrival');
  const camera = card.querySelector('.hello-camera');
  const prompt = card.querySelector('.hand-prompt');
  const first = card.querySelector('.meeting-first');
  const after = card.querySelector('.meeting-after');
  const proceed = card.querySelector('.enter-meadow');
  const skip = card.querySelector('.skip-hello');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  let taken = false;
  function openGreeting() {
    if(card.open)return;
    clearTimeout(timer);
    taken = false;
    card.dataset.step = 'hello';
    card.querySelector('.print-rail').setAttribute('aria-hidden','true');
    card.setAttribute('aria-labelledby','meet-title');
    first.hidden = false; after.hidden = true;
    camera.disabled = prompt.disabled = false;
    card.querySelector('#arrival-status').textContent = '';
    card.showModal();
    first.querySelector('h2').focus({preventScroll:true});
  }
  function takePortrait(){
    if(taken || !card.open)return;
    taken = true;
    card.dataset.step = 'print';
    camera.disabled = prompt.disabled = true;
    timer = setTimeout(()=>{
      if(!card.open)return;
      first.hidden=true; after.hidden=false;
      card.querySelector('.print-rail').setAttribute('aria-hidden','false');
      after.querySelector('h2').id='photo-message';
      card.setAttribute('aria-labelledby','photo-message');
      card.querySelector('#arrival-status').textContent = '咩咩的见面照已经显影。';
      after.querySelector('h2').focus({preventScroll:true});
    },reducedMotion.matches ? 0 : 830);
  }
  function finish(){
    clearTimeout(timer);
    card.close();
    document.querySelector('.hero .paper-button')?.focus({preventScroll:true});
  }
  camera.addEventListener('click',takePortrait);
  prompt.addEventListener('click',takePortrait);
  proceed.addEventListener('click',finish);
  skip.addEventListener('click',finish);
  card.addEventListener('cancel',e=>{e.preventDefault();finish();});
  // Internal home links mark the navigation so a fresh open can still greet.
  const returningHome = location.hash === '#return-home';
  const navigation = performance.getEntriesByType('navigation')[0];
  if (returningHome) {
    const home = new URL(location.href);
    home.hash = '';
    history.replaceState(history.state, '', home);
  }
  let seen = false;
  try {
    seen = sessionStorage.getItem('suns-farm:greeted') === '1';
    sessionStorage.setItem('suns-farm:greeted', '1');
  } catch {}
  if (!seen && !returningHome && navigation?.type !== 'back_forward') openGreeting();
  window.addEventListener('pagehide', () => {
    clearTimeout(timer);
    if (card.open) card.close();
  });
})();
