import crypto from 'crypto';

/** "Blue Check Shirt!" becomes "blue-check-shirt". */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
  // Names in other scripts leave nothing usable.
  return slug || `item-${crypto.randomBytes(4).toString('hex')}`;
}

/** Adds a short random ending when the plain slug is taken. */
export async function uniqueSlug(
  name: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  const slug = slugify(name);
  if (!(await exists(slug))) return slug;
  return `${slug}-${crypto.randomBytes(3).toString('hex')}`;
}
