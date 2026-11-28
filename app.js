'use strict';

/* ---------- Pure logic (also used by test.js under Node) ---------- */

const DEFAULT_TARGETS = { calories: 2900, protein: 150, fat: 75, carbs: 405, tolerance: 10, requireProtein: true };
const MACROS = [
  { key: 'protein', label: 'חלבון', unit: 'ג׳' },
  { key: 'carbs', label: 'פחמימה', unit: 'ג׳' },
  { key: 'fat', label: 'שומן', unit: 'ג׳' },
];
const PRESETS = [
  { name: 'חזה עוף ואורז', protein: 45, carbs: 60, fat: 8, calories: 492 },
  { name: 'שייק חלבון', protein: 25, carbs: 5, fat: 2, calories: 138 },
  { name: 'חביתה (3 ביצים)', protein: 19, carbs: 2, fat: 15, calories: 219 },
  { name: 'יוגורט + גרנולה', protein: 15, carbs: 45, fat: 8, calories: 312 },
  { name: 'בננה', protein: 1, carbs: 27, fat: 0, calories: 105 },
  { name: 'סלמון ותפו״א', protein: 35, carbs: 40, fat: 20, calories: 480 },
];

const calcCalories = (p, c, f) => Math.round(4 * p + 4 * c + 9 * f);
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
const round1 = (n) => Math.round(n * 10) / 10;

function sanitizeTargets(t) {
  const out = { ...DEFAULT_TARGETS };
  if (t && typeof t === 'object') {
    for (const k of ['calories', 'protein', 'fat', 'carbs', 'tolerance']) {
      const n = Number(t[k]);
      if (Number.isFinite(n) && n >= 0) out[k] = n;
    }
    if (typeof t.requireProtein === 'boolean') out.requireProtein = t.requireProtein;
  }
  if (out.calories <= 0) out.calories = DEFAULT_TARGETS.calories;
  out.tolerance = Math.min(out.tolerance, 50);
  return out;
}

function sanitizeMeals(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((m) => m && typeof m === 'object'
    && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && /^\d{2}:\d{2}$/.test(m.time))
    .map((m) => ({
      id: String(m.id || Date.now() + Math.random()),
      date: m.date, time: m.time, name: String(m.name || '').slice(0, 80),
      protein: num(m.protein), carbs: num(m.carbs), fat: num(m.fat), calories: num(m.calories),
    }));
}

function totalsFor(meals, date) {
  const t = { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 };
  for (const m of meals) {
    if (m.date !== date) continue;
    t.calories += m.calories; t.protein += m.protein; t.carbs += m.carbs; t.fat += m.fat; t.count++;
  }
  return t;
}

// Goal rule: calories within ±tolerance% of target, and (optionally) protein >= target.
function isGoalMet(totals, targets) {
  const calOk = Math.abs(totals.calories - targets.calories) <= targets.calories * targets.tolerance / 100;
  const proteinOk = !targets.requireProtein || totals.protein >= targets.protein;
  return calOk && proteinOk;
}

// 'none' = no entries, 'green' = goal met, 'red' = entries but goal not met.
function dayStatus(meals, date, targets) {
  const t = totalsFor(meals, date);
  if (!t.count) return 'none';
  return isGoalMet(t, targets) ? 'green' : 'red';
}

// Validates an imported backup file; throws on anything that isn't one of ours.
function parseBackup(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || !Array.isArray(data.meals)) throw new Error('not a backup');
  return { targets: sanitizeTargets(data.targets), meals: sanitizeMeals(data.meals) };
}

const pad = (n) => String(n).padStart(2, '0');
const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parseISODate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

if (typeof module !== 'undefined') {
  module.exports = { DEFAULT_TARGETS, calcCalories, sanitizeTargets, sanitizeMeals, totalsFor, isGoalMet, dayStatus, toISODate, parseBackup };
}

/* ---------- Storage ---------- */

const KEY_TARGETS = 'calories_tracker.targets';
const KEY_MEALS = 'calories_tracker.meals';

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { alert('השמירה נכשלה (האחסון המקומי מלא או חסום).'); return false; }
}

/* ---------- UI ---------- */

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => round1(n).toLocaleString('he-IL');

  const state = {
    targets: sanitizeTargets(load(KEY_TARGETS, null)),
    meals: sanitizeMeals(load(KEY_MEALS, [])),
    homeDate: toISODate(new Date()),
    calMonth: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
    selectedDate: null,
    view: 'home',
  };

  const persistMeals = () => save(KEY_MEALS, state.meals);

  function hebrewDate(iso) {
    return parseISODate(iso).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function ruleText() {
    const t = state.targets;
    return `המטרה הושלמה כאשר הקלוריות בטווח ±${t.tolerance}% מהיעד (${fmt(t.calories * (1 - t.tolerance / 100))}–${fmt(t.calories * (1 + t.tolerance / 100))} kcal)`
      + (t.requireProtein ? ` וגם החלבון הגיע ל-${fmt(t.protein)} ג׳ לפחות.` : '.');
  }

  function bar(consumed, target, cls = '') {
    const pct = target > 0 ? Math.min(100, (consumed / target) * 100) : 0;
    const over = consumed > target;
    return `<div class="bar ${cls} ${over ? 'over' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${round1(target)}" aria-valuenow="${round1(consumed)}"><i style="width:${pct}%"></i></div>`;
  }

  function remainingLabel(consumed, target, unit) {
    const rem = target - consumed;
    return rem >= 0
      ? { text: `${fmt(rem)}`, sub: `נשאר ${unit}`, over: false }
      : { text: `+${fmt(-rem)}`, sub: `חריגה ${unit}`, over: true };
  }

  function summaryHTML(date) {
    const t = totalsFor(state.meals, date);
    const tg = state.targets;
    const status = !t.count ? 'none' : isGoalMet(t, tg) ? 'done' : 'todo';
    const statusText = { none: 'אין רישומים עדיין', done: '✓ הושלמה המטרה', todo: 'לא הושלמה המטרה' }[status];
    const cal = remainingLabel(t.calories, tg.calories, 'kcal');
    const macros = MACROS.map(({ key, label, unit }) => {
      const r = remainingLabel(t[key], tg[key], unit);
      return `<div class="macro">
        <div class="name">${label} · ${r.sub}</div>
        <div class="rem ${r.over ? 'over' : ''}">${r.text}</div>
        ${bar(t[key], tg[key], key)}
        <div class="of">${fmt(t[key])} / ${fmt(tg[key])} ${unit}</div>
      </div>`;
    }).join('');
    return `<div class="card hero">
        <div class="label">קלוריות · ${cal.sub}</div>
        <div class="big ${cal.over ? 'over' : ''}">${cal.text}</div>
        ${bar(t.calories, tg.calories)}
        <div class="sub">נצרכו ${fmt(t.calories)} מתוך ${fmt(tg.calories)} kcal</div>
        <span class="status-pill ${status}">${statusText}</span>
      </div>
      <div class="macros">${macros}</div>`;
  }

  function mealsHTML(date) {
    const list = state.meals.filter((m) => m.date === date).sort((a, b) => a.time.localeCompare(b.time));
    if (!list.length) return '<li class="empty">עדיין לא נרשמו ארוחות ליום זה</li>';
    return list.map((m) => `<li class="meal">
        <div class="info">
          <div class="title">${esc(m.name)}</div>
          <div class="meta">${m.date} · ${m.time} · ח׳ ${fmt(m.protein)} · פ׳ ${fmt(m.carbs)} · ש׳ ${fmt(m.fat)}</div>
        </div>
        <span class="kcal">${fmt(m.calories)} kcal</span>
        <button type="button" class="btn danger" data-del="${esc(m.id)}" aria-label="מחק ${esc(m.name)}">🗑</button>
      </li>`).join('');
  }

  function renderHome() {
    $('homeDate').value = state.homeDate;
    $('homeSummary').innerHTML = summaryHTML(state.homeDate);
    $('homeMeals').innerHTML = mealsHTML(state.homeDate);
  }

  function renderCalendar() {
    const m = state.calMonth;
    $('calTitle').textContent = m.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
    $('ruleText').textContent = ruleText();
    const today = toISODate(new Date());
    const daysInMonth = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    let html = '<span></span>'.repeat(m.getDay());
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toISODate(new Date(m.getFullYear(), m.getMonth(), d));
      const st = dayStatus(state.meals, iso, state.targets);
      const kcal = st === 'none' ? '' : `<small>${fmt(totalsFor(state.meals, iso).calories)}</small>`;
      const stLabel = { none: 'אין רישומים', green: 'הושלמה המטרה', red: 'לא הושלמה המטרה' }[st];
      html += `<button type="button" class="cal-day ${st !== 'none' ? st : ''} ${iso === today ? 'today' : ''} ${iso === state.selectedDate ? 'selected' : ''}"
        data-date="${iso}" aria-label="${d} – ${stLabel}${iso === today ? ' (היום)' : ''}">${d}${kcal}</button>`;
    }
    $('calGrid').innerHTML = html;

    const sel = state.selectedDate;
    $('dayDetail').hidden = !sel;
    if (sel) {
      $('detailTitle').textContent = hebrewDate(sel);
      $('detailSummary').innerHTML = summaryHTML(sel);
      $('detailMeals').innerHTML = mealsHTML(sel);
    }
  }

  function render() { renderHome(); renderCalendar(); }

  function setView(view) {
    state.view = view;
    $('view-home').hidden = view !== 'home';
    $('view-calendar').hidden = view !== 'calendar';
    $('addBar').hidden = view !== 'home';
    document.body.classList.toggle('cal-view', view === 'calendar');
    document.querySelectorAll('.bottomnav button').forEach((b) => {
      const on = b.dataset.view === view;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }

  function deleteMeal(id) {
    const meal = state.meals.find((m) => m.id === id);
    if (!meal || !confirm(`למחוק את "${meal.name}"?`)) return;
    state.meals = state.meals.filter((m) => m.id !== id);
    persistMeals();
    render();
  }

  /* ----- Add meal dialog ----- */
  const addForm = $('addForm');
  let caloriesManual = false; // once the user types calories, macros stop overwriting it

  function updateCalcHint() {
    const f = addForm.elements;
    const auto = calcCalories(num(f.protein.value), num(f.carbs.value), num(f.fat.value));
    if (!caloriesManual) f.calories.value = auto;
    $('calcHint').innerHTML = caloriesManual && num(f.calories.value) !== auto
      ? `לפי המאקרו: ${auto} kcal · <button type="button" id="useCalc">השתמש בחישוב</button>`
      : 'מחושב אוטומטית: 4×חלבון + 4×פחמימה + 9×שומן (ניתן לערוך ידנית)';
  }

  function openAdd(date) {
    addForm.reset();
    const now = new Date();
    addForm.elements.date.value = date || toISODate(now);
    addForm.elements.time.value = toTime(now);
    caloriesManual = false;
    $('addError').textContent = '';
    updateCalcHint();
    $('addDialog').showModal();
    addForm.elements.name.focus();
  }

  $('presets').innerHTML = PRESETS.map((p, i) => `<button type="button" class="btn" data-preset="${i}">${esc(p.name)}</button>`).join('');
  $('presets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    const p = PRESETS[b.dataset.preset];
    const f = addForm.elements;
    f.name.value = p.name; f.protein.value = p.protein; f.carbs.value = p.carbs; f.fat.value = p.fat; f.calories.value = p.calories;
    caloriesManual = true;
    updateCalcHint();
  });

  addForm.addEventListener('input', (e) => {
    if (e.target.name === 'calories') caloriesManual = e.target.value !== '';
    if (['protein', 'carbs', 'fat', 'calories'].includes(e.target.name)) updateCalcHint();
  });
  $('calcHint').addEventListener('click', (e) => {
    if (e.target.id !== 'useCalc') return;
    caloriesManual = false;
    updateCalcHint();
  });

  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = addForm.elements;
    const name = f.name.value.trim();
    const vals = ['protein', 'carbs', 'fat', 'calories'].map((k) => Number(f[k].value || 0));
    let err = '';
    if (!name) err = 'נא למלא מה אכלת.';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date.value)) err = 'נא לבחור תאריך תקין.';
    else if (!/^\d{2}:\d{2}$/.test(f.time.value)) err = 'נא לבחור שעה תקינה.';
    else if (vals.some((v) => !Number.isFinite(v) || v < 0)) err = 'הערכים חייבים להיות מספרים חיוביים.';
    if (err) { $('addError').textContent = err; return; }
    const [protein, carbs, fat, calories] = vals;
    state.meals.push({
      id: (crypto.randomUUID && crypto.randomUUID()) || String(Date.now() + Math.random()),
      date: f.date.value, time: f.time.value, name, protein, carbs, fat, calories,
    });
    if (!persistMeals()) { state.meals.pop(); return; }
    // Show the day the meal was logged on, so the deduction is visible immediately.
    if (state.view === 'home') state.homeDate = f.date.value;
    else state.selectedDate = f.date.value;
    $('addDialog').close();
    render();
  });

  /* ----- Settings dialog ----- */
  const setForm = $('settingsForm');
  function fillSettings(t) {
    for (const k of ['calories', 'protein', 'fat', 'carbs', 'tolerance']) setForm.elements[k].value = t[k];
    setForm.elements.requireProtein.checked = t.requireProtein;
  }
  $('openSettings').addEventListener('click', () => {
    fillSettings(state.targets);
    $('setError').textContent = '';
    $('settingsDialog').showModal();
  });
  $('resetDefaults').addEventListener('click', () => fillSettings(DEFAULT_TARGETS));
  setForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = setForm.elements;
    const raw = {};
    for (const k of ['calories', 'protein', 'fat', 'carbs', 'tolerance']) raw[k] = Number(f[k].value);
    if (Object.values(raw).some((v) => f.calories.value === '' || !Number.isFinite(v) || v < 0) || raw.calories <= 0 || raw.tolerance > 50) {
      $('setError').textContent = 'נא להזין ערכים חיוביים (קלוריות > 0, סטייה עד 50%).';
      return;
    }
    state.targets = sanitizeTargets({ ...raw, requireProtein: f.requireProtein.checked });
    save(KEY_TARGETS, state.targets);
    $('settingsDialog').close();
    render();
  });

  /* ----- Backup ----- */
  $('exportData').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'calories_tracker', version: 1, targets: state.targets, meals: state.meals }, null, 2)],
      { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `calories-backup-${toISODate(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    let data;
    try { data = parseBackup(await file.text()); }
    catch { $('setError').textContent = 'הקובץ אינו קובץ גיבוי תקין.'; return; }
    if (!confirm(`לשחזר ${data.meals.length} ארוחות ויעדים מהגיבוי? הנתונים הנוכחיים יוחלפו.`)) return;
    if (!save(KEY_MEALS, data.meals) || !save(KEY_TARGETS, data.targets)) return;
    state.meals = data.meals;
    state.targets = data.targets;
    $('settingsDialog').close();
    render();
  });

  /* ----- Wiring ----- */
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  document.querySelectorAll('.bottomnav button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  document.addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) deleteMeal(del.dataset.del);
  });

  $('openAdd').addEventListener('click', () => openAdd(state.homeDate));
  $('detailAdd').addEventListener('click', () => openAdd(state.selectedDate));
  $('homeDate').addEventListener('change', (e) => { if (e.target.value) { state.homeDate = e.target.value; renderHome(); } });
  const shiftDay = (n) => { const d = parseISODate(state.homeDate); d.setDate(d.getDate() + n); state.homeDate = toISODate(d); renderHome(); };
  $('prevDay').addEventListener('click', () => shiftDay(-1));
  $('nextDay').addEventListener('click', () => shiftDay(1));
  const shiftMonth = (n) => { const m = state.calMonth; state.calMonth = new Date(m.getFullYear(), m.getMonth() + n, 1); renderCalendar(); };
  $('prevMonth').addEventListener('click', () => shiftMonth(-1));
  $('nextMonth').addEventListener('click', () => shiftMonth(1));
  $('calGrid').addEventListener('click', (e) => {
    const day = e.target.closest('[data-date]');
    if (!day) return;
    state.selectedDate = day.dataset.date;
    renderCalendar();
    $('dayDetail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  render();
}
