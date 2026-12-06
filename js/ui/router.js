import { $ } from './dom.js';

const views = new Map();
let current = null;

// Tiap view boleh punya enter(arg) dan leave().
export function registerView(name, hooks) {
  views.set(name, hooks);
}

export const currentView = () => current;

export function navigate(name, arg) {
  views.get(current)?.leave?.();
  current = name;
  document.body.dataset.view = name;
  for (const section of document.querySelectorAll('[data-view]')) {
    section.hidden = section.dataset.view !== name;
  }
  $('panel').classList.remove('min');
  views.get(name).enter?.(arg);
}