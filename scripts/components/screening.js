import { foldProp } from '../app/transition.js';
import { make, button, illustration } from '../app/context.js';

export function mountScreening(root) {
  const projectDialog = root.querySelector('#project');
  let lastOpener;
  function iconControl(label, icon) {
    const control = button('', 'booth-icon');
    control.setAttribute('aria-label', label);
    control.title = label;
    const glyph = illustration('assets/props/'+icon+'.svg', '');
    control.append(glyph);
    return control;
  }
  function setIcon(control, label, icon) {
    control.firstChild.src = 'assets/props/'+icon+'.svg';
    control.setAttribute('aria-label', label);
    control.title = label;
  }
  function filmTime(time) {
    return Number.isFinite(time) ? Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0') : '0:00';
  }
  function projectFilm(project, surface, strip) {
    const film = make('video');
    film.src = project.video;
    film.poster = project.image;
    film.playsInline = true;
    film.setAttribute('aria-label',project.title);
    const play = iconControl('播放','play');
    const sound = iconControl('静音','volume');
    const slider = make('input');
    slider.type = 'range';
    slider.min = '0'; slider.max = '0'; slider.step = '.1'; slider.value = '0';
    slider.setAttribute('aria-label','影片进度');
    const clock = make('span','0:00','booth-time');
    const toggle = () => film.paused ? film.play().catch(()=>{}) : film.pause();
    film.addEventListener('click', toggle);
    play.addEventListener('click', toggle);
    sound.addEventListener('click',()=>{film.muted = !film.muted;});
    film.addEventListener('volumechange',()=>setIcon(sound,film.muted?'打开声音':'静音',film.muted?'mute':'volume'));
    film.addEventListener('play',()=>setIcon(play,'暂停','pause'));
    film.addEventListener('pause',()=>setIcon(play,'播放','play'));
    const update = () => {
      slider.max = Number.isFinite(film.duration) ? String(film.duration) : '0';
      slider.value = String(film.currentTime);
      clock.textContent = filmTime(film.currentTime)+' / '+filmTime(film.duration);
      slider.setAttribute('aria-valuetext', clock.textContent);
    };
    film.addEventListener('loadedmetadata',update);
    film.addEventListener('timeupdate',update);
    slider.addEventListener('input',()=>{film.currentTime = Number(slider.value);});
    film.addEventListener('error',()=>surface.append(make('p','这部影片未能载入，请重新打开银幕。','booth-error')));
    surface.append(film);
    strip.append(play, slider, clock, sound);
    film.play().catch(()=>{ if (!film.paused) return; play.focus({preventScroll:true}); });
  }
  function projectWeb(project, surface, strip) {
    const frame = make('iframe');
    frame.title = project.title+' · 可操作原网站';
    frame.allow = "autoplay; fullscreen 'none'; gamepad; encrypted-media; accelerometer; gyroscope";

    frame.src = project.url;
    surface.append(frame);
    const original = make('a','打开原站 ↗','booth-link');
    Object.assign(original,{href:project.url,target:'_blank',rel:'noopener noreferrer'});
    strip.append(original);
  }
  function openProject(project, opener = document.activeElement) {
    if (!project || !projectDialog || projectDialog.open) return;
    lastOpener=opener;
    projectDialog.classList.add('screening');
    const close = projectDialog.querySelector('.close');
    setClose(close);
    const body = projectDialog.querySelector('#project-body');
    const heading = make('h2',project.title); heading.id='project-title';
    const top=make('header',null,'booth-title');top.append(heading);
    const surface=make('div',null,'booth-surface'), strip=make('div',null,'booth-strip');
    body.replaceChildren(top,surface,strip);
    projectDialog.setAttribute('aria-labelledby',heading.id);
    projectDialog.showModal();
    if(project.video) projectFilm(project,surface,strip);
    else if(project.url) projectWeb(project,surface,strip);

    if(document.fullscreenEnabled){
      const full=iconControl('全屏放映','expand');
      full.addEventListener('click',async()=>{
        // Fullscreen the screen assembly; native dialogs themselves cannot enter fullscreen.
        try {if(document.fullscreenElement) await document.exitFullscreen();else await body.requestFullscreen();} catch {}
      });
      strip.append(full);
    }
    body.append(close);
    close.focus({preventScroll:true});
  }
  function setClose(close) {
    close.replaceChildren(illustration('assets/props/close.svg',''));
    close.setAttribute('aria-label','收起银幕');close.title='收起银幕';
  }
  {
    const shell=projectDialog.querySelector('.project-shell'), close=shell.querySelector('.close');
    function putAway(){
      projectDialog.querySelector('video')?.pause();
      shell.prepend(close);
      projectDialog.querySelector('#project-body').replaceChildren();
      projectDialog.close();
      if(lastOpener?.offsetWidth) lastOpener.focus({preventScroll:true});
      else root.querySelector('.projection-control')?.focus({preventScroll:true});
    }
    const foldScreen = foldProp(projectDialog, putAway);
    close.addEventListener('click',foldScreen);
    projectDialog.addEventListener('cancel',event=>{event.preventDefault();foldScreen();});
    projectDialog.addEventListener('click',event=>{if(event.target===projectDialog)foldScreen();});
    return { openProject, close: () => { if (projectDialog.open) putAway(); }, dialog: projectDialog };
  }
}
