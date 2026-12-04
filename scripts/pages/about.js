const peel = document.querySelector('.peel');
peel.addEventListener('click',()=>{
  const open=peel.getAttribute('aria-expanded')==='false';
  peel.setAttribute('aria-expanded', String(open));
  document.querySelector('#peel-note').hidden=!open;
});

const shutter = document.querySelector('.selfie-shutter');
const carriage = document.querySelector('.paper-carriage');
const viewer = document.querySelector('#selfie-view');
const roll = [
  ['meadow','田埂上的风'],
  ['window','窗边的一杯茶'],
  ['orchard','果树下读到的一页'],
  ['drawing','今天画的小谷仓']
];
let exposure = 0;
let lastPrint;
function inspectPrint(photo, image, title) {
  lastPrint=photo;
  const detail=viewer.querySelector('img');
  detail.src=image.src;
  detail.alt=image.alt;
  viewer.querySelector('figcaption').textContent=title;
  viewer.showModal();
}
viewer.querySelector('button').addEventListener('click',()=>viewer.close());
viewer.addEventListener('click',event=>{if(event.target===viewer)viewer.close()});
viewer.addEventListener('close',()=>lastPrint?.focus({preventScroll:true}));

function enableDragging(photo) {
  let x=0, y=0, origin, didDrag=false;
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
  photo.addEventListener('lostpointercapture',()=>{origin=null});
  photo.addEventListener('click',ev=>{
    if(didDrag && ev.detail)ev.stopImmediatePropagation();
    didDrag=false;
  });
}
shutter.addEventListener('click',async()=>{
  if(shutter.getAttribute('aria-busy')==='true')return;
  shutter.setAttribute('aria-busy','true');
  shutter.classList.add('firing');
  const [id,title]=roll[exposure%roll.length];
  const photo=button('','selfie-paper');
  photo.disabled=true;
  photo.setAttribute('aria-label','查看咩咩的自拍，'+title);
  const image=illustration('assets/farmyard/selfie-'+id+'.webp','咩咩的农场自拍：'+title);
  image.draggable=false;
  image.style.opacity='0';
  photo.append(image,make('span',title));
  const speed=reduced.matches ? 0 : 1;
  photo.dataset.phase='feeding';
  carriage.replaceChildren(photo);
  try {
    const distance=photo.offsetTop+photo.offsetHeight+2;
    const feed=photo.animate([{transform:'translate(-50%, -'+distance+'px)'},{transform:'translate(-50%,0)'}],{duration:1380*speed,easing:'cubic-bezier(.31,.03,.23,1)'});
    await Promise.all([feed.finished,image.decode()]);
    shutter.classList.remove('firing');
    photo.dataset.phase='developing';
    const develop=image.animate([{opacity:0,filter:'saturate(.12)'},{opacity:.44,filter:'saturate(.5)',offset:.58},{opacity:1,filter:'saturate(1)'}],{duration:1120*speed,easing:'ease-in-out'});
    await develop.finished;
    image.style.opacity='1';
    exposure++;
    photo.dataset.phase='ready';photo.disabled=false;
    enableDragging(photo);
    photo.addEventListener('click',()=>inspectPrint(photo,image,title));
    document.querySelector('#camera-status').textContent='咩咩的自拍已经显影，'+title+'。';
  } catch {
    photo.remove(); document.querySelector('#camera-status').textContent='相纸没有显影，请再按一次快门。';
  } finally {
    shutter.classList.remove('firing');shutter.removeAttribute('aria-busy');
  }
});
