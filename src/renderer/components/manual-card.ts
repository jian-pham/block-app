import { card, type Component, type UiContext } from '../component.ts';
import { el } from '../dom.ts';
import { toggleRow } from './toggle-row.ts';

/** The manual switch: block now, until turned off. */
export function createManualCard(ctx: UiContext): Component {
  const checkbox = el('input', {
    type: 'checkbox',
    className: 'switch',
    onchange: () => void ctx.act('manualSet', { on: checkbox.checked }),
  });
  const row = toggleRow(checkbox);

  return {
    element: card(row.element),
    render(state) {
      checkbox.checked = state.config.manual;
      row.setText(ctx.t('manual.title'), ctx.t('manual.label'));
    },
  };
}
