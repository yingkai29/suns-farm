import { base, routes } from './routes.js';

const documents = new Map();
const styles = new Map();
const artwork = new Map();
function once(cache, key, start) {
  if (!cache.has(key)) {
    cache.set(key, Promise.resolve().then(start).catch(error => { cache.delete(key); throw error; }));
  }
  return cache.get(key);
}

export function sceneTemplate(id) {
  return once(documents, id, async () => {
    const route = routes[id];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let html;
    try {
      const response = await fetch(new URL(route.source || route.path, base), {signal:controller.signal});
      if (!response.ok) throw Error('场景暂时没有送达');
      html = await response.text();
    } finally { clearTimeout(timeout); }
    const template = document.createElement('template');
    template.innerHTML = html;
    if (!template.content.querySelector('main')) throw Error('场景内容不完整');
    return template.content;
  });
}

function stylesheet(path) {
  const href = new URL(path, base).href;
  return once(styles, href, () => new Promise((resolve, reject) => {
    const existing = [...document.querySelectorAll('link[rel=stylesheet]')].find(link => link.href === href);
    if (existing?.sheet) { resolve(); return; }
    const link = existing || document.createElement('link');
    link.addEventListener('load', resolve, {once:true});
    link.addEventListener('error', () => { link.remove(); reject(Error('样式暂时没有送达')); }, {once:true});
    if (!existing) { link.rel = 'stylesheet'; link.href = href; document.head.append(link); }
  }));
}

export function sceneStyles(id) {
  const files = [];
  if (id !== 'top') files.push('assets/fonts/type.css');
  if (id === 'works') files.push('styles/components/screening.css');
  if (routes[id].css) files.push('styles/pages/' + routes[id].css + '.css');
  return Promise.all(files.map(stylesheet));
}

function paintedImage(url) {
  return once(artwork, url, async () => {
    const image = new Image();
    image.src = url;
    await image.decode();
  });
}

export async function prepareScene(root) {
  // Keep closed props and offscreen editorial content off the transition path.
  const visible = [...root.querySelectorAll('main, main *')].filter(el =>
    el.getBoundingClientRect().width && el.getBoundingClientRect().top < innerHeight + 80 &&
    !el.closest('dialog:not([open]), [hidden]'));
  const pending = [];
  for (const element of visible) {
    if (element instanceof HTMLImageElement && (element.currentSrc || element.getAttribute('src'))) {
      element.loading = 'eager';
      pending.push(element.decode());
    }
    // Scenery painted in CSS (joinery, windows, the paper and the program)
    // needs the same decoding guarantee as an <img> in the foreground.
    if (element instanceof HTMLElement) for (const pseudo of [null,'::before','::after']) {
      const style = getComputedStyle(element, pseudo);
      if (pseudo && style.content === 'none') continue;
      for (const match of style.backgroundImage.matchAll(/url\("([^"]+)"\)/g)) pending.push(paintedImage(match[1]));
    }
  }
  if (document.fonts) {
    const text = root.textContent.trim() || '农场';
    const top = root.dataset.room === 'top' && document.querySelector('style[data-opening-type]');
    for (const family of ['FontQu Smile','LXGW WenKai','Farm Notes','Farm Sans']) {
      pending.push(document.fonts.load('16px "' + (top ? 'Opening ' : '') + family + '"', text));
    }
  }
  // Broken decorative images must not strand the visitor in the previous room.
  await Promise.allSettled(pending);
}

export function warm(id) {
  if (!id || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '')) return;
  sceneTemplate(id).then(fragment => {
    // Warm only the leading illustration and choose the same responsive variant
    // as <picture>. Video, hidden props and the rest of the room stay on demand.
    const hero = fragment.querySelector('main picture, main .scene-backdrop img');
    if (!hero) return;
    const source = [...hero.querySelectorAll('source')].find(s => !s.media || matchMedia(s.media).matches);
    const path = source?.getAttribute('srcset') || (hero.querySelector('img') || hero).getAttribute('src');
    if (path) paintedImage(new URL(path, base).href).catch(()=>{});
  }).catch(()=>{});
}
