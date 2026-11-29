import type { Undertone } from "./color";
import type { QuizState } from "./palettes";

// Combines undertone evidence into one answer. It also reports how the inputs
// relate (agreement), how much was answered (completeness) and whether the
// result has been validated (not yet). It deliberately does not report a
// "confidence": an earlier version did, and an exhaustive sweep
// (scripts/evidence-sweep.ts) showed that label mostly measured how many
// drape pairs were filled in. Each source votes on a cool(+1) … warm(−1) scale:
//
// - drape test: the user's own judgement of their face next to paired
//   colours, as colour analysts do with fabric. Highest weight.
// - quiz: self-reported cues (veins, metal, sun). Medium weight.
//
// The photo does not vote. On 396 expert-labelled Deep Armocromia photos the
// measured skin hue angle had the same distribution for every season (median
// 48–49°) and separated warm from cool no better than chance (49%, leave-one-
// out). It is still shown for information, and the photo's skin, hair and
// contrast measurements still feed the season (those reached 41% on 4
// seasons vs 25% chance).

export type DrapeChoice = "a" | "b" | "same";

export type DrapeOption = { name: string; background: string; stops?: string[] };

export type DrapePair = {
  id: string;
  question: string;
  // What to look at in the face for this particular pair.
  hint: string;
  kind: "temperature" | "contrast";
  // `a` is always the cool / high-contrast option. `stops` makes the drape a
  // metallic gradient; `background` is the CSS for swatches.
  a: DrapeOption;
  b: DrapeOption;
};

export const DRAPE_PAIRS: DrapePair[] = [
  {
    id: "white",
    question: "Hangi beyazda yüzün daha aydınlık?",
    hint: "Saf beyazda yüzün yorgun ya da solgun görünüyorsa kırık beyaz senin. Kırık beyazda ten sarı, gri ya da kirli görünüyorsa saf beyaz senin.",
    kind: "temperature",
    a: { name: "Saf beyaz", background: "#ffffff" },
    b: { name: "Kırık beyaz", background: "#f3e8d2" },
  },
  {
    id: "metal",
    question: "Hangi metal teni daha canlı gösteriyor?",
    hint: "Hangisinde ten daha pürüzsüz ve canlı? Yanlış metal yüzde gölge yapar, ten griye ya da sarıya kayar.",
    kind: "temperature",
    a: {
      name: "Gümüş",
      background: "linear-gradient(135deg,#f4f5f6 0%,#a3a9ae 45%,#e7e9eb 70%,#9aa0a6 100%)",
      stops: ["#f4f5f6", "#a3a9ae", "#e7e9eb", "#9aa0a6"],
    },
    b: {
      name: "Altın",
      background: "linear-gradient(135deg,#fff1bd 0%,#c9992f 45%,#f6dc8c 70%,#b8862a 100%)",
      stops: ["#fff1bd", "#c9992f", "#f6dc8c", "#b8862a"],
    },
  },
  {
    id: "pink",
    question: "Hangisinde yanakların daha sağlıklı duruyor?",
    hint: "Burun kenarı ve yanaklardaki kızarıklığa bak. Doğru pembe kızarıklığı azaltır, yanlışı onu öne çıkarır ya da teni sarartır.",
    kind: "temperature",
    a: { name: "Soğuk pembe", background: "#d9578b" },
    b: { name: "Şeftali", background: "#f2a27c" },
  },
  {
    id: "blue",
    question: "Hangisinde göz altların daha az belirgin?",
    hint: "Göz altlarına ve ağız kenarındaki gölgelere bak. Doğru renkte gölgeler hafifler, yanlış renkte koyulaşır.",
    kind: "temperature",
    a: { name: "Kraliyet mavisi", background: "#2a4fb8" },
    b: { name: "Kiremit", background: "#b9572e" },
  },
  {
    id: "dark",
    question: "Hangi koyu renk seni yutmuyor, taşıyor?",
    hint: "Hangisinde önce yüzünü görüyorsun? Yanlış koyu renkte önce kumaş göze çarpar, yüz geride kalır ve sertleşir.",
    kind: "contrast",
    a: { name: "Siyah", background: "#111111" },
    b: { name: "Çikolata kahve", background: "#4a2c1d" },
  },
  {
    id: "clarity",
    question: "Canlı mı yumuşak mı yüzüne daha çok yakışıyor?",
    hint: "Canlı renkte yüzün daha canlı ve net mi, yoksa renk seni bastırıyor mu? Yumuşak renkte yüzün sakin mi, yoksa donuk ve soluk mu?",
    kind: "contrast",
    a: { name: "Canlı zümrüt", background: "#00875a" },
    b: { name: "Adaçayı", background: "#8fa585" },
  },
];

export type DrapeAnswers = Partial<Record<string, DrapeChoice>>;

const WEIGHT = { drape: 1, quiz: 0.75 };

export type SourceSummary = {
  label: string;
  // Mean vote on the cool(+1) … warm(−1) scale, null when the source is empty.
  lean: number | null;
  detail: string;
};

// How the inputs relate to each other. This says nothing about accuracy:
// none of it has been checked against a professional draping yet.
//
// - agree:     drape and quiz both lean the same way
// - conflict:  drape and quiz lean opposite ways
// - oneSource: only one source leans; the other is missing or undecided
// - unclear:   no source leans either way
export type InputAgreement = "agree" | "conflict" | "oneSource" | "unclear";

export type Completeness = {
  // Temperature pairs answered, and how many of those picked a side
  // (a "same" answer is answered but carries no direction).
  drapeAnswered: number;
  drapeDecided: number;
  drapeTotal: number;
  quizAnswered: number;
  quizTotal: number;
};

export type UndertoneVerdict = {
  undertone: Undertone;
  agreement: InputAgreement;
  completeness: Completeness;
  // Whether this kind of result has been checked against an independent
  // reference (a professional draping). False until the blind user test in
  // docs/kullanici-testi.md has been run.
  validated: false;
  // Which way each source leans, using LEAN_MARGIN.
  directions: { drape: Direction; quiz: Direction };
  conflict: boolean;
  sources: SourceSummary[];
  // Drape answers on contrast: true = high contrast / bright, null = no signal.
  highContrast: boolean | null;
};

// A source "leans" only past this margin; inside it the source is undecided
// and its row reads "nötr". The same margin sets the neutral band of the
// per-source label and of the combined undertone, so a row that reads
// "nötr-soğuk" is always counted as leaning cool. (An earlier version used
// 0.2 for the label and 0.25 for agreement, so a drape lean of exactly 0.25
// read "nötr-soğuk" but counted as undecided.)
export const LEAN_MARGIN = 0.2;
const STRONG = 0.6;

function leanLabel(lean: number | null) {
  if (lean === null) return "—";
  if (lean > STRONG) return "soğuk";
  if (lean > LEAN_MARGIN) return "nötr-soğuk";
  if (lean >= -LEAN_MARGIN) return "nötr";
  if (lean >= -STRONG) return "nötr-sıcak";
  return "sıcak";
}

// −1 warm, 0 undecided or missing, +1 cool.
export type Direction = -1 | 0 | 1;
export const direction = (lean: number | null): Direction =>
  lean === null || Math.abs(lean) <= LEAN_MARGIN ? 0 : lean > 0 ? 1 : -1;

export function agreementOf(drapeLean: number | null, quizLean: number | null): InputAgreement {
  const d = direction(drapeLean);
  const q = direction(quizLean);
  if (d !== 0 && q !== 0) return d === q ? "agree" : "conflict";
  if (d !== 0 || q !== 0) return "oneSource";
  return "unclear";
}

export function combineEvidence({
  photo,
  quiz,
  drape,
}: {
  photo: { hue: number } | null;
  quiz: QuizState;
  drape: DrapeAnswers;
}): UndertoneVerdict | null {
  const temperaturePairs = DRAPE_PAIRS.filter((p) => p.kind === "temperature");
  const drapeVotes = temperaturePairs
    .filter((p) => drape[p.id])
    .map((p) => (drape[p.id] === "a" ? 1 : drape[p.id] === "b" ? -1 : 0));
  const quizVotes = quiz
    .slice(0, 3)
    .filter((v): v is "warm" | "cool" | "neutral" => v === "warm" || v === "cool" || v === "neutral")
    .map((v) => (v === "cool" ? 1 : v === "warm" ? -1 : 0));

  const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const drapeLean = mean(drapeVotes);
  const quizLean = mean(quizVotes);
  const completeness: Completeness = {
    drapeAnswered: drapeVotes.length,
    drapeDecided: drapeVotes.filter((v) => v !== 0).length,
    drapeTotal: temperaturePairs.length,
    quizAnswered: quizVotes.length,
    quizTotal: 3,
  };

  const sources: SourceSummary[] = [
    {
      label: "Renk kartları",
      lean: drapeLean,
      detail: drapeVotes.length
        ? `${completeness.drapeAnswered}/${completeness.drapeTotal} çift · ${completeness.drapeDecided} tercih`
        : "yapılmadı",
    },
    { label: "Sorular", lean: quizLean, detail: quizVotes.length ? `${quizVotes.length}/3 soru` : "cevaplanmadı" },
    {
      label: "Fotoğraf",
      lean: null,
      detail: photo ? `ton açısı ${photo.hue.toFixed(0)}° · alt tonu güvenilir göstermiyor, oy vermiyor` : "yok",
    },
  ];

  const parts = [
    { votes: drapeVotes, w: WEIGHT.drape },
    { votes: quizVotes, w: WEIGHT.quiz },
  ];
  let sum = 0;
  let weight = 0;
  for (const { votes, w } of parts) {
    for (const v of votes) {
      sum += v * w;
      weight += w;
    }
  }
  if (weight === 0) return null;
  const lean = sum / weight;

  let undertone: Undertone =
    lean > STRONG
      ? "cool"
      : lean > LEAN_MARGIN
        ? "neutralCool"
        : lean >= -LEAN_MARGIN
          ? "neutral"
          : lean >= -STRONG
            ? "neutralWarm"
            : "warm";
  if (quiz[3] === "olive" && lean <= LEAN_MARGIN) undertone = "olive";

  const agreement = agreementOf(drapeLean, quizLean);

  const contrastVotes = DRAPE_PAIRS.filter((p) => p.kind === "contrast" && drape[p.id] && drape[p.id] !== "same").map(
    (p) => (drape[p.id] === "a" ? 1 : -1),
  );
  const contrastSum = contrastVotes.reduce((s, v) => s + v, 0);
  const highContrast = contrastSum > 0 ? true : contrastSum < 0 ? false : null;

  for (const s of sources) if (s.label !== "Fotoğraf") s.detail = `${leanLabel(s.lean)} · ${s.detail}`;
  return {
    undertone,
    agreement,
    completeness,
    validated: false,
    directions: { drape: direction(drapeLean), quiz: direction(quizLean) },
    conflict: agreement === "conflict",
    sources,
    highContrast,
  };
}
