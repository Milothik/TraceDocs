// Treat all document, model and user-supplied values as plain text.
function element(node, attributes, children) {
  for (const [name, value] of Object.entries(attributes || {})) {
    if (value == null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child != null && child !== false) node.append(child);
  }
  return node;
}

export const el = (tag, attributes, ...children) =>
  element(document.createElement(tag), attributes, children);
export const svg = (tag, attributes, ...children) =>
  element(document.createElementNS('http://www.w3.org/2000/svg', tag), attributes, children);
export const txt = (value, css) => el('span', { class: css }, value);
export const data = (value, css) => el('bdi', { dir: 'auto', class: css }, value);
export const block = (css, ...children) => el('div', { class: css }, ...children);

const paths = {
  source: 'M6 3.5h8l4.5 4.6V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z M13 4v5h5 M8.7 13h6 M8.7 16h4.2',
  compare: 'M4 5H9V19H4A1 1 0 0 1 3 18V6a1 1 0 0 1 1-1ZM20 5H15V19H20A1 1 0 0 0 21 18V6a1 1 0 0 0-1-1ZM12 3V21',
  graph: 'M4 12h6Q13 12 13 9V8Q13 5 16 5H17 M10 12Q13 12 13 15V16Q13 19 16 19H17 M2 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  trace: 'M2 12H7L10 4L14 20L17 12H22',
  claims: 'M3 6l1.5 1.5L7 5M10 6h11M3 12l1.5 1.5L7 11M10 12h11M3 18l1.5 1.5L7 17M10 18h11',
  plus: 'M12 5V19M5 12H19',
  close: 'M5 5L19 19M5 19L19 5',
  prev: 'M14 6L8 12L14 18',
  next: 'M10 6L16 12L10 18',
  down: 'M6 9L12 15L18 9',
  arrow: 'M4 12H20M14 6L20 12L14 18',
  swap: 'M4 8H20M16 4L20 8L16 12M20 16H4M8 12L4 16L8 20',
  external: 'M6 18L18 6M6 6h12v12',
  download: 'M12 3V15M7 10l5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  upload: 'M12 15V3M7 8l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  copy: 'M8 9Q8 8 9 8H19Q20 8 20 9V20Q20 21 19 21H9Q8 21 8 20ZM15 5V4Q15 3 14 3H4Q3 3 3 4V15Q3 16 4 16H5',
  marker: 'M5 17L4 20L7 19L19 7Q20 6 19 5L18 4Q17 3 16 4ZM14 6L17 9M12 20H20',
  menu: 'M4 6H20M4 12H20M4 18H20',
  outline: 'M3 6H5M3 12H5M3 18H5M9 6H21M9 12H21M9 18H21',
  filter: 'M4 7H9M13 7H20M4 17H13M17 17H20 M9 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  globe: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M3 12h18 M12 3C7 7 7 17 12 21C17 17 17 7 12 3Z',
  shield: 'M12 3L20 6V11Q20 17 12 21Q4 17 4 11V6Z M9 12L11 14L15 10',
  lock: 'M6 10H18Q19 10 19 11V19Q19 20 18 20H6Q5 20 5 19V11Q5 10 6 10ZM8 10V7a4 4 0 0 1 8 0V10M12 14V16',
  check: 'M3.5 12.5L9 18L20 6',
  partial: 'M4 12H20',
  info: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 11V16M12 8v.25',
  alert: 'M12 7v6M12 16v.2',
  question: 'M9 9a3 3 0 1 1 4.6 2.5Q12 12.5 12 14M12 17v.2',
  zoom: 'M5 11a6 6 0 1 0 12 0 6 6 0 1 0-12 0M16 16l5 5M8 11H14M11 8V14',
  focus: 'M8 3H3V8M16 3H21V8M3 16V21H8M21 16V21H16M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  layers: 'M2 8L12 3L22 8L12 13ZM2 12L12 17L22 12M2 16L12 21L22 16',
  link: 'M8 12l5-5a4 4 0 1 1 5 5l-3 3M16 12l-5 5a4 4 0 1 1-5-5l3-3',
  annotation: 'M4 4H20V16H11L6 20V16H4ZM8 8H16M8 12H14',
  time: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7V12L16 14',
  clear: 'M4 6H20M9 6V3H15V6M6 6L7 20H17L18 6M10 10V16M14 10V16',
  grid: 'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
};

export function icon(name, size = 18) {
  return svg('svg', {
    class: 'icon', viewBox: '0 0 24 24', width: size, height: size, fill: 'none',
    stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round',
    'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
  }, svg('path', { d: paths[name] }));
}

export function logo() {
  return svg('svg', { width: 35, height: 35, viewBox: '0 0 36 36', 'aria-hidden': 'true', class: 'logo' },
    svg('path', { d: 'M5 3H31L27 10H1Z M13 13H21L10 33H2Z', fill: 'currentColor' }),
    svg('path', { d: 'M25 13H33L22 33H14Z', fill: '#9993ff' }),
  );
}

export function button(text, onClick, options = {}) {
  const { symbol, iconOnly, css, ...attrs } = options;
  return el('button', {
    type: 'button', class: ['button', iconOnly ? 'square' : '', css].filter(Boolean).join(' '),
    onclick: onClick, ...(iconOnly ? { 'aria-label': text, title: text } : {}), ...attrs,
  }, symbol && icon(symbol), !iconOnly && txt(text));
}

export function select(label, value, options, onChange, css) {
  return el('select', {
    'aria-label': label, class: css, onchange: e => onChange(e.target.value),
  }, options.map(([key, title]) => el('option', { value: key, selected: key === value }, title)));
}

export function announce(message) {
  document.getElementById('announcement').textContent = message;
}
let flashTimer;
export function flash(message) {
  const feedback = document.getElementById('feedback');
  feedback.hidden = false;
  feedback.textContent = message;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { feedback.hidden = true; }, 4600);
}

export function modal(title, content, closeLabel, css, onClose) {
  const dialog = document.getElementById('modal');
  dialog.className = css || '';
  const close = () => dialog.close();
  const header = el('header', {}, el('h2', { id: 'modal-heading' }, title),
    button(closeLabel, close, { symbol: 'close', iconOnly: true, css: 'quiet' }));
  dialog.replaceChildren(header, content);
  dialog.addEventListener('close', () => {
    onClose?.();
    dialog.replaceChildren();
  }, { once: true });
  dialog.showModal();
  return dialog;
}

export const excerpt = (text, max = 180) => {
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '') + '…';
};
