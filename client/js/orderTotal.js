// Считаем на весь проект в тиынах. Совпадает с CrmController::withTotals и clientSums.
export function projectTotal(items, pct = 0, enabled = true) {
  const cents = Math.round(items * 100);
  const discount = Math.round(cents * Math.round(Math.min(100, Math.max(0, +pct || 0)) * 100) / 10000);
  const base = cents - discount;
  const final = enabled && base >= 5000 ? Math.round(base / 10000) * 10000 : base;
  return { discount: discount / 100, total: final / 100, rounding: (final - base) / 100 };
}
