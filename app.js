'use strict';

const STORAGE_KEY = 'workout-tracker-v1';
const DEFAULT_EXERCISES = [
  'Bench Press', 'Incline Bench Press', 'Squat', 'Front Squat', 'Deadlift', 'Romanian Deadlift',
  'Overhead Press', 'Barbell Row', 'Pull-up', 'Chin-up', 'Push-up', 'Dip', 'Lunge',
  'Bicep Curl', 'Tricep Extension', 'Leg Press', 'Leg Curl', 'Leg Extension',
  'Lat Pulldown', 'Seated Cable Row', 'Lateral Raise', 'Calf Raise', 'Hip Thrust', 'Plank',
];

// ---------- State ----------
let state = load();
let editingId = null;
let formMode = 'new'; // 'new' | 'copy' | 'edit'

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (data && Array.isArray(data.workouts)) return { unit: 'kg', ...data };
  } catch (_) { /* ignore */ }
  return { workouts: [], unit: 'kg' };
}
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

// ---------- Helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = (n) => (Math.round(n * 10) / 10).toLocaleString();

function today() {
  const d = new Date();
  return toISODate(d);
}
function toISODate(d) {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
}
function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function fmtDate(iso, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  return parseDate(iso).toLocaleDateString(undefined, opts);
}
function startOfWeek(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - day);
  return x;
}
function workoutVolume(w) {
  return w.exercises.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + set.weight * set.reps, 0), 0);
}
function setCount(w) { return w.exercises.reduce((s, e) => s + e.sets.length, 0); }
function sortedWorkouts() {
  return [...state.workouts].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
}
function epley1RM(weight, reps) { return reps > 0 ? weight * (1 + reps / 30) : 0; }

let toastTimer;
function toast(msg, isError = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('error', isError);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- Tabs ----------
function showTab(name) {
  $$('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  $$('.panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
  if (name === 'history') renderHistory();
  if (name === 'progress') renderProgress();
  if (name === 'settings') renderSettings();
  window.scrollTo({ top: 0 });
}
$$('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

// ---------- Log form ----------
function addExerciseRow(ex = { name: '', sets: [{}] }) {
  const frag = $('#exercise-tpl').content.cloneNode(true);
  const card = $('.exercise', frag);
  $('.ex-name', card).value = ex.name || '';
  $('.unit-label', card).textContent = state.unit;
  const setsEl = $('.sets', card);
  (ex.sets.length ? ex.sets : [{}]).forEach((s) => addSetRow(setsEl, s));

  $('.add-set', card).addEventListener('click', () => {
    const last = setsEl.lastElementChild;
    addSetRow(setsEl, last ? { weight: $('.weight', last).value, reps: $('.reps', last).value } : {});
  });
  $('.remove-ex', card).addEventListener('click', () => card.remove());
  $('.ex-name', card).addEventListener('input', () => updateLastTime(card));
  $('#exercises').appendChild(card);
  updateLastTime(card);
  return card;
}

// Shows "Last time: 60×8, 60×8" under an exercise so you know what to beat
function updateLastTime(card) {
  const name = $('.ex-name', card).value.trim().toLowerCase();
  const el = $('.last-time', card);
  if (!name) { el.innerHTML = ''; return; }
  for (const w of sortedWorkouts()) {
    if (w.id === editingId) continue;
    const ex = w.exercises.find((e) => e.name.trim().toLowerCase() === name);
    if (ex) {
      const sets = ex.sets.map((s) => (s.weight ? `${fmtNum(s.weight)}×${s.reps}` : `${s.reps} reps`)).join(', ');
      el.innerHTML = `Last time (${relDate(w.date)}): <b>${esc(sets)}</b>`;
      return;
    }
  }
  el.innerHTML = '';
}

function relDate(iso) {
  const days = Math.round((parseDate(today()) - parseDate(iso)) / 86400000);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days > 1 && days < 14) return `${days} days ago`;
  return fmtDate(iso, { day: 'numeric', month: 'short' });
}

// ---------- Presets (saved workouts) ----------
// Each distinct workout name becomes a preset, using its most recent session,
// so the numbers are always what you did last time.
const presetKey = (name) => name.trim().toLowerCase();

function getPresets() {
  const hidden = new Set(state.hiddenPresets || []);
  const map = new Map();
  sortedWorkouts().forEach((w) => {
    const key = presetKey(w.name);
    if (hidden.has(key)) return;
    if (!map.has(key)) map.set(key, { key, workout: w, count: 0 });
    map.get(key).count++;
  });
  return [...map.values()];
}

function renderPresets() {
  const el = $('#presets');
  const list = getPresets();
  if (!list.length || formMode !== 'new') {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hidden');
  el.innerHTML = `
    <h3>Start from a saved workout</h3>
    <div class="preset-grid">
      ${list.map((p) => `
        <div class="preset" data-key="${esc(p.key)}" role="button" tabindex="0">
          <div class="preset-name">${esc(p.workout.name)}</div>
          <div class="preset-meta">${p.workout.exercises.length} exercises · ${relDate(p.workout.date)}</div>
          <div class="preset-ex">${esc(p.workout.exercises.map((e) => e.name).join(', '))}</div>
          <button type="button" class="icon preset-hide" aria-label="Remove from saved workouts" title="Remove from saved workouts">✕</button>
        </div>`).join('')}
    </div>`;
}

function onPresetActivate(e) {
  const card = e.target.closest('.preset');
  if (!card) return;
  const key = card.dataset.key;
  if (e.target.closest('.preset-hide')) {
    state.hiddenPresets = [...new Set([...(state.hiddenPresets || []), key])];
    save();
    renderPresets();
    toast('Removed from saved workouts (history kept)');
    return;
  }
  const p = getPresets().find((x) => x.key === key);
  if (p) loadIntoForm(p.workout, true);
}
$('#presets').addEventListener('click', onPresetActivate);
$('#presets').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPresetActivate(e); }
});

function addSetRow(setsEl, s = {}) {
  const row = document.createElement('div');
  row.className = 'set';
  row.innerHTML = `
    <span class="set-num"></span>
    <input class="weight" type="number" inputmode="decimal" min="0" step="any" placeholder="0" aria-label="Weight">
    <span class="x">×</span>
    <input class="reps" type="number" inputmode="numeric" min="0" step="1" placeholder="0" aria-label="Reps">
    <button type="button" class="icon remove-set" aria-label="Remove set">✕</button>`;
  $('.weight', row).value = s.weight ?? '';
  $('.reps', row).value = s.reps ?? '';
  $('.remove-set', row).addEventListener('click', () => { row.remove(); renumber(setsEl); });
  setsEl.appendChild(row);
  renumber(setsEl);
}

function renumber(setsEl) {
  [...setsEl.children].forEach((r, i) => { $('.set-num', r).textContent = i + 1; });
}

function collectForm() {
  const exercises = $$('#exercises .exercise').map((card) => ({
    name: $('.ex-name', card).value.trim(),
    sets: $$('.set', card)
      .map((r) => ({
        weight: parseFloat($('.weight', r).value) || 0,
        reps: parseInt($('.reps', r).value, 10) || 0,
      }))
      .filter((s) => s.reps > 0 || s.weight > 0),
  })).filter((e) => e.name && e.sets.length);

  return {
    name: $('#w-name').value.trim() || 'Workout',
    date: $('#w-date').value || today(),
    notes: $('#w-notes').value.trim(),
    exercises,
  };
}

function resetForm() {
  editingId = null;
  formMode = 'new';
  $('#workout-form').reset();
  $('#w-date').value = today();
  $('#exercises').innerHTML = '';
  addExerciseRow();
  $('#form-title').textContent = 'New workout';
  $('#save-btn').textContent = 'Save workout';
  $('#cancel-edit').classList.add('hidden');
  renderPresets();
}

function loadIntoForm(w, asCopy) {
  editingId = asCopy ? null : w.id;
  formMode = asCopy ? 'copy' : 'edit';
  $('#w-name').value = w.name;
  $('#w-date').value = asCopy ? today() : w.date;
  $('#w-notes').value = asCopy ? '' : (w.notes || '');
  $('#exercises').innerHTML = '';
  w.exercises.forEach((e) => addExerciseRow({ name: e.name, sets: e.sets.map((s) => ({ ...s })) }));
  $('#form-title').textContent = asCopy ? w.name : 'Edit workout';
  $('#save-btn').textContent = asCopy ? 'Save workout' : 'Update workout';
  $('#cancel-edit').textContent = asCopy ? 'Start blank' : 'Cancel edit';
  $('#cancel-edit').classList.remove('hidden');
  showTab('log');
  renderPresets();
  if (asCopy) toast('Loaded last session — adjust the numbers and save');
}

$('#add-exercise').addEventListener('click', () => {
  const card = addExerciseRow();
  $('.ex-name', card).focus();
});
$('#cancel-edit').addEventListener('click', resetForm);

$('#workout-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = collectForm();
  if (!data.exercises.length) {
    toast('Add at least one exercise with a set', true);
    return;
  }
  if (editingId) {
    const i = state.workouts.findIndex((w) => w.id === editingId);
    if (i >= 0) state.workouts[i] = { ...state.workouts[i], ...data };
    toast('Workout updated ✓');
  } else {
    state.workouts.push({ id: uid(), createdAt: Date.now(), ...data });
    toast('Workout saved 💪');
  }
  // Logging a workout with a previously removed name brings its preset back
  state.hiddenPresets = (state.hiddenPresets || []).filter((k) => k !== presetKey(data.name));
  save();
  updateExerciseList();
  resetForm();
  showTab('history');
});

// ---------- Exercise autocomplete ----------
function allExerciseNames() {
  const counts = new Map();
  state.workouts.forEach((w) => w.exercises.forEach((e) => counts.set(e.name, (counts.get(e.name) || 0) + 1)));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
}
function updateExerciseList() {
  const used = allExerciseNames();
  const lower = new Set(used.map((n) => n.toLowerCase()));
  const names = [...used, ...DEFAULT_EXERCISES.filter((n) => !lower.has(n.toLowerCase()))];
  $('#exercise-names').innerHTML = names.map((n) => `<option value="${esc(n)}">`).join('');
}

// ---------- History ----------
$('#search').addEventListener('input', renderHistory);

function renderHistory() {
  const q = $('#search').value.trim().toLowerCase();
  const list = sortedWorkouts().filter((w) =>
    !q || w.name.toLowerCase().includes(q) || w.exercises.some((e) => e.name.toLowerCase().includes(q)));
  const el = $('#history-list');

  if (!state.workouts.length) {
    el.innerHTML = `<div class="empty">No workouts yet.<br>Log your first one in the <b>Log</b> tab.</div>`;
    return;
  }
  if (!list.length) {
    el.innerHTML = `<div class="empty">No workouts match “${esc(q)}”.</div>`;
    return;
  }

  el.innerHTML = list.map((w) => `
    <article class="card workout-card" data-id="${w.id}">
      <div class="wc-head">
        <div>
          <div class="wc-title">${esc(w.name)}</div>
          <div class="wc-date">${fmtDate(w.date)}</div>
        </div>
        <div class="wc-actions">
          <button class="btn ghost small" data-action="repeat">Repeat</button>
          <button class="btn ghost small" data-action="edit">Edit</button>
          <button class="icon" data-action="delete" aria-label="Delete">🗑</button>
        </div>
      </div>
      <div class="wc-meta">
        <span>${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'}</span>
        <span>${setCount(w)} sets</span>
        <span>${fmtNum(workoutVolume(w))} ${state.unit} volume</span>
      </div>
      <ul>
        ${w.exercises.map((e) => `
          <li><span>${esc(e.name)}</span>
          <span class="sets-summary">${e.sets.map((s) => s.weight ? `${fmtNum(s.weight)}×${s.reps}` : `${s.reps} reps`).join(', ')}</span></li>`).join('')}
      </ul>
      ${w.notes ? `<p class="notes">${esc(w.notes)}</p>` : ''}
    </article>`).join('');
}

$('#history-list').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const id = btn.closest('.workout-card').dataset.id;
  const w = state.workouts.find((x) => x.id === id);
  if (!w) return;
  const action = btn.dataset.action;
  if (action === 'edit') loadIntoForm(w, false);
  if (action === 'repeat') loadIntoForm(w, true);
  if (action === 'delete' && confirm(`Delete “${w.name}” from ${fmtDate(w.date)}?`)) {
    state.workouts = state.workouts.filter((x) => x.id !== id);
    if (editingId === id) resetForm();
    save();
    updateExerciseList();
    renderPresets();
    renderHistory();
    toast('Workout deleted');
  }
});

// ---------- Progress ----------
function renderProgress() {
  const ws = state.workouts;
  const now = new Date();
  const weekStart = startOfWeek(now);
  const thirtyAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);

  const thisWeek = ws.filter((w) => parseDate(w.date) >= weekStart).length;
  const last30 = ws.filter((w) => parseDate(w.date) >= thirtyAgo).length;
  const totalVol = ws.reduce((s, w) => s + workoutVolume(w), 0);

  // Weekly streak: consecutive weeks (ending this or last week) with ≥1 workout
  const weekKeys = new Set(ws.map((w) => toISODate(startOfWeek(parseDate(w.date)))));
  let streak = 0;
  const cursor = new Date(weekStart);
  if (!weekKeys.has(toISODate(cursor))) cursor.setDate(cursor.getDate() - 7);
  while (weekKeys.has(toISODate(cursor))) { streak++; cursor.setDate(cursor.getDate() - 7); }

  $('#stats').innerHTML = [
    [ws.length, 'Total workouts'],
    [thisWeek, 'This week'],
    [last30, 'Last 30 days'],
    [`${streak} wk`, 'Weekly streak'],
    [`${fmtNum(totalVol)}`, `Total volume (${state.unit})`],
  ].map(([v, l]) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');

  // Weekly bars
  const weeks = [];
  for (let i = 11; i >= 0; i--) {
    const start = new Date(weekStart);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const count = ws.filter((w) => { const d = parseDate(w.date); return d >= start && d < end; }).length;
    weeks.push({ start, count });
  }
  const maxCount = Math.max(1, ...weeks.map((w) => w.count));
  $('#weekly-chart').innerHTML = weeks.map((w) => `
    <div class="bar-col" title="Week of ${w.start.toLocaleDateString()}: ${w.count}">
      <span class="count">${w.count || ''}</span>
      <div class="bar" style="height:${(w.count / maxCount) * 100}%"></div>
      <span class="lbl">${w.start.toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' })}</span>
    </div>`).join('');

  // Exercise selector
  const sel = $('#exercise-select');
  const names = allExerciseNames();
  const prev = sel.value;
  sel.innerHTML = names.length
    ? names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')
    : '<option value="">No exercises yet</option>';
  if (names.includes(prev)) sel.value = prev;
  renderExerciseProgress();
}

$('#exercise-select').addEventListener('change', renderExerciseProgress);

function renderExerciseProgress() {
  const name = $('#exercise-select').value;
  const statsEl = $('#exercise-stats');
  const chartEl = $('#exercise-chart');
  if (!name) {
    statsEl.innerHTML = '';
    chartEl.innerHTML = '<p class="muted">Log some workouts to see your progress here.</p>';
    return;
  }

  // One point per session (date), using the best set of that day
  const byDate = new Map();
  let bestWeight = 0, bestReps = 0, best1RM = 0, totalSets = 0, sessions = 0;
  state.workouts.forEach((w) => w.exercises.filter((e) => e.name === name).forEach((e) => {
    sessions++;
    e.sets.forEach((s) => {
      totalSets++;
      bestWeight = Math.max(bestWeight, s.weight);
      bestReps = Math.max(bestReps, s.reps);
      best1RM = Math.max(best1RM, epley1RM(s.weight, s.reps));
      const cur = byDate.get(w.date) || { weight: 0, reps: 0 };
      byDate.set(w.date, { weight: Math.max(cur.weight, s.weight), reps: Math.max(cur.reps, s.reps) });
    });
  }));

  const bodyweight = bestWeight === 0;
  const u = state.unit;
  statsEl.innerHTML = bodyweight
    ? `<span>Best reps: <b>${bestReps}</b></span><span>Sessions: <b>${sessions}</b></span><span>Total sets: <b>${totalSets}</b></span>`
    : `<span>Heaviest: <b>${fmtNum(bestWeight)} ${u}</b></span><span>Est. 1RM: <b>${fmtNum(best1RM)} ${u}</b></span><span>Sessions: <b>${sessions}</b></span><span>Total sets: <b>${totalSets}</b></span>`;

  const points = [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, v]) => ({ x: date, y: bodyweight ? v.reps : v.weight }));
  chartEl.innerHTML = lineChart(points, bodyweight ? 'reps' : u);
}

function lineChart(points, unit) {
  if (!points.length) return '<p class="muted">No data yet.</p>';
  const W = 600, H = 220, PL = 44, PR = 16, PT = 16, PB = 28;
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min = Math.max(0, min - 5); max += 5; }
  const pad = (max - min) * 0.1;
  min = Math.max(0, min - pad); max += pad;
  const xs = points.map((p) => parseDate(p.x).getTime());
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 86400000 * 3; x1 += 86400000 * 3; }

  const sx = (t) => PL + ((t - x0) / (x1 - x0)) * (W - PL - PR);
  const sy = (v) => H - PB - ((v - min) / (max - min)) * (H - PT - PB);

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const v = min + (max - min) * f;
    const y = sy(v);
    return `<line class="grid" x1="${PL}" x2="${W - PR}" y1="${y}" y2="${y}"/>
            <text x="${PL - 6}" y="${y + 4}" text-anchor="end">${fmtNum(v)}</text>`;
  }).join('');
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${sx(xs[i]).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const dots = points.map((p, i) =>
    `<circle class="dot" cx="${sx(xs[i]).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="4"><title>${fmtDate(p.x)}: ${fmtNum(p.y)} ${unit}</title></circle>`).join('');
  const shortOpts = { day: 'numeric', month: 'short' };
  const xLabels = `
    <text x="${sx(xs[0])}" y="${H - 8}" text-anchor="${points.length > 1 ? 'start' : 'middle'}">${fmtDate(points[0].x, shortOpts)}</text>
    ${points.length > 1 ? `<text x="${sx(xs[xs.length - 1])}" y="${H - 8}" text-anchor="end">${fmtDate(points[points.length - 1].x, shortOpts)}</text>` : ''}`;

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress chart">
    ${gridLines}<path class="line" d="${path}"/>${dots}${xLabels}</svg>`;
}

// ---------- Settings ----------
function renderSettings() {
  $$('#unit-toggle button').forEach((b) => b.classList.toggle('active', b.dataset.unit === state.unit));
}
$('#unit-toggle').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.unit = b.dataset.unit;
  save();
  $$('.unit-label').forEach((el) => { el.textContent = state.unit; });
  renderSettings();
  toast(`Unit set to ${state.unit}`);
});

$('#export-btn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `workouts-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Backup exported');
});

$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.workouts)) throw new Error('bad format');
    const existing = new Set(state.workouts.map((w) => w.id));
    const incoming = data.workouts.filter((w) => w && w.id && w.date && Array.isArray(w.exercises) && !existing.has(w.id));
    state.workouts.push(...incoming);
    if (data.unit) state.unit = data.unit;
    save();
    updateExerciseList();
    renderSettings();
    renderPresets();
    toast(`Imported ${incoming.length} workout${incoming.length === 1 ? '' : 's'}`);
  } catch (_) {
    toast('Could not read that file', true);
  }
  e.target.value = '';
});

$('#clear-btn').addEventListener('click', () => {
  if (!state.workouts.length) return toast('Nothing to delete');
  if (confirm('Delete ALL workouts? This cannot be undone. Consider exporting a backup first.')) {
    state.workouts = [];
    save();
    updateExerciseList();
    resetForm();
    toast('All data deleted');
  }
});

// ---------- Init ----------
updateExerciseList();
resetForm();

// Offline support / installable app (only works when served over https or localhost)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
