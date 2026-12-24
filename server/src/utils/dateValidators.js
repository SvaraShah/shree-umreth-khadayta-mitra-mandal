import { z } from 'zod';

export const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|([+-])(\d{2}):(\d{2}))$/i;

export function isValidUtcCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function parseDateQueryValue(rawValue, { endOfDay = false } = {}) {
  const trimmed = String(rawValue).trim();
  const dateOnlyMatch = trimmed.match(DATE_ONLY_REGEX);

  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);

    if (!isValidUtcCalendarDate(year, month, day)) {
      return null;
    }

    return new Date(
      Date.UTC(
        year,
        month - 1,
        day,
        endOfDay ? 23 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 999 : 0
      )
    );
  }

  const isoMatch = trimmed.match(ISO_DATETIME_REGEX);
  if (!isoMatch) {
    return null;
  }

  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  const hour = Number(isoMatch[4]);
  const minute = Number(isoMatch[5]);
  const second = isoMatch[6] !== undefined ? Number(isoMatch[6]) : 0;

  if (!isValidUtcCalendarDate(year, month, day)) {
    return null;
  }

  if (hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  if (isoMatch[8].toUpperCase() !== 'Z') {
    const offsetHours = Number(isoMatch[10]);
    const offsetMinutes = Number(isoMatch[11]);
    if (offsetHours > 23 || offsetMinutes > 59) {
      return null;
    }
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function createDateQuerySchema({ endOfDay = false } = {}) {
  return z
    .string()
    .trim()
    .refine((val) => parseDateQueryValue(val, { endOfDay }) !== null, {
      message: 'Invalid date format.',
    })
    .transform((val) => parseDateQueryValue(val, { endOfDay }));
}
