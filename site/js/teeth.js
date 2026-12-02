// Lotus Dental · "Where does it hurt?" section: problem list + fix cards (work without 3D),
// the 3D teeth (loaded only when the section comes near the screen), and the teeth the patient picks.
// Picked teeth are added to every WhatsApp message in this section, with the dentist's tooth number (FDI).
const sec = document.getElementById('hurt');
if (sec) {
  const WA = 'https://wa.me/60162119904';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = sec.querySelector('.hurt__stage');
  const canvas = sec.querySelector('canvas');
  const toast = sec.querySelector('#hurtPicked');
  const mine = sec.querySelector('.hurt__mine');
  const chips = sec.querySelector('.hurt__chips');
  const buttons = [...sec.querySelectorAll('.hurt__list button')];
  const fixes = [...sec.querySelectorAll('.hurt__fix [data-fix]')];
  const links = [...sec.querySelectorAll('a[data-wa]')];
  const bookPicked = sec.querySelector('.hurt__bookpicked');
  const teethPicked = new Map(); // id -> { name, fdi, kind }
  let teeth = null, current = null, toastTimer = 0;

  // which problems fit which part of the mouth (pink dot next to them once a tooth is picked)
  const LIKELY = {
    incisor: ['cracked', 'crooked', 'yellow', 'gums', 'scaling'], canine: ['cracked', 'crooked', 'yellow', 'scaling'],
    premolar: ['toothache', 'cracked', 'missing'], molar: ['toothache', 'missing', 'cracked'], wisdom: ['wisdom', 'toothache']
  };
  const NAMES = { incisor: 'front tooth', canine: 'canine', premolar: 'premolar', molar: 'molar', wisdom: 'wisdom tooth' };
  const nameOf = t => `${t.jaw === 'upper' ? 'Upper' : 'Lower'} ${t.side} ${NAMES[t.kind]}`;

  // rebuild every WhatsApp link in this section: message + picked teeth + lead tag
  function updateLinks() {
    const list = [...teethPicked.values()].sort((a, b) => a.fdi - b.fdi);
    const line = list.length ? `\nTeeth: ${list.map(t => `${t.name} (${t.fdi})`).join(', ')}` : '';
    links.forEach(a => { a.href = WA + '?text=' + encodeURIComponent(a.dataset.wa + line + '\n\n(Web · ' + (a.dataset.tag || 'Teeth') + ')'); });
    chips.innerHTML = '';
    list.forEach(t => {
      const li = document.createElement('li');
      li.innerHTML = `<span>${t.name} <small>${t.fdi}</small></span><button type="button" aria-label="Remove ${t.name}">×</button>`;
      li.querySelector('button').addEventListener('click', () => { teethPicked.delete(t.id); if (teeth) teeth.unpick(t.id); refresh(); });
      chips.appendChild(li);
    });
    mine.hidden = !list.length;
    if (bookPicked) bookPicked.hidden = !list.length;
  }
  function refresh() {
    const likely = new Set([...teethPicked.values()].flatMap(t => LIKELY[t.kind] || []));
    buttons.forEach(b => b.classList.toggle('is-likely', likely.has(b.dataset.p)));
    updateLinks();
  }
  function say(text) {
    toast.textContent = text; toast.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2200);
  }

  function choose(id) {
    current = id;
    buttons.forEach(b => b.setAttribute('aria-checked', String(b.dataset.p === id)));
    fixes.forEach(f => (f.hidden = f.dataset.fix !== (id || 'none')));
    if (teeth) teeth.setProblem(id);
  }
  buttons.forEach(b => b.addEventListener('click', () => choose(current === b.dataset.p ? null : b.dataset.p)));
  sec.querySelectorAll('[data-again]').forEach(b => b.addEventListener('click', () => choose(null)));
  sec.querySelector('.hurt__clear').addEventListener('click', () => { teethPicked.clear(); if (teeth) teeth.unpick(null); refresh(); });
  // arrow keys move between problems (radio group)
  sec.querySelector('.hurt__list').addEventListener('keydown', e => {
    const i = buttons.indexOf(document.activeElement); if (i < 0) return;
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return; e.preventDefault(); const n = buttons[(i + d + buttons.length) % buttons.length]; n.focus(); n.click();
  });

  function onPick(p) {
    if (p.gums) { say((p.gums === 'upper' ? 'Upper' : 'Lower') + ' gums'); choose('gums'); return; }
    const t = p.tooth, name = nameOf(t);
    if (p.on) teethPicked.set(t.id, { id: t.id, name, fdi: t.fdi, kind: t.kind }); else teethPicked.delete(t.id);
    say(p.on ? `${name} added · ${teethPicked.size} picked` : `${name} removed`);
    refresh();
  }

  function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  async function load() {
    if (!webgl()) return; // the list and fixes still work; the still picture stays
    try {
      const style = new URLSearchParams(location.search).get('teeth') || sec.dataset.teeth || 'toy';
      const { createTeeth } = await import('./teeth3d.js');
      stage.classList.add('is-' + style);
      const mark = new URLSearchParams(location.search).get('pick') || sec.dataset.pick || 'lime';
      teeth = createTeeth(canvas, { reduce, style, mark });
      teeth.onPick(onPick);
      if (current) teeth.setProblem(current);
      requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-live')));
    } catch (e) { console.warn('3D teeth not available', e); }
  }
  updateLinks();
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '600px 0px' });
  io.observe(sec);
}
