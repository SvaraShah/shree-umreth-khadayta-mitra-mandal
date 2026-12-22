/**
 * Join truthy class name strings without introducing external class-merging dependencies.
 * @param {...(string|false|null|undefined)} classes
 * @returns {string}
 */
export function cn(...classes) {
  return classes.filter((value) => typeof value === 'string' && value.trim().length > 0).join(' ');
}
