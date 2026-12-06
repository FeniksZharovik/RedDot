export const $ = (id) => document.getElementById(id);

// Layar sempit dan cukup tinggi memakai panel bawah (bottom sheet); selain itu panel samping.
export const SHEET_QUERY = '(max-width: 900px) and (min-height: 501px)';
export const isMobile = () => window.matchMedia(SHEET_QUERY).matches;

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// Baris daftar titik: label, nama, dan aksi opsional.
export function listItem(label, name, ...actions) {
  return el(
    'li',
    { className: 'item' },
    el('b', { textContent: label }),
    el('span', { textContent: name }),
    ...actions,
  );
}

let toastTimer;

export function toast(message) {
  const box = $('toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 3500);
}