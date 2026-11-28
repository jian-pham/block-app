import { LOCALES, type Locale } from '../../shared/locales.ts';
import { card, errorLine, type Component, type UiContext } from '../component.ts';
import { el } from '../dom.ts';
import { toggleRow } from './toggle-row.ts';

// Language names are shown in their own language, so they are not translated.
const LOCALE_NAMES: Record<Locale, string> = { vi: 'Tiếng Việt', en: 'English' };

export function createSettingsCard(ctx: UiContext): Component {
  const heading = el('h2');
  const error = errorLine(ctx);

  const autostartBox = el('input', {
    type: 'checkbox',
    className: 'switch',
    onchange: async () => error.show(await ctx.act('autostartSet', { enabled: autostartBox.checked })),
  });
  const autostartRow = toggleRow(autostartBox);

  const localeSelect = el('select', {
    onchange: async () => error.show(await ctx.act('localeSet', { locale: localeSelect.value as Locale })),
  }, LOCALES.map((locale) => el('option', { value: locale, textContent: LOCALE_NAMES[locale] })));
  const localeRow = toggleRow(localeSelect);

  return {
    element: card(heading, autostartRow.element, localeRow.element, error.element),
    render(state) {
      heading.textContent = ctx.t('settings.title');
      autostartBox.checked = state.autostart.enabled;
      autostartBox.disabled = !state.autostart.available;
      autostartRow.setText(
        ctx.t('settings.autostart'),
        state.autostart.available ? '' : ctx.t('errors.autostartDevOnly'),
      );
      localeSelect.value = state.config.locale;
      localeRow.setText(ctx.t('settings.language'));
    },
  };
}
