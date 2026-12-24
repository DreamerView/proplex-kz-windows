import { reactive } from 'vue';
import { api } from './api.js';

/** Кто вошёл и что ему можно. setup — пользователей ещё нет (вход по общему паролю, нужно создать администратора). */
// licence — лицензия копии программы (места, оплата, «только просмотр»; mode free — без лицензии); control — открыта ли панель копий;
// dealer — фирма вошедшего дилера {id, name} (роль «Дилер»; null — не дилер или дилера выключили);
// version — установленная версия программы {label, date, version — номер сборки}; updateOffer — обновление, которое разрешил
// владелец программы {sha, label, date, build} (видит тот, кто может его поставить)
export const auth = reactive({ brand: {}, loaded: false, user: null, caps: [], setup: false, roles: [], capNames: {}, capGroups: [], modules: {}, licence: null, control: false, dealer: null, version: null, updateOffer: null });

export async function loadMe() {
  const r = await api.me();
  Object.assign(auth, { brand: r.brand || {}, loaded: true, user: r.user, caps: r.caps || [], setup: !!r.setup, roles: r.roles || [], capNames: r.cap_names || {}, capGroups: r.cap_groups || [], modules: r.modules || {}, licence: r.licence || null, control: !!r.control, dealer: r.dealer || null, version: r.version || null, updateOffer: r.update_offer || null });
  return auth;
}

/** Вошёл дилер (роль «Дилер»): ему открыт только свой раздел — расчёт по его цене, его заказы, КП его клиенту. */
export const isDealer = () => auth.user?.role === 'dealer';

/** Есть ли хотя бы одно из прав. */
export function can(...caps) {
  if (auth.caps.includes('*')) return true;
  return caps.some((c) => auth.caps.includes(c));
}

export const roleLabel = (v) => auth.roles.find((r) => r.v === v)?.t || v;
