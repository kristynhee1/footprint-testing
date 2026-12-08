// "Where did you go?" search and the "check the locations" review after an upload.
import { $, el, urlGroup } from './dom.js';
import { t, placeName, countryName } from '../i18n.js';
import { search } from '../data/destinations.js';

/** Resolves with the chosen destination, or null if the user closed the window. */
export function pickPlace() {
  const dialog = $('#search'), input = $('#search-input'), list = $('#search-results');
  return new Promise(resolve => {
    let chosen = null;
    const choose = place => { chosen = place; dialog.close(); };
    const render = () => {
      const results = search(input.value);
      list.replaceChildren(...results.map(p => el('li', {},
        el('button', { type: 'button', onclick: () => choose(p) },
          el('strong', { textContent: placeName(p) }), el('small', { textContent: countryName(p.cc) })))));
      if (!results.length) list.append(el('li', { className: 'empty-row', textContent: t('noResults') }));
    };
    input.value = '';
    input.oninput = render;
    input.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); list.querySelector('button')?.click(); }
    };
    dialog.addEventListener('close', () => resolve(chosen), { once: true });
    render();
    dialog.showModal();
    input.focus();
  });
}

/**
 * groups: [{ place | null, photos: [] }]. Resolves with the (possibly edited) groups,
 * or null if cancelled.
 */
export function reviewGroups(groups) {
  const dialog = $('#review'), list = $('#review-list'), urls = urlGroup();
  return new Promise(resolve => {
    let confirmed = false;
    const render = () => {
      urls.clear();
      list.replaceChildren(...groups.map(group => el('li', {},
        el('div', { className: 'thumbs' },
          ...group.photos.slice(0, 4).map(p => el('img', { src: urls.make(p.thumb), alt: p.name }))),
        el('div', { className: 'where' },
          el('strong', { textContent: group.place ? placeName(group.place) : t('unknown') }),
          el('small', { textContent: t('photos', group.photos.length) })),
        el('button', { type: 'button', className: group.place ? 'btn' : 'btn primary', textContent: t(group.place ? 'change' : 'choose'),
          onclick: async () => { const p = await pickPlace(); if (p) { group.place = p; render(); } } }),
      )));
    };
    $('#review-save').onclick = () => { confirmed = true; dialog.close(); };
    dialog.addEventListener('close', () => { urls.clear(); resolve(confirmed ? groups : null); }, { once: true });
    render();
    dialog.showModal();
  });
}
