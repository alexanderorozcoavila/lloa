export function normalizeSearchDate(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? trimmed
    : (() => {
        const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
        return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
      })();
  if (!isoDate) {
    return null;
  }

  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === isoDate
    ? isoDate
    : null;
}
