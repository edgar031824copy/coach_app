// The load rule (coach-plan-quality, design D3): no text the coach writes may prescribe a load. `findLoad` answers the
// text it matched, or null. It is a safety net for the prompt, not a proof: a few phrasings slip through on purpose
// (listed in design D3 and in the test file), and the evals plus the owner's reading cover those.
// Whole-word matching, lowercase, a unit counts only next to a number, and the number may touch the unit ("60kg", "20#").

const NUMBER = String.raw`\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?`;
const UNIT = String.raw`(?:kg|kgs|kilo|kilos|kilogram|kilograms|lb|lbs|pound|pounds|pood|poods)`;
const OPTIONAL_OWNER = String.raw`(?:(?:your|the|my|a)\s+)?`;

// A number, then a unit that ends at a word boundary ("5 kilometers" is not "5 kilo"), with a space or a hyphen between
// them or none ("60 kg", "16-kg", "60kg"); or a number then "#" ("20#"). A comma does not block a number ("5,5,60 kg").
const NUMBER_WITH_UNIT = new RegExp(String.raw`(?<![\d.])${NUMBER}[\s-]?${UNIT}\b`, 'i');
const NUMBER_WITH_POUND_SIGN = new RegExp(String.raw`(?<![\d.])${NUMBER}\s?#(?!\w)`, 'i');
// A percentage ("%" or "percent"), with or without "of", of a one-rep max, an NRM, a rep max or bodyweight ("80% of your 1RM",
// "80% 1RM"). "% of max heart rate" and "% of 5k pace" are not loads.
const PERCENT_OF_MAX = new RegExp(
  String.raw`(?<![\d.])\d+(?:\.\d+)?\s?(?:%|percent)\s*(?:of\s+)?${OPTIONAL_OWNER}(?:(?:one|1)[- ]?rep[- ]?max|\d+\s?rm|rep[- ]?max|body\s?weight)\b`,
  'i',
);
// A bodyweight multiplier written as a target: a decimal ("1.5x bodyweight"), or an integer that ends the clause
// ("2x bodyweight."). An integer followed by a word ("3 x bodyweight squats") is a repetition count.
const BODYWEIGHT = String.raw`\s?[x×]\s*${OPTIONAL_OWNER}body\s?weight`;
const MULTIPLIER_DECIMAL = new RegExp(String.raw`(?<![\d.])\d+\.\d+${BODYWEIGHT}\b`, 'i');
const MULTIPLIER_INTEGER = new RegExp(String.raw`(?<![\d.])\d+${BODYWEIGHT}\s*(?:[.,;:)!?]|$)`, 'i');
// A barbell pair such as "135/95": two or three digits each, not part of a longer slash chain ("21/15/9").
const PAIR = /(?<![\d/])\d{2,3}\s?\/\s?\d{2,3}(?![\d/])/g;
const LIFT_OR_WEIGHT_WORD = /\b(?:thruster|squat|deadlift|clean|snatch|jerk|press|bar|barbell|dumbbell|kettlebell|wall ?ball|weight)(?:s|es)?\b/i;
// A work and rest scheme, or a count for each side, is not a load, so these words next to a pair veto it
// ("Tabata 20/10 air squats", "10/10 each leg").
const WORK_AND_REST_WORD = /\b(?:tabata|intervals?|emom|work|rest|each|per|side|sides|leg|legs|arm|arms)\b|\bon\s*\/\s*off\b/i;
const WINDOW = 20;

function pairLoad(text: string): string | null {
  for (const match of text.matchAll(PAIR)) {
    const start = match.index ?? 0;
    const near = text.slice(Math.max(0, start - WINDOW), start + match[0].length + WINDOW);
    if (WORK_AND_REST_WORD.test(near)) continue;
    if (LIFT_OR_WEIGHT_WORD.test(near)) return match[0];
  }
  return null;
}

export function findLoad(text: string): string | null {
  for (const pattern of [NUMBER_WITH_UNIT, NUMBER_WITH_POUND_SIGN, PERCENT_OF_MAX, MULTIPLIER_DECIMAL, MULTIPLIER_INTEGER]) {
    const match = pattern.exec(text);
    if (match) return match[0];
  }
  return pairLoad(text);
}
