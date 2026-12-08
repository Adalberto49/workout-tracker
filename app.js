'use strict';

const STORAGE_KEY = 'workout-tracker-v1';
const DRAFT_KEY = 'workout-tracker-draft-v1';
const SYNC_KEY = 'workout-tracker-sync-v1';
const GIST_FILE = 'workout-tracker-data.json';
const GIST_DESC = 'Workout Tracker Cloud Backup';
const BACKUP_REMINDER_MS = 30 * 86400000;
const BACKUP_SNOOZE_MS = 7 * 86400000;
const DEFAULT_EXERCISES = [
  'Bench Press', 'Incline Bench Press', 'Squat', 'Front Squat', 'Deadlift', 'Romanian Deadlift',
  'Overhead Press', 'Barbell Row', 'Pull-up', 'Chin-up', 'Push-up', 'Dip', 'Lunge',
  'Bicep Curl', 'Tricep Extension', 'Leg Press', 'Leg Curl', 'Leg Extension',
  'Lat Pulldown', 'Seated Cable Row', 'Lateral Raise', 'Calf Raise', 'Hip Thrust',
  'Plank', 'Running', 'Cycling', 'Rowing', 'Incline Walk', 'Jump Rope', 'Stairmaster', 'Dead Hang',
];
const CARDIO_NAMES = new Set([
  'plank', 'side plank', 'running', 'run', 'cycling', 'bike', 'rowing', 'row',
  'walking', 'walk', 'incline walk', 'swimming', 'swim', 'stairmaster',
  'elliptical', 'jump rope', 'dead hang', 'wall sit', 'treadmill', 'hiit', 'cardio',
]);
const WEEKDAYS = [
  { d: 1, short: 'Mon', full: 'Monday' },
  { d: 2, short: 'Tue', full: 'Tuesday' },
  { d: 3, short: 'Wed', full: 'Wednesday' },
  { d: 4, short: 'Thu', full: 'Thursday' },
  { d: 5, short: 'Fri', full: 'Friday' },
  { d: 6, short: 'Sat', full: 'Saturday' },
  { d: 0, short: 'Sun', full: 'Sunday' },
];
const mkSets = (n, reps) => Array.from({ length: n }, () => ({ weight: '', reps }));
const STARTER_SPLITS = {
  ppl: {
    label: 'Push / Pull / Legs',
    schedule: { 1: 'Push', 2: 'Pull', 3: 'Legs', 5: 'Push', 6: 'Pull' },
    templates: {
      Push: [
        { name: 'Bench Press', sets: mkSets(3, 8) },
        { name: 'Incline Bench Press', sets: mkSets(3, 10) },
        { name: 'Overhead Press', sets: mkSets(3, 8) },
        { name: 'Lateral Raise', sets: mkSets(3, 12) },
        { name: 'Tricep Extension', sets: mkSets(3, 12) },
      ],
      Pull: [
        { name: 'Pull-up', sets: mkSets(3, 8) },
        { name: 'Barbell Row', sets: mkSets(3, 8) },
        { name: 'Lat Pulldown', sets: mkSets(3, 10) },
        { name: 'Seated Cable Row', sets: mkSets(3, 10) },
        { name: 'Bicep Curl', sets: mkSets(3, 12) },
      ],
      Legs: [
        { name: 'Squat', sets: mkSets(3, 8) },
        { name: 'Romanian Deadlift', sets: mkSets(3, 8) },
        { name: 'Leg Press', sets: mkSets(3, 10) },
        { name: 'Leg Curl', sets: mkSets(3, 12) },
        { name: 'Calf Raise', sets: mkSets(3, 15) },
      ],
    },
  },
  ul: {
    label: 'Upper / Lower',
    schedule: { 1: 'Upper', 2: 'Lower', 4: 'Upper', 5: 'Lower' },
    templates: {
      Upper: [
        { name: 'Bench Press', sets: mkSets(3, 8) },
        { name: 'Barbell Row', sets: mkSets(3, 8) },
        { name: 'Overhead Press', sets: mkSets(3, 10) },
        { name: 'Lat Pulldown', sets: mkSets(3, 10) },
        { name: 'Bicep Curl', sets: mkSets(3, 12) },
        { name: 'Tricep Extension', sets: mkSets(3, 12) },
      ],
      Lower: [
        { name: 'Squat', sets: mkSets(3, 8) },
        { name: 'Romanian Deadlift', sets: mkSets(3, 8) },
        { name: 'Lunge', sets: mkSets(3, 10) },
        { name: 'Leg Curl', sets: mkSets(3, 12) },
        { name: 'Calf Raise', sets: mkSets(3, 15) },
      ],
    },
  },
  fb: {
    label: 'Full Body (3×)',
    schedule: { 1: 'Full Body A', 3: 'Full Body B', 5: 'Full Body A' },
    templates: {
      'Full Body A': [
        { name: 'Squat', sets: mkSets(3, 8) },
        { name: 'Bench Press', sets: mkSets(3, 8) },
        { name: 'Barbell Row', sets: mkSets(3, 8) },
        { name: 'Lateral Raise', sets: mkSets(3, 12) },
        { name: 'Plank', type: 'cardio', sets: [{ weight: 1, reps: '' }, { weight: 1, reps: '' }] },
      ],
      'Full Body B': [
        { name: 'Deadlift', sets: mkSets(3, 5) },
        { name: 'Overhead Press', sets: mkSets(3, 8) },
        { name: 'Lat Pulldown', sets: mkSets(3, 10) },
        { name: 'Lunge', sets: mkSets(3, 10) },
        { name: 'Bicep Curl', sets: mkSets(3, 12) },
      ],
    },
  },
  bro: {
    label: '5-Day Split',
    schedule: { 1: 'Chest', 2: 'Back', 3: 'Legs', 4: 'Shoulders', 5: 'Arms' },
    templates: {
      Chest: [
        { name: 'Bench Press', sets: mkSets(4, 8) },
        { name: 'Incline Bench Press', sets: mkSets(3, 10) },
        { name: 'Dip', sets: mkSets(3, 10) },
        { name: 'Push-up', sets: mkSets(3, 15) },
      ],
      Back: [
        { name: 'Deadlift', sets: mkSets(3, 5) },
        { name: 'Pull-up', sets: mkSets(3, 8) },
        { name: 'Barbell Row', sets: mkSets(3, 10) },
        { name: 'Seated Cable Row', sets: mkSets(3, 12) },
      ],
      Legs: [
        { name: 'Squat', sets: mkSets(4, 8) },
        { name: 'Leg Press', sets: mkSets(3, 10) },
        { name: 'Leg Extension', sets: mkSets(3, 12) },
        { name: 'Leg Curl', sets: mkSets(3, 12) },
        { name: 'Calf Raise', sets: mkSets(3, 15) },
      ],
      Shoulders: [
        { name: 'Overhead Press', sets: mkSets(4, 8) },
        { name: 'Lateral Raise', sets: mkSets(4, 12) },
      ],
      Arms: [
        { name: 'Bicep Curl', sets: mkSets(4, 10) },
        { name: 'Tricep Extension', sets: mkSets(4, 10) },
        { name: 'Dip', sets: mkSets(3, 12) },
      ],
    },
  },
};

// ---------- State ----------
let state = load();
let editingId = null;
let editingTemplateKey = null;
let templateReturnTab = 'log';
let formMode = 'new'; // 'new' | 'copy' | 'edit' | 'template'
let muscleRange = 'week'; // 'week' | '30d'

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
        exerciseMuscle: {},
        schedule: {},
        templates: {},
        bodyweight: [],
        deletedIds: [],
        ...data,
      };
    }
  } catch (_) { /* ignore */ }
  return {
    workouts: [],
    unit: 'kg',
    restSeconds: 90,
    restSound: true,
    exerciseRest: {},
    exerciseNotes: {},
    exerciseMuscle: {},
    schedule: {},
    templates: {},
    bodyweight: [],
    deletedIds: [],
  };
}
function save(skipCloud = false) {
  if (!skipCloud) state.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (!skipCloud && typeof scheduleCloudSync === 'function') scheduleCloudSync();
}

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
const distUnit = () => (state.unit === 'lb' ? 'mi' : 'km');
const isCardioEx = (e) => e && e.type === 'cardio';
function formatSet(s, cardio = false) {
  if (cardio) {
    const parts = [];
    if (s.weight > 0) parts.push(`${fmtNum(s.weight)} min`);
    if (s.reps > 0) parts.push(`${fmtNum(s.reps)} ${distUnit()}`);
    return parts.join(' · ') || '0 min';
  }
  return s.weight ? `${fmtNum(s.weight)}×${s.reps}` : `${s.reps} reps`;
}
function workoutVolume(w) {
  return w.exercises.reduce((sum, e) => (
    isCardioEx(e) ? sum : sum + e.sets.reduce((s, set) => s + set.weight * set.reps, 0)
  ), 0);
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
// toast('Saved') · toast('Oops', 'error') · toast('Deleted', '', { action: 'Undo', onAction: fn })
function toast(msg, type = '', opts = {}) {
  const t = $('#toast');
  t.innerHTML = '';
  const text = document.createElement('span');
  text.textContent = msg;
  t.appendChild(text);
  if (opts.action && typeof opts.onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = opts.action;
    btn.addEventListener('click', () => {
      clearTimeout(toastTimer);
      t.classList.remove('show');
      opts.onAction();
    }, { once: true });
    t.appendChild(btn);
  }
  const kind = type === true ? 'error' : (type || '');
  t.classList.toggle('error', kind === 'error');
  t.classList.toggle('pr', kind === 'pr');
  t.classList.toggle('has-action', !!opts.action);
  t.classList.add('show');
  clearTimeout(toastTimer);
  const ms = opts.action ? 5000 : (kind === 'pr' ? 3200 : 2200);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- Keep screen awake during a workout ----------
let wakeLock = null;
let wakeWanted = false;

async function acquireWakeLock() {
  wakeWanted = true;
  if (!('wakeLock' in navigator) || wakeLock || document.visibilityState !== 'visible') return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch (_) { /* not supported or denied (e.g. low power mode) */ }
}

function releaseWakeLock() {
  wakeWanted = false;
  if (wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}

// iOS/Android drop the lock when the app is backgrounded — grab it again on return
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wakeWanted) acquireWakeLock();
});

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
  acquireWakeLock();
  saveDraft();
}

function pauseWorkoutTimer() {
  if (workoutStartMs === null) return;
  workoutElapsedSec = currentWorkoutSeconds();
  workoutStartMs = null;
  clearInterval(workoutTick);
  workoutTick = null;
  renderWorkoutClock();
  releaseWakeLock();
  saveDraft();
}

function resetWorkoutTimer() {
  workoutStartMs = null;
  workoutElapsedSec = 0;
  clearInterval(workoutTick);
  workoutTick = null;
  renderWorkoutClock();
  releaseWakeLock();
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

function isSetPR(name, weight, reps, excludeId = editingId, cardio = false) {
  if (reps <= 0 && weight <= 0) return null;
  const best = getExerciseBests(name, excludeId);
  if (!best) return null; // need a prior session to beat
  if (cardio) {
    if (reps > 0 && reps > best.bestReps) return { type: 'dist', label: `${fmtNum(reps)} ${distUnit()}` };
    if (weight > 0 && weight > best.bestWeight) return { type: 'time', label: `${fmtNum(weight)} min` };
    return null;
  }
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
  if (isCardioEx(lastExercise)) {
    const maxDist = Math.max(...sets.map((s) => s.reps));
    const maxMin = Math.max(...sets.map((s) => s.weight));
    if (maxDist > 0) {
      const nextDist = Math.round((maxDist + 0.5) * 10) / 10;
      return { label: `Try ${fmtNum(nextDist)} ${distUnit()} (+0.5)`, weight: null, reps: nextDist };
    }
    const stepMin = maxMin >= 10 ? 2 : 0.5;
    const nextMin = Math.round((maxMin + stepMin) * 10) / 10;
    return { label: `Try ${fmtNum(nextMin)} min (+${stepMin})`, weight: nextMin, reps: null };
  }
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
    if (isCardioEx(e)) {
      if (maxR > 0 && maxR > best.bestReps) prs.push(`${e.name} (${fmtNum(maxR)} ${distUnit()})`);
      else if (maxW > 0 && maxW > best.bestWeight) prs.push(`${e.name} (${fmtNum(maxW)} min)`);
    } else if (maxW > 0) {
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

function applyExerciseType(card) {
  const typeSel = $('.ex-type', card);
  const cardio = typeSel.value === 'cardio';
  typeSel.classList.toggle('cardio-on', cardio);
  $('.col1-label', card).textContent = cardio ? 'Min' : state.unit;
  $('.col2-label', card).textContent = cardio ? distUnit() : 'Reps';
  $$('.set', card).forEach((r) => {
    $('.x', r).textContent = cardio ? '·' : '×';
    const unitWord = cardio ? 'minutes' : 'weight';
    $('.step-down', r)?.setAttribute('aria-label', `Decrease ${unitWord}`);
    $('.step-up', r)?.setAttribute('aria-label', `Increase ${unitWord}`);
    const wIn = $('.weight', r);
    const rIn = $('.reps', r);
    wIn.setAttribute('aria-label', cardio ? 'Minutes' : 'Weight');
    rIn.setAttribute('aria-label', cardio ? 'Distance' : 'Reps');
    rIn.setAttribute('inputmode', cardio ? 'decimal' : 'numeric');
    rIn.step = cardio ? 'any' : '1';
    rIn.placeholder = cardio ? 'opt' : '0';
  });
}

function syncExerciseExtras(card, preferSavedNote = false) {
  const name = $('.ex-name', card).value.trim().toLowerCase();
  const restSel = $('.ex-rest', card);
  const typeSel = $('.ex-type', card);
  const noteEl = $('.ex-note', card);
  if (name && !typeSel.dataset.manual) {
    typeSel.value = CARDIO_NAMES.has(name) ? 'cardio' : 'weights';
    applyExerciseType(card);
  }
  if (name && state.exerciseRest && state.exerciseRest[name] !== undefined && !restSel.dataset.manual) {
    restSel.value = String(state.exerciseRest[name]);
  }
  restSel.classList.toggle('custom', restSel.value !== '');
  if (preferSavedNote && name && !noteEl.value.trim() && state.exerciseNotes && state.exerciseNotes[name]) {
    noteEl.value = state.exerciseNotes[name];
  }
}

const MUSCLE_GROUPS = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'];
let expandedMuscle = null;

function classifyMuscle(name) {
  const raw = (name || '').trim().toLowerCase();
  if (!raw) return null;
  if (state.exerciseMuscle && state.exerciseMuscle[raw] !== undefined) {
    return state.exerciseMuscle[raw] || null;
  }
  const n = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Check Shoulders before Chest/Back so "rear delt fly", "reverse fly", "seated bench shoulder press" go to Shoulders
  if (/rear delt|reverse fly|reverse pec|shoulder|overhead|ohp|military|lateral raise|front raise|arnold|upright|face pull|ramen|upazov|predpazov|zadni delt/.test(n)) return 'Shoulders';
  if (/romanian|rdl|squat|lunge|leg press|legpress|leg curl|leg ext|calf|calves|hip thrust|glute|hamstring|quad|split squat|step.?up|goblet|hack|adduct|abduct|drep|vypad|predkop|zakop|lytk|hyzd|stehn|noh/.test(n)) return 'Legs';
  if (/bench|chest|\bpec\b|pec deck|chest fly|cable fly|dumbbell fly|flye|push.?up|incline press|decline press|cable cross|prsa|hrudnik|klik|rozpaz/.test(n)) return 'Chest';
  if (/deadlift|pull.?up|chin.?up|row|\blat\b|pulldown|pullover|back|shrug|hyperext|zada|shyb|pritah|vesl|mrtvy tah/.test(n)) return 'Back';
  if (/bicep|tricep|curl|skull|dip|pushdown|extension|preacher|hammer|wrist|forearm|paz|ruce|kladiv|francouz/.test(n)) return 'Arms';
  if (/plank|crunch|sit.?up|\bab\b|\babs\b|core|leg raise|russian|twist|dead bug|hollow|pallof|wall sit|brich|prkno|zkracovac/.test(n)) return 'Core';
  return null;
}

function updateReorderButtons() {
  const cards = $$('#exercises .exercise');
  cards.forEach((c, i) => {
    $('.move-up', c).disabled = i === 0;
    $('.move-down', c).disabled = i === cards.length - 1;
  });
  updateSupersetUI();
}

function updateSupersetUI() {
  const cards = $$('#exercises .exercise');
  // Clear orphaned single-card supersets
  cards.forEach((c, i) => {
    const ss = c.dataset.ss || '';
    if (!ss) return;
    const prevSame = i > 0 && cards[i - 1].dataset.ss === ss;
    const nextSame = i < cards.length - 1 && cards[i + 1].dataset.ss === ss;
    if (!prevSame && !nextSame) c.dataset.ss = '';
  });
  cards.forEach((c, i) => {
    const ss = c.dataset.ss || '';
    const prevSame = !!ss && i > 0 && cards[i - 1].dataset.ss === ss;
    const nextSame = !!ss && i < cards.length - 1 && cards[i + 1].dataset.ss === ss;
    c.classList.toggle('in-superset', !!ss);
    c.classList.toggle('ss-joined-prev', prevSame);
    c.classList.toggle('ss-joined-next', nextSame);
    $('.ss-tag', c).classList.toggle('hidden', !ss || prevSame);
    const linkBtn = $('.link-ss', c);
    linkBtn.disabled = i === cards.length - 1;
    linkBtn.classList.toggle('active', nextSame);
    linkBtn.title = nextSame ? 'Unlink superset' : 'Superset with next exercise';
  });
}

function toggleSupersetWithNext(card) {
  const next = card.nextElementSibling;
  if (!next || !next.classList.contains('exercise')) return;
  const curSS = card.dataset.ss || '';
  const nextSS = next.dataset.ss || '';
  if (curSS && curSS === nextSS) {
    // Unlink between card and next
    next.dataset.ss = '';
    toast('Superset unlinked');
  } else {
    const groupId = curSS || nextSS || `ss-${uid()}`;
    card.dataset.ss = groupId;
    next.dataset.ss = groupId;
    toast('Linked as superset 🔗');
  }
  updateSupersetUI();
  saveDraft();
}

function addExerciseRow(ex = { name: '', note: '', type: 'weights', sets: [{}] }) {
  const frag = $('#exercise-tpl').content.cloneNode(true);
  const card = $('.exercise', frag);
  const nameEl = $('.ex-name', card);
  const noteEl = $('.ex-note', card);
  const typeSel = $('.ex-type', card);
  const restSel = $('.ex-rest', card);

  nameEl.value = ex.name || '';
  card.dataset.ss = ex.superset || '';
  const key = (ex.name || '').trim().toLowerCase();
  noteEl.value = ex.note !== undefined ? ex.note : (key && state.exerciseNotes?.[key] ? state.exerciseNotes[key] : '');

  if (ex.type) {
    typeSel.value = ex.type;
    typeSel.dataset.manual = '1';
  } else if (key && CARDIO_NAMES.has(key)) {
    typeSel.value = 'cardio';
  }

  if (ex.rest !== undefined && ex.rest !== '') {
    restSel.value = String(ex.rest);
    restSel.dataset.manual = '1';
  } else if (key && state.exerciseRest && state.exerciseRest[key] !== undefined) {
    restSel.value = String(state.exerciseRest[key]);
  }
  restSel.classList.toggle('custom', restSel.value !== '');

  const setsEl = $('.sets', card);
  (ex.sets && ex.sets.length ? ex.sets : [{}]).forEach((s) => addSetRow(setsEl, s));
  applyExerciseType(card);

  $('.add-set', card).addEventListener('click', () => {
    const last = setsEl.lastElementChild;
    addSetRow(setsEl, last ? { weight: $('.weight', last).value, reps: $('.reps', last).value } : {});
    applyExerciseType(card);
    updateCollapse(card);
    saveDraft();
  });
  $('.ex-summary', card).addEventListener('click', () => {
    card.dataset.userExpanded = '1';
    updateCollapse(card);
  });
  $('.link-ss', card).addEventListener('click', () => toggleSupersetWithNext(card));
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
    const parent = card.parentElement;
    const nextSibling = card.nextElementSibling;
    const exName = $('.ex-name', card).value.trim();
    card.remove();
    updateReorderButtons();
    updateSetProgress();
    saveDraft();
    toast(exName ? `Removed ${exName}` : 'Exercise removed', '', {
      action: 'Undo',
      onAction: () => {
        parent.insertBefore(card, nextSibling && nextSibling.parentElement === parent ? nextSibling : null);
        updateReorderButtons();
        updateSetProgress();
        saveDraft();
      },
    });
  });
  nameEl.addEventListener('input', () => {
    syncExerciseExtras(card, true);
    updateLastTime(card);
    refreshCardPRs(card);
    saveDraft();
  });
  noteEl.addEventListener('input', saveDraft);
  typeSel.addEventListener('change', () => {
    typeSel.dataset.manual = '1';
    applyExerciseType(card);
    refreshCardPRs(card);
    saveDraft();
  });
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
  updateCollapse(card);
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
      const sets = ex.sets.map((s) => formatSet(s, isCardioEx(ex))).join(', ');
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
  const cardio = $('.ex-type', card).value === 'cardio';
  const weight = parseFloat($('.weight', row).value) || 0;
  const reps = (cardio ? parseFloat($('.reps', row).value) : parseInt($('.reps', row).value, 10)) || 0;
  const pr = row.classList.contains('done') ? isSetPR(name, weight, reps, editingId, cardio) : null;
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

// ---------- Presets, starter splits & weekly schedule ----------
// Each distinct workout name becomes a preset, using its most recent session
// (or a starter template if you picked a split and haven't logged it yet).
const presetKey = (name) => name.trim().toLowerCase();

function lastSetsForExercise(name) {
  const key = (name || '').trim().toLowerCase();
  if (!key) return null;
  for (const w of sortedWorkouts()) {
    const ex = w.exercises.find((e) => e.name.trim().toLowerCase() === key);
    if (ex && ex.sets.length) return ex.sets.map((s) => ({ ...s }));
  }
  return null;
}

function hydrateTemplate(tpl) {
  return {
    ...tpl,
    exercises: tpl.exercises.map((ex) => {
      const prev = lastSetsForExercise(ex.name);
      // Keep template's set count, filling in last time's weights/reps if available
      const sets = ex.sets && ex.sets.length
        ? ex.sets.map((s, idx) => {
            if (s.weight || s.reps) return { ...s };
            if (prev) return { ...(prev[idx] || prev[prev.length - 1]) };
            return { ...s };
          })
        : (prev || [{}]);
      return { ...ex, sets };
    }),
  };
}

function getPresets() {
  const hidden = new Set(state.hiddenPresets || []);
  const map = new Map();
  // User-edited templates take priority for routine structure
  Object.entries(state.templates || {}).forEach(([key, tpl]) => {
    if (hidden.has(key) || !tpl.edited) return;
    const latest = sortedWorkouts().find((w) => presetKey(w.name) === key);
    map.set(key, {
      key,
      workout: hydrateTemplate(tpl),
      rawTemplate: tpl,
      lastDate: latest ? latest.date : null,
      isTemplate: true,
    });
  });
  sortedWorkouts().forEach((w) => {
    const key = presetKey(w.name);
    if (hidden.has(key) || map.has(key)) return;
    map.set(key, { key, workout: w, rawTemplate: null, lastDate: w.date, isTemplate: false });
  });
  Object.entries(state.templates || {}).forEach(([key, tpl]) => {
    if (hidden.has(key) || map.has(key)) return;
    map.set(key, { key, workout: hydrateTemplate(tpl), rawTemplate: tpl, lastDate: null, isTemplate: true });
  });
  return [...map.values()];
}

function findPresetByName(name) {
  const key = presetKey(name);
  const tpl = state.templates && state.templates[key];
  if (tpl && tpl.edited) return hydrateTemplate(tpl);
  const w = sortedWorkouts().find((x) => presetKey(x.name) === key);
  if (w) return w;
  if (tpl) return hydrateTemplate(tpl);
  return { name, exercises: [{ name: '', sets: [{}] }] };
}

function renderTodayPlan() {
  const el = $('#today-plan');
  if (!el) return;
  if (formMode !== 'new') {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  const sched = state.schedule || {};
  const hasAny = Object.values(sched).some((v) => v && v.trim());
  if (!hasAny) {
    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="today-card rest-day">
        <div>
          <div class="today-label">Weekly split</div>
          <div class="today-sub">Want your Push/Pull/Legs or weekly routine ready automatically?</div>
        </div>
        <button type="button" class="btn secondary small" id="open-split-setup">Set up split</button>
      </div>`;
    $('#open-split-setup', el).addEventListener('click', () => showTab('settings'));
    return;
  }
  const dow = new Date().getDay();
  const dayInfo = WEEKDAYS.find((x) => x.d === dow);
  const planned = (sched[dow] || '').trim();
  const doneToday = planned && state.workouts.some((w) => w.date === today() && presetKey(w.name) === presetKey(planned));

  el.classList.remove('hidden');
  if (planned) {
    const target = findPresetByName(planned);
    const exList = target.exercises.map((e) => e.name).filter(Boolean).join(', ');
    el.innerHTML = `
      <div class="today-card">
        <div>
          <div class="today-label">${esc(dayInfo.full)}’s plan${doneToday ? ' · Done ✓' : ''}</div>
          <div class="today-title">${esc(planned)}</div>
          ${exList ? `<div class="today-sub">${esc(exList)}</div>` : ''}
        </div>
        <div class="today-actions">
          <button type="button" class="btn primary small" id="start-today-plan">${doneToday ? 'Log again' : `Start ${esc(planned)}`}</button>
          <button type="button" class="btn ghost small" id="edit-today-plan">Edit</button>
        </div>
      </div>`;
    $('#start-today-plan', el).addEventListener('click', () => loadIntoForm(target, true));
    $('#edit-today-plan', el).addEventListener('click', () => showTab('settings'));
  } else {
    el.innerHTML = `
      <div class="today-card rest-day">
        <div>
          <div class="today-label">${esc(dayInfo.full)}</div>
          <div class="today-title">Rest day 🧘</div>
          <div class="today-sub">Recover up, or log an extra session below.</div>
        </div>
        <button type="button" class="btn ghost small" id="edit-today-plan">Edit schedule</button>
      </div>`;
    $('#edit-today-plan', el).addEventListener('click', () => showTab('settings'));
  }
}

function renderPresets() {
  renderTodayPlan();
  const el = $('#presets');
  const list = getPresets();
  if (formMode !== 'new') {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hidden');
  el.innerHTML = `
    <div class="presets-head">
      <h3>${list.length ? 'Saved workouts &amp; routines' : 'Routines'}</h3>
      <button type="button" class="btn ghost small" id="new-routine-btn">+ New routine</button>
    </div>
    ${list.length ? `<div class="preset-grid">
      ${list.map((p) => `
        <div class="preset" data-key="${esc(p.key)}" role="button" tabindex="0">
          <div class="preset-name">${esc(p.workout.name)}</div>
          <div class="preset-meta">${p.workout.exercises.length} exercises · ${p.lastDate ? relDate(p.lastDate) : 'Routine'}</div>
          <div class="preset-ex">${esc(p.workout.exercises.map((e) => e.name).join(', '))}</div>
          <div class="preset-btns">
            <button type="button" class="icon preset-edit" aria-label="Edit routine" title="Edit routine">✏️</button>
            <button type="button" class="icon preset-hide" aria-label="Remove from saved workouts" title="Remove from saved workouts">✕</button>
          </div>
        </div>`).join('')}
    </div>` : ''}`;
}

function onPresetActivate(e) {
  if (e.target.closest('#new-routine-btn')) {
    openTemplateEditor(null, null);
    return;
  }
  const card = e.target.closest('.preset');
  if (!card) return;
  const key = card.dataset.key;
  if (e.target.closest('.preset-hide')) {
    const prevHidden = [...(state.hiddenPresets || [])];
    const label = card.querySelector('.preset-name')?.textContent || 'Workout';
    state.hiddenPresets = [...new Set([...prevHidden, key])];
    save();
    renderPresets();
    toast(`Hid ${label} (history kept)`, '', {
      action: 'Undo',
      onAction: () => {
        state.hiddenPresets = prevHidden;
        save();
        renderPresets();
      },
    });
    return;
  }
  const p = getPresets().find((x) => x.key === key);
  if (!p) return;
  if (e.target.closest('.preset-edit')) {
    openTemplateEditor(p.rawTemplate || p.workout, p.key);
    return;
  }
  loadIntoForm(p.workout, true);
}
$('#presets').addEventListener('click', onPresetActivate);
$('#presets').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPresetActivate(e); }
});

function weightStep(card) {
  if (card && $('.ex-type', card)?.value === 'cardio') return 1; // minutes
  return state.unit === 'lb' ? 5 : 2.5;
}

function addSetRow(setsEl, s = {}) {
  const row = document.createElement('div');
  row.className = 'set';
  row.innerHTML = `
    <span class="set-num"></span>
    <button type="button" class="step-btn step-down" aria-label="Decrease weight" tabindex="-1">−</button>
    <input class="weight" type="number" inputmode="decimal" min="0" step="any" placeholder="0" aria-label="Weight">
    <button type="button" class="step-btn step-up" aria-label="Increase weight" tabindex="-1">+</button>
    <span class="x">×</span>
    <input class="reps" type="number" inputmode="numeric" min="0" step="1" placeholder="0" aria-label="Reps">
    <button type="button" class="done-btn" aria-label="Mark set done" aria-pressed="false">✓</button>
    <button type="button" class="icon remove-set" aria-label="Remove set">✕</button>`;
  $('.weight', row).value = s.weight ?? '';
  $('.reps', row).value = s.reps ?? '';

  // −/+ weight stepper (2.5 kg / 5 lb, or 1 min for cardio)
  const stepWeight = (dir) => {
    const input = $('.weight', row);
    const step = weightStep(row.closest('.exercise'));
    const cur = parseFloat(input.value) || 0;
    const next = Math.max(0, Math.round((cur + dir * step) * 100) / 100);
    input.value = next === 0 ? '' : next;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  $('.step-down', row).addEventListener('click', () => stepWeight(-1));
  $('.step-up', row).addEventListener('click', () => stepWeight(1));

  const doneBtn = $('.done-btn', row);
  if (s.done) {
    row.classList.add('done');
    doneBtn.setAttribute('aria-pressed', 'true');
  }
  doneBtn.addEventListener('click', () => {
    const nowDone = !row.classList.contains('done');
    row.classList.toggle('done', nowDone);
    doneBtn.setAttribute('aria-pressed', String(nowDone));
    const card = row.closest('.exercise');
    if (nowDone) {
      if (!editingId && formMode !== 'template' && workoutStartMs === null) startWorkoutTimer();
      refreshSetPR(row, true);
      const ss = card.dataset.ss || '';
      const nextCard = card.nextElementSibling;
      const setIdx = [...card.querySelectorAll('.set')].indexOf(row);
      // If part of a superset and the next linked exercise still has an unticked set for this round, prompt instead of resting
      if (ss && nextCard && nextCard.dataset.ss === ss) {
        const nextSets = [...nextCard.querySelectorAll('.set')];
        const nextPending = nextSets[setIdx] ? !nextSets[setIdx].classList.contains('done') : nextSets.some((r) => !r.classList.contains('done'));
        if (nextPending) {
          const nextName = $('.ex-name', nextCard).value.trim() || 'next exercise';
          toast(`🔗 Superset → next: ${nextName}`);
        } else {
          const restSec = getExerciseRest(card);
          if (restSec > 0) startRestTimer(restSec);
        }
      } else {
        const restSec = getExerciseRest(card);
        if (restSec > 0) startRestTimer(restSec);
      }
      delete card.dataset.userExpanded; // finishing the last set should collapse it
    } else {
      refreshSetPR(row, false);
    }
    updateCollapse(card);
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
    const card = row.closest('.exercise');
    const nextSibling = row.nextElementSibling;
    row.remove();
    renumber(setsEl);
    updateCollapse(card);
    updateSetProgress();
    saveDraft();
    toast('Set removed', '', {
      action: 'Undo',
      onAction: () => {
        setsEl.insertBefore(row, nextSibling && nextSibling.parentElement === setsEl ? nextSibling : null);
        renumber(setsEl);
        if (row.classList.contains('done')) refreshSetPR(row, false);
        updateCollapse(card);
        updateSetProgress();
        saveDraft();
      },
    });
  });
  setsEl.appendChild(row);
  renumber(setsEl);
  updateSetProgress();
}

// Collapse an exercise to a one-line summary once every set is ticked (tap to expand again)
function updateCollapse(card) {
  if (!card) return;
  const rows = $$('.set', card);
  const allDone = rows.length > 0 && rows.every((r) => r.classList.contains('done'));
  const canCollapse = formMode !== 'edit' && formMode !== 'template';
  const collapsed = canCollapse && allDone && !card.dataset.userExpanded;
  card.classList.toggle('collapsed', collapsed);
  if (!allDone) delete card.dataset.userExpanded;
  const summary = $('.ex-summary', card);
  if (!summary) return;
  if (collapsed) {
    const cardio = $('.ex-type', card).value === 'cardio';
    const name = $('.ex-name', card).value.trim() || 'Exercise';
    const sets = rows.map((r) => formatSet({
      weight: parseFloat($('.weight', r).value) || 0,
      reps: (cardio ? parseFloat($('.reps', r).value) : parseInt($('.reps', r).value, 10)) || 0,
    }, cardio));
    const hasPR = rows.some((r) => r.classList.contains('pr'));
    summary.innerHTML = `
      <span class="ex-summary-check">✓</span>
      <span class="ex-summary-text"><b>${esc(name)}</b>${hasPR ? ' 🏆' : ''}<span class="ex-summary-sets">${esc(sets.join(', '))}</span></span>
      <span class="ex-summary-edit">Edit</span>`;
  }
}

function renumber(setsEl) {
  if (!setsEl) return;
  [...setsEl.children].forEach((r, i) => {
    if (!r.classList.contains('pr')) $('.set-num', r).textContent = i + 1;
  });
}

function collectForm(forTemplate = false) {
  const exercises = $$('#exercises .exercise').map((card) => {
    const note = $('.ex-note', card).value.trim();
    const type = $('.ex-type', card).value === 'cardio' ? 'cardio' : 'weights';
    const superset = card.dataset.ss || '';
    const sets = $$('.set', card).map((r) => ({
      weight: forTemplate ? $('.weight', r).value : (parseFloat($('.weight', r).value) || 0),
      reps: forTemplate ? $('.reps', r).value : ((type === 'cardio' ? parseFloat($('.reps', r).value) : parseInt($('.reps', r).value, 10)) || 0),
    }));
    const validSets = forTemplate ? (sets.length ? sets : [{}]) : sets.filter((s) => s.reps > 0 || s.weight > 0);
    return {
      name: $('.ex-name', card).value.trim(),
      ...(type === 'cardio' ? { type } : {}),
      ...(note ? { note } : {}),
      ...(superset ? { superset } : {}),
      sets: validSets,
    };
  }).filter((e) => e.name && e.sets.length);

  return {
    name: $('#w-name').value.trim() || (forTemplate ? '' : 'Workout'),
    date: $('#w-date').value || today(),
    notes: $('#w-notes').value.trim(),
    exercises,
  };
}

// ---------- Auto-save draft ----------
function saveDraft() {
  if (restoringDraft || formMode === 'template') return;
  const exercises = $$('#exercises .exercise').map((card) => ({
    name: $('.ex-name', card).value,
    note: $('.ex-note', card).value,
    type: $('.ex-type', card).value,
    rest: $('.ex-rest', card).value,
    superset: card.dataset.ss || '',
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
      acquireWakeLock();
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

function setTemplateModeUI(on) {
  $('.session-bar').classList.toggle('hidden', on);
  $('#w-date').closest('.field').classList.toggle('hidden', on);
  $('#w-notes').closest('.field').classList.toggle('hidden', on);
}

function resetForm() {
  editingId = null;
  editingTemplateKey = null;
  formMode = 'new';
  setTemplateModeUI(false);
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

function openTemplateEditor(tpl, key, returnTab = 'log') {
  editingId = null;
  editingTemplateKey = key;
  templateReturnTab = returnTab;
  formMode = 'template';
  setTemplateModeUI(true);
  resetWorkoutTimer();
  stopRestTimer();
  $('#w-name').value = tpl ? tpl.name : '';
  $('#w-date').value = today();
  $('#w-notes').value = '';
  $('#exercises').innerHTML = '';
  if (tpl && tpl.exercises && tpl.exercises.length) {
    tpl.exercises.forEach((e) => addExerciseRow({
      name: e.name,
      type: e.type,
      note: e.note !== undefined ? e.note : undefined,
      superset: e.superset || '',
      sets: e.sets.map((s) => ({ ...s })),
    }));
  } else {
    addExerciseRow();
  }
  $('#form-title').textContent = tpl && tpl.name ? `Edit routine: ${tpl.name}` : 'New routine';
  $('#save-btn').textContent = 'Save routine';
  $('#cancel-edit').textContent = 'Cancel';
  $('#cancel-edit').classList.remove('hidden');
  showTab('log');
  renderPresets();
  if (!tpl || !tpl.name) $('#w-name').focus();
}

function loadIntoForm(w, asCopy) {
  editingId = asCopy ? null : w.id;
  editingTemplateKey = null;
  formMode = asCopy ? 'copy' : 'edit';
  setTemplateModeUI(false);
  resetWorkoutTimer();
  stopRestTimer();
  $('#w-name').value = w.name;
  $('#w-date').value = asCopy ? today() : w.date;
  $('#w-notes').value = asCopy ? '' : (w.notes || '');
  $('#exercises').innerHTML = '';
  w.exercises.forEach((e) => addExerciseRow({
    name: e.name,
    type: e.type,
    note: e.note !== undefined ? e.note : undefined,
    superset: e.superset || '',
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
$('#cancel-edit').addEventListener('click', () => {
  const back = formMode === 'template' ? templateReturnTab : null;
  resetForm();
  if (back && back !== 'log') showTab(back);
});

$('#workout-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (formMode === 'template') {
    const data = collectForm(true);
    if (!data.name) {
      toast('Give your routine a name (e.g. Push day)', 'error');
      $('#w-name').focus();
      return;
    }
    if (!data.exercises.length) {
      toast('Add at least one exercise to the routine', 'error');
      return;
    }
    const newKey = presetKey(data.name);
    if (!state.templates) state.templates = {};
    if (editingTemplateKey && editingTemplateKey !== newKey) {
      delete state.templates[editingTemplateKey];
      // Update any schedule days referencing the old routine name
      Object.entries(state.schedule || {}).forEach(([day, val]) => {
        if (val && presetKey(val) === editingTemplateKey) state.schedule[day] = data.name;
      });
    }
    state.templates[newKey] = {
      name: data.name,
      edited: true,
      exercises: data.exercises,
    };
    state.hiddenPresets = (state.hiddenPresets || []).filter((k) => k !== newKey);
    save();
    updateExerciseList();
    const back = templateReturnTab;
    resetForm();
    if (back && back !== 'log') showTab(back);
    toast(`Routine “${data.name}” saved ✓`);
    return;
  }

  const data = collectForm(false);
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
  let savedWorkout = null;
  if (editingId) {
    const i = state.workouts.findIndex((w) => w.id === editingId);
    if (i >= 0) state.workouts[i] = { ...state.workouts[i], ...data, prs, updatedAt: Date.now() };
    toast('Workout updated ✓');
  } else {
    const duration = currentWorkoutSeconds();
    savedWorkout = {
      id: uid(),
      createdAt: Date.now(),
      ...data,
      ...(duration > 0 ? { duration } : {}),
      ...(prs.length ? { prs } : {}),
    };
    state.workouts.push(savedWorkout);
  }
  // Logging a workout with a previously removed name brings its preset back
  state.hiddenPresets = (state.hiddenPresets || []).filter((k) => k !== presetKey(data.name));
  save();
  updateExerciseList();
  resetForm();
  renderBackupBanner();
  showTab('history');
  if (savedWorkout) showWorkoutSummary(savedWorkout);
});

// ---------- Post-workout summary modal ----------
let lastSummaryText = '';

function showWorkoutSummary(w) {
  const prs = w.prs || [];
  const vol = workoutVolume(w);
  const sets = setCount(w);
  const exCount = w.exercises.length;

  $('#summary-badge').textContent = prs.length ? '🏆' : '💪';
  $('#summary-title').textContent = prs.length
    ? `${prs.length} New PR${prs.length === 1 ? '' : 's'}!`
    : 'Workout complete!';
  $('#summary-sub').textContent = `${w.name} · ${fmtDate(w.date, { weekday: 'short', day: 'numeric', month: 'short' })}`;

  const tiles = [
    [sets, `Set${sets === 1 ? '' : 's'}`],
    [exCount, `Exercise${exCount === 1 ? '' : 's'}`],
  ];
  if (vol > 0) tiles.push([`${fmtNum(vol)} ${state.unit}`, 'Volume']);
  if (w.duration) tiles.push([fmtDuration(w.duration), 'Duration']);
  else tiles.push([state.workouts.length, 'Total workouts']);

  $('#summary-stats').innerHTML = tiles
    .map(([v, l]) => `<div class="summary-stat"><div class="v">${v}</div><div class="l">${l}</div></div>`)
    .join('');

  const prBox = $('#summary-prs');
  if (prs.length) {
    prBox.classList.remove('hidden');
    prBox.innerHTML = `<strong>🏆 Personal records</strong><ul>${prs.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
  } else {
    prBox.classList.add('hidden');
    prBox.innerHTML = '';
  }

  const mCounts = new Map();
  w.exercises.forEach((e) => {
    const m = classifyMuscle(e.name);
    if (m && (!isCardioEx(e) || m === 'Core')) mCounts.set(m, (mCounts.get(m) || 0) + e.sets.length);
  });
  $('#summary-muscles').innerHTML = [...mCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([m, n]) => `<span class="muscle-pill">${m} <b>${n}</b></span>`)
    .join('');

  const lines = [
    `🏋️ ${w.name} (${fmtDate(w.date, { day: 'numeric', month: 'short' })})`,
    `${exCount} exercises · ${sets} sets${vol > 0 ? ` · ${fmtNum(vol)} ${state.unit}` : ''}${w.duration ? ` · ${fmtDuration(w.duration)}` : ''}`,
    ...w.exercises.map((e) => `• ${e.name}: ${e.sets.map((s) => formatSet(s, isCardioEx(e))).join(', ')}`),
    ...(prs.length ? [`🏆 PRs: ${prs.join(', ')}`] : []),
  ];
  lastSummaryText = lines.join('\n');

  $('#summary-modal').classList.remove('hidden');
}

function closeWorkoutSummary() {
  $('#summary-modal').classList.add('hidden');
}

$('#summary-close').addEventListener('click', closeWorkoutSummary);
$('#summary-modal').addEventListener('click', (e) => {
  if (e.target === $('#summary-modal')) closeWorkoutSummary();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#summary-modal').classList.contains('hidden')) closeWorkoutSummary();
});
$('#summary-share').addEventListener('click', async () => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(lastSummaryText);
      toast('Summary copied to clipboard ✓');
    } else if (navigator.share) {
      await navigator.share({ text: lastSummaryText });
    }
  } catch (_) {
    toast('Could not copy summary', 'error');
  }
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

  const wNames = new Map();
  state.workouts.forEach((w) => wNames.set(presetKey(w.name), w.name));
  Object.entries(state.templates || {}).forEach(([k, t]) => { if (!wNames.has(k)) wNames.set(k, t.name); });
  $('#workout-names').innerHTML = [...wNames.values()].map((n) => `<option value="${esc(n)}">`).join('');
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
          <li class="${e.superset ? 'in-ss' : ''}">
            <div class="ex-info">
              <span>${esc(e.name)}${e.superset ? '<span class="ss-pill">🔗</span>' : ''}</span>
              ${e.note ? `<span class="ex-note-text">${esc(e.note)}</span>` : ''}
            </div>
            <span class="sets-summary">${e.sets.map((s) => formatSet(s, isCardioEx(e))).join(', ')}</span>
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
  if (action === 'delete') {
    const idx = state.workouts.indexOf(w);
    state.workouts = state.workouts.filter((x) => x.id !== id);
    state.deletedIds = [...new Set([...(state.deletedIds || []), id])].slice(-200);
    if (editingId === id) resetForm();
    save();
    updateExerciseList();
    renderPresets();
    renderHistory();
    toast(`Deleted ${w.name}`, '', {
      action: 'Undo',
      onAction: () => {
        if (state.workouts.some((x) => x.id === w.id)) return;
        state.deletedIds = (state.deletedIds || []).filter((x) => x !== w.id);
        state.workouts.splice(Math.min(idx, state.workouts.length), 0, w);
        save();
        updateExerciseList();
        renderPresets();
        renderHistory();
        toast('Workout restored ✓');
      },
    });
  }
});

// ---------- Progress, calendar & bodyweight ----------
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let calSelectedDate = null;

function renderCalendar() {
  const monthDate = new Date(calYear, calMonth, 1);
  $('#cal-month').textContent = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const byDate = new Map();
  state.workouts.forEach((w) => {
    if (!byDate.has(w.date)) byDate.set(w.date, []);
    byDate.get(w.date).push(w);
  });

  const firstDow = (monthDate.getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const todayIso = today();

  let html = '';
  for (let i = 0; i < firstDow; i++) html += '<div class="cal-day empty"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const list = byDate.get(iso);
    const cls = [
      'cal-day',
      iso === todayIso ? 'today' : '',
      list ? 'trained' : '',
      calSelectedDate === iso ? 'selected' : '',
    ].filter(Boolean).join(' ');
    html += `<button type="button" class="${cls}" ${list ? `data-date="${iso}" title="${esc(list.map((w) => w.name).join(', '))}"` : 'disabled'}>
      <span>${d}</span>${list ? '<span class="cal-dot"></span>' : ''}
    </button>`;
  }
  $('#cal-grid').innerHTML = html;

  const detail = $('#cal-detail');
  const selList = calSelectedDate ? byDate.get(calSelectedDate) : null;
  if (!selList || !selList.length) {
    detail.classList.add('hidden');
    detail.innerHTML = '';
    return;
  }
  detail.classList.remove('hidden');
  detail.innerHTML = selList.map((w) => `
    <div class="cal-detail-item">
      <div class="cal-detail-title">
        <span>${esc(w.name)}${w.duration ? ` · ⏱ ${fmtDuration(w.duration)}` : ''}</span>
        <span class="muted">${fmtDate(w.date, { day: 'numeric', month: 'short' })}</span>
      </div>
      <div class="cal-detail-ex">${w.exercises.map((e) => `${esc(e.name)} (${e.sets.map((s) => formatSet(s, isCardioEx(e))).join(', ')})`).join(' · ')}</div>
    </div>`).join('');
}

$('#cal-prev').addEventListener('click', () => {
  calMonth--;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  calSelectedDate = null;
  renderCalendar();
});
$('#cal-next').addEventListener('click', () => {
  calMonth++;
  if (calMonth > 11) { calMonth = 0; calYear++; }
  calSelectedDate = null;
  renderCalendar();
});
$('#cal-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-date]');
  if (!btn) return;
  calSelectedDate = calSelectedDate === btn.dataset.date ? null : btn.dataset.date;
  renderCalendar();
});

function renderBodyweight() {
  $('.bw-unit').textContent = state.unit;
  if (!$('#bw-date').value) $('#bw-date').value = today();
  const list = [...(state.bodyweight || [])].sort((a, b) => a.date.localeCompare(b.date));
  const statsEl = $('#bw-stats');
  const chartEl = $('#bw-chart');
  const listEl = $('#bw-list');

  if (!list.length) {
    statsEl.innerHTML = '';
    chartEl.innerHTML = '<p class="muted">Log your weight above to track trends over time.</p>';
    listEl.innerHTML = '';
    return;
  }
  const latest = list[list.length - 1];
  const first = list[0];
  const diff = Math.round((latest.weight - first.weight) * 10) / 10;
  const diffText = diff === 0 ? '0' : `${diff > 0 ? '+' : ''}${fmtNum(diff)} ${state.unit}`;
  const minW = Math.min(...list.map((x) => x.weight));
  const maxW = Math.max(...list.map((x) => x.weight));

  statsEl.innerHTML = `
    <span>Latest: <b>${fmtNum(latest.weight)} ${state.unit}</b></span>
    ${list.length > 1 ? `<span>Change: <b>${diffText}</b></span><span>Range: <b>${fmtNum(minW)}–${fmtNum(maxW)} ${state.unit}</b></span>` : ''}`;
  chartEl.innerHTML = lineChart(list.map((x) => ({ x: x.date, y: x.weight })), state.unit);
  listEl.innerHTML = [...list].reverse().slice(0, 6).map((x) => `
    <div class="bw-row">
      <span class="bw-date">${fmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      <span class="bw-weight">${fmtNum(x.weight)} ${state.unit}</span>
      <button type="button" class="icon" data-bw-del="${x.id}" aria-label="Delete weight entry">✕</button>
    </div>`).join('');
}

$('#bw-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const date = $('#bw-date').value || today();
  const weight = parseFloat($('#bw-val').value);
  if (!weight || weight <= 0) return;
  if (!state.bodyweight) state.bodyweight = [];
  const existing = state.bodyweight.find((x) => x.date === date);
  if (existing) existing.weight = weight;
  else state.bodyweight.push({ id: uid(), date, weight });
  save();
  $('#bw-val').value = '';
  renderBodyweight();
  toast(`Logged ${fmtNum(weight)} ${state.unit}`);
});

$('#bw-list').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-bw-del]');
  if (!btn) return;
  const removed = (state.bodyweight || []).find((x) => x.id === btn.dataset.bwDel);
  state.bodyweight = (state.bodyweight || []).filter((x) => x.id !== btn.dataset.bwDel);
  save();
  renderBodyweight();
  toast('Entry removed', '', {
    action: 'Undo',
    onAction: () => {
      if (!removed) return;
      state.bodyweight.push(removed);
      save();
      renderBodyweight();
    },
  });
});

function renderMuscleChart() {
  const el = $('#muscle-chart');
  if (!el) return;
  const now = new Date();
  const cutoff = muscleRange === 'week'
    ? startOfWeek(now)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);

  const counts = Object.fromEntries([...MUSCLE_GROUPS, 'Other'].map((m) => [m, 0]));
  const breakdown = Object.fromEntries([...MUSCLE_GROUPS, 'Other'].map((m) => [m, new Map()]));
  let total = 0;

  state.workouts.forEach((w) => {
    if (parseDate(w.date) < cutoff) return;
    w.exercises.forEach((e) => {
      const key = e.name.trim().toLowerCase();
      if (state.exerciseMuscle && state.exerciseMuscle[key] === '') return; // explicitly ignored
      const m = classifyMuscle(e.name);
      if (isCardioEx(e) && m !== 'Core') return;
      const bucket = m || 'Other';
      counts[bucket] += e.sets.length;
      const prev = breakdown[bucket].get(key) || { name: e.name, sets: 0 };
      prev.sets += e.sets.length;
      breakdown[bucket].set(key, prev);
      total += e.sets.length;
    });
  });

  if (total === 0) {
    el.innerHTML = `<p class="muted">No sets logged ${muscleRange === 'week' ? 'this week' : 'in the last 30 days'} yet.</p>`;
    return;
  }

  const groupsToShow = [...MUSCLE_GROUPS, ...(counts.Other > 0 ? ['Other'] : [])];
  const targetMax = muscleRange === 'week' ? 16 : 50;
  const scale = Math.max(targetMax, ...groupsToShow.map((m) => counts[m]));
  const lowThresh = muscleRange === 'week' ? 6 : 20;

  el.innerHTML = groupsToShow.map((m) => {
    const n = counts[m];
    const pct = Math.min(100, (n / scale) * 100);
    const open = expandedMuscle === m && n > 0;
    const fillCls = m === 'Other' ? ' other' : (n > 0 && n < lowThresh ? ' low' : '');
    const items = open ? [...breakdown[m].entries()].sort((a, b) => b[1].sets - a[1].sets) : [];
    return `
      <div class="muscle-group">
        <button type="button" class="muscle-row${n > 0 ? ' clickable' : ''}" data-muscle="${m}" ${n > 0 ? '' : 'disabled'}>
          <span class="muscle-name">${m}${n > 0 ? (open ? ' ▴' : ' ▾') : ''}</span>
          <div class="muscle-track"><div class="muscle-fill${fillCls}" style="width:${pct}%"></div></div>
          <span class="muscle-count">${n} set${n === 1 ? '' : 's'}</span>
        </button>
        ${open ? `<div class="muscle-detail">
          ${items.map(([key, info]) => `
            <div class="muscle-ex-row">
              <span class="muscle-ex-name">${esc(info.name)} <span>(${info.sets})</span></span>
              <select data-ex-muscle="${esc(key)}" aria-label="Muscle group for ${esc(info.name)}">
                ${MUSCLE_GROUPS.map((g) => `<option value="${g}"${m === g ? ' selected' : ''}>${g}</option>`).join('')}
                <option value="Other"${m === 'Other' ? ' selected' : ''}>Other</option>
                <option value="">Ignore</option>
              </select>
            </div>`).join('')}
        </div>` : ''}
      </div>`;
  }).join('') + `<div class="muscle-hint">${muscleRange === 'week' ? 'Target: 10–20 sets/wk · ' : ''}Tap any muscle group to see or fix its exercises.</div>`;
}

$('#muscle-chart').addEventListener('click', (e) => {
  const row = e.target.closest('.muscle-row[data-muscle]');
  if (!row || row.disabled) return;
  const m = row.dataset.muscle;
  expandedMuscle = expandedMuscle === m ? null : m;
  renderMuscleChart();
});

$('#muscle-chart').addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-ex-muscle]');
  if (!sel) return;
  if (!state.exerciseMuscle) state.exerciseMuscle = {};
  const val = sel.value;
  if (val === 'Other') delete state.exerciseMuscle[sel.dataset.exMuscle];
  else state.exerciseMuscle[sel.dataset.exMuscle] = val;
  save();
  renderMuscleChart();
  toast(val ? `Moved to ${val}` : 'Hidden from muscle chart');
});

$('#muscle-range').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-range]');
  if (!b) return;
  muscleRange = b.dataset.range;
  $$('#muscle-range button').forEach((btn) => btn.classList.toggle('active', btn.dataset.range === muscleRange));
  renderMuscleChart();
});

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

  renderMuscleChart();
  renderCalendar();
  renderBodyweight();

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
  let bestWeight = 0, bestReps = 0, best1RM = 0, totalSets = 0, sessions = 0, cardioCount = 0;
  state.workouts.forEach((w) => w.exercises.filter((e) => e.name === name).forEach((e) => {
    sessions++;
    if (isCardioEx(e)) cardioCount++;
    e.sets.forEach((s) => {
      totalSets++;
      bestWeight = Math.max(bestWeight, s.weight);
      bestReps = Math.max(bestReps, s.reps);
      best1RM = Math.max(best1RM, epley1RM(s.weight, s.reps));
      const cur = byDate.get(w.date) || { weight: 0, reps: 0 };
      byDate.set(w.date, { weight: Math.max(cur.weight, s.weight), reps: Math.max(cur.reps, s.reps) });
    });
  }));

  const isCardio = cardioCount > 0 && cardioCount >= sessions / 2;
  const u = state.unit;
  if (isCardio) {
    const useDist = bestReps > 0;
    statsEl.innerHTML = `
      ${bestWeight > 0 ? `<span>Longest: <b>${fmtNum(bestWeight)} min</b></span>` : ''}
      ${bestReps > 0 ? `<span>Farthest: <b>${fmtNum(bestReps)} ${distUnit()}</b></span>` : ''}
      <span>Sessions: <b>${sessions}</b></span>`;
    const points = [...byDate.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, v]) => ({ x: date, y: useDist ? v.reps : v.weight }));
    chartEl.innerHTML = lineChart(points, useDist ? distUnit() : 'min');
    return;
  }

  const bodyweight = bestWeight === 0;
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
  const syncCfg = loadSyncCfg();
  if (state.workouts.length < 5 || (syncCfg && syncCfg.token)) {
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

function getTemplateExerciseCount(name) {
  const key = presetKey(name);
  if (!key) return 0;
  const tpl = state.templates && state.templates[key];
  if (tpl && tpl.exercises) return tpl.exercises.filter((e) => e.name).length;
  const w = sortedWorkouts().find((x) => presetKey(x.name) === key);
  return w ? w.exercises.length : 0;
}

function renderScheduleEditor() {
  const el = $('#schedule-editor');
  if (!el) return;
  const sched = state.schedule || {};
  const todayDow = new Date().getDay();
  el.innerHTML = WEEKDAYS.map(({ d, short }) => {
    const val = (sched[d] || '').trim();
    const count = getTemplateExerciseCount(val);
    return `
      <div class="sched-row">
        <span class="sched-day${d === todayDow ? ' today' : ''}">${short}</span>
        <input type="text" data-day="${d}" list="workout-names" value="${esc(val)}" placeholder="Rest day" />
        <button type="button" class="btn secondary sched-ex-btn${val && !count ? ' empty' : ''}" data-edit-day="${d}" ${val ? '' : 'disabled'}>
          ${val ? (count ? `✏️ ${count} ex` : '+ Exercises') : 'Rest'}
        </button>
      </div>`;
  }).join('');
}

$('#schedule-editor').addEventListener('input', (e) => {
  const inp = e.target.closest('[data-day]');
  if (!inp) return;
  if (!state.schedule) state.schedule = {};
  const val = inp.value.trim();
  if (val) state.schedule[inp.dataset.day] = val;
  else delete state.schedule[inp.dataset.day];
  save();
  const btn = inp.parentElement.querySelector('[data-edit-day]');
  if (btn) {
    const count = getTemplateExerciseCount(val);
    btn.disabled = !val;
    btn.classList.toggle('empty', !!val && !count);
    btn.textContent = val ? (count ? `✏️ ${count} ex` : '+ Exercises') : 'Rest';
  }
  renderTodayPlan();
});

$('#schedule-editor').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-edit-day]');
  if (!btn || btn.disabled) return;
  const name = (state.schedule?.[btn.dataset.editDay] || '').trim();
  if (!name) return;
  const key = presetKey(name);
  const existing = (state.templates && state.templates[key]) || sortedWorkouts().find((w) => presetKey(w.name) === key);
  openTemplateEditor(existing || { name, exercises: [] }, key, 'settings');
});

$('#split-presets').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-split]');
  if (!btn) return;
  const id = btn.dataset.split;
  if (id === 'clear') {
    state.schedule = {};
    save();
    renderScheduleEditor();
    renderPresets();
    toast('Weekly schedule cleared');
    return;
  }
  const split = STARTER_SPLITS[id];
  if (!split) return;
  state.schedule = { ...split.schedule };
  if (!state.templates) state.templates = {};
  Object.entries(split.templates).forEach(([name, exercises]) => {
    const key = presetKey(name);
    state.templates[key] = { name, exercises: exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s })) })) };
    state.hiddenPresets = (state.hiddenPresets || []).filter((k) => k !== key);
  });
  save();
  updateExerciseList();
  renderScheduleEditor();
  renderPresets();
  toast(`Applied ${split.label} split`);
});

function renderSettings() {
  $$('#unit-toggle button').forEach((b) => b.classList.toggle('active', b.dataset.unit === state.unit));
  $('#rest-select').value = String(state.restSeconds ?? 90);
  $('#sound-toggle').checked = state.restSound !== false;
  renderScheduleEditor();
  renderSyncUI();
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
  const rows = [['Date', 'Workout', 'Duration (min)', 'Exercise', 'Type', 'Exercise Note', 'Set', 'Weight / Min', 'Unit', 'Reps / Distance', 'Workout Notes']];
  sortedWorkouts().forEach((w) => {
    const dur = w.duration ? Math.round(w.duration / 60) : '';
    w.exercises.forEach((e) => {
      const cardio = isCardioEx(e);
      e.sets.forEach((s, idx) => {
        rows.push([
          w.date, w.name, dur, e.name, cardio ? 'cardio' : 'weights', e.note || '',
          idx + 1, s.weight, cardio ? `min / ${distUnit()}` : state.unit, s.reps, w.notes || '',
        ]);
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
  $$('#exercises .exercise').forEach((card) => {
    applyExerciseType(card);
    updateLastTime(card);
  });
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
    if (Array.isArray(data.bodyweight)) {
      const bwDates = new Set((state.bodyweight || []).map((x) => x.date));
      data.bodyweight.forEach((x) => {
        if (x && x.date && x.weight > 0 && !bwDates.has(x.date)) state.bodyweight.push({ id: x.id || uid(), date: x.date, weight: x.weight });
      });
    }
    if (data.schedule && typeof data.schedule === 'object') state.schedule = { ...state.schedule, ...data.schedule };
    if (data.templates && typeof data.templates === 'object') state.templates = { ...state.templates, ...data.templates };
    if (data.exerciseRest && typeof data.exerciseRest === 'object') state.exerciseRest = { ...state.exerciseRest, ...data.exerciseRest };
    if (data.exerciseNotes && typeof data.exerciseNotes === 'object') state.exerciseNotes = { ...state.exerciseNotes, ...data.exerciseNotes };
    if (data.exerciseMuscle && typeof data.exerciseMuscle === 'object') state.exerciseMuscle = { ...state.exerciseMuscle, ...data.exerciseMuscle };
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

// ---------- Cloud sync (GitHub private Gist) ----------
let syncDebounce = null;
let syncInFlight = false;
let syncError = '';

function loadSyncCfg() {
  try {
    const c = JSON.parse(localStorage.getItem(SYNC_KEY));
    return c && c.token ? c : null;
  } catch (_) { return null; }
}
function saveSyncCfg(cfg) {
  if (cfg) localStorage.setItem(SYNC_KEY, JSON.stringify(cfg));
  else localStorage.removeItem(SYNC_KEY);
}

function renderSyncUI() {
  const cfg = loadSyncCfg();
  const dis = $('#sync-disconnected');
  const con = $('#sync-connected');
  if (!dis || !con) return;
  dis.classList.toggle('hidden', !!cfg);
  con.classList.toggle('hidden', !cfg);
  if (!cfg) return;
  const dot = $('.sync-dot', con);
  const txt = $('#sync-status-text');
  dot.classList.toggle('syncing', syncInFlight);
  dot.classList.toggle('error', !!syncError && !syncInFlight);
  if (syncInFlight) {
    txt.textContent = 'Syncing with GitHub…';
  } else if (syncError) {
    txt.textContent = `Sync paused: ${syncError}`;
  } else if (cfg.lastSyncAt) {
    const mins = Math.round((Date.now() - cfg.lastSyncAt) / 60000);
    const when = mins < 1 ? 'just now' : (mins < 60 ? `${mins} min ago` : relDate(toISODate(new Date(cfg.lastSyncAt))));
    txt.textContent = `Synced to GitHub (${when})`;
  } else {
    txt.textContent = 'Connected to GitHub';
  }
}

async function ghFetch(url, token, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
  });
  if (res.status === 401) throw new Error('Invalid or expired token');
  if (res.status === 403) throw new Error('Token missing “gist” permission');
  if (!res.ok) throw new Error(`GitHub error (${res.status})`);
  return res.json();
}

function mergeStates(local, remote) {
  if (!remote || !Array.isArray(remote.workouts)) return local;
  const deleted = new Set([...(local.deletedIds || []), ...(remote.deletedIds || [])]);
  const wMap = new Map();
  [...remote.workouts, ...local.workouts].forEach((w) => {
    if (!w || !w.id || deleted.has(w.id)) return;
    const prev = wMap.get(w.id);
    if (!prev || (w.updatedAt || w.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0)) {
      wMap.set(w.id, w);
    }
  });
  const bwMap = new Map();
  [...(remote.bodyweight || []), ...(local.bodyweight || [])].forEach((x) => {
    if (x && x.date && x.weight > 0) bwMap.set(x.date, x);
  });
  const localNewer = (local.updatedAt || 0) >= (remote.updatedAt || 0);
  const older = localNewer ? remote : local;
  const newer = localNewer ? local : remote;
  return {
    ...older,
    ...newer,
    workouts: [...wMap.values()],
    bodyweight: [...bwMap.values()],
    deletedIds: [...deleted].slice(-200),
    exerciseRest: { ...(older.exerciseRest || {}), ...(newer.exerciseRest || {}) },
    exerciseNotes: { ...(older.exerciseNotes || {}), ...(newer.exerciseNotes || {}) },
    exerciseMuscle: { ...(older.exerciseMuscle || {}), ...(newer.exerciseMuscle || {}) },
    templates: { ...(older.templates || {}), ...(newer.templates || {}) },
    schedule: Object.keys(newer.schedule || {}).length ? newer.schedule : (older.schedule || {}),
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0, Date.now()),
  };
}

async function findOrCreateGist(token) {
  const list = await ghFetch('https://api.github.com/gists?per_page=100', token);
  const existing = list.find((g) => g.files && g.files[GIST_FILE]);
  if (existing) return existing.id;
  const created = await ghFetch('https://api.github.com/gists', token, {
    method: 'POST',
    body: JSON.stringify({
      description: GIST_DESC,
      public: false,
      files: { [GIST_FILE]: { content: JSON.stringify(state, null, 2) } },
    }),
  });
  return created.id;
}

async function syncCloud({ silent = false } = {}) {
  const cfg = loadSyncCfg();
  if (!cfg || !cfg.token || !navigator.onLine || syncInFlight) return;
  syncInFlight = true;
  syncError = '';
  renderSyncUI();
  try {
    let gistId = cfg.gistId;
    if (!gistId) {
      gistId = await findOrCreateGist(cfg.token);
      cfg.gistId = gistId;
      saveSyncCfg(cfg);
    }
    const gist = await ghFetch(`https://api.github.com/gists/${gistId}`, cfg.token);
    const file = gist.files && gist.files[GIST_FILE];
    let remote = null;
    if (file) {
      const content = file.truncated && file.raw_url
        ? await (await fetch(file.raw_url)).text()
        : file.content;
      if (content) remote = JSON.parse(content);
    }
    const beforeCount = state.workouts.length;
    if (remote) {
      state = mergeStates(state, remote);
      save(true); // save merged locally without triggering another push loop
      updateExerciseList();
      renderPresets();
      if ($('#tab-history').classList.contains('active')) renderHistory();
      if ($('#tab-progress').classList.contains('active')) renderProgress();
      if ($('#tab-settings').classList.contains('active')) renderScheduleEditor();
    }
    await ghFetch(`https://api.github.com/gists/${gistId}`, cfg.token, {
      method: 'PATCH',
      body: JSON.stringify({
        description: GIST_DESC,
        files: { [GIST_FILE]: { content: JSON.stringify(state, null, 2) } },
      }),
    });
    cfg.lastSyncAt = Date.now();
    saveSyncCfg(cfg);
    renderBackupBanner();
    if (!silent) {
      const diff = state.workouts.length - beforeCount;
      toast(diff > 0 ? `Synced ✓ (+${diff} workout${diff === 1 ? '' : 's'} from cloud)` : 'Synced to GitHub ✓');
    }
  } catch (err) {
    syncError = err.message || 'Network error';
    if (!silent) toast(`Sync failed: ${syncError}`, 'error');
  } finally {
    syncInFlight = false;
    renderSyncUI();
  }
}

function scheduleCloudSync() {
  if (!loadSyncCfg() || !navigator.onLine) return;
  clearTimeout(syncDebounce);
  syncDebounce = setTimeout(() => syncCloud({ silent: true }), 1500);
}

$('#sync-connect')?.addEventListener('click', async () => {
  const token = $('#sync-token').value.trim();
  if (!token) return toast('Paste your GitHub token first', 'error');
  const btn = $('#sync-connect');
  btn.disabled = true;
  btn.textContent = 'Connecting…';
  try {
    const gistId = await findOrCreateGist(token);
    saveSyncCfg({ token, gistId, lastSyncAt: 0 });
    $('#sync-token').value = '';
    await syncCloud({ silent: false });
  } catch (err) {
    toast(err.message || 'Could not connect to GitHub', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Connect';
    renderSyncUI();
  }
});

$('#sync-now')?.addEventListener('click', () => syncCloud({ silent: false }));
$('#sync-disconnect')?.addEventListener('click', () => {
  saveSyncCfg(null);
  syncError = '';
  renderSyncUI();
  renderBackupBanner();
  toast('Disconnected (local workouts kept)');
});

window.addEventListener('online', () => syncCloud({ silent: true }));

// ---------- Init ----------
updateExerciseList();
if (!restoreDraft()) resetForm();
renderBackupBanner();
if (loadSyncCfg()) syncCloud({ silent: true });

$('#refresh-app-btn')?.addEventListener('click', async () => {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update()));
    }
  } catch (_) { /* ignore */ }
  location.reload();
});

// Offline support / installable app (only works when served over https or localhost)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => {});
  });
}
