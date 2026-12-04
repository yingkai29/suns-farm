import { routes } from './routes.js';

export function mountNavigation(header) {
  const toggle = header.querySelector('[data-directory]');
  const brand = header.querySelector('.brand');
  brand.href = routes.top.path;
  const back = header.querySelector('.room-actions a') || document.createElement('a');
  toggle.before(back);
  const directory = document.createElement('dialog');
  directory.className = 'tag-directory';
  directory.setAttribute('aria-label', '农场目录');
  const rack = document.createElement('nav');
  rack.className = 'tag-rack';
  const rooms = {trail:'study', works:'project', honors:'ribbon', skills:'toolbox'};
  for (const [index, [id, pose]] of Object.entries(rooms).entries()) {
    const link = document.createElement('a');
    link.href = routes[id].path;
    link.className = 'hanging-tag';
    link.style.setProperty('--i', index);
    link.innerHTML = '<i class="twine" aria-hidden="true"></i><span class="tag-paper"><img loading="lazy" alt=""><b></b></span>';
    link.querySelector('img').src = 'assets/miemie/' + pose + '.webp';
    link.querySelector('b').textContent = routes[id].label;
    rack.append(link);
  }
  const extra = document.createElement('nav');
  extra.className = 'farm-paths';
  for (const id of ['top','farm','about','contact']) {
    const link = document.createElement('a');
    link.href = routes[id].path;
    link.textContent = routes[id].label;
    extra.append(link);
  }
  const close = document.createElement('button');
  close.className = 'tag-close';
  close.textContent = '收起吊牌 ×';
  close.onclick = () => directory.close();
  directory.append(rack, extra, close);
  directory.id = 'farm-directory';
  document.body.append(directory);
  toggle.setAttribute('aria-controls', directory.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.onclick = () => {
    toggle.setAttribute('aria-expanded','true');
    directory.showModal();
    // In a previously unopened directory, the room artwork now becomes visible.
    for (const image of rack.querySelectorAll('img')) image.loading = 'eager';
  };
  directory.addEventListener('close', () => toggle.setAttribute('aria-expanded','false'));
  return {
    directory,
    update(id) {
      back.hidden = id === 'top';
      back.href = id === 'farm' ? routes.top.path : routes.farm.path;
      back.textContent = id === 'farm' ? '回首页' : '回农场';
      for (const link of directory.querySelectorAll('a')) {
        if (link.getAttribute('href') === routes[id].path) link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
      }
    }
  };
}
