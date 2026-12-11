type ErrorRecord = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

function isRecord(value: unknown): value is ErrorRecord {
  return typeof value === 'object' && value !== null;
}

function getErrorCode(error: unknown): string | undefined {
  if (!isRecord(error) || typeof error.code !== 'string') {
    return undefined;
  }

  return error.code;
}

function getErrorText(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (isRecord(error)) {
    return [error.message, error.details, error.hint]
      .filter((part): part is string => typeof part === 'string')
      .join(' ');
  }
  return typeof error === 'string' ? error : '';
}

function isDatabaseError(error: unknown, text: string): boolean {
  return Boolean(
    getErrorCode(error) ||
      /\b(?:invalid input syntax|date\/time field value|out of range|SQLSTATE|postgres(?:ql)?|postgrest)\b/i.test(
        text,
      ),
  );
}

export function getUserFacingError(error: unknown, fallback: string): string {
  const code = getErrorCode(error);
  const text = getErrorText(error);

  if (code === '22P02' || code?.startsWith('22') || /invalid input syntax|date\/time field value|out of range/i.test(text)) {
    return `${fallback} (ref. DB-01)`;
  }
  if (code === '23505') {
    return 'Ya existe un registro con esos datos. (ref. DB-02)';
  }
  if (code === '23503' || code === 'PGRST116') {
    return 'No se encontró el elemento solicitado o ya no está disponible. (ref. DB-03)';
  }
  if (code === '42501' || code === '401' || code === '403') {
    return 'No tienes permiso para completar esta acción. (ref. DB-04)';
  }
  if (isDatabaseError(error, text)) {
    return `${fallback} (ref. DB-00)`;
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}
