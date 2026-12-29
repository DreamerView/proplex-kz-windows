// v-val — значение поля, которое сохраняется «на выходе» (@change), вместо :value.
// Обычный :value при каждой перерисовке возвращает в поле сохранённое значение. Пока сохраняется соседнее поле,
// человек уже набирает в этом — и набранное затиралось: к старой цене дописывался хвост новой («350» + «5» → «3505»).
// Здесь поле, в котором сейчас набирают, не трогается; как только набор закончен (change, уход из поля) — значение снова с сервера.
const text = (v) => (v == null ? '' : String(v));

export const val = {
  created(el) {
    el.addEventListener('input', () => { el._typing = true; });
    el.addEventListener('change', () => { el._typing = false; });
    el.addEventListener('blur', () => { el._typing = false; });
  },
  mounted(el, { value }) { el.value = text(value); },
  updated(el, { value }) {
    const v = text(value);
    if (el.value === v) return;
    if (el._typing && document.activeElement === el) return;
    el.value = v;
  },
};
