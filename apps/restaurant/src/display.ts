// Only records with IDs can be safely selected or acted on.
export function records(value: unknown): any[] {
  return Array.isArray(value) ? value.filter(row => row?._id) : [];
}

export function fmtINR(value: unknown) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return '—';
  const amount = Number(value);
  return Number.isFinite(amount) ? '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—';
}

export function fmtDate(value: unknown, dateOnly = false) {
  if (typeof value !== 'string' && typeof value !== 'number') return '—';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return dateOnly ? date.toLocaleDateString() : date.toLocaleString();
}
