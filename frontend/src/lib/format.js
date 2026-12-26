import { format, formatDistanceStrict, isValid } from 'date-fns';

const parse = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return isValid(date) ? date : null;
};

export const fmtDateTime = (value) => {
  const date = parse(value);
  return date ? format(date, 'd MMM yyyy, HH:mm') : '—';
};

export const fmtDate = (value) => {
  const date = parse(value);
  return date ? format(date, 'd MMM yyyy') : '—';
};

export const fmtTime = (value) => {
  const date = parse(value);
  return date ? format(date, 'HH:mm') : '—';
};

export const fmtShort = (value) => {
  const date = parse(value);
  return date ? format(date, 'd MMM, HH:mm') : '—';
};

export const fmtRelative = (value) => {
  const date = parse(value);
  if (!date) return '—';
  try {
    return `${formatDistanceStrict(date, new Date())} ${date.getTime() > Date.now() ? 'from now' : 'ago'}`;
  } catch {
    return fmtDateTime(value);
  }
};

export const fmtDuration = (from, to) => {
  const start = parse(from);
  const end = parse(to);
  if (!start || !end) return '—';
  return formatDistanceStrict(start, end);
};

// Value for <input type="datetime-local">
export const toInputValue = (value) => {
  const date = parse(value);
  if (!date) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const fromInputValue = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return isValid(date) ? date.toISOString() : null;
};

export const initialsOf = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');