import { foldProp } from '../app/transition.js';
import { make, button, illustration, reduced } from '../app/context.js';

export function mount(root, state) {
  const peel = root.querySelector('.peel');
  peel.addEventListener('click',()=>{
    const open=peel.getAttribute('aria-expanded')==='false';
    state.save({peeled: open});
    peel.setAttribute('aria-expanded', String(open));
    root.querySelector('#peel-note').hidden=!open;
  });

  const shutter = root.querySelector('.selfie-shutter');
  const carriage = root.querySelector('.paper-carriage');
  const viewer = root.querySelector('#selfie-view');
  const roll = [
    ['meadow','田埂上的风'],
    ['window','窗边的一杯茶'],
    ['orchard','果树下读到的一页'],
    ['drawing','今天画的小谷仓']
  ];
  let exposure = state.data.exposure || 0;
  let lastPrint;
  function inspectPrint(photo, image, title) {
    lastPrint=photo;
    const detail=viewer.querySelector('img');
    detail.src=image.src;
    detail.alt=image.alt;
    viewer.querySelector('figcaption').textContent=title;
    viewer.showModal();
  }
  const foldPhoto = foldProp(viewer, () => viewer.close());
  viewer.querySelector('button').addEventListener('click',foldPhoto);
  viewer.addEventListener('cancel',event=>{event.preventDefault();foldPhoto()});
  viewer.addEventListener('click',event=>{if(event.target===viewer)foldPhoto()});
  viewer.addEventListener('close',()=>{if (!root.inert) lastPrint?.focus({preventScroll:true})});

  function enableDragging(photo) {
    let x=state.data.dx || 0, y=state.data.dy || 0, origin, didDrag=false;
    photo.style.setProperty('--dx',x+'px'); photo.style.setProperty('--dy',y+'px');
    photo.addEventListener('pointerdown',ev=>{
      if(ev.button!==0)return;
      ev.preventDefault();
      origin={id:ev.pointerId,x:ev.clientX,y:ev.clientY,dx:x,dy:y};
      didDrag=false;
      photo.setPointerCapture(ev.pointerId);
    });
    photo.addEventListener('pointermove',ev=>{
      if(!origin || ev.pointerId!==origin.id)return;
      const dx=ev.clientX-origin.x,dy=ev.clientY-origin.y;
      if(!didDrag && Math.hypot(dx,dy)<5)return;
      didDrag=true;
      const pad=5;
      const limit=(carriage.clientWidth-photo.offsetWidth)/2-pad;
      x=Math.max(-limit,Math.min(limit,origin.dx+dx));
      // The top of the paper always stays clear of the camera body.
      y=Math.max(-3,Math.min(carriage.clientHeight-photo.offsetTop-photo.offsetHeight-pad,origin.dy+dy));
      photo.style.setProperty('--dx',x+'px');photo.style.setProperty('--dy',y+'px');
    });
    photo.addEventListener('lostpointercapture',()=>{origin=null;state.save({dx:x,dy:y})});
    photo.addEventListener('click',ev=>{
      if(didDrag && ev.detail)ev.stopImmediatePropagation();
      didDrag=false;
    });
  }
  async function printPhoto(restore=false){
    if(shutter.getAttribute('aria-busy')==='true')return;
    shutter.setAttribute('aria-busy','true');
    shutter.classList.add('firing');
    const [id,title]=roll[(restore ? exposure-1 : exposure)%roll.length];
    const photo=button('','selfie-paper');
    photo.disabled=true;
    photo.setAttribute('aria-label','查看咩咩的自拍，'+title);
    const image=illustration('assets/farmyard/selfie-'+id+'.webp','咩咩的农场自拍：'+title);
    image.draggable=false;
    image.style.opacity='0';
    photo.append(image,make('span',title));
    const speed=restore || reduced.matches ? 0 : 1;
    photo.dataset.phase='feeding';
    carriage.replaceChildren(photo);
    try {
      const distance=photo.offsetTop+photo.offsetHeight+2;
      const feed=photo.animate([{transform:'translate(-50%, -'+distance+'px)'},{transform:'translate(-50%,0)'}],{duration:1380*speed,easing:'cubic-bezier(.31,.03,.23,1)'});
      await Promise.all([feed.finished,image.decode()]);
      shutter.classList.remove('firing');
      photo.dataset.phase='developing';
      const develop=image.animate([{opacity:0,filter:'saturate(.12)'},{opacity:.44,filter:'saturate(.5)',offset:.58},{opacity:1,filter:'saturate(1)'}],{duration:root.inert ? 0 : 1120*speed,easing:'ease-in-out'});
      await develop.finished;
      image.style.opacity='1';
      if (!restore) state.save({exposure: ++exposure, dx:0, dy:0});
      photo.dataset.phase='ready';photo.disabled=false;
      enableDragging(photo);
      photo.addEventListener('click',()=>inspectPrint(photo,image,title));
      root.querySelector('#camera-status').textContent='咩咩的自拍已经显影，'+title+'。';
    } catch {
      photo.remove(); root.querySelector('#camera-status').textContent='相纸没有显影，请再按一次快门。';
    } finally {
      shutter.classList.remove('firing');shutter.removeAttribute('aria-busy');
    }
  }
  shutter.addEventListener('click',()=>printPhoto());
  if (state.data.peeled) {
    peel.setAttribute('aria-expanded','true'); root.querySelector('#peel-note').hidden=false;
  }
  if (exposure > 0) printPhoto(true);
  return { leave() {
    if(viewer.open) viewer.close();
    for (const animation of carriage.getAnimations({subtree:true})) {
      if (animation.effect?.getTiming().iterations !== Infinity) animation.finish();
    }
  } };
}
