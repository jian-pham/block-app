import { errorLine, type Component, type UiContext } from '../component.ts';
import { el } from '../dom.ts';

/** Shows why website blocking is not working, with a fix where there is one. */
export function createWarnings(ctx: UiContext): Component {
  const notElevatedText = el('p');
  const relaunchError = errorLine(ctx);
  const relaunchButton = el('button', {
    type: 'button',
    onclick: async () => relaunchError.show(await ctx.act('relaunchAsAdmin')),
  });
  const notElevated = el('div', { className: 'warning' }, [notElevatedText, relaunchButton, relaunchError.element]);
  const siteError = el('div', { className: 'warning' });

  return {
    element: el('div', {}, [notElevated, siteError]),
    render(state) {
      notElevated.hidden = state.elevated;
      notElevatedText.textContent = ctx.t('warnings.notElevated');
      relaunchButton.textContent = ctx.t('warnings.relaunchAsAdmin');

      siteError.hidden = state.siteBlockError === null;
      siteError.textContent = state.siteBlockError === null
        ? ''
        : ctx.t('warnings.hostsError', { message: state.siteBlockError });
    },
  };
}
