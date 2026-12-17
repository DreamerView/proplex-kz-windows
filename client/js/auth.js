import { reactive } from 'vue';
import { api } from './api.js';

/** Кто вошёл и что ему можно. setup — пользователей ещё нет (вход по общему паролю, нужно создать администратора). */
// licence — лицензия копии программы (места, оплата, «только просмотр»; mode free — без лицензии); control — открыта ли панель копий
export const auth = reactive({ loaded: false, user: null, caps: [], setup: false, roles: [], capNames: {}, capGroups: [], modules: {}, licence: null, control: false });

export async function loadMe() {
  const r = await api.me();
  Object.assign(auth, { loaded: true, user: r.user, caps: r.caps || [], setup: !!r.setup, roles: r.roles || [], capNames: r.cap_names || {}, capGroups: r.cap_groups || [], modules: r.modules || {}, licence: r.licence || null, control: !!r.control });
  return auth;
}

/** Есть ли хотя бы одно из прав. */
export function can(...caps) {
  if (auth.caps.includes('*')) return true;
  return caps.some((c) => auth.caps.includes(c));
}

export const roleLabel = (v) => auth.roles.find((r) => r.v === v)?.t || v;
