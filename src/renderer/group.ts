// Auto frames show their product. Custom frames show the saved name. The whole frame is
// a drag region: dragging it moves the group (main moves the cards along). Sandboxed page: DOM built
// with textContent only, styles from the stylesheets (the opacity as a CSS variable, through CSSOM).
import type { GroupFrameApi, GroupFrameState } from '../shared/types';
import { PRODUCTS, productMark } from './marks';

declare global {
  interface Window {
    groupFrame: GroupFrameApi;
  }
}

const api = window.groupFrame;
const root = document.getElementById('app') as HTMLElement;
const SVG_NS = 'http://www.w3.org/2000/svg';

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: Array<Node | string>) {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...children);
  return el;
}

/** The ⋯ of the cards' menu button. */
function dots(): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg') as SVGElement;
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  for (const cx of [3.5, 8, 12.5]) {
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', String(cx));
    dot.setAttribute('cy', '8');
    dot.setAttribute('r', '1.3');
    dot.setAttribute('fill', 'currentColor');
    svg.append(dot);
  }
  return svg;
}

let menuEnabled = false;

function render(state: GroupFrameState): void {
  const name = state.mode === 'auto' ? PRODUCTS[state.provider].name : state.name;
  root.classList.toggle('provider-codex', state.mode === 'auto' && state.provider === 'codex');
  root.classList.toggle('custom', state.mode === 'custom');
  root.classList.toggle('collapsed', state.mode === 'custom' && state.collapsed);
  root.dataset.accent = state.mode === 'custom' ? state.accent : 'default';
  root.style.setProperty('--opacity', String(state.opacity));
  const head = h('div', 'g-head');
  if (state.mode === 'auto') head.append(productMark(state.provider, 'g-mark'));
  const title = h('span', 'g-title');
  title.textContent = name;
  title.title = name;
  title.dir = 'auto';
  head.append(title, h('span', 'g-count', state.count === 1 ? '1 account' : `${state.count} accounts`));
  menuEnabled = !state.locked;
  if (menuEnabled) {
    const menu = h('button', 'icon-btn', dots());
    menu.type = 'button';
    menu.title = `${name} group`;
    menu.setAttribute('aria-label', `Group menu for ${name}`);
    menu.setAttribute('aria-haspopup', 'menu');
    menu.addEventListener('click', () => api.showMenu());
    head.append(menu);
  } else if (state.mode === 'custom') {
    const lock = h('span', 'g-lock');
    lock.setAttribute('aria-label', 'Locked');
    head.append(lock);
  }
  // Fades only from the second frame on, so a see-through frame doesn't start opaque (as the cards).
  if (!root.classList.contains('fades')) requestAnimationFrame(() => root.classList.add('fades'));
  root.replaceChildren(head);
}

api.onState(render);
api.onHover((hovered) => root.classList.toggle('hovered', hovered));
// macOS / Linux; on Windows a right-click on a drag region is the window's system menu (main shows ours).
window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (menuEnabled) api.showMenu();
});
