// Wires the 3D world, the storage and the interface together.
import { createGlobe } from './world/globe.js';
import { createPanel } from './ui/panel.js';
import { createLightbox } from './ui/lightbox.js';
import { pickPlace, reviewGroups } from './ui/dialogs.js';
import { $, el, toast } from './ui/dom.js';
import { t, getLang, toggleLang, placeName, countryName } from './i18n.js';
import { nearest, spotByName } from './data/destinations.js';
import { processPhoto } from './photos.js';
import { distanceKm } from './geo.js';
import { SITE } from './config.js';
import * as store from './data/store.js';

let places = [];
let globe;

const lightbox = createLightbox({ onChange: place => panel.place?.id === place.id && panel.show(place) });
const panel = createPanel({
  onClose: closeAlbum,
  onFiles: (files, place) => addFiles(files, place),
  onOpenPhoto: (place, photos, i) => lightbox.open(place, photos, i),
  onRemovePlace: async place => {
    if (!confirm(t('confirmPlace', placeName(place)))) return;
    await store.deletePlace(place.id);
    closeAlbum();
    await refresh();
  },
});

function openAlbum(id) {
  const place = places.find(p => p.id === id);
  if (!place) return;
  hidePopups();
  panel.show(place);
  globe?.focusPlace(id, panel.inset());
}

function closeAlbum() {
  panel.hide();
  globe?.clearFocus();
}

async function refresh() {
  places = (await store.getPlaces()).sort((a, b) => a.createdAt - b.createdAt);
  globe?.setPlaces(places);
  $('#empty').hidden = places.length > 0;
  $('#hint').hidden = places.length === 0;
}

/** Reuse an existing landmark if this is (nearly) the same spot, otherwise build a new one. */
async function ensurePlace(destination, { sample = false } = {}) {
  const existing = places.find(p => distanceKm(p, destination) < (p.name === destination.name ? 80 : 20));
  if (existing) return existing;
  const { name, zh = '', cc = '', lat, lon, landmark } = destination;
  const place = { id: crypto.randomUUID(), name, zh, cc, lat, lon, landmark, note: '', sample, createdAt: Date.now() };
  await store.savePlace(place);
  places.push(place);
  return place;
}

let busy = false;
/** fixedPlace is set when uploading from inside an album; otherwise we read each photo's GPS. */
async function addFiles(files, fixedPlace) {
  const images = files.filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!images.length || busy) return;
  busy = true;
  try {
    const ready = [];
    let failed = 0;
    for (const [i, file] of images.entries()) {
      toast(t('reading', i + 1, images.length), 20000);
      try { ready.push(await processPhoto(file)); } catch (err) { console.warn(file.name, err); failed++; }
    }
    if (failed) toast(t('unreadable', failed), 7000);
    if (!ready.length) return;

    let groups;
    if (fixedPlace) {
      groups = [{ place: fixedPlace, photos: ready }];
    } else {
      const byPlace = new Map();
      for (const photo of ready) {
        const place = photo.gps ? nearest(photo.gps.lat, photo.gps.lon) : null;
        const key = place ? `${place.name}|${place.cc}` : '';
        if (!byPlace.has(key)) byPlace.set(key, { place, photos: [] });
        byPlace.get(key).photos.push(photo);
      }
      groups = await reviewGroups([...byPlace.values()]);
      if (!groups) return;
    }

    let saved = 0, skipped = 0, last = null;
    for (const group of groups) {
      if (!group.place) { skipped += group.photos.length; continue; }
      const place = group.place.id ? group.place : await ensurePlace(group.place);
      for (const { gps, ...photo } of group.photos) {
        await store.savePhoto({ ...photo, id: crypto.randomUUID(), placeId: place.id, caption: '', createdAt: Date.now() });
        saved++;
      }
      if (place.sample) { place.sample = false; await store.savePlace(place); }
      last = place;
    }
    navigator.storage?.persist?.(); // ask the browser not to clear the album
    await refresh();
    if (last) openAlbum(last.id);
    toast([saved && t('saved', saved), skipped && t('skipped', skipped), failed && t('unreadable', failed)].filter(Boolean).join(' '));
  } catch (err) {
    console.error(err);
    toast(t('saveFailed'), 6000);
    await refresh();
  } finally {
    busy = false;
  }
}

async function addByName() {
  const destination = await pickPlace();
  if (!destination) return;
  const place = await ensurePlace(destination);
  await refresh();
  openAlbum(place.id);
}

async function loadSample() {
  for (const name of ['Paris', 'London', 'Barcelona', 'Maldives', 'Singapore', 'Shanghai', 'Tokyo', 'New York', 'Sydney']) {
    await ensurePlace(spotByName(name), { sample: true });
  }
  await refresh();
}

// ---- small popups ------------------------------------------------------
function hidePopups() {
  $('#places-menu').hidden = $('#backup-menu').hidden = $('#add-here').hidden = true;
}

function onPickSurface(point, event) {
  const button = $('#add-here');
  const wasOpen = !button.hidden;
  hidePopups();
  if (!point || wasOpen) return;
  const destination = nearest(point.lat, point.lon);
  // Open sea far from everything: don't offer anything
  if (distanceKm(point, destination) > 250) return;
  button.textContent = `＋ ${t('addHere', `${placeName(destination)}, ${countryName(destination.cc)}`)}`;
  button.style.left = `${Math.max(8, Math.min(event.clientX, innerWidth - 240))}px`;
  button.style.top = `${Math.min(event.clientY + 10, innerHeight - 60)}px`;
  button.hidden = false;
  button.onclick = async () => {
    hidePopups();
    const place = await ensurePlace(destination);
    await refresh();
    openAlbum(place.id);
  };
}

function onHover(id, event) {
  const tip = $('#tooltip');
  const place = id && places.find(p => p.id === id);
  tip.hidden = !place;
  if (!place) return;
  tip.textContent = placeName(place);
  tip.style.left = `${event.clientX}px`;
  tip.style.top = `${event.clientY - 18}px`;
}

function toggleMenu(menu) {
  const open = menu.hidden;
  hidePopups();
  menu.hidden = !open;
}

$('#btn-places').onclick = () => {
  const menu = $('#places-menu');
  menu.replaceChildren(
    ...places.map(p => el('button', { type: 'button', textContent: placeName(p), onclick: () => openAlbum(p.id) })),
    el('button', { type: 'button', className: 'accent', textContent: `＋ ${t('search')}`, onclick: () => { hidePopups(); addByName(); } }),
  );
  toggleMenu(menu);
};
$('#btn-backup').onclick = () => {
  $('#clear-sample').hidden = !places.some(p => p.sample);
  toggleMenu($('#backup-menu'));
};
$('#export').onclick = async () => {
  hidePopups();
  const link = el('a', { href: URL.createObjectURL(await store.exportBackup()), download: `brick-atlas-${new Date().toISOString().slice(0, 10)}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};
$('#import').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  hidePopups();
  try {
    await store.importBackup(file);
    closeAlbum();
    await refresh();
    toast(t('imported'));
  } catch (err) {
    console.warn(err);
    toast(t('importFailed'));
  }
};
$('#clear-sample').onclick = async () => {
  hidePopups();
  for (const place of places.filter(p => p.sample)) await store.deletePlace(place.id);
  closeAlbum();
  await refresh();
};
$('#brand').onclick = () => { closeAlbum(); hidePopups(); globe?.flyHome(); };
$('#empty-search').onclick = addByName;
$('#empty-sample').onclick = loadSample;
$('#add-input').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
document.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => b.closest('dialog').close()));
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  hidePopups();
  closeAlbum();
});

// Drag photos anywhere onto the page
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  if (!document.querySelector('dialog[open]')) addFiles([...e.dataTransfer.files], panel.place);
});

function applyLanguage() {
  document.documentElement.lang = getLang() === 'zh' ? 'zh-CN' : 'en';
  document.title = `${SITE.small[0]}${SITE.small.slice(1).toLowerCase()} ${SITE.name}`;
  document.querySelectorAll('[data-i18n]').forEach(n => (n.textContent = t(n.dataset.i18n)));
  document.querySelectorAll('[data-i18n-ph]').forEach(n => (n.placeholder = t(n.dataset.i18nPh)));
  document.querySelectorAll('[data-i18n-label]').forEach(n => { n.title = t(n.dataset.i18nLabel); n.setAttribute('aria-label', n.title); });
  const [a, b] = t('tagline');
  $('#tagline').replaceChildren(a, el('br'), b);
  $('#brand-small').textContent = $('#panel-brand').textContent = SITE.small;
  $('#brand-name').textContent = SITE.name;
}
$('#btn-lang').onclick = () => {
  toggleLang();
  hidePopups();
  applyLanguage();
  if (panel.place) panel.show(panel.place);
};

// ---- start -------------------------------------------------------------
applyLanguage();
try {
  globe = createGlobe($('#world'), { onSelectPlace: openAlbum, onPickSurface, onHover });
} catch (err) {
  console.error(err);
  toast('3D graphics (WebGL) are not available in this browser. Your albums still work from “My places”.', 10000);
}
refresh().catch(err => { console.error(err); toast(t('saveFailed'), 8000); });
