import { make, button, reduced } from '../app/context.js';
import { farmContent } from '../data/content.js';
import { mountScreening } from '../components/screening.js';

export function mount(root, state) {
  const $ = selector => root.querySelector(selector);
  const { projects } = farmContent;
  const { openProject, close, dialog: projectDialog } = mountScreening(root);
  let generation = 0;
  const book = $('#program-book');
  const register = $('.book-register');
  const tickets = $('.film-tickets');
  const pencilNote = $('.book-pencil-note');
  const projector = $('.projection-control');
  const screen = $('.screen-action');
  const statusLine = $('#booth-status');
  const categories = [...new Set(projects.map(project => project.type))];
  let selected = projects.find(p => p.id === state.data.project) || projects[0];
  let category = categories.includes(state.data.category) ? state.data.category : selected.type;
  let starting = false;

  function cue(project) {
    selected = project;
    state.save({project: project.id});
    const still = $('#work-preview');
    still.src = project.image;
    still.alt = project.title + '的放映画面';
    $('#work-caption').textContent = project.title;
    for (const ticket of tickets.querySelectorAll('.film-ticket')) {
      if (ticket.dataset.project === project.id) ticket.setAttribute('aria-current', 'true');
      else ticket.removeAttribute('aria-current');
    }
  }

  async function projectSelected(opener, project = selected) {
    if (starting || projectDialog.open) return;

    const visit = generation;
    starting = true;
    cue(project);
    projector.disabled = screen.disabled = true;
    statusLine.textContent = '咩咩正在为《' + project.title + '》开机。';
    projector.classList.add('rolling');
    projector.querySelector('mie-mie').react();

    if (!reduced.matches) await new Promise(resolve => setTimeout(resolve, 720));

    projector.classList.remove('rolling');
    projector.disabled = screen.disabled = false;
    statusLine.textContent = '';
    if (visit === generation && !root.inert) openProject(project, opener);
    starting = false;
  }

  function chooseCategory(type) {
    const direction = Math.sign(categories.indexOf(type) - categories.indexOf(category));
    category = type;
    state.save({category: type});
    const leaf = categories.indexOf(type) * 2 + 2;
    book.querySelector('.book-folio').textContent = '第 ' + leaf + ' 页';
    $('#category-name').textContent = type;
    for (const tab of register.children) {
      tab.setAttribute('aria-pressed', String(tab.textContent === type));
    }

    tickets.replaceChildren();
    const entries = projects.filter(project => project.type === type);
    const restingEntry = entries.includes(selected) ? selected : entries[0];
    pencilNote.textContent = restingEntry.format;
    entries.forEach(project => {
      const row = make('li');
      const choose = button('', 'film-ticket');
      choose.dataset.project = project.id;
      if (project === selected) choose.setAttribute('aria-current', 'true');
      choose.append(make('strong', project.title));
      choose.setAttribute('aria-label', project.title + '，' + project.format);
      const annotate = () => { pencilNote.textContent = project.format; };
      const restore = () => {
        const focused = tickets.querySelector(':focus');
        const entry = entries.find(item => item.id === focused?.dataset.project);
        pencilNote.textContent = (entry || (entries.includes(selected) ? selected : restingEntry)).format;
      };
      choose.addEventListener('pointerenter', annotate);
      choose.addEventListener('pointerleave', restore);
      choose.addEventListener('focus', annotate);
      choose.addEventListener('blur', () => queueMicrotask(restore));
      choose.addEventListener('click', () => projectSelected(choose, project));
      row.append(choose);
      tickets.append(row);
    });
    tickets.scrollTop = 0;

    if (direction && !reduced.matches) {
      const page = book.querySelector('.book-leaf');
      page.getAnimations().forEach(animation => animation.cancel());
      page.animate([
        {opacity: .35, transform: 'perspective(500px) rotateY(' + (direction * -18) + 'deg)'},
        {opacity: 1, transform: 'none'}
      ], {duration: 310, easing: 'ease-out'});
    }
  }

  for (const type of categories) {
    const tab = button('');
    tab.append(make('span', type));
    tab.addEventListener('click', () => {
      if (!starting && category !== type) chooseCategory(type);
    });
    register.append(tab);
  }

  for (const control of [projector, screen]) {
    control.addEventListener('click', () => projectSelected(control));
  }
  cue(selected);
  chooseCategory(category);

  return { leave() { generation++; close(); } };
}
