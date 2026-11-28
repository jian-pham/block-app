import type { Translate } from '../shared/i18n/translate.ts';
import type { AppState, BlockAppApi } from '../shared/ipc-contract.ts';
import type { Result } from '../shared/result.ts';
import { el } from './dom.ts';

/** What every component receives: translation and a way to send actions. */
export interface UiContext {
  readonly t: Translate;
  readonly act: BlockAppApi['act'];
}

/**
 * A piece of UI. It builds its elements once and updates them in render(),
 * so inputs keep their focus and typed text across state updates.
 */
export interface Component {
  readonly element: HTMLElement;
  render(state: AppState): void;
}

/** The white box every section sits in. */
export function card(...children: (Node | string)[]): HTMLElement {
  return el('section', { className: 'card' }, children);
}

/** An element that shows the error of the last failed action, or nothing. */
export function errorLine(ctx: UiContext): { element: HTMLParagraphElement; show(result: Result): void } {
  const element = el('p', { className: 'error' });
  return {
    element,
    show(result) {
      element.textContent = result.ok ? '' : ctx.t(`errors.${result.error}`, { message: result.message ?? '' });
    },
  };
}
