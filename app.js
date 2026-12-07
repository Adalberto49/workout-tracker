'use strict';

const STORAGE_KEY = 'workout-tracker-v1';
const DRAFT_KEY = 'workout-tracker-draft-v1';
const BACKUP_REMINDER_MS = 30 * 86400000;
const BACKUP_SNOOZE_MS = 7 * 86400000;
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
    if (data && Array.isArray(data.workouts)) {
      return {
        unit: 'kg',
        restSeconds: 90,
        restSound: true,
        exerciseRest: {},
        exerciseNotes: {},
        ...data,
      };
    }
  } catch (_) { /* ignore */ }
  return { unit: 'kg', restSeconds: 90, restSound: true, exerciseRest: {}, exerciseNotes: {} };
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
function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}
function fmtDuration(sec) {
  if (!sec || sec <= 0) return '';
  const m = Math.round(sec / 60);
  if (m < 1) return '< 1 min';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

let toastTimer;
function toast(msg, type = '') {
  const t = $('#toast');
  t.textContent = msg;
  const kind = type === true ? 'error' : (type || '');
  t.classList.toggle('error', kind === 'error');
  t.classList.toggle('pr', kind === 'pr');
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), kind === 'pr' ? 3200 : 2200);
}

// ---------- Workout timer ----------
let workoutStartMs = null;
let workoutElapsedSec = 0;
let workoutTick = null;

function currentWorkoutSeconds() {
  if (workoutStartMs !== null) {
    return workoutElapsedSec + Math.floor((Date.now() - workoutStartMs) / 1000);
  }
  return workoutElapsedSec;
}

function renderWorkoutClock() {
  const running = workoutStartMs !== null;
  const sec = currentWorkoutSeconds();
  const btn = $('#start-workout');
  const clock = $('#workout-clock');
  if (editingId) {
    btn.classList.add('hidden');
    clock.classList.add('hidden');
    return;
  }
  btn.classList.remove('hidden');
  if (running) {
    btn.textContent = '⏸ Pause';
    clock.classList.remove('hidden');
    $('#workout-clock-time').textContent = fmtClock(sec);
  } else if (sec > 0) {
    btn.textContent = '▶ Resume';
    clock.classList.remove('hidden');
    $('#workout-clock-time').textContent = fmtClock(sec);
  } else {
    btn.textContent = '▶ Start workout';
    clock.classList.add('hidden');
  }
}

function startWorkoutTimer() {
  if (editingId || workoutStartMs !== null) return;
  workoutStartMs = Date.now();
  clearInterval(workoutTick);
  workoutTick = setInterval(renderWorkoutClock, 1000);
  renderWorkoutClock();
  saveDraft();
}

function pauseWorkoutTimer() {
  if (workoutStartMs === null) return;
  workoutElapsedSec = currentWorkoutSeconds();
  workoutStartMs = null;
  clearInterval(workoutTick);
  workoutTick = null;
  renderWorkoutClock();
  saveDraft();
}

function resetWorkoutTimer() {
  workoutStartMs = null;
  workoutElapsedSec = 0;
  clearInterval(workoutTick);
  workoutTick = null;
  renderWorkoutClock();
}

$('#start-workout').addEventListener('click', () => {
  if (workoutStartMs !== null) pauseWorkoutTimer();
  else startWorkoutTimer();
});

// ---------- Rest timer ----------
let restEndMs = 0;
let restTotalSec = 0;
let restTick = null;
let restHideTimeout = null;
let audioCtx = null;

function playRestBeep() {
  if (!state.restSound) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    [0, 0.22].forEach((offset) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      const t = audioCtx.currentTime + offset;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  } catch (_) { /* ignore audio errors */ }
}

function startRestTimer(seconds = state.restSeconds) {
  if (!seconds || seconds <= 0) return;
  clearInterval(restTick);
  clearTimeout(restHideTimeout);
  restTotalSec = seconds;
  restEndMs = Date.now() + seconds * 1000;
  $('#rest-bar').classList.remove('hidden', 'finished');
  $('#rest-label').textContent = 'Rest';
  document.body.classList.add('rest-active');
  updateRestTimer();
  restTick = setInterval(updateRestTimer, 250);
}

function updateRestTimer() {
  const remMs = restEndMs - Date.now();
  if (remMs <= 0) {
    clearInterval(restTick);
    restTick = null;
    $('#rest-time').textContent = '0:00';
    $('#rest-progress').style.width = '0%';
    $('#rest-label').textContent = 'Rest done!';
    $('#rest-bar').classList.add('finished');
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    playRestBeep();
    restHideTimeout = setTimeout(stopRestTimer, 3500);
    return;
  }
  const remSec = Math.ceil(remMs / 1000);
  $('#rest-time').textContent = fmtClock(remSec);
  const pct = Math.max(0, Math.min(100, (remMs / (restTotalSec * 1000)) * 100));
  $('#rest-progress').style.width = `${pct}%`;
}

function adjustRestTimer(deltaSec) {
  if (!restEndMs) return;
  const now = Date.now();
  restEndMs = Math.max(now + 1000, restEndMs + deltaSec * 1000);
  restTotalSec = Math.max(restTotalSec, Math.ceil((restEndMs - now) / 1000));
  $('#rest-bar').classList.remove('finished');
  $('#rest-label').textContent = 'Rest';
  clearTimeout(restHideTimeout);
  if (!restTick) restTick = setInterval(updateRestTimer, 250);
  updateRestTimer();
}

function stopRestTimer() {
  clearInterval(restTick);
  clearTimeout(restHideTimeout);
  restTick = null;
  restEndMs = 0;
  $('#rest-bar').classList.add('hidden');
  $('#rest-bar').classList.remove('finished');
  document.body.classList.remove('rest-active');
}

$('#rest-bar').addEventListener('click', (e) => {
  const adj = e.target.closest('[data-rest]');
  if (adj) { adjustRestTimer(parseInt(adj.dataset.rest, 10)); return; }
  if (e.target.closest('#rest-skip') || $('#rest-bar').classList.contains('finished')) {
    stopRestTimer();
  }
});

// ---------- Personal records & smart suggestions ----------
function getExerciseBests(name, excludeId = editingId) {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  let bestWeight = 0, best1RM = 0, bestReps = 0, sessions = 0;
  state.workouts.forEach((w) => {
    if (w.id === excludeId) return;
    w.exercises.forEach((e) => {
      if (e.name.trim().toLowerCase() !== key) return;
      sessions++;
      e.sets.forEach((s) => {
        bestWeight = Math.max(bestWeight, s.weight);
        bestReps = Math.max(bestReps, s.reps);
        best1RM = Math.max(best1RM, epley1RM(s.weight, s.reps));
      });
    });
  });
  return sessions > 0 ? { bestWeight, best1RM, bestReps, sessions } : null;
}

function isSetPR(name, weight, reps, excludeId = editingId) {
  if (reps <= 0 && weight <= 0) return null;
  const best = getExerciseBests(name, excludeId);
  if (!best) return null; // need a prior session to beat
  if (weight > 0) {
    if (weight > best.bestWeight) return { type: 'weight', label: `${fmtNum(weight)} ${state.unit}` };
    const est = epley1RM(weight, reps);
    if (est > best.best1RM + 0.05) return { type: '1rm', label: `${fmtNum(weight)}×${reps} (est. 1RM ${fmtNum(est)} ${state.unit})` };
  } else if (best.bestWeight === 0 && reps > best.bestReps) {
    return { type: 'reps', label: `${reps} reps` };
  }
  return null;
}

function computeSuggestion(lastExercise) {
  const sets = lastExercise.sets.filter((s) => s.reps > 0 || s.weight > 0);
  if (!sets.length) return null;
  const maxWeight = Math.max(...sets.map((s) => s.weight));
  if (maxWeight > 0) {
    const working = sets.filter((s) => s.weight === maxWeight);
    const minReps = Math.min(...working.map((s) => s.reps));
    const maxReps = Math.max(...working.map((s) => s.reps));
    const step = state.unit === 'lb' ? 5 : 2.5;
    // If all working sets hit the same reps (or stayed at 8+), suggest adding weight
    if ((working.length >= 2 && minReps === maxReps && minReps >= 5) || (working.length === 1 && minReps >= 8) || minReps >= 10) {
      const nextWeight = Math.round((maxWeight + step) * 10) / 10;
      return {
        label: `Try ${fmtNum(nextWeight)} ${state.unit} (+${step})`,
        weight: nextWeight,
        reps: null,
      };
    }
    // Otherwise suggest matching the top reps across sets
    const targetReps = maxReps > minReps ? maxReps : minReps + 1;
    return {
      label: `Try ${fmtNum(maxWeight)} ${state.unit} × ${targetReps}`,
      weight: maxWeight,
      reps: targetReps,
    };
  }
  // Bodyweight: suggest +1 rep
  const topReps = Math.max(...sets.map((s) => s.reps));
  return {
    label: `Try ${topReps + 1} reps (+1)`,
    weight: null,
    reps: topReps + 1,
  };
}

function findWorkoutPRs(data, excludeId = editingId) {
  const prs = [];
  data.exercises.forEach((e) => {
    const best = getExerciseBests(e.name, excludeId);
    if (!best) return;
    let maxW = 0, max1RM = 0, maxR = 0;
    e.sets.forEach((s) => {
      maxW = Math.max(maxW, s.weight);
      maxR = Math.max(maxR, s.reps);
      max1RM = Math.max(max1RM, epley1RM(s.weight, s.reps));
    });
    if (maxW > 0) {
      if (maxW > best.bestWeight) prs.push(`${e.name} (${fmtNum(maxW)} ${state.unit})`);
      else if (max1RM > best.best1RM + 0.05) prs.push(`${e.name} (est. 1RM)`);
    } else if (best.bestWeight === 0 && maxR > best.bestReps) {
      prs.push(`${e.name} (${maxR} reps)`);
    }
  });
  return prs;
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
let restoringDraft = false;

function getExerciseRest(card) {
  const sel = $('.ex-rest', card);
  if (sel && sel.value !== '') return parseInt(sel.value, 10);
  const name = $('.ex-name', card).value.trim().toLowerCase();
  if (name && state.exerciseRest && state.exerciseRest[name] !== undefined) {
    return state.exerciseRest[name];
  }
  return state.restSeconds;
}

function syncExerciseExtras(card, preferSavedNote = false) {
  const name = $('.ex-name', card).value.trim().toLowerCase();
  const restSel = $('.ex-rest', card);
  const noteEl = $('.ex-note', card);
  if (name && state.exerciseRest && state.exerciseRest[name] !== undefined && !restSel.dataset.manual) {
    restSel.value = String(state.exerciseRest[name]);
  }
  restSel.classList.toggle('custom', restSel.value !== '');
  if (preferSavedNote && name && !noteEl.value.trim() && state.exerciseNotes && state.exerciseNotes[name]) {
    noteEl.value = state.exerciseNotes[name];
  }
}

function updateReorderButtons() {
  const cards = $$('#exercises .exercise');
  cards.forEach((c, i) => {
    $('.move-up', c).disabled = i === 0;
    $('.move-down', c).disabled = i === cards.length - 1;
  });
}

function addExerciseRow(ex = { name: '', note: '', sets: [{}] }) {
  const frag = $('#exercise-tpl').content.cloneNode(true);
  const card = $('.exercise', frag);
  const nameEl = $('.ex-name', card);
  const noteEl = $('.ex-note', card);
  const restSel = $('.ex-rest', card);

  nameEl.value = ex.name || '';
  const key = (ex.name || '').trim().toLowerCase();
  noteEl.value = ex.note !== undefined ? ex.note : (key && state.exerciseNotes?.[key] ? state.exerciseNotes[key] : '');

  if (ex.rest !== undefined && ex.rest !== '') {
    restSel.value = String(ex.rest);
    restSel.dataset.manual = '1';
  } else if (key && state.exerciseRest && state.exerciseRest[key] !== undefined) {
    restSel.value = String(state.exerciseRest[key]);
  }
  restSel.classList.toggle('custom', restSel.value !== '');

  $('.unit-label', card).textContent = state.unit;
  const setsEl = $('.sets', card);
  (ex.sets && ex.sets.length ? ex.sets : [{}]).forEach((s) => addSetRow(setsEl, s));

  $('.add-set', card).addEventListener('click', () => {
    const last = setsEl.lastElementChild;
    addSetRow(setsEl, last ? { weight: $('.weight', last).value, reps: $('.reps', last).value } : {});
    saveDraft();
  });
  $('.move-up', card).addEventListener('click', () => {
    if (card.previousElementSibling) {
      card.parentElement.insertBefore(card, card.previousElementSibling);
      updateReorderButtons();
      saveDraft();
    }
  });
  $('.move-down', card).addEventListener('click', () => {
    if (card.nextElementSibling) {
      card.parentElement.insertBefore(card.nextElementSibling, card);
      updateReorderButtons();
      saveDraft();
    }
  });
  $('.remove-ex', card).addEventListener('click', () => {
    card.remove();
    updateReorderButtons();
    updateSetProgress();
    saveDraft();
  });
  nameEl.addEventListener('input', () => {
    syncExerciseExtras(card, true);
    updateLastTime(card);
    refreshCardPRs(card);
    saveDraft();
  });
  noteEl.addEventListener('input', saveDraft);
  restSel.addEventListener('change', () => {
    restSel.dataset.manual = '1';
    restSel.classList.toggle('custom', restSel.value !== '');
    const k = nameEl.value.trim().toLowerCase();
    if (k) {
      if (!state.exerciseRest) state.exerciseRest = {};
      if (restSel.value === '') delete state.exerciseRest[k];
      else state.exerciseRest[k] = parseInt(restSel.value, 10);
      save();
    }
    saveDraft();
  });

  $('#exercises').appendChild(card);
  updateLastTime(card);
  updateReorderButtons();
  updateSetProgress();
  return card;
}

// Shows "Last time: 60×8, 60×8" + smart suggestion button under an exercise
function updateLastTime(card) {
  const name = $('.ex-name', card).value.trim().toLowerCase();
  const el = $('.last-time', card);
  if (!name) { el.innerHTML = ''; return; }
  for (const w of sortedWorkouts()) {
    if (w.id === editingId) continue;
    const ex = w.exercises.find((e) => e.name.trim().toLowerCase() === name);
    if (ex) {
      const sets = ex.sets.map((s) => (s.weight ? `${fmtNum(s.weight)}×${s.reps}` : `${s.reps} reps`)).join(', ');
      const sug = computeSuggestion(ex);
      el.innerHTML = `<span>Last time (${relDate(w.date)}): <b>${esc(sets)}</b></span>`
        + (sug ? `<button type="button" class="suggest-btn">💡 ${esc(sug.label)}</button>` : '');
      if (sug) {
        $('.suggest-btn', el).addEventListener('click', () => {
          const targets = $$('.set:not(.done)', card);
          const rows = targets.length ? targets : $$('.set', card);
          rows.forEach((r) => {
            if (sug.weight !== null) $('.weight', r).value = sug.weight;
            if (sug.reps !== null) $('.reps', r).value = sug.reps;
          });
          refreshCardPRs(card);
          saveDraft();
          toast(`Applied: ${sug.label}`);
        });
      }
      return;
    }
  }
  el.innerHTML = '';
}

function updateSetProgress() {
  const all = $$('#exercises .set');
  const done = $$('#exercises .set.done');
  const el = $('#set-progress');
  if (!el) return;
  el.textContent = done.length > 0 ? `${done.length} / ${all.length} sets done` : '';
}

function refreshSetPR(row, notify = false) {
  const card = row.closest('.exercise');
  if (!card) return;
  const name = $('.ex-name', card).value.trim();
  const weight = parseFloat($('.weight', row).value) || 0;
  const reps = parseInt($('.reps', row).value, 10) || 0;
  const pr = row.classList.contains('done') ? isSetPR(name, weight, reps) : null;
  row.classList.toggle('pr', !!pr);
  const numEl = $('.set-num', row);
  if (pr) {
    numEl.textContent = '🏆';
    numEl.title = `Personal record: ${pr.label}`;
    if (notify) toast(`🏆 New ${name} PR! ${pr.label}`, 'pr');
  } else {
    numEl.title = '';
    renumber(row.parentElement);
  }
}

function refreshCardPRs(card) {
  $$('.set', card).forEach((r) => refreshSetPR(r, false));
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
    <button type="button" class="done-btn" aria-label="Mark set done" aria-pressed="false">✓</button>
    <button type="button" class="icon remove-set" aria-label="Remove set">✕</button>`;
  $('.weight', row).value = s.weight ?? '';
  $('.reps', row).value = s.reps ?? '';

  const doneBtn = $('.done-btn', row);
  if (s.done) {
    row.classList.add('done');
    doneBtn.setAttribute('aria-pressed', 'true');
  }
  doneBtn.addEventListener('click', () => {
    const nowDone = !row.classList.contains('done');
    row.classList.toggle('done', nowDone);
    doneBtn.setAttribute('aria-pressed', String(nowDone));
    if (nowDone) {
      if (!editingId && workoutStartMs === null) startWorkoutTimer();
      refreshSetPR(row, true);
      const restSec = getExerciseRest(row.closest('.exercise'));
      if (restSec > 0) startRestTimer(restSec);
    } else {
      refreshSetPR(row, false);
    }
    updateSetProgress();
    saveDraft();
  });

  ['.weight', '.reps'].forEach((sel) => {
    $(sel, row).addEventListener('input', () => {
      if (row.classList.contains('done')) refreshSetPR(row, false);
      saveDraft();
    });
  });

  $('.remove-set', row).addEventListener('click', () => {
    row.remove();
    renumber(setsEl);
    updateSetProgress();
    saveDraft();
  });
  setsEl.appendChild(row);
  renumber(setsEl);
  updateSetProgress();
}

function renumber(setsEl) {
  if (!setsEl) return;
  [...setsEl.children].forEach((r, i) => {
    if (!r.classList.contains('pr')) $('.set-num', r).textContent = i + 1;
  });
}

function collectForm() {
  const exercises = $$('#exercises .exercise').map((card) => {
    const note = $('.ex-note', card).value.trim();
    return {
      name: $('.ex-name', card).value.trim(),
      ...(note ? { note } : {}),
      sets: $$('.set', card)
        .map((r) => ({
          weight: parseFloat($('.weight', r).value) || 0,
          reps: parseInt($('.reps', r).value, 10) || 0,
        }))
        .filter((s) => s.reps > 0 || s.weight > 0),
    };
  }).filter((e) => e.name && e.sets.length);

  return {
    name: $('#w-name').value.trim() || 'Workout',
    date: $('#w-date').value || today(),
    notes: $('#w-notes').value.trim(),
    exercises,
  };
}

// ---------- Auto-save draft ----------
function saveDraft() {
  if (restoringDraft) return;
  const exercises = $$('#exercises .exercise').map((card) => ({
    name: $('.ex-name', card).value,
    note: $('.ex-note', card).value,
    rest: $('.ex-rest', card).value,
    sets: $$('.set', card).map((r) => ({
      weight: $('.weight', r).value,
      reps: $('.reps', r).value,
      done: r.classList.contains('done'),
    })),
  }));
  const name = $('#w-name').value;
  const notes = $('#w-notes').value;
  const hasContent = formMode !== 'new'
    || workoutStartMs !== null
    || workoutElapsedSec > 0
    || name.trim() !== ''
    || notes.trim() !== ''
    || exercises.length > 1
    || exercises.some((e) => e.name.trim() || e.note.trim() || e.sets.some((s) => s.weight !== '' || s.reps !== '' || s.done));
  if (!hasContent) {
    clearDraft();
    return;
  }
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      editingId,
      formMode,
      name,
      date: $('#w-date').value,
      notes,
      workoutStartMs,
      workoutElapsedSec,
      exercises,
    }));
  } catch (_) { /* ignore storage quota errors */ }
}

function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch (_) { /* ignore */ }
}

function restoreDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.exercises) || !d.exercises.length) return false;
    restoringDraft = true;
    editingId = d.editingId || null;
    formMode = d.formMode || 'new';
    $('#w-name').value = d.name || '';
    $('#w-date').value = d.date || today();
    $('#w-notes').value = d.notes || '';
    $('#exercises').innerHTML = '';
    d.exercises.forEach((e) => {
      const card = addExerciseRow(e);
      refreshCardPRs(card);
    });
    $('#form-title').textContent = formMode === 'edit' ? 'Edit workout' : (formMode === 'copy' && d.name ? d.name : 'New workout');
    $('#save-btn').textContent = formMode === 'edit' ? 'Update workout' : 'Save workout';
    if (formMode !== 'new') {
      $('#cancel-edit').textContent = formMode === 'edit' ? 'Cancel edit' : 'Start blank';
      $('#cancel-edit').classList.remove('hidden');
    } else {
      $('#cancel-edit').classList.add('hidden');
    }
    workoutElapsedSec = d.workoutElapsedSec || 0;
    workoutStartMs = d.workoutStartMs || null;
    clearInterval(workoutTick);
    if (workoutStartMs !== null) {
      workoutTick = setInterval(renderWorkoutClock, 1000);
    }
    renderWorkoutClock();
    renderPresets();
    updateSetProgress();
    restoringDraft = false;
    toast('Restored your in-progress workout');
    return true;
  } catch (_) {
    restoringDraft = false;
    clearDraft();
    return false;
  }
}

['#w-name', '#w-date', '#w-notes'].forEach((sel) => {
  $(sel).addEventListener('input', saveDraft);
});

function resetForm() {
  editingId = null;
  formMode = 'new';
  clearDraft();
  resetWorkoutTimer();
  stopRestTimer();
  $('#workout-form').reset();
  $('#w-date').value = today();
  $('#exercises').innerHTML = '';
  addExerciseRow();
  $('#form-title').textContent = 'New workout';
  $('#save-btn').textContent = 'Save workout';
  $('#cancel-edit').classList.add('hidden');
  renderPresets();
  updateSetProgress();
}

function loadIntoForm(w, asCopy) {
  editingId = asCopy ? null : w.id;
  formMode = asCopy ? 'copy' : 'edit';
  resetWorkoutTimer();
  stopRestTimer();
  $('#w-name').value = w.name;
  $('#w-date').value = asCopy ? today() : w.date;
  $('#w-notes').value = asCopy ? '' : (w.notes || '');
  $('#exercises').innerHTML = '';
  w.exercises.forEach((e) => addExerciseRow({
    name: e.name,
    note: e.note !== undefined ? e.note : undefined,
    sets: e.sets.map((s) => ({ ...s })),
  }));
  $('#form-title').textContent = asCopy ? w.name : 'Edit workout';
  $('#save-btn').textContent = asCopy ? 'Save workout' : 'Update workout';
  $('#cancel-edit').textContent = asCopy ? 'Start blank' : 'Cancel edit';
  $('#cancel-edit').classList.remove('hidden');
  showTab('log');
  renderPresets();
  updateSetProgress();
  if (asCopy) {
    startWorkoutTimer();
    toast('Loaded last session — tick sets as you go');
  }
  saveDraft();
}

$('#add-exercise').addEventListener('click', () => {
  const card = addExerciseRow();
  $('.ex-name', card).focus();
  saveDraft();
});
$('#cancel-edit').addEventListener('click', resetForm);

$('#workout-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = collectForm();
  if (!data.exercises.length) {
    toast('Add at least one exercise with a set', 'error');
    return;
  }
  // Remember per-exercise notes for next time
  if (!state.exerciseNotes) state.exerciseNotes = {};
  data.exercises.forEach((ex) => {
    const k = ex.name.trim().toLowerCase();
    if (ex.note) state.exerciseNotes[k] = ex.note;
    else delete state.exerciseNotes[k];
  });
  const prs = findWorkoutPRs(data, editingId);
  if (editingId) {
    const i = state.workouts.findIndex((w) => w.id === editingId);
    if (i >= 0) state.workouts[i] = { ...state.workouts[i], ...data, prs };
    toast('Workout updated ✓');
  } else {
    const duration = currentWorkoutSeconds();
    state.workouts.push({
      id: uid(),
      createdAt: Date.now(),
      ...data,
      ...(duration > 0 ? { duration } : {}),
      ...(prs.length ? { prs } : {}),
    });
    if (prs.length) {
      toast(`Workout saved 💪 · 🏆 ${prs.length} new PR${prs.length === 1 ? '' : 's'}!`, 'pr');
    } else {
      toast('Workout saved 💪');
    }
  }
  // Logging a workout with a previously removed name brings its preset back
  state.hiddenPresets = (state.hiddenPresets || []).filter((k) => k !== presetKey(data.name));
  save();
  updateExerciseList();
  resetForm();
  renderBackupBanner();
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
        ${w.duration ? `<span>⏱ ${fmtDuration(w.duration)}</span>` : ''}
        ${w.prs && w.prs.length ? `<span class="pr-badge" title="${esc(w.prs.join(', '))}">🏆 ${w.prs.length} PR${w.prs.length === 1 ? '' : 's'}</span>` : ''}
      </div>
      <ul>
        ${w.exercises.map((e) => `
          <li>
            <div class="ex-info">
              <span>${esc(e.name)}</span>
              ${e.note ? `<span class="ex-note-text">${esc(e.note)}</span>` : ''}
            </div>
            <span class="sets-summary">${e.sets.map((s) => s.weight ? `${fmtNum(s.weight)}×${s.reps}` : `${s.reps} reps`).join(', ')}</span>
          </li>`).join('')}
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

  const timed = ws.filter((w) => w.duration > 0);
  const avgDur = timed.length ? timed.reduce((s, w) => s + w.duration, 0) / timed.length : 0;

  $('#stats').innerHTML = [
    [ws.length, 'Total workouts'],
    [thisWeek, 'This week'],
    [last30, 'Last 30 days'],
    [`${streak} wk`, 'Weekly streak'],
    [`${fmtNum(totalVol)}`, `Total volume (${state.unit})`],
    ...(avgDur ? [[fmtDuration(avgDur), 'Avg duration']] : []),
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

// ---------- Settings, backup reminder & CSV ----------
function renderBackupBanner() {
  const banner = $('#backup-banner');
  if (!banner) return;
  if (state.workouts.length < 5) {
    banner.classList.add('hidden');
    return;
  }
  const now = Date.now();
  const oldest = Math.min(...state.workouts.map((w) => w.createdAt || parseDate(w.date).getTime()));
  const lastRef = Math.max(state.lastBackupAt || 0, oldest);
  const overdue = (now - lastRef) > BACKUP_REMINDER_MS;
  const snoozed = state.backupDismissedAt && (now - state.backupDismissedAt) < BACKUP_SNOOZE_MS;
  banner.classList.toggle('hidden', !overdue || snoozed);
}

function renderSettings() {
  $$('#unit-toggle button').forEach((b) => b.classList.toggle('active', b.dataset.unit === state.unit));
  $('#rest-select').value = String(state.restSeconds ?? 90);
  $('#sound-toggle').checked = state.restSound !== false;
  const statusEl = $('#backup-status');
  if (statusEl) {
    statusEl.textContent = state.lastBackupAt
      ? `Last backup: ${relDate(toISODate(new Date(state.lastBackupAt)))}`
      : 'No backup exported yet.';
  }
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `workouts-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  state.lastBackupAt = Date.now();
  save();
  renderBackupBanner();
  renderSettings();
  toast('Backup exported');
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCSV() {
  if (!state.workouts.length) return toast('No workouts to export', 'error');
  const rows = [['Date', 'Workout', 'Duration (min)', 'Exercise', 'Exercise Note', 'Set', 'Weight', 'Unit', 'Reps', 'Workout Notes']];
  sortedWorkouts().forEach((w) => {
    const dur = w.duration ? Math.round(w.duration / 60) : '';
    w.exercises.forEach((e) => {
      e.sets.forEach((s, idx) => {
        rows.push([w.date, w.name, dur, e.name, e.note || '', idx + 1, s.weight, state.unit, s.reps, w.notes || '']);
      });
    });
  });
  const csv = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `workouts-${today()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('CSV exported');
}

$('#unit-toggle').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.unit = b.dataset.unit;
  save();
  $$('.unit-label').forEach((el) => { el.textContent = state.unit; });
  $$('#exercises .exercise').forEach((card) => updateLastTime(card));
  renderSettings();
  toast(`Unit set to ${state.unit}`);
});

$('#rest-select').addEventListener('change', (e) => {
  state.restSeconds = parseInt(e.target.value, 10) || 0;
  save();
  toast(state.restSeconds ? `Rest timer set to ${fmtClock(state.restSeconds)}` : 'Rest timer turned off');
});

$('#sound-toggle').addEventListener('change', (e) => {
  state.restSound = e.target.checked;
  save();
  if (state.restSound) playRestBeep();
});

$('#export-btn').addEventListener('click', exportBackup);
$('#export-csv-btn').addEventListener('click', exportCSV);
$('#banner-export').addEventListener('click', exportBackup);
$('#banner-dismiss').addEventListener('click', () => {
  state.backupDismissedAt = Date.now();
  save();
  renderBackupBanner();
  toast('We’ll remind you again next week');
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
if (!restoreDraft()) resetForm();
renderBackupBanner();

// Offline support / installable app (only works when served over https or localhost)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
