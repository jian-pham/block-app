import type { MessageKey } from '../../shared/i18n/messages.ts';
import type { BlockReason } from '../../shared/model.ts';
import type { Component, UiContext } from '../component.ts';
import { el } from '../dom.ts';

const REASON_KEYS: Record<BlockReason, MessageKey> = {
  manual: 'status.reasonManual',
  session: 'status.reasonSession',
  schedule: 'status.reasonSchedule',
};

/** "1:02:03" or "02:03". */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export interface StatusCard extends Component {
  /** Redraws the countdown; called every second. */
  tick(): void;
}

export function createStatusCard(ctx: UiContext): StatusCard {
  const title = el('h1');
  const detail = el('p');
  const countdown = el('p', { className: 'session' });
  const element = el('section', { className: 'card status' }, [
    el('span', { className: 'dot', ariaHidden: 'true' }),
    el('div', {}, [title, detail, countdown]),
  ]);
  let sessionEndsAt: number | null = null;

  const tick = () => {
    countdown.textContent = sessionEndsAt === null
      ? ''
      : ctx.t('status.sessionRemaining', { time: formatRemaining(sessionEndsAt - Date.now()) });
  };

  return {
    element,
    tick,
    render({ status }) {
      element.classList.toggle('active', status.active);
      title.textContent = ctx.t(status.active ? 'status.blocking' : 'status.idle');
      detail.textContent = status.active
        ? ctx.t('status.because', { reasons: status.reasons.map((r) => ctx.t(REASON_KEYS[r])).join(', ') })
        : ctx.t('status.idleDetail');
      sessionEndsAt = status.sessionEndsAt;
      tick();
    },
  };
}
