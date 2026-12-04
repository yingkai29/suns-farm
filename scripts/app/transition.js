import { reduced } from './context.js';

// Both rooms occupy the same viewport. The departing room stays opaque under
// the arriving illustration for the entire dissolve.
export function transition(from, to) {
  const entering = to.dataset.room === 'farm' ? from.dataset.room === 'top' : from.dataset.room === 'farm';
  const leaving = to.dataset.room === 'top' || (!entering && to.dataset.room === 'farm');
  const zoom = entering ? 1.018 : leaving ? .986 : 1;
  const start = entering ? .99 : leaving ? 1.012 : 1;
  const timing = { duration: reduced.matches ? 0 : entering || leaving ? 280 : 190,
    easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' };
  const animations = [
    from.animate([{transform:'none'}, {transform:'scale('+zoom+')'}], timing),
    to.animate([{opacity:0,transform:'scale('+start+')'}, {opacity:1,transform:'none'}], timing)
  ];
  return { finished: Promise.all(animations.map(a => a.finished.catch(()=>{}))),
    finish() { for (const a of animations) a.finish(); },
    release() { for (const a of animations) a.cancel(); } };
}

// A second close gesture should never complete an old animation on a reopened prop.
export function foldProp(dialog, finish) {
  let animation;
  const clear = () => {
    if (animation) { animation.cancel(); animation = undefined; }
  };
  dialog.addEventListener('close', clear);
  return () => {
    if (!dialog.open || animation) return;
    if (reduced.matches) { finish(); return; }
    animation = dialog.animate([{opacity:1,transform:'none'}, {opacity:0,transform:'translateY(5px) scale(.986)'}],
      {duration:140,easing:'ease-in',fill:'forwards'});
    animation.onfinish = () => { clear(); if (dialog.open) finish(); };
  };
}
