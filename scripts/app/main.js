import { base, identify, routes } from './routes.js';
import { roomState } from './context.js';
import { mountNavigation } from './navigation.js';
import { prepareScene, sceneStyles, sceneTemplate, warm } from './resources.js';
import { transition } from './transition.js';

const initial = identify(new URL(location.href));
if (!initial) throw Error('Unknown farm entry');
const baseTag = document.querySelector('base') || document.head.appendChild(document.createElement('base'));
baseTag.href = base.href; // pushState must never change where relative artwork resolves.
const stage = document.createElement('div');
stage.id = 'farm-stage';
const header = document.querySelector('.room-bar');
const nav = mountNavigation(header);
const rooms = new Map();
const loading = new Map();
const notice = document.createElement('div');
notice.className = 'scene-notice';
notice.setAttribute('role','status');
notice.hidden = true;
document.body.append(notice);
let current, serial = 0, motion, retryURL, slowTimer;

function showNotice(message, retry) {
  notice.replaceChildren(message);
  if (retry) {
    const control = document.createElement('button');
    control.textContent = '再试一次';
    control.onclick = () => go(retryURL, 'retry');
    notice.append(control);
  }
  notice.hidden = false;
}

function room(id, source) {
  const root = document.createElement('div');
  root.className = 'farm-scene';
  root.dataset.room = id;
  root.dataset.phase = 'rest';
  root.inert = true;
  const main = source.querySelector('main');
  if (!main) throw Error('Missing room');
  // Native-entry nodes already belong to this document. Fragment nodes are
  // imported so an intent-prefetched template remains inert and reusable.
  const take = node => source === document ? node : document.importNode(node, true);
  root.append(take(main));
  for (const selector of (id === 'about' ? ['#selfie-view'] : id === 'works' ? ['#project'] : [])) {
    const prop = source.querySelector(selector);
    if (prop) root.append(take(prop));
  }
  root.querySelectorAll('.scene,.room').forEach(el=>el.classList.add('traced','is-in-view'));
  root.tabIndex = -1;
  stage.append(root);
  const title = source.querySelector('title')?.textContent || routes[id].label + ' · Sun’s Farm';
  const entry = {id, root, title, state:roomState(id), api:{}};
  rooms.set(id, entry);
  return entry;
}

async function start(entry) {
  if (!customElements.get('mie-mie')) await import('../components/miemie.js');
  const module = await routes[entry.id].load?.();
  entry.api = module?.mount(entry.root, entry.state) || {};
  return entry;
}

function load(id) {
  if (!loading.has(id)) loading.set(id, (async () => {
    const [source] = await Promise.all([sceneTemplate(id), sceneStyles(id)]);
    return start(room(id, source));
  })().catch(error => {
    rooms.get(id)?.root.remove(); rooms.delete(id); loading.delete(id); throw error;
  }));
  return loading.get(id);
}

function active(entry) {
  current = entry;
  entry.root.dataset.phase = 'active';
  entry.root.inert = false;
  document.body.dataset.activeRoom = entry.id;
  nav.update(entry.id);
}
function rest(entry) {
  entry.root.inert = true;
  entry.root.dataset.phase = 'rest';
}
function settle() {
  if (!motion) return;
  const previous = motion;
  motion = null;
  previous.effect.finish();
  rest(previous.from);
  previous.effect.release();
}

function saveScroll(entry) {
  entry.state.save({scroll:entry.root.scrollTop});
  entry.api.snapshot?.();
}
function putAway(entry) {
  saveScroll(entry);
  entry.api.leave?.();
  for (const media of entry.root.querySelectorAll('video,audio')) media.pause();
  for (const dialog of entry.root.querySelectorAll('dialog[open]')) dialog.close();
  const arrival = document.querySelector('#arrival[open]');
  if (arrival) arrival.close();
}
function prefetchNext(id) {
  const adjacent = id === 'top' ? 'farm' : id === 'farm' ? 'works' : 'farm';
  const hint = () => { if(current.id === id && !rooms.has(adjacent)) warm(adjacent); };
  const whenIdle = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(hint,{timeout:2500});
    else setTimeout(hint,1200);
  };
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load',whenIdle,{once:true});
}
function closeMenu() {
  if (nav.directory.open) nav.directory.close();
}
async function go(url, mode='push') {
  const id = identify(url);
  if (!id) return;
  const ticket = ++serial;
  clearTimeout(slowTimer);
  notice.hidden = true;
  settle();
  if (id === current.id) {
    closeMenu();
    if (mode === 'history') current.api.route?.();
    return;
  }
  closeMenu();
  slowTimer = setTimeout(() => showNotice('正在走向' + routes[id].label + '…'), 420);
  try {
    const target = await load(id);
    if (serial !== ticket) return;
    target.root.scrollTop = target.state.data.scroll || 0;
    await prepareScene(target.root);
    if (serial !== ticket) return;
    clearTimeout(slowTimer); notice.hidden = true;
    const from = current;
    putAway(from);
    const next = new URL(url);
    if (next.hash === '#return-home') next.hash = '';
    if (mode !== 'history' && id === 'trail' && !next.hash && target.state.data.archive) {
      next.hash = target.state.data.archive;
    }
    if (mode !== 'history' && next.href !== location.href) history.pushState({},'',next);
    from.root.dataset.phase = 'leaving';
    from.root.inert = true;
    active(target);
    document.title = target.title;
    target.root.focus({preventScroll:true});
    target.api.enter?.();
    const effect = transition(from.root, target.root);
    motion = {effect,from};
    await effect.finished;
    if (motion?.effect === effect) {
      settle();
      prefetchNext(id);
    }
  } catch (error) {
    if (ticket !== serial) return;
    clearTimeout(slowTimer); retryURL = url;
    showNotice('这个空间暂时没有载入。', true);
    console.error('Farm scene:',id,error);
  }
}

document.querySelector('main').before(stage);
const entry = room(initial, document);
document.querySelector('body > #project')?.remove();
document.body.removeAttribute('data-room');
active(entry);
if (initial !== 'top') {
  try { sessionStorage.setItem('suns-farm:greeted','1'); } catch {}
}
history.scrollRestoration = 'manual';
const ready = start(entry);
loading.set(initial, ready);
entry.root.scrollTop = entry.state.data.scroll || 0;
ready.then(() => { if(current === entry) entry.api.enter?.(); prefetchNext(initial); });

function internalLink(event) {
  const link = event.target.closest?.('a[href]');
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  const url = new URL(link.href);
  if (identify(url)) return url;
}
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const url = internalLink(event);
  if (!url) return;
  if (url.hash && identify(url) === current.id && url.hash !== '#return-home') return;
  event.preventDefault();
  go(url);
});
for (const event of ['pointerover','focusin']) document.addEventListener(event, e => {
  const url = internalLink(e);
  if (url && identify(url) !== current.id) warm(identify(url));
});
window.addEventListener('popstate', () => go(new URL(location.href), 'history'));
window.addEventListener('hashchange', () => {
  if (identify(new URL(location.href)) === current.id) current.api.route?.();
});
window.addEventListener('pagehide', () => { saveScroll(current); current.api.leave?.(); });
window.addEventListener('pageshow', e => { if (e.persisted) current.api.enter?.(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveScroll(current);
    for (const media of current.root.querySelectorAll('audio,video')) media.pause();
  }
});
