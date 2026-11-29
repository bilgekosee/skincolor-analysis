// Runs every possible drape + quiz input through the undertone logic and
// reports how the old "confidence" label and the new "input agreement" behave.
// No photos, no people: this only shows what the labels can and cannot mean.
//
//   pnpm sweep            (Node 22.6+)
import { combineEvidence, DRAPE_PAIRS, LEAN_MARGIN, type DrapeAnswers, type DrapeChoice } from "../src/lib/evidence.ts";
import { legacyConfidence } from "./legacy-confidence.ts";

type Q = "cool" | "warm" | "neutral" | null;
const DRAPE: (DrapeChoice | undefined)[] = ["a", "b", "same", undefined];
const QUIZ: Q[] = ["cool", "warm", "neutral", null];
const pairs = DRAPE_PAIRS.filter((p) => p.kind === "temperature").map((p) => p.id);

function* product<T>(options: T[], n: number): Generator<T[]> {
  if (n === 0) return yield [];
  for (const o of options) for (const rest of product(options, n - 1)) yield [o, ...rest];
}

const vote = (c: DrapeChoice) => (c === "a" ? 1 : c === "b" ? -1 : 0);
const qvote = (q: Q) => (q === "cool" ? 1 : q === "warm" ? -1 : 0);
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

let total = 0;
const legacy = { high: 0, medium: 0, low: 0 };
const highBreakdown = { allSame: 0, noQuiz: 0, drapeUndecided: 0, quizOnly: 0 };
const agreement: Record<string, number> = {};
const legacyHighByAgreement: Record<string, number> = {};

for (const d of product(DRAPE, pairs.length))
  for (const q of product(QUIZ, 3)) {
    const drape: DrapeAnswers = {};
    d.forEach((c, i) => c && (drape[pairs[i]] = c));
    const v = combineEvidence({ photo: null, quiz: [...q, null], drape });
    if (!v) continue;
    total++;

    const dv = d.filter((c): c is DrapeChoice => !!c).map(vote);
    const qv = q.filter((x): x is Exclude<Q, null> => !!x).map(qvote);
    const old = legacyConfidence(dv, qv);
    legacy[old]++;
    agreement[v.agreement] = (agreement[v.agreement] ?? 0) + 1;

    if (old === "high") {
      legacyHighByAgreement[v.agreement] = (legacyHighByAgreement[v.agreement] ?? 0) + 1;
      if (dv.every((x) => x === 0)) highBreakdown.allSame++;
      if (qv.length === 0) highBreakdown.noQuiz++;
      if (Math.abs(mean(dv)) <= LEAN_MARGIN) highBreakdown.drapeUndecided++;
      if (Math.abs(mean(dv)) <= LEAN_MARGIN && Math.abs(mean(qv)) > LEAN_MARGIN) highBreakdown.quizOnly++;
    }
  }

const pct = (n: number, of = total) => `${n} (${((100 * n) / of).toFixed(1)}%)`;
console.log(`Input combinations with a result: ${total}\n`);
console.log("Old confidence label");
for (const k of ["high", "medium", "low"] as const) console.log(`  ${k.padEnd(7)} ${pct(legacy[k])}`);
console.log("\nOf the old 'high' results");
console.log(`  every answered drape pair was "same"         ${pct(highBreakdown.allSame, legacy.high)}`);
console.log(`  no quiz answers at all                       ${pct(highBreakdown.noQuiz, legacy.high)}`);
console.log(`  drape test undecided (|lean| <= ${LEAN_MARGIN})         ${pct(highBreakdown.drapeUndecided, legacy.high)}`);
console.log(`  drape undecided, quiz alone decides          ${pct(highBreakdown.quizOnly, legacy.high)}`);
console.log("  by new input agreement:");
for (const [k, n] of Object.entries(legacyHighByAgreement)) console.log(`    ${k.padEnd(10)} ${pct(n, legacy.high)}`);
console.log("\nNew input agreement");
for (const [k, n] of Object.entries(agreement)) console.log(`  ${k.padEnd(10)} ${pct(n)}`);
