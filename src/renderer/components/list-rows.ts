import type { UiContext } from '../component.ts';
import { el } from '../dom.ts';

/** One list row: a label, optional extra controls, and a Remove button. */
export function listRow(
  ctx: UiContext,
  label: string,
  onRemove: () => void,
  controls: readonly HTMLElement[] = [],
): HTMLLIElement {
  const remove = el('button', {
    type: 'button',
    className: 'ghost',
    textContent: ctx.t('common.remove'),
    onclick: onRemove,
  });
  return el('li', {}, [
    el('span', { className: 'label', textContent: label }),
    el('span', { className: 'row' }, [...controls, remove]),
  ]);
}

/** Fills a list, or shows the "nothing here yet" row. */
export function fillList(ctx: UiContext, list: HTMLUListElement, rows: readonly HTMLLIElement[]): void {
  list.replaceChildren(...(rows.length > 0
    ? rows
    : [el('li', { className: 'empty', textContent: ctx.t('common.empty') })]));
}
