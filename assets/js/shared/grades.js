// German school grades. Stored with ASCII "-" (e.g. "1-"), displayed with a true minus (U+2212).

export const GRADES = ['1+', '1', '1-', '2+', '2', '2-', '3+', '3', '3-', '4+', '4', '4-', '5+', '5', '5-', '6'];

export function isGrade(g) {
  return GRADES.includes(g);
}

/** 1+ = 0.7, 1 = 1.0, 1- = 1.3, ..., 6 = 6.0. Lower is better. */
export function gradeValue(g) {
  const base = Number(g[0]);
  if (g.endsWith('+')) return Math.round((base - 0.3) * 10) / 10;
  if (g.endsWith('-')) return Math.round((base + 0.3) * 10) / 10;
  return base;
}

/** Whole-grade group 1..6, used by the grade chips. */
export function gradeGroup(g) {
  return Number(g[0]);
}

export function displayGrade(g) {
  return g.replace('-', '−');
}

/** Accepts "1−" (U+2212) or "1-" and returns the stored form, or null. */
export function normalizeGrade(input) {
  if (typeof input !== 'string') return null;
  const g = input.trim().replace('−', '-').replace('–', '-');
  return isGrade(g) ? g : null;
}

/** Icon file (without .svg) for the grade mark, or null for failing grades 5 and 6. */
export function gradeMark(g) {
  if (g === '1+') return 'grade-1plus';
  if (g === '1') return 'grade-1';
  if (g === '1-') return 'grade-1minus';
  const n = gradeGroup(g);
  if (n === 2) return 'grade-2';
  if (n === 3) return 'grade-3';
  if (n === 4) return 'grade-4';
  return null;
}

/** "red" for 1+ to 2-, "navy" for 3, "gray" for 4 to 6. */
export function gradeTone(g) {
  const n = gradeGroup(g);
  if (n <= 2) return 'red';
  if (n === 3) return 'navy';
  return 'gray';
}
