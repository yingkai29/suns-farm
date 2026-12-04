

export function mount(root) {
  const $ = selector => root.querySelector(selector);
  const mascot = $('.mascot');
  const greeting = $('.greeting');
  const cover = $('.cover-art img');
  const blink = $('.blink');
  function alignBlink() {
    if (!cover.naturalWidth) return;
    const image = cover.getBoundingClientRect();
    const hero = $('.hero').getBoundingClientRect();
    const scale = Math.max(image.width / cover.naturalWidth, image.height / cover.naturalHeight);
    const [offsetX, offsetY] = getComputedStyle(cover).objectPosition.split(' ').map(value => parseFloat(value) / 100);
    const eyeX = cover.naturalWidth < 1000 ? 467 : 1102;
    blink.style.setProperty('--eye-x', `${image.left - hero.left + (image.width - cover.naturalWidth * scale) * offsetX + eyeX * scale}px`);
    blink.style.setProperty('--eye-y', `${image.top - hero.top + (image.height - cover.naturalHeight * scale) * offsetY + 472 * scale}px`);
    blink.style.setProperty('--eye-scale', scale);
    const skyEdge = image.top - hero.top + (image.height - cover.naturalHeight * scale) * offsetY + 312 * scale;
    blink.closest('.hero').style.setProperty('--wind-floor', `${skyEdge}px`);
  }
  cover.addEventListener('load', alignBlink);
  const observer = new ResizeObserver(alignBlink);
  let greetingTimer;
  const setCuriosity = (state) => { if (mascot.dataset.state !== 'happy') mascot.dataset.state = state; };
  mascot.addEventListener('pointerenter', () => setCuriosity('curious'));
  mascot.addEventListener('pointerleave', () => setCuriosity('idle'));
  mascot.addEventListener('focus', () => setCuriosity('curious'));
  mascot.addEventListener('blur', () => setCuriosity('idle'));
  mascot.addEventListener('click', () => {
    clearTimeout(greetingTimer);
    mascot.dataset.state = 'happy';
    greeting.textContent = '咩！你好呀。';
    greetingTimer = setTimeout(() => { mascot.dataset.state = 'idle'; greeting.textContent = ''; }, 2500);
  });

  return {
    enter() { observer.observe(cover); alignBlink(); },
    leave() {
      observer.disconnect();
      clearTimeout(greetingTimer);
      mascot.dataset.state = 'idle';
      greeting.textContent = '';
    }
  };
}
