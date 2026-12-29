/**
 * School sizes, by number of students.
 *
 * Each id is a headcount inside its own range, so importing an exported size
 * keeps it. None reuses an id of the former employee ranges (1, 10, 50, 250,
 * 500), which would show as a wrong number of students on older records.
 */
export const sizes = [
  { id: 249, name: "Under 250 students" },
  { id: 499, name: "250-499 students" },
  { id: 999, name: "500-999 students" },
  { id: 1999, name: "1,000-1,999 students" },
  { id: 2000, name: "2,000 or more students" },
];

/**
 * Coerces an arbitrary imported headcount into one of the sizes above, which is
 * the only set the company forms and filters can render.
 */
export const mapSizeToCategory = (
  size: number,
): 249 | 499 | 999 | 1999 | 2000 => {
  if (size < 250) return 249;
  if (size < 500) return 499;
  if (size < 1000) return 999;
  if (size < 2000) return 1999;
  return 2000;
};
