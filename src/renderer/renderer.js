'use strict';

/* global blockApp */

const $ = (id) => document.getElementById(id);
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

let state = null;
let elevationError = '';

function t(key, params = {}) {
  const template = (state && state.messages[key]) || key;
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const c of children) node.append(c);
  return node;
}

async function act(name, payload, errorId) {
  const result = await blockApp.act(name, payload);
  if (errorId) {
    $(errorId).textContent = result.ok ? '' : t(`errors.${result.error}`, { message: result.message });
  }
  return result;
}

// ---- Rendering ----------------------------------------------------------

function applyStaticText() {
  document.documentElement.lang = state.config.locale;
  document.title = t('app.title');
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  }
}

function renderStatus() {
  const { status } = state;
  $('status').classList.toggle('active', status.active);
  $('status-title').textContent = t(status.active ? 'status.blocking' : 'status.idle');
  const reasonKey = { manual: 'status.reasonManual', session: 'status.reasonSession', schedule: 'status.reasonSchedule' };
  $('status-detail').textContent = status.active
    ? t('status.because', { reasons: status.reasons.map((r) => t(reasonKey[r])).join(', ') })
    : t('status.idleDetail');
  renderCountdown();
}

function renderCountdown() {
  const endsAt = state.status.sessionEndsAt;
  $('status-session').textContent = endsAt
    ? t('status.sessionRemaining', { time: formatRemaining(endsAt - Date.now()) })
    : '';
}

function renderWarnings() {
  const box = $('warnings');
  box.replaceChildren();
  if (!state.elevated) {
    box.append(el('div', { className: 'warning' }, [
      el('p', { textContent: t('warnings.notElevated') }),
      el('button', {
        type: 'button',
        textContent: t('warnings.relaunchAsAdmin'),
        onclick: async () => {
          const result = await blockApp.act('relaunchAsAdmin');
          // Stored outside the DOM: a state broadcast may re-render this box first.
          elevationError = result.ok ? '' : t(`errors.${result.error}`, { message: result.message });
          renderWarnings();
        },
      }),
      el('p', { className: 'error', textContent: elevationError }),
    ]));
  }
  if (state.hostsError) {
    box.append(el('div', { className: 'warning', textContent: t('warnings.hostsError', { message: state.hostsError }) }));
  }
}

function renderFocus() {
  const running = Boolean(state.status.sessionEndsAt);
  $('focus-start-area').hidden = running;
  $('focus-stop').hidden = !running;
  $('focus-presets').replaceChildren(...state.focusPresets.map((n) => el('button', {
    type: 'button',
    textContent: t('focus.minutes', { n }),
    onclick: () => act('focusStart', { minutes: n }, 'focus-error'),
  })));
}

/** One list row: a label, optional extra controls, and a Remove button. */
function listRow(label, onRemove, controls = []) {
  const remove = el('button', { type: 'button', className: 'ghost', textContent: t('common.remove'), onclick: onRemove });
  return el('li', {}, [
    el('span', { className: 'label', textContent: label }),
    el('span', { className: 'row' }, [...controls, remove]),
  ]);
}

function renderList(listId, rows) {
  $(listId).replaceChildren(...(rows.length > 0
    ? rows
    : [el('li', { className: 'empty', textContent: t('common.empty') })]));
}

function scheduleRow(s) {
  const toggle = el('input', {
    type: 'checkbox', className: 'switch', title: t('schedules.enabled'), checked: s.enabled,
    onchange: () => act('scheduleToggle', { id: s.id }),
  });
  const li = listRow(scheduleLabel(s), () => act('scheduleRemove', { id: s.id }), [toggle]);
  li.classList.toggle('disabled', !s.enabled);
  return li;
}

function scheduleLabel(s) {
  const days = DAY_ORDER.filter((d) => s.days.includes(d)).map((d) => t(`days.${d}`)).join(' ');
  const overnight = s.end < s.start ? ` ${t('schedules.overnight')}` : '';
  return `${days} · ${s.start}–${s.end}${overnight}`;
}

function renderDayPicker() {
  const box = $('schedule-days');
  const checked = new Set([...box.querySelectorAll('input:checked')].map((i) => Number(i.value)));
  const initial = box.childElementCount === 0;
  box.replaceChildren(...DAY_ORDER.map((d) => el('label', {}, [
    el('input', { type: 'checkbox', value: String(d), checked: initial ? d >= 1 && d <= 5 : checked.has(d) }),
    t(`days.${d}`),
  ])));
}

function render() {
  applyStaticText();
  renderStatus();
  renderWarnings();
  renderFocus();
  $('manual-toggle').checked = state.config.manual;

  renderList('app-list', state.config.apps.map((a) => listRow(a, () => act('appRemove', { name: a }))));
  renderList('site-list', state.config.sites.map((x) => listRow(x, () => act('siteRemove', { site: x }))));
  renderDayPicker();
  renderList('schedule-list', state.config.schedules.map(scheduleRow));

  $('autostart-toggle').checked = state.autostart.enabled;
  $('autostart-toggle').disabled = !state.autostart.available;
  $('autostart-note').textContent = state.autostart.available ? '' : t('errors.autostartDevOnly');
  $('locale-select').value = state.config.locale;
}

// ---- Events -------------------------------------------------------------

function bindForm(formId, inputId, action, key, errorId) {
  $(formId).addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $(inputId);
    const result = await act(action, { [key]: input.value }, errorId);
    if (result.ok) input.value = '';
  });
}

bindForm('app-form', 'app-input', 'appAdd', 'name', 'app-error');
bindForm('site-form', 'site-input', 'siteAdd', 'site', 'site-error');
bindForm('focus-form', 'focus-minutes', 'focusStart', 'minutes', 'focus-error');

$('focus-stop').addEventListener('click', () => act('focusStop'));
$('manual-toggle').addEventListener('change', (e) => act('manualSet', { on: e.target.checked }));
$('locale-select').addEventListener('change', (e) => act('localeSet', { locale: e.target.value }, 'settings-error'));
$('autostart-toggle').addEventListener('change', (e) => act('autostartSet', { enabled: e.target.checked }, 'settings-error'));

$('schedule-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const days = [...$('schedule-days').querySelectorAll('input:checked')].map((i) => Number(i.value));
  act('scheduleAdd', { days, start: $('schedule-start').value, end: $('schedule-end').value }, 'schedule-error');
});

blockApp.onState((next) => { state = next; render(); });
blockApp.getState().then((initial) => { state = initial; render(); });
setInterval(() => { if (state) renderCountdown(); }, 1000);
