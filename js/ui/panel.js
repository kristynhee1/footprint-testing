// The album window on the right.
import { $, el, urlGroup } from './dom.js';
import { t, placeName, countryName } from '../i18n.js';
import { formatCoords } from '../geo.js';
import * as store from '../data/store.js';

export function createPanel({ onClose, onFiles, onOpenPhoto, onRemovePlace }) {
  const root = $('#panel'), grid = $('#grid'), note = $('#note'), urls = urlGroup();
  let place = null, photos = [], ticket = 0;

  $('#panel-close').onclick = onClose;
  $('#panel-input').onchange = e => { onFiles([...e.target.files], place); e.target.value = ''; };
  $('#remove-place').onclick = () => onRemovePlace(place);
  note.oninput = () => {
    place.note = note.value;
    place.sample = false;
    store.savePlace(place);
  };

  async function show(next) {
    const mine = ++ticket;
    const list = await store.getPhotos(next.id);
    if (mine !== ticket) return; // a newer click won
    place = next;
    photos = list;
    root.hidden = false;
    $('#panel-title').textContent = placeName(place);
    $('#panel-country').textContent = countryName(place.cc);
    $('#panel-coords').textContent = formatCoords(place.lat, place.lon);
    $('#panel-count').textContent = t('photos', photos.length);
    note.value = place.note || '';
    urls.clear();
    grid.replaceChildren(...photos.map((photo, i) => el('button', { type: 'button', className: 'card', onclick: () => onOpenPhoto(place, photos, i) },
      el('img', { src: urls.make(photo.thumb), alt: photo.caption || photo.name, loading: 'lazy' }),
      el('span', { textContent: photo.caption || photo.name }),
    )));
  }

  return {
    show,
    hide() { ticket++; place = null; root.hidden = true; urls.clear(); },
    get place() { return place; },
    /** How much of the screen the panel covers, so the globe can move out of the way. */
    inset: () => (innerWidth > 700 ? { x: 380, y: 0 } : { x: 0, y: innerHeight * 0.55 }),
  };
}
