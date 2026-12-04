export const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function button(text, className) {
  const element = make('button', text, className);
  element.type = 'button';
  return element;
}

export function illustration(source, alt) {
  const image = make('img');
  image.src = source;
  image.alt = alt;
  image.decoding = 'async';
  return image;
}

// The mounted room owns its live controls. Only small, serializable progress
// is written to tab storage so a refresh or restored history entry can resume it.
export function roomState(room) {
  const key = 'suns-farm:scene:v1:' + room;
  let data = {};
  try { data = JSON.parse(sessionStorage.getItem(key)) || {}; } catch {}
  return {
    data,
    save(patch) {
      Object.assign(data, patch);
      try { sessionStorage.setItem(key, JSON.stringify(data)); } catch {}
    }
  };
}
