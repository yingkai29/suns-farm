import { reduced } from '../app/context.js';
import { farmContent } from '../data/content.js';

export function mount(root) {
  const $ = selector => root.querySelector(selector);
  const { profile } = farmContent;
  const parcel = $('.mail-parcel'), sheet = $('#farm-letter'), opener = $('#open-letter');
  const closeLetter = $('.letter-cross'), seal = $('#visit-seal'), live = $('.mail-status');
  const email = '18791871349@163.com';
  const today = new Date();
  const date = [today.getFullYear(), today.getMonth()+1, today.getDate()].map(n=>String(n).padStart(2,'0')).join('.');
  $('#visit-date').textContent = date;
  $('#contact-link').href = profile;
  let toastTimer;
  function feedback(message) {
    clearTimeout(toastTimer); live.textContent=message;
    toastTimer=setTimeout(()=>live.textContent='',2000);
  }
  const back = $('.parcel-back'), pocket = $('.parcel-pocket'), track = $('.paper-track');
  const ink = [...sheet.children].filter(node => !node.classList.contains('stationery'));
  let running = [];
  function frames(reverse) {
    const w = sheet.offsetWidth, h = sheet.offsetHeight;
    const envelopeHeight = back.offsetHeight, envelopeWidth = back.offsetWidth;
    const scale = Math.min(envelopeWidth * .84 / w, envelopeHeight * .75 / h);
    const drop = Math.min(h * .29, envelopeHeight * .64);
    const packed = envelopeHeight * .24 + h * scale / 2;
    const outside = drop - envelopeHeight * .15 - h * scale / 2 - 6;
    const paperAt = y => 'translateY('+y+'px) scale('+scale+')';
    const cut = y => 'inset(0 0 '+ Math.max(0,h/2-y)+'px)';
    const pose = (offset, props) => ({offset,...props,easing:'cubic-bezier(.35,.08,.22,1)'});
    const play = (el, keys) => el.animate(keys,{duration:1450,fill:'both',direction:reverse?'reverse':'normal'});
    const layer = [pose(0,{opacity:0,transform:'none'}),pose(.16,{opacity:1,transform:'none'}),pose(.57,{opacity:1,transform:'translateY('+drop+'px)'}),pose(.68,{opacity:0,transform:'translateY('+drop+'px)'}),pose(1,{opacity:0,transform:'translateY('+drop+'px)'})];
    return [
      play(opener,[{opacity:1,offset:0},{opacity:0,offset:.16},{opacity:0,offset:1}]),
      play(back,layer),play(pocket,layer),
      play(track,[pose(0,{clipPath:cut(envelopeHeight*.36)}),pose(.16,{clipPath:cut(envelopeHeight*.36)}),pose(.57,{clipPath:cut(drop+envelopeHeight*.36)}),pose(.67,{clipPath:'inset(0)'}),pose(1,{clipPath:'inset(0)'})]),
      play(sheet,[pose(0,{opacity:0,transform:paperAt(packed)}),pose(.15,{opacity:0,transform:paperAt(packed)}),pose(.18,{opacity:1,transform:paperAt(packed)}),pose(.57,{opacity:1,transform:paperAt(outside)}),pose(.67,{opacity:1,transform:paperAt(outside)}),pose(1,{opacity:1,transform:'none'})]),
      ...ink.map(el=>play(el,[{opacity:0,offset:0},{opacity:0,offset:.7},{opacity:1,offset:1}]))
    ];
  }
  async function moveLetter(reverse) {
    if(!reduced.matches && !root.inert){
      running=frames(reverse);
      await Promise.all(running.map(a=>a.finished.catch(()=>{})));
    }
    parcel.dataset.state=reverse?'closed':'open';
    running.forEach(a=>a.cancel());running=[];
  }
  function finishMotion(){running.forEach(a=>{if(a.playState==='running'||a.pending)a.finish()})}


  opener.onclick=async()=>{
    if(parcel.dataset.state!=='closed')return;
    parcel.dataset.state='opening';opener.setAttribute('aria-expanded','true');$('.host-contact')?.react();
    await Promise.all([back,pocket,$('.stationery')].map(img=>img.decode().catch(()=>{})));
    await moveLetter(false);
    opener.inert=true;sheet.inert=false;sheet.removeAttribute('aria-hidden');if (!root.inert) closeLetter.focus({preventScroll:true});
  };
  async function putLetterAway(){
    if(parcel.dataset.state!=='open')return;
    parcel.dataset.state='closing';opener.inert=false;opener.focus({preventScroll:true});sheet.inert=true;
    sheet.setAttribute('aria-hidden','true');opener.setAttribute('aria-expanded','false');
    await moveLetter(true);
  }

  closeLetter.onclick=putLetterAway;
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))putLetterAway()});
  try {seal.setAttribute('aria-pressed',String(localStorage.getItem('farm-visit-date')===date));} catch {}
  seal.onclick=()=>{
    seal.setAttribute('aria-pressed','true');
    try {localStorage.setItem('farm-visit-date',date)} catch {}
    if(!reduced.matches)seal.animate([{transform:'rotate(-11deg) scale(1.18)',opacity:.55},{transform:'rotate(-7deg) scale(.94)'},{transform:'rotate(-7deg)'}],{duration:340});
    clearTimeout(toastTimer);live.textContent='';
  };
  async function copy(value,message){
    try{await navigator.clipboard.writeText(value)}catch{
      const input=document.createElement('textarea');input.value=value;input.style.cssText='position:fixed;top:0;opacity:0';sheet.append(input);
      const previous=document.activeElement;input.select();const ok=document.execCommand('copy');input.remove();previous?.focus({preventScroll:true});
      if(!ok){feedback('请选中地址后手动复制');return}
    }
    feedback(message);
  }
  $('#copy-email').onclick=()=>copy(email,'邮箱地址已复制');
  $('#copy-farm').onclick=()=>copy('https://yingkai29.github.io/suns-farm/','农场地址已复制');
  $('#save-card').onclick=()=>{
    const text=['BEGIN:VCARD','VERSION:3.0','FN:孙迎凯','N:孙;迎凯;;;','EMAIL:'+email,'URL:'+profile,'END:VCARD',''].join('\r\n');
    const url=URL.createObjectURL(new Blob([text],{type:'text/vcard;charset=utf-8'}));const a=document.createElement('a');
    a.href=url;a.download='孙迎凯.vcf';sheet.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);feedback('名片已准备好');
  };
  return {
    enter() {
      window.addEventListener('resize',finishMotion);
      reduced.addEventListener('change',finishMotion);
    },
    leave() {
      finishMotion(); clearTimeout(toastTimer); live.textContent='';
      window.removeEventListener('resize',finishMotion);
      reduced.removeEventListener('change',finishMotion);
    }
  };
}
