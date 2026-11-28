import type { MessageKey } from '../../shared/i18n/messages.ts';
import type { Schedule } from '../../shared/model.ts';
import { card, errorLine, type Component, type UiContext } from '../component.ts';
import { el } from '../dom.ts';
import { fillList, listRow } from './list-rows.ts';

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const; // Monday first
const WEEKDAYS: ReadonlySet<number> = new Set([1, 2, 3, 4, 5]);
const dayKey = (day: number) => `days.${day}` as MessageKey;

/** Weekly schedules: a day picker with a time range, and the list of schedules. */
export function createSchedulesCard(ctx: UiContext): Component {
  const heading = el('h2');
  const error = errorLine(ctx);
  const list = el('ul', { className: 'list' });

  const dayBoxes = DAY_ORDER.map((day) => ({
    day,
    input: el('input', { type: 'checkbox', value: String(day), checked: WEEKDAYS.has(day) }),
    text: document.createTextNode(''),
  }));
  const dayPicker = el('div', { className: 'days' },
    dayBoxes.map(({ input, text }) => el('label', {}, [input, text])));

  const fromText = el('span');
  const toText = el('span');
  const startInput = el('input', { type: 'time', value: '09:00', required: true });
  const endInput = el('input', { type: 'time', value: '12:00', required: true });
  const addButton = el('button', { type: 'submit' });

  const form = el('form', {
    onsubmit: async (e: SubmitEvent) => {
      e.preventDefault();
      const days = dayBoxes.filter((b) => b.input.checked).map((b) => b.day);
      error.show(await ctx.act('scheduleAdd', { days, start: startInput.value, end: endInput.value }));
    },
  }, [
    dayPicker,
    el('div', { className: 'row' }, [
      el('label', { className: 'time' }, [fromText, startInput]),
      el('label', { className: 'time' }, [toText, endInput]),
      addButton,
    ]),
  ]);

  const label = (s: Schedule): string => {
    const days = DAY_ORDER.filter((d) => s.days.includes(d)).map((d) => ctx.t(dayKey(d))).join(' ');
    const overnight = s.end < s.start ? ` ${ctx.t('schedules.overnight')}` : '';
    return `${days} · ${s.start}–${s.end}${overnight}`;
  };

  const row = (s: Schedule): HTMLLIElement => {
    const toggle = el('input', {
      type: 'checkbox',
      className: 'switch',
      title: ctx.t('schedules.enabled'),
      checked: s.enabled,
      onchange: () => void ctx.act('scheduleToggle', { id: s.id }),
    });
    const li = listRow(ctx, label(s), () => void ctx.act('scheduleRemove', { id: s.id }), [toggle]);
    li.classList.toggle('disabled', !s.enabled);
    return li;
  };

  return {
    element: card(heading, form, error.element, list),
    render(state) {
      heading.textContent = ctx.t('schedules.title');
      for (const box of dayBoxes) box.text.textContent = ctx.t(dayKey(box.day));
      fromText.textContent = ctx.t('schedules.from');
      toText.textContent = ctx.t('schedules.to');
      addButton.textContent = ctx.t('common.add');
      fillList(ctx, list, state.config.schedules.map(row));
    },
  };
}
