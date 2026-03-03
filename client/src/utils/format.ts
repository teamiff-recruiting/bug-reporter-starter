/**
 * Formats a Unix timestamp (ms) into a human-readable date string.
 * Uses the browser's locale so output adapts to the user's region.
 */
export function formatDate(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}
