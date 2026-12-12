/* StudentBuddy – sprint 2: takenlijst met deadlines en filters, focustimer, pauze-oefeningen */

/* ---------- Takenlijst ---------- */
const input = document.getElementById('task-input');
const dueInput = document.getElementById('task-due');
const addBtn = document.getElementById('task-add');
const list = document.getElementById('task-list');
const emptyMsg = document.getElementById('task-empty');
const countMsg = document.getElementById('task-count');
const errorMsg = document.getElementById('task-error');
const clearDoneBtn = document.getElementById('clear-done');
const filterBtns = document.querySelectorAll('[data-filter]');
const STORAGE_KEY = 'studentbuddy-taken';

let tasks = [];
let filter = 'all';
let editingId = null;

try { tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch (e) { tasks = []; }
// Taken uit sprint 1 hadden nog geen id of deadline
tasks = tasks.map(t => ({ id: t.id || newId(), text: t.text, done: !!t.done, due: t.due || '' }));

function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); } catch (e) { /* opslag niet beschikbaar */ }
}

function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function daysUntil(due) {
  const [y, m, d] = due.split('-').map(Number);
  const [ty, tm, td] = todayStr().split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
}

function dueText(due) {
  const n = daysUntil(due);
  if (n < 0) return 'Verlopen';
  if (n === 0) return 'Vandaag';
  if (n === 1) return 'Morgen';
  const [y, m, d] = due.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short' });
}

// Open taken eerst, daarna op deadline (vroegste eerst), taken zonder deadline onderaan
function sorted(arr) {
  return [...arr].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.due && b.due) return a.due.localeCompare(b.due);
    if (a.due) return -1;
    if (b.due) return 1;
    return 0;
  });
}

function render() {
  list.innerHTML = '';
  const visible = sorted(tasks).filter(t => filter === 'all' || (filter === 'open' ? !t.done : t.done));

  visible.forEach(task => {
    const li = document.createElement('li');
    if (task.done) li.classList.add('done');
    if (task.due && !task.done && daysUntil(task.due) < 0) li.classList.add('overdue');

    if (editingId === task.id) {
      li.classList.add('editing');
      const text = document.createElement('input');
      text.type = 'text'; text.value = task.text; text.maxLength = 100;
      text.setAttribute('aria-label', 'Taak bewerken');
      const date = document.createElement('input');
      date.type = 'date'; date.value = task.due;
      date.setAttribute('aria-label', 'Deadline bewerken');
      const ok = document.createElement('button');
      ok.type = 'button'; ok.className = 'btn btn-small'; ok.textContent = 'Opslaan';
      const cancel = document.createElement('button');
      cancel.type = 'button'; cancel.className = 'task-del'; cancel.textContent = 'Annuleer';
      const commit = () => {
        const v = text.value.trim();
        if (!v) { text.focus(); return; }
        task.text = v; task.due = date.value; editingId = null; save(); render();
      };
      ok.addEventListener('click', commit);
      cancel.addEventListener('click', () => { editingId = null; render(); });
      text.addEventListener('keydown', e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') cancel.click(); });
      li.append(text, date, ok, cancel);
      list.appendChild(li);
      setTimeout(() => text.focus(), 0);
      return;
    }

    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = 'task-' + task.id;
    box.checked = task.done;
    box.addEventListener('change', () => { task.done = box.checked; save(); render(); });

    const label = document.createElement('label');
    label.htmlFor = box.id;
    label.textContent = task.text;

    li.append(box, label);

    if (task.due) {
      const badge = document.createElement('span');
      badge.className = 'due';
      const n = daysUntil(task.due);
      if (!task.done && n <= 1 && n >= 0) badge.classList.add('soon');
      badge.textContent = dueText(task.due);
      li.appendChild(badge);
    }

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'task-del';
    edit.textContent = 'Bewerk';
    edit.setAttribute('aria-label', 'Bewerk taak: ' + task.text);
    edit.addEventListener('click', () => { editingId = task.id; render(); });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'task-del task-remove';
    del.textContent = 'Verwijder';
    del.setAttribute('aria-label', 'Verwijder taak: ' + task.text);
    del.addEventListener('click', () => { tasks = tasks.filter(t => t.id !== task.id); save(); render(); });

    li.append(edit, del);
    list.appendChild(li);
  });

  const open = tasks.filter(t => !t.done).length;
  const doneCount = tasks.length - open;
  const late = tasks.filter(t => !t.done && t.due && daysUntil(t.due) < 0).length;

  emptyMsg.hidden = visible.length > 0;
  emptyMsg.textContent = tasks.length === 0
    ? 'Nog geen taken. Voeg je eerste taak toe om te beginnen.'
    : filter === 'open' ? 'Niets meer te doen. Goed bezig!' : 'Nog geen afgevinkte taken.';

  countMsg.textContent = tasks.length === 0 ? '' : open === 0
    ? 'Alles afgevinkt. Goed bezig!'
    : open + (open === 1 ? ' taak' : ' taken') + ' nog te doen' + (late ? ' · ' + late + ' verlopen' : '');

  clearDoneBtn.hidden = doneCount === 0;
}

function addTask() {
  const text = input.value.trim();
  if (!text) { errorMsg.hidden = false; input.focus(); return; }
  errorMsg.hidden = true;
  tasks.push({ id: newId(), text, done: false, due: dueInput.value });
  input.value = '';
  dueInput.value = '';
  if (filter === 'done') setFilter('all');
  save(); render(); input.focus();
}

function setFilter(f) {
  filter = f;
  filterBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === f)));
  render();
}

addBtn.addEventListener('click', addTask);
input.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
input.addEventListener('input', () => { errorMsg.hidden = true; });
dueInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
filterBtns.forEach(b => b.addEventListener('click', () => setFilter(b.dataset.filter)));
clearDoneBtn.addEventListener('click', () => { tasks = tasks.filter(t => !t.done); save(); render(); });
render();

/* ---------- Focustimer ---------- */
const MODES = { focus: { minutes: 25, label: 'Focusblok' }, break: { minutes: 5, label: 'Pauze' } };
const SETTINGS_KEY = 'studentbuddy-timer';
const LIMITS = { focus: [1, 120], break: [1, 60] };
const setFocus = document.getElementById('set-focus');
const setBreak = document.getElementById('set-break');
const settingsNote = document.getElementById('settings-note');

try {
  const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));
  if (s) { MODES.focus.minutes = clampMin('focus', s.focus); MODES.break.minutes = clampMin('break', s.break); }
} catch (e) { /* standaardtijden */ }

function clampMin(m, v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return m === 'focus' ? 25 : 5;
  return Math.min(LIMITS[m][1], Math.max(LIMITS[m][0], n));
}
const timeEl = document.getElementById('timer-time');
const fillEl = document.getElementById('timer-fill');
const startBtn = document.getElementById('timer-start');
const resetBtn = document.getElementById('timer-reset');
const statusEl = document.getElementById('timer-status');
const blocksEl = document.getElementById('timer-blocks');
const doneBox = document.getElementById('timer-done');
const modeBtns = document.querySelectorAll('[data-mode]');
const BLOCKS_KEY = 'studentbuddy-blokken';
const baseTitle = document.title;

let mode = 'focus';
let remaining = MODES.focus.minutes * 60 * 1000;
let endAt = null;
let tick = null;

function loadBlocks() {
  try {
    const b = JSON.parse(localStorage.getItem(BLOCKS_KEY));
    return b && b.date === todayStr() ? b.count : 0;
  } catch (e) { return 0; }
}
function addBlock() {
  const count = loadBlocks() + 1;
  try { localStorage.setItem(BLOCKS_KEY, JSON.stringify({ date: todayStr(), count })); } catch (e) {}
  showBlocks();
}
function showBlocks() {
  const n = loadBlocks();
  blocksEl.textContent = n === 0 ? '' : 'Vandaag ' + n + (n === 1 ? ' focusblok' : ' focusblokken') + ' afgewerkt.';
}

function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function draw() {
  const total = MODES[mode].minutes * 60 * 1000;
  const left = endAt ? endAt - Date.now() : remaining;
  timeEl.textContent = fmt(left);
  fillEl.style.width = (100 - (left / total) * 100) + '%';
  document.title = endAt ? fmt(left) + ' · ' + MODES[mode].label + ' – StudentBuddy' : baseTitle;
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35].forEach(t => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 660; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch (e) { /* geluid niet beschikbaar */ }
}

function finish() {
  clearInterval(tick); tick = null; endAt = null;
  beep();
  if (mode === 'focus') {
    addBlock();
    doneBox.hidden = false;
    setMode('break');
    statusEl.textContent = 'Focusblok klaar. Start je pauze wanneer je wilt.';
  } else {
    setMode('focus');
    statusEl.textContent = 'Pauze voorbij. Klaar voor een nieuw focusblok?';
  }
}

function start() {
  if (endAt) { // pauzeren
    remaining = endAt - Date.now();
    endAt = null; clearInterval(tick); tick = null;
    startBtn.textContent = 'Verder';
    statusEl.textContent = 'Gepauzeerd.';
    draw();
    return;
  }
  doneBox.hidden = true;
  endAt = Date.now() + remaining;
  startBtn.textContent = 'Pauzeer';
  statusEl.textContent = mode === 'focus' ? 'Focus! Leg je gsm even weg.' : 'Even rust. Sta op en beweeg.';
  tick = setInterval(() => { if (endAt - Date.now() <= 0) finish(); else draw(); }, 250);
  draw();
}

function setMode(m) {
  clearInterval(tick); tick = null; endAt = null;
  mode = m;
  remaining = MODES[m].minutes * 60 * 1000;
  modeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  startBtn.textContent = 'Start';
  draw();
}

function showSettings() {
  setFocus.value = MODES.focus.minutes;
  setBreak.value = MODES.break.minutes;
  document.getElementById('label-focus').textContent = MODES.focus.minutes;
  document.getElementById('label-break').textContent = MODES.break.minutes;
}

function applySettings() {
  MODES.focus.minutes = clampMin('focus', setFocus.value);
  MODES.break.minutes = clampMin('break', setBreak.value);
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ focus: MODES.focus.minutes, break: MODES.break.minutes })); } catch (e) {}
  showSettings();
  if (endAt) {
    settingsNote.textContent = 'Opgeslagen. De nieuwe tijd geldt vanaf het volgende blok.';
  } else {
    setMode(mode);
    statusEl.textContent = 'Klaar om te beginnen.';
    settingsNote.textContent = 'Opgeslagen: focus ' + MODES.focus.minutes + ' min, pauze ' + MODES.break.minutes + ' min.';
  }
}

[setFocus, setBreak].forEach(inp => {
  inp.addEventListener('change', applySettings);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') applySettings(); });
});
document.getElementById('set-default').addEventListener('click', () => {
  setFocus.value = 25; setBreak.value = 5; applySettings();
});

startBtn.addEventListener('click', start);
resetBtn.addEventListener('click', () => { setMode(mode); settingsNote.textContent = ''; doneBox.hidden = true; statusEl.textContent = 'Klaar om te beginnen.'; });
modeBtns.forEach(b => b.addEventListener('click', () => { setMode(b.dataset.mode); doneBox.hidden = true; statusEl.textContent = 'Klaar om te beginnen.'; }));
showSettings();
setMode('focus');
showBlocks();

/* ---------- Pauze-oefeningen ---------- */
const panel = document.getElementById('activity');
const titleEl = document.getElementById('activity-title');
const textEl = document.getElementById('activity-text');
const nextBtn = document.getElementById('activity-next');
const stopBtn = document.getElementById('activity-stop');
const orbWrap = document.getElementById('orb-wrap');
const orb = document.getElementById('orb');
const stepEl = document.getElementById('activity-step');

const activities = {
  stretch: {
    title: 'Nek en schouders losmaken',
    steps: [
      'Zit rechtop. Laat je schouders zakken en adem rustig in en uit.',
      'Kantel je hoofd langzaam naar rechts. Houd 15 seconden vast. Wissel dan van kant.',
      'Trek je schouders op naar je oren, houd 5 seconden vast en laat los. Doe dit 3 keer.',
      'Draai je schouders 5 keer langzaam naar achteren.'
    ]
  },
  senses: {
    title: '5-4-3-2-1 aandacht',
    steps: [
      'Noem in gedachten 5 dingen die je kunt zien.',
      'Noem 4 dingen die je kunt voelen, zoals je stoel of je kleren.',
      'Noem 3 geluiden die je hoort.',
      'Noem 2 dingen die je kunt ruiken.',
      'Noem 1 ding dat je kunt proeven. Neem nog een rustige ademhaling.'
    ]
  }
};

let breathTimer = null, stepIndex = 0, current = null, finished = false;

function stopActivity() {
  clearTimeout(breathTimer);
  breathTimer = null;
  orb.className = 'orb';
  panel.hidden = true;
  current = null;
}

function showStep() {
  const steps = activities[current].steps;
  textEl.textContent = steps[stepIndex];
  stepEl.textContent = 'Stap ' + (stepIndex + 1) + ' van ' + steps.length;
  nextBtn.textContent = stepIndex === steps.length - 1 ? 'Klaar' : 'Volgende';
}

function showFinished() {
  finished = true;
  stepEl.textContent = '';
  textEl.textContent = 'Goed gedaan! Je bent weer klaar om verder te studeren.';
  nextBtn.textContent = 'Terug naar mijn taken';
  stopBtn.textContent = 'Sluiten';
}

function breathe(phase) {
  const phases = {
    in:   { text: 'Adem in…',   next: 'hold' },
    hold: { text: 'Houd vast…', next: 'out' },
    out:  { text: 'Adem uit…',  next: 'in' }
  };
  textEl.textContent = phases[phase].text;
  orb.className = 'orb ' + phase;
  breathTimer = setTimeout(() => breathe(phases[phase].next), 4000);
}

function startActivity(name) {
  stopActivity();
  current = name;
  finished = false;
  stopBtn.textContent = 'Stoppen';
  panel.hidden = false;
  if (name === 'breathing') {
    titleEl.textContent = 'Rustig ademhalen';
    stepEl.textContent = '';
    orbWrap.hidden = false;
    nextBtn.hidden = true;
    breathe('in');
  } else {
    titleEl.textContent = activities[name].title;
    orbWrap.hidden = true;
    nextBtn.hidden = false;
    stepIndex = 0;
    showStep();
  }
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

document.querySelectorAll('[data-activity]').forEach(btn =>
  btn.addEventListener('click', () => startActivity(btn.dataset.activity)));

nextBtn.addEventListener('click', () => {
  if (finished) { stopActivity(); document.getElementById('taken').scrollIntoView({ behavior: 'smooth' }); return; }
  if (stepIndex < activities[current].steps.length - 1) { stepIndex++; showStep(); }
  else showFinished();
});
stopBtn.addEventListener('click', stopActivity);