import type { GroupAccent } from '../shared/types';
import type { Settings } from './settings';

export const OPACITY_OPTIONS = [1, 0.9, 0.8, 0.7, 0.6, 0.5] as const;
export const GROUP_ACCENTS: readonly GroupAccent[] = ['default', 'teal', 'blue', 'violet', 'rose', 'amber'];

export interface GroupPresentation {
  accent: GroupAccent;
  opacity: number | null;
  collapsed: boolean;
  hidden: boolean;
  locked: boolean;
}

export const DEFAULT_PRESENTATION: Readonly<GroupPresentation> = {
  accent: 'default', opacity: null, collapsed: false, hidden: false, locked: false,
};

export function sanitizePresentation(raw: Record<string, unknown>): GroupPresentation {
  return {
    accent: GROUP_ACCENTS.find((a) => a === raw.accent) ?? 'default',
    opacity: OPACITY_OPTIONS.find((n) => n === raw.opacity) ?? null,
    collapsed: raw.collapsed === true,
    hidden: raw.hidden === true,
    locked: raw.locked === true,
  };
}

/** Both renderers and native windows use the same policy. Global show/hide is transient. */
export function presentation(settings: Pick<Settings, 'locked' | 'opacity'>, group?: GroupPresentation, requested = true) {
  const locked = settings.locked || !!group?.locked;
  const opacity = group?.opacity ?? settings.opacity;
  const frame = requested && !group?.hidden;
  const cards = frame && !group?.collapsed;
  return { locked, opacity, frame, cards, hover: frame && !locked && opacity < 1, draggable: cards && !locked };
}
