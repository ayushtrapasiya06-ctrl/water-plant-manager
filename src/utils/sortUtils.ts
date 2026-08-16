/**
 * Custom comparator to sort customer names numerically based on leading numbers.
 * Examples:
 * - "1 - User 1", "2 - User 3", "1000 - User 1000"
 * - "1. User", "2. User"
 * - "10 - John", "2 - Alice"
 *
 * If leading numbers are present, it compares them as integers (1 < 2 < 10 < 1000).
 * If one has a leading number and the other doesn't, the numbered one comes first.
 * If neither has a leading number (or both leading numbers are equal), it falls back to
 * natural language comparison (numeric: true).
 */
export function compareCustomerNames(aName: string = '', bName: string = ''): number {
  const matchA = aName.trim().match(/^(\d+)/);
  const matchB = bName.trim().match(/^(\d+)/);

  if (matchA && matchB) {
    const numA = parseInt(matchA[1], 10);
    const numB = parseInt(matchB[1], 10);
    if (numA !== numB) {
      return numA - numB;
    }
  } else if (matchA && !matchB) {
    return -1; // Numbered names come first
  } else if (!matchA && matchB) {
    return 1; // Numbered names come first
  }

  return aName.localeCompare(bName, undefined, { numeric: true, sensitivity: 'base' });
}
