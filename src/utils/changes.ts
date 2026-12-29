import type { ActivityChange } from '../domain/types/admin';

const MAX_LENGTH = 300;

function asText(value: unknown): string {
  let text: string;
  if (value === null || value === undefined) text = '';
  else if (value instanceof Date) text = value.toISOString();
  else if (Array.isArray(value)) text = value.join(', ');
  else if (typeof value === 'object') {
    text = Object.entries(value)
      .map(([key, v]) => `${key}: ${v}`)
      .join(', ');
  } else text = String(value);
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}

/** Which of `fields` differ, as text for people to read. */
export function changesBetween<T extends object>(
  before: T,
  after: T,
  fields: ReadonlyArray<keyof T & string>,
): ActivityChange[] {
  return fields
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => ({ field, from: asText(before[field]), to: asText(after[field]) }));
}
