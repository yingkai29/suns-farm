// Entry URLs are ordinary files on GitHub Pages, including on a direct refresh.
export const routes = {
  top: {path: 'index.html', label: '草坡首页', source: 'scenes/meadow.html', load: () => import('../pages/top.js')},
  farm: {path: 'farm/index.html', label: '农场主空间', css: 'farmyard'},
  trail: {label: '经历档案', css: 'atelier', load: () => import('../pages/atelier.js')},
  works: {label: '作品放映间', css: 'program', load: () => import('../pages/works.js')},
  honors: {label: '咩的荣誉', css: 'atelier', load: () => import('../pages/atelier.js')},
  skills: {label: '咩会什么', css: 'atelier', load: () => import('../pages/atelier.js')},
  about: {label: '关于我', css: 'selfies', load: () => import('../pages/about.js')},
  contact: {label: '农场信箱', css: 'contact', load: () => import('../pages/contact.js')},
  resume: {path: 'resume.html', label: '网页简历', css: 'resume'}
};
export const base = new URL('../../', import.meta.url);
const paths = new Map();
for (const [id, route] of Object.entries(routes)) {
  route.path ??= 'farm/' + id + '/index.html';
  paths.set(route.path, id);
}
export function identify(url) {
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  let path = url.pathname.slice(base.pathname.length);
  if (!path || path.endsWith('/')) path += 'index.html';
  if (path === 'farm/research/index.html') return 'honors';
  return paths.get(path) || paths.get(path + '/index.html');
}
