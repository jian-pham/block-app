import type { MessageKey } from '../../shared/i18n/messages.ts';
import type { AppState } from '../../shared/ipc-contract.ts';
import type { Result } from '../../shared/result.ts';
import { card, errorLine, type Component, type UiContext } from '../component.ts';
import { el } from '../dom.ts';
import { fillList, listRow } from './list-rows.ts';

export interface BlockListOptions {
  titleKey: MessageKey;
  placeholderKey: MessageKey;
  hintKey: MessageKey;
  items(state: AppState): readonly string[];
  add(value: string): Promise<Result>;
  remove(value: string): Promise<Result>;
}

/** A card with an "add" form and a removable list. Used for both apps and websites. */
export function createBlockListCard(ctx: UiContext, options: BlockListOptions): Component {
  const heading = el('h2');
  const input = el('input', { autocomplete: 'off' });
  const addButton = el('button', { type: 'submit' });
  const hint = el('p', { className: 'hint' });
  const error = errorLine(ctx);
  const list = el('ul', { className: 'list' });

  const form = el('form', {
    className: 'row',
    onsubmit: async (e: SubmitEvent) => {
      e.preventDefault();
      const result = await options.add(input.value);
      error.show(result);
      if (result.ok) input.value = '';
    },
  }, [input, addButton]);

  return {
    element: card(heading, form, hint, error.element, list),
    render(state) {
      heading.textContent = ctx.t(options.titleKey);
      input.placeholder = ctx.t(options.placeholderKey);
      addButton.textContent = ctx.t('common.add');
      hint.textContent = ctx.t(options.hintKey);
      fillList(ctx, list, options.items(state).map((item) =>
        listRow(ctx, item, () => void options.remove(item))));
    },
  };
}
