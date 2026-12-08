const STRINGS = {
  en: {
    tagline: ['A PERSONAL', 'TRAVEL JOURNAL'], addPhotos: 'Add photos', myPlaces: 'My places', language: '中文', backup: 'Backup',
    emptyTitle: 'Your little world is waiting', emptyText: 'Add travel photos, or search for somewhere you have been. Each place becomes a brick landmark.',
    search: 'Add a place', sample: 'Try a sample trip', searchTitle: 'Where did you go?', searchHint: 'Search a city, e.g. Kyoto',
    noResults: 'No match. Try the nearest bigger city.', album: 'TRAVEL ALBUM', photos: n => `${n} photo${n === 1 ? '' : 's'}`,
    note: 'About this place', noteHint: 'Write a few words about this trip…', upload: 'Add photos from this device', uploadHint: 'or drop them here',
    removePlace: 'Remove this place', confirmPlace: n => `Remove ${n} and all of its photos?`, removePhoto: 'Remove photo',
    confirmPhoto: 'Remove this photo?', caption: 'Write a caption…', addHere: n => `Add ${n}`, review: 'Check the locations',
    reviewText: 'Locations come from your photos. Change any that look wrong.', unknown: 'No location found', choose: 'Choose place',
    change: 'Change', save: 'Add to my globe', skipped: n => `${n} photo(s) without a place were not added.`,
    saved: n => `${n} photo(s) added`, reading: (i, n) => `Reading photo ${i} of ${n}…`,
    unreadable: n => `${n} file(s) couldn’t be opened. For iPhone HEIC photos, use Safari or export as JPEG.`,
    saveFailed: 'Couldn’t save. Your browser storage may be full or blocked.', export: 'Download backup', import: 'Restore a backup',
    clearSample: 'Remove sample places', imported: 'Backup restored', importFailed: 'That file isn’t a Brick Atlas backup.',
    privacy: 'Your photos stay in this browser. Nothing is uploaded to a server.', drag: 'Drag to spin · scroll to zoom · click land to add a place',
    close: 'Close', prev: 'Previous photo', next: 'Next photo',
  },
  zh: {
    tagline: ['我的私人', '旅行手账'], addPhotos: '添加照片', myPlaces: '我的足迹', language: 'EN', backup: '备份',
    emptyTitle: '你的小小世界，等你来搭', emptyText: '添加旅行照片，或搜索你去过的地方。每个地方都会变成一座积木地标。',
    search: '添加地点', sample: '看看示例旅程', searchTitle: '你去过哪里？', searchHint: '搜索城市，例如 京都 / Kyoto',
    noResults: '没有找到，试试附近的大城市（可用英文）。', album: '旅行相册', photos: n => `${n} 张照片`,
    note: '关于这个地方', noteHint: '写下这次旅行的回忆…', upload: '从本地上传照片', uploadHint: '或拖到这里',
    removePlace: '删除这个地点', confirmPlace: n => `删除 ${n} 和里面的所有照片？`, removePhoto: '删除照片',
    confirmPhoto: '删除这张照片？', caption: '写一句说明…', addHere: n => `添加 ${n}`, review: '确认拍摄地点',
    reviewText: '地点是从照片信息里读取的，不对可以修改。', unknown: '未找到位置信息', choose: '选择地点',
    change: '修改', save: '放到我的地球上', skipped: n => `${n} 张没有选择地点的照片未添加。`,
    saved: n => `已添加 ${n} 张照片`, reading: (i, n) => `正在读取第 ${i} / ${n} 张…`,
    unreadable: n => `${n} 个文件无法打开。iPhone 的 HEIC 照片请用 Safari，或先导出为 JPEG。`,
    saveFailed: '保存失败，浏览器存储空间可能已满或被禁用。', export: '下载备份', import: '恢复备份',
    clearSample: '删除示例地点', imported: '备份已恢复', importFailed: '这不是 Brick Atlas 的备份文件。',
    privacy: '照片只保存在你的浏览器里，不会上传到任何服务器。', drag: '拖动旋转 · 滚轮缩放 · 点击陆地添加地点',
    close: '关闭', prev: '上一张', next: '下一张',
  },
};

let lang = 'en';
try { lang = localStorage.getItem('lang') || (navigator.language.startsWith('zh') ? 'zh' : 'en'); } catch { /* storage blocked */ }

export const getLang = () => lang;
export const t = (key, ...args) => {
  const value = STRINGS[lang][key];
  return typeof value === 'function' ? value(...args) : value;
};
export function toggleLang() {
  lang = lang === 'en' ? 'zh' : 'en';
  try { localStorage.setItem('lang', lang); } catch { /* ignore */ }
}
export const placeName = p => (lang === 'zh' && p.zh) || p.name;
export function countryName(cc) {
  try { return new Intl.DisplayNames([lang], { type: 'region' }).of(cc); } catch { return cc || ''; }
}
