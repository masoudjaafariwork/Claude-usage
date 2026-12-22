// A group frame's page (Phase 14): the background behind the cards of one company and a header strip
// — the company's mark and name, how many accounts, a ⋯ button for the group's menu. The whole frame is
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

function render(state: GroupFrameState): void {
  const { name } = PRODUCTS[state.provider];
  root.classList.toggle('provider-codex', state.provider === 'codex');
  root.style.setProperty('--opacity', String(state.opacity));
  const head = h(
    'div',
    'g-head',
    productMark(state.provider, 'g-mark'),
    h('span', 'g-title', name),
    h('span', 'g-count', state.count === 1 ? '1 account' : `${state.count} accounts`),
  );
  if (!state.locked) {
    const menu = h('button', 'icon-btn', dots());
    menu.type = 'button';
    menu.title = `${name} group`;
    menu.addEventListener('click', () => api.showMenu());
    head.append(menu);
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
  api.showMenu();
});
