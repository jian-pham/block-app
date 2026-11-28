import { card, errorLine, type Component, type UiContext } from '../component.ts';
import { el } from '../dom.ts';

/** Start a timed focus session from a preset or a custom length, or stop the running one. */
export function createFocusCard(ctx: UiContext): Component {
  const heading = el('h2');
  const error = errorLine(ctx);
  const start = async (minutes: number) => {
    const result = await ctx.act('focusStart', { minutes });
    error.show(result);
    return result;
  };

  const presets = el('div', { className: 'row' });
  const minutesInput = el('input', { type: 'number', min: '1', max: '600' });
  const startButton = el('button', { type: 'submit' });
  const customForm = el('form', {
    className: 'row',
    onsubmit: async (e: SubmitEvent) => {
      e.preventDefault();
      if ((await start(minutesInput.valueAsNumber)).ok) minutesInput.value = '';
    },
  }, [minutesInput, startButton]);
  const startArea = el('div', {}, [presets, customForm]);

  const stopButton = el('button', {
    type: 'button',
    className: 'danger',
    onclick: async () => error.show(await ctx.act('focusStop')),
  });

  return {
    element: card(heading, startArea, stopButton, error.element),
    render(state) {
      const running = state.status.sessionEndsAt !== null;
      startArea.hidden = running;
      stopButton.hidden = !running;

      heading.textContent = ctx.t('focus.title');
      minutesInput.placeholder = ctx.t('focus.custom');
      startButton.textContent = ctx.t('focus.start');
      stopButton.textContent = ctx.t('focus.stop');
      presets.replaceChildren(...state.focusPresets.map((n) => el('button', {
        type: 'button',
        textContent: ctx.t('focus.minutes', { n }),
        onclick: () => void start(n),
      })));
    },
  };
}
