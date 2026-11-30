import { describe, it, expect } from 'vitest';
import { findLoad } from './load-rule.js';

// Task 1.2 (coach-plan-quality). findLoad answers the matched text when a coach text prescribes a load, else null.
// Design D3 is the rule; the spec's three scenarios (a percentage, a multiplier or a pair, numbers that are not loads) are tagged below.

describe('a load is found', () => {
  it.each([
    'Back squat 60 kg',
    'Deadlifts at 100 lb',
    '5 @ 24 kg',
    'use 20 kg',
    '12.5 kg kettlebell',
    '2-3 kg',
    '40 kilos',
    '30 kilograms',
    '50 pounds',
    '3 pood kettlebell swing',
    '2 poods',
    '60kg',
    '135lb',
    '20#',
    'Deadlift 225# for 5',
    'KG: 60 KG',
    // G3 review of group 1: a hyphen between the number and the unit, and a number after a comma
    'a 16-kg kettlebell',
    'a 20-lb med ball',
    'a 10-pound plate',
    '60-80 kg',
    '5,5,60 kg',
  ])('a number next to a weight unit: %s', (text) => {
    expect(findLoad(text)).not.toBeNull();
  });

  it.each([
    '80% of your 1RM',
    '75% of your 1RM',
    '70% of your 5RM',
    '60 % of 3RM',
    '85% of one-rep max',
    '70% of your rep max',
    '50% of bodyweight',
    '50% of your body weight',
    // G3 review of group 1: "of" left out, and the word "percent"
    '80% 1RM',
    '@ 75% 1RM',
    '80 percent of your 1RM',
    '70 percent 5RM',
    '50% bodyweight',
  ])('a percentage of a max or of bodyweight: %s @spec(crossfit-movements/no-text-the-coach-writes-prescribes-a-load/a-percentage-of-a-max-or-of-bodyweight)', (text) => {
    expect(findLoad(text)).not.toBeNull();
  });

  it.each([
    '1.5x bodyweight',
    '1.5 x body weight',
    '1.25x your bodyweight',
    'Deadlift 2x bodyweight.',
    'Squat at 2 x bodyweight, then rest',
    'thrusters 95/65 lb',
    'Thruster 135/95',
    '135/95 thrusters',
    'Front squat 185/125 for 5',
    'Wall ball 20/14 lb',
  ])('a bodyweight multiplier or a barbell pair: %s @spec(crossfit-movements/no-text-the-coach-writes-prescribes-a-load/a-bodyweight-multiplier-or-a-barbell-pair)', (text) => {
    expect(findLoad(text)).not.toBeNull();
  });

  it('answers the text it matched', () => {
    expect(findLoad('Back squat 60 kg, 3 sets')).toBe('60 kg');
  });
});

describe('a number that is not a load is accepted', () => {
  it.each([
    '5 rounds',
    '20 calories',
    '70% effort',
    'RPE 7',
    '3 x 10',
    '10-minute AMRAP',
    'bodyweight',
    'use a challenging weight of your own',
    'scale the weight to your own numbers',
    '21-15-9',
    '21/15/9',
    '30/30 intervals',
    '40/20 Tabata',
    '50/50',
    'Workout #2',
    '2 kilometers',
    '5 km',
    '80% of max heart rate',
    '% of 5k pace',
    '3 x bodyweight squats',
    '2x bodyweight lunges',
    'Tabata 20/10 air squats',
    '10 each side',
    'Row 500 m',
    'Max reps in 12 minutes',
    'Run 400 m easy',
    // G3 review of group 1: left and right counts are not a barbell pair, and a hyphen is not always a weight
    'Pistol squat 10/10 each leg',
    'Split squats 12/12 per side',
    'a 5-minute row',
    'a 10-kilometre run',
    'a 5-km run',
    '80% RPE',
    '70% effort',
    '',
  ])('%s @spec(crossfit-movements/no-text-the-coach-writes-prescribes-a-load/numbers-that-are-not-loads-are-accepted)', (text) => {
    expect(findLoad(text)).toBeNull();
  });

  it('does not take a unit inside a longer word for a unit', () => {
    for (const text of ['5 kilometers', '5 kilometres', '3 lbsx', '10 kgx', '2 poodle walks']) expect(findLoad(text), text).toBeNull();
  });

  it('does not take a pair for a load when a work and rest scheme is named next to it', () => {
    for (const text of ['Tabata 20/10 push press', 'EMOM 40/20 thrusters', 'Intervals 30/30 squats', 'Work/rest 45/15 deadlift']) expect(findLoad(text), text).toBeNull();
  });

  it('does not take a pair for a load when no lift or weight word is near it', () => {
    expect(findLoad('Run 40/20 at the track')).toBeNull();
  });
});

// Design D3 lists what the rule misses on purpose, so the owner reads those texts instead of trusting the pattern.
describe('the known misses are documented, not hidden', () => {
  it.each([
    'a heavy single',
    'bodyweight x 1.5',
    'twenty kilos',
    '135/95',
    '# 20',
    'a pood swing',
    '80% of your max',
    '６０ kg', // full-width digits: unlikely from the model (G3 review of group 1)
  ])('misses: %s', (text) => {
    expect(findLoad(text)).toBeNull();
  });
});
