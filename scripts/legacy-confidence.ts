// The confidence rule as it shipped before this change (commit 6723bed),
// kept only so scripts/evidence-sweep.ts can show what it actually measured.
// Inputs are the same mean leans that combineEvidence computes.
export function legacyConfidence(drapeVotes: number[], quizVotes: number[]): "high" | "medium" | "low" {
  const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const leans = [mean(drapeVotes), mean(quizVotes)];
  const signs = leans.filter((l): l is number => l !== null && Math.abs(l) > 0.25).map(Math.sign);
  const conflict = signs.includes(1) && signs.includes(-1);
  const drapeDone = drapeVotes.length >= 3;
  if (drapeDone && !conflict) return "high";
  if (drapeDone || (!conflict && leans.filter((l) => l !== null).length >= 2)) return "medium";
  return "low";
}
