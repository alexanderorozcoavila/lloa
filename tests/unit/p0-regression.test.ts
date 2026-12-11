import { describe, expect, it } from 'vitest';

import { normalizeSearchDate } from '../../src/lib/date';
import { getUserFacingError } from '../../src/lib/errors';

describe('regresiones P0', () => {
  it('valida fechas estrictas y normaliza fechas pegadas como DD/MM/YYYY', () => {
    expect(normalizeSearchDate('2027-02-28')).toBe('2027-02-28');
    expect(normalizeSearchDate('28/02/2027')).toBe('2027-02-28');
    expect(normalizeSearchDate('2027-02-30')).toBeNull();
    expect(normalizeSearchDate('28/13/2027')).toBeNull();
    expect(normalizeSearchDate('fecha inválida')).toBeNull();
    expect(normalizeSearchDate('')).toBe('');
  });

  it('sustituye errores PostgreSQL por texto en español y referencia interna', () => {
    const result = getUserFacingError(
      { code: '22P02', message: 'invalid input syntax for type uuid' },
      'No se pudo completar la operación.',
    );

    expect(result).toContain('No se pudo completar la operación.');
    expect(result).toContain('DB-01');
    expect(result).not.toContain('invalid input syntax');
  });
});
