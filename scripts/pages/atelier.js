import { foldProp } from '../app/transition.js';
import { exhibits } from '../data/atelier-data.js';
import { fieldRecords } from '../data/field-records.js';

export function mount(root, state) {
  const atelier = root.querySelector('.atelier');
  const roomName = root.dataset.room;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  function animatePaper(node) {
    if (!calm.matches) node.animate([{opacity:.35, transform:'translateY(7px) rotate(.4deg)'},{opacity:1,transform:'none'}],{duration:330,easing:'ease-out'});
  }
  if (roomName === 'trail') {
    const desks = root.querySelector('.desk-pair');
    const dialog = root.querySelector('.desk-detail');
    const title = dialog.querySelector('h2');
    const paper = dialog.querySelector('.file-scroll');
    const tabs = dialog.querySelector('.index-tabs');
    let active = '', opener, visit = 0;
    const offsets = {...state.data.offsets};
    const rememberScroll = () => {
      if (active && dialog.open) { offsets[active] = paper.scrollTop; state.save({offsets}); }
    };
    function renderArchive(key) {
      const data = fieldRecords[key];
      const education = key === 'education';
      title.textContent = education ? '教育经历' : '实习经历';
      dialog.querySelector('.focus-desk').setAttribute('src','assets/miemie/'+(education?'study':'console')+'.webp');
      paper.replaceChildren(); tabs.replaceChildren();
      for (const entry of data) {
        const article=el('article',null,'archive-entry');
        article.append(el('small',entry.date),el('h3',entry.institution ? entry.institution+' · '+entry.sign : entry.sign),el('p',entry.role,'entry-role'),el('p',entry.lead,'entry-lead'));
        for(const [label,detail] of entry.topics) article.append(el('h4',label),el('p',detail));
        paper.append(article);
        const tab=el('button',entry.sign);
        tab.type='button';
        tab.addEventListener('click',()=>{paper.scrollTo({top:paper.scrollTop+article.getBoundingClientRect().top-paper.getBoundingClientRect().top-12,behavior:calm.matches?'instant':'smooth'});});
        tabs.append(tab);
      }
      paper.scrollTop=0;
    }
    function sync() {
      const key=location.hash.slice(1);
      rememberScroll();
      const token=++visit;
      if(!['education','internships'].includes(key)){
        active='';
        if(dialog.open) dialog.close();
        state.save({archive:''});
        desks.classList.remove('pushing');
        if (!root.inert) opener?.focus({preventScroll:true});
        return;
      }
      if(key===active && dialog.open) return;
      active=key;
      state.save({archive:key});
      opener=desks.querySelector('[data-desk='+key+']');
      const bounds=desks.getBoundingClientRect(), tile=opener.getBoundingClientRect();
      desks.style.transformOrigin=(tile.left-bounds.left+tile.width/2)+'px '+(tile.top-bounds.top+tile.height*.52)+'px';
      desks.classList.add('pushing');
      setTimeout(()=>{
        if(token!==visit || root.inert)return;
        renderArchive(key);
        if(!dialog.open)dialog.showModal();
        paper.scrollTop=offsets[key] || 0;
        dialog.querySelector('.back-desk').focus({preventScroll:true});
      },calm.matches?0:430);
    }
    desks.querySelectorAll('[data-desk]').forEach(b=>b.addEventListener('click',()=>{
      history.pushState({deskOpened:true},'', location.href.split('#')[0]+'#'+b.dataset.desk);sync();
    }));
    function closeArchive(){
      if(history.state?.deskOpened)history.back();
      else {history.replaceState(null,'',location.href.split('#')[0]);sync();}
    }
    const foldArchive = foldProp(dialog, closeArchive);
    dialog.querySelector('.back-desk').addEventListener('click',foldArchive);
    dialog.addEventListener('cancel',ev=>{ev.preventDefault();foldArchive();});
    dialog.addEventListener('click',ev=>{if(ev.target===dialog)foldArchive();});
    return {
      enter: sync, route: sync,
      leave() {
        visit++; rememberScroll();
        if(dialog.open) dialog.close();
        active=''; desks.classList.remove('pushing');
      },
      snapshot: rememberScroll
    };
  } else {
    const groups=exhibits[roomName], tabs=atelier.querySelector('.object-tabs');
    const sheet=atelier.querySelector('.display-sheet'), list=sheet.querySelector('.specimens');
    function display(group,i){
      state.save({group:i});
      sheet.querySelector('h2').textContent=group.title;
      list.replaceChildren();
      for(const [year,name,description] of group.items){
        const row=el('article',null,'specimen');
        row.append(el('small',year),el('h3',name));
        if(description)row.append(el('p',description));
        list.append(row);
      }
      tabs.querySelectorAll('button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
      const sheep=atelier.querySelector('mie-mie');
      if(sheep.react)sheep.react();
      list.scrollTop=0; animatePaper(list);
    }
    groups.forEach((group,i)=>{
      const b=el('button');b.type='button';
      const icon=el('img');icon.src='assets/props/tool-'+group.icon+'.svg';icon.alt='';
      b.append(icon,el('span',group.tab)); b.addEventListener('click',()=>display(group,i));tabs.append(b);
    });
    const i=groups[state.data.group] ? state.data.group : 0;
    display(groups[i],i);
  }
}
