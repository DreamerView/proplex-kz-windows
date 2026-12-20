// Идентификатор фиксируем при открытии экрана. При выходе auth уже может быть очищен.
export function draftScope(user) {
  if (user?.legacy && user.role === 'admin') return key => 'pw:legacy-admin:' + key;
  const id = Number(user?.id);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Войдите в программу для работы с черновиками');
  return key => 'pw:user:' + id + ':' + (user.role === 'dealer' ? 'dealer:' : '') + key;
}
