import { ApiError } from './api.js';

// Загрузка файлов кусками по 2 МБ (как ждёт сервер, FileController::CHUNK): большие видео с телефона проходят
// через лимиты хостинга, а оборванная связь продолжает загрузку с того места, где остановилась.
const CHUNK = 2 * 1024 * 1024;

/** Лимиты и типы — те же, что проверяет сервер (там тип определяется по содержимому). */
export const LIMITS = {
  photo: { mb: 15, accept: 'image/jpeg,image/png,image/webp', hint: 'фото JPG, PNG или WebP' },
  doc: { mb: 15, accept: 'image/jpeg,image/png,image/webp,application/pdf', hint: 'фото или PDF' },
  lesson: { mb: 300, accept: 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,application/pdf', hint: 'фото, видео MP4/WebM/MOV или PDF' },
};

const key = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Уменьшить фото с телефона (12 Мп снимок весит 4–8 МБ): по длинной стороне до max px, JPEG.
 * Не картинка, GIF или уже маленькое — как есть. Удостоверение берём крупнее, чтобы читались буквы.
 */
export async function shrinkImage(file, max = 1600, quality = 0.85) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 1.5 * 1024 * 1024 && file.type !== 'image/heic') { bmp.close?.(); return file; }
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) {
    return file; // браузер не умеет этот формат — отправим как есть, сервер скажет, подходит ли
  }
}

/**
 * Загрузить файл: purpose — photo | doc | lesson; slot — куда поставить в профиле (photo, doc, doc2);
 * userId — чей профиль (отдел кадров загружает за сотрудника). onProgress(0..1). → {file, …}
 */
export async function uploadFile(file, { purpose, slot = '', userId = '', onProgress = () => {} }) {
  const lim = LIMITS[purpose];
  // HEIC (iPhone, некоторые Samsung): браузер не смог перевести в JPG — сервер такой файл не примет
  if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '')) {
    throw new ApiError('Фото в формате HEIC не подходит. Нажмите «Сфотографировать» или выберите снимок в JPG (в настройках камеры — «Наиболее совместимый»)', 415);
  }
  if (lim && file.size > lim.mb * 1024 * 1024) {
    throw new ApiError(`Файл больше ${lim.mb} МБ` + (purpose === 'lesson' ? ' — загрузите видео на YouTube и вставьте ссылку' : ' — сфотографируйте заново или уменьшите'), 413);
  }
  const k = key();
  let offset = 0;
  let tries = 0;
  for (;;) {
    const part = file.slice(offset, offset + CHUNK);
    const qs = new URLSearchParams({ purpose, key: k, offset, total: file.size, name: file.name || 'файл' });
    if (slot) qs.set('slot', slot);
    if (userId) qs.set('user_id', userId);
    let res, data;
    try {
      res = await fetch(`/api/files/chunk?${qs}`, { method: 'POST', headers: { 'X-Requested-With': 'pw', 'Content-Type': 'application/octet-stream' }, body: part, credentials: 'same-origin' });
      data = await res.json().catch(() => ({}));
    } catch (e) {
      // Пропала связь — подождать и повторить тот же кусок (до 5 раз подряд)
      if (++tries > 5) throw new ApiError('Нет связи с сервером — загрузка прервана. Попробуйте ещё раз, когда появится интернет.', 0);
      await new Promise((ok) => setTimeout(ok, 1500 * tries));
      continue;
    }
    if (res.status === 409 && data.errors && data.errors.received != null) {
      offset = Number(data.errors.received) || 0; // сервер уже получил столько — продолжаем с этого места
      if (++tries > 5) throw new ApiError(data.error || 'Загрузка сбилась — попробуйте ещё раз', 409);
      continue;
    }
    if (res.status === 401) window.dispatchEvent(new CustomEvent('pw:unauthorized'));
    if (!res.ok) throw new ApiError(data.error || (res.status === 413 ? 'Файл слишком большой для сервера' : `Ошибка ${res.status}`), res.status, data.errors);
    tries = 0;
    if (data.file) { onProgress(1); return data; }
    offset = Number(data.received) || offset + part.size;
    onProgress(offset / file.size);
  }
}

/** Размер файла по-человечески. */
export const fileSize = (b) => (b >= 1024 * 1024 ? (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ');
