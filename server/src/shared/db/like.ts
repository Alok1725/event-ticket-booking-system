/**
 * Makes user text safe inside a LIKE pattern: %, _ and the escape character
 * itself (\) would otherwise act as wildcards or escapes. Use with ESCAPE '\'.
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}
