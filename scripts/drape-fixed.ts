// Tim Urista's suggested test: hold the user's drape choice fixed, vary the
// quiz, and see how the explanation changes. For a few drape answer sets it
// runs all 64 quiz answer sets (3 questions x cool/warm/neutral/skipped) and
// groups the results by which way the quiz leans.
//
//   pnpm sweep:fixed      (Node 22.6+)
import { combineEvidence, direction, type DrapeAnswers, type DrapeChoice } from "../src/lib/evidence.ts";

type Q = "cool" | "warm" | "neutral" | null;
const QUIZ: Q[] = ["cool", "warm", "neutral", null];
const PAIRS = ["white", "metal", "pink", "blue"];

const CASES: { label: string; drape: (DrapeChoice | undefined)[] }[] = [
  { label: "4 cool", drape: ["a", "a", "a", "a"] },
  { label: "2 cool, 1 warm, 1 same (lean 0.25)", drape: ["a", "a", "b", "same"] },
  { label: "1 cool, 1 warm, 2 same (lean 0)", drape: ["a", "b", "same", "same"] },
  { label: "3 same, 1 skipped", drape: ["same", "same", "same", undefined] },
  { label: "drape not done", drape: [undefined, undefined, undefined, undefined] },
];

const qvote = (q: Q) => (q === "cool" ? 1 : q === "warm" ? -1 : 0);
const QUIZ_GROUP = { 1: "quiz leans cool", [-1]: "quiz leans warm", 0: "quiz undecided" } as const;

for (const c of CASES) {
  const drape: DrapeAnswers = {};
  c.drape.forEach((v, i) => v && (drape[PAIRS[i]] = v));
  console.log(`\nDrape fixed: ${c.label}`);
  const groups = new Map<string, Map<string, number>>();
  let noResult = 0;
  for (const q1 of QUIZ)
    for (const q2 of QUIZ)
      for (const q3 of QUIZ) {
        const q = [q1, q2, q3];
        const v = combineEvidence({ photo: null, quiz: [...q, null], drape });
        if (!v) {
          noResult++;
          continue;
        }
        const answered = q.filter((x): x is Exclude<Q, null> => x !== null);
        const lean = answered.length ? answered.reduce((s, x) => s + qvote(x), 0) / answered.length : null;
        const group = answered.length === 0 ? "quiz skipped" : QUIZ_GROUP[direction(lean)];
        const key = `${v.agreement.padEnd(9)} undertone ${v.undertone}`;
        const g = groups.get(group) ?? new Map<string, number>();
        g.set(key, (g.get(key) ?? 0) + 1);
        groups.set(group, g);
      }
  for (const group of ["quiz leans cool", "quiz leans warm", "quiz undecided", "quiz skipped"]) {
    const g = groups.get(group);
    if (!g) continue;
    const total = [...g.values()].reduce((s, n) => s + n, 0);
    console.log(`  ${group} (${total} quiz answer sets)`);
    for (const [k, n] of [...g.entries()].sort((a, b) => b[1] - a[1])) console.log(`    ${String(n).padStart(2)}  ${k}`);
  }
  if (noResult) console.log(`  no result: ${noResult} (nothing answered)`);
}
