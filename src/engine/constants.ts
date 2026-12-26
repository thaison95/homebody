import type { MuscleId, PatternId } from '@/data/schema';

import type { Goal, Level, Rating, RepRange, SlotFocus, TemplateId } from './types';

/**
 * Training level.
 * `strength` scales the baseline of weighted exercises, `endurance` the
 * baseline of bodyweight and timed ones. `weeklyGain` is the expected weekly
 * growth of the estimated one-rep max, `weeklyGainReps` of max reps and holds.
 */
export const LEVELS: Record<
  Level,
  { strength: number; endurance: number; weeklyGain: number; weeklyGainReps: number }
> = {
  beginner: { strength: 0.55, endurance: 0.5, weeklyGain: 0.03, weeklyGainReps: 0.06 },
  intermediate: { strength: 1.0, endurance: 1.0, weeklyGain: 0.015, weeklyGainReps: 0.035 },
  advanced: { strength: 1.35, endurance: 1.5, weeklyGain: 0.0075, weeklyGainReps: 0.02 },
};

/**
 * Training goal: rep ranges and rest for compound and isolation exercises,
 * and the weekly number of hard sets per large muscle considered optimal.
 */
export const GOALS: Record<
  Goal,
  {
    compound: RepRange;
    isolation: RepRange;
    restCompound: number;
    restIsolation: number;
    weeklySets: readonly [min: number, max: number];
  }
> = {
  hypertrophy: {
    compound: { target: 8, min: 6, max: 10 },
    isolation: { target: 12, min: 10, max: 15 },
    restCompound: 105,
    restIsolation: 70,
    weeklySets: [10, 20],
  },
  strength: {
    compound: { target: 5, min: 4, max: 6 },
    isolation: { target: 10, min: 8, max: 12 },
    restCompound: 150,
    restIsolation: 90,
    weeklySets: [8, 15],
  },
  endurance: {
    compound: { target: 12, min: 10, max: 15 },
    isolation: { target: 15, min: 12, max: 20 },
    restCompound: 60,
    restIsolation: 45,
    weeklySets: [10, 20],
  },
};

/** Patterns that train the lower body. They use different sex factors. */
export const LOWER_BODY_PATTERNS: ReadonlySet<PatternId> = new Set([
  'squat',
  'hinge',
  'lunge',
  'glute',
  'calves',
]);

/**
 * Session templates: ordered movement-pattern slots, most important first.
 * `variant` rotates which of the best candidates a slot picks, so that the
 * A, B and C days of a split do not repeat the same exercises.
 *
 * F full body · U upper · L lower · P push · Q pull · G legs
 */
export const TEMPLATES: Record<TemplateId, { variant: number; slots: readonly PatternId[] }> = {
  FA: {
    variant: 0,
    slots: [
      'squat',
      'push_horizontal',
      'pull_horizontal',
      'hinge',
      'push_vertical',
      'core',
      'biceps',
      'calves',
    ],
  },
  FB: {
    variant: 1,
    slots: [
      'hinge',
      'push_vertical',
      'pull_vertical',
      'lunge',
      'push_horizontal',
      'core',
      'triceps',
      'delts',
    ],
  },
  FC: {
    variant: 2,
    slots: [
      'lunge',
      'push_horizontal',
      'pull_horizontal',
      'glute',
      'delts',
      'core',
      'biceps',
      'triceps',
    ],
  },
  UA: {
    variant: 0,
    slots: [
      'push_horizontal',
      'pull_horizontal',
      'push_vertical',
      'pull_vertical',
      'delts',
      'biceps',
      'triceps',
      'core',
    ],
  },
  UB: {
    variant: 1,
    slots: [
      'push_vertical',
      'pull_vertical',
      'push_horizontal',
      'pull_horizontal',
      'rear_delts',
      'triceps',
      'biceps',
      'chest_fly',
    ],
  },
  LA: { variant: 0, slots: ['squat', 'hinge', 'lunge', 'glute', 'calves', 'core'] },
  LB: { variant: 1, slots: ['hinge', 'lunge', 'squat', 'glute', 'calves', 'core'] },
  PA: {
    variant: 0,
    slots: [
      'push_horizontal',
      'push_vertical',
      'push_horizontal',
      'delts',
      'triceps',
      'triceps',
      'core',
    ],
  },
  PB: {
    variant: 1,
    slots: ['push_vertical', 'push_horizontal', 'chest_fly', 'delts', 'triceps', 'triceps', 'core'],
  },
  QA: {
    variant: 0,
    slots: [
      'pull_vertical',
      'pull_horizontal',
      'pull_horizontal',
      'rear_delts',
      'biceps',
      'biceps',
      'core',
    ],
  },
  QB: {
    variant: 1,
    slots: [
      'pull_horizontal',
      'pull_vertical',
      'pull_horizontal',
      'rear_delts',
      'biceps',
      'biceps',
      'core',
    ],
  },
  GA: { variant: 0, slots: ['squat', 'hinge', 'lunge', 'glute', 'calves', 'core'] },
  GB: { variant: 1, slots: ['hinge', 'squat', 'lunge', 'glute', 'calves', 'core'] },
  BM1: { variant: 0, slots: ['hinge', 'pull_vertical', 'push_horizontal', 'rear_delts'] },
  BM2: { variant: 1, slots: ['lunge', 'core', 'core', 'forearms'] },
  BM3: { variant: 2, slots: ['hinge', 'rear_delts', 'pull_horizontal', 'calves', 'forearms'] },
  BMQ: { variant: 0, slots: ['hinge', 'pull_vertical', 'lunge', 'rear_delts'] },
};

/** Which templates rotate through the week, by number of training days. */
export const SPLITS: Record<number, readonly TemplateId[]> = {
  1: ['FA'],
  2: ['FA', 'FB'],
  3: ['FA', 'FB', 'FC'],
  4: ['UA', 'LA', 'UB', 'LB'],
  5: ['UA', 'LA', 'FC', 'UB', 'LB'],
  6: ['PA', 'QA', 'GA', 'PB', 'QB', 'GB'],
  7: ['PA', 'QA', 'GA', 'PB', 'QB', 'GB', 'FC'],
};

export type FixedProgramSlot = {
  pattern: PatternId;
  exerciseId: string;
  sets: number;
  rest: number;
  focus: SlotFocus;
  reps?: RepRange;
};

export type FixedProgramTemplate = {
  warmupSeconds: number;
  items: readonly FixedProgramSlot[];
};

/** Optimal weekly hard sets per large muscle for supplemental sport S&C alongside court play. */
export const SUPPLEMENTAL_WEEKLY_SETS: readonly [min: number, max: number] = [6, 10];

/** Fixed templates for the Badminton & Home Strength routines (`tap-gemini.md`). */
export const PROGRAM_SPLITS: Record<'badminton_30' | 'badminton_15', readonly TemplateId[]> = {
  badminton_30: ['BM1', 'BM2', 'BM3'],
  badminton_15: ['BMQ'],
};

export const PROGRAM_TEMPLATES: Partial<Record<TemplateId, FixedProgramTemplate>> = {
  BM1: {
    warmupSeconds: 300,
    items: [
      {
        pattern: 'hinge',
        exerciseId: 'Kettlebell_Swing',
        sets: 3,
        rest: 75,
        focus: 'power',
        reps: { target: 13, min: 12, max: 15 },
      },
      {
        pattern: 'pull_vertical',
        exerciseId: 'Pullups',
        sets: 3,
        rest: 90,
        focus: 'strength',
        reps: { target: 7, min: 6, max: 8 },
      },
      {
        pattern: 'push_horizontal',
        exerciseId: 'Power_Twister_Bend',
        sets: 2,
        rest: 60,
        focus: 'strength',
        reps: { target: 11, min: 10, max: 12 },
      },
      {
        pattern: 'rear_delts',
        exerciseId: 'External_Rotation_with_Band',
        sets: 3,
        rest: 45,
        focus: 'prehab',
        reps: { target: 15, min: 12, max: 15 },
      },
    ],
  },
  BM2: {
    warmupSeconds: 300,
    items: [
      {
        pattern: 'lunge',
        exerciseId: 'Kettlebell_Goblet_Lunge',
        sets: 3,
        rest: 75,
        focus: 'strength',
        reps: { target: 10, min: 8, max: 12 },
      },
      {
        pattern: 'core',
        exerciseId: 'Hanging_Leg_Raise',
        sets: 3,
        rest: 60,
        focus: 'strength',
        reps: { target: 11, min: 10, max: 12 },
      },
      {
        pattern: 'core',
        exerciseId: 'Band_Woodchopper',
        sets: 3,
        rest: 60,
        focus: 'power',
        reps: { target: 12, min: 10, max: 12 },
      },
      {
        pattern: 'forearms',
        exerciseId: 'Band_Kettlebell_Wrist_Curl',
        sets: 2,
        rest: 45,
        focus: 'prehab',
        reps: { target: 18, min: 15, max: 20 },
      },
    ],
  },
  BM3: {
    warmupSeconds: 300,
    items: [
      {
        pattern: 'hinge',
        exerciseId: 'Kettlebell_One-Legged_Deadlift',
        sets: 3,
        rest: 75,
        focus: 'strength',
        reps: { target: 9, min: 8, max: 10 },
      },
      {
        pattern: 'rear_delts',
        exerciseId: 'Band_Face_Pull',
        sets: 3,
        rest: 45,
        focus: 'prehab',
        reps: { target: 15, min: 12, max: 15 },
      },
      {
        pattern: 'pull_horizontal',
        exerciseId: 'One-Arm_Kettlebell_Row',
        sets: 3,
        rest: 60,
        focus: 'strength',
        reps: { target: 10, min: 8, max: 12 },
      },
      {
        pattern: 'calves',
        exerciseId: 'Calf_Raises_-_With_Bands',
        sets: 3,
        rest: 45,
        focus: 'prehab',
        reps: { target: 18, min: 15, max: 20 },
      },
      {
        pattern: 'forearms',
        exerciseId: 'Band_Wrist_Snap',
        sets: 2,
        rest: 60,
        focus: 'power',
        reps: { target: 18, min: 15, max: 20 },
      },
    ],
  },
  BMQ: {
    warmupSeconds: 120,
    items: [
      {
        pattern: 'hinge',
        exerciseId: 'Kettlebell_Swing',
        sets: 3,
        rest: 45,
        focus: 'power',
        reps: { target: 13, min: 12, max: 15 },
      },
      {
        pattern: 'pull_vertical',
        exerciseId: 'Pullups',
        sets: 3,
        rest: 45,
        focus: 'strength',
        reps: { target: 7, min: 6, max: 8 },
      },
      {
        pattern: 'lunge',
        exerciseId: 'Kettlebell_Goblet_Lunge',
        sets: 3,
        rest: 60,
        focus: 'strength',
        reps: { target: 8, min: 6, max: 10 },
      },
      {
        pattern: 'rear_delts',
        exerciseId: 'External_Rotation_with_Band',
        sets: 1,
        rest: 30,
        focus: 'prehab',
        reps: { target: 15, min: 12, max: 18 },
      },
    ],
  },
};

/** When nothing fits a slot, try this pattern instead. */
export const PATTERN_FALLBACKS: Partial<Record<PatternId, PatternId>> = {
  pull_vertical: 'pull_horizontal',
  chest_fly: 'push_horizontal',
  rear_delts: 'delts',
};

/** Reps in reserve per week of a four-week block; `deload` marks the easy week. */
export const BLOCK_WITH_DELOAD: readonly (number | 'deload')[] = [3, 2, 1, 'deload'];
export const BLOCK_WITHOUT_DELOAD: readonly (number | 'deload')[] = [3, 2, 1, 1];

/** Reps in reserve during a deload week. */
export const DELOAD_RIR = 4;

/** Time model used to fit a session into its budget, in seconds. */
export const TIMING = {
  warmUp: 300,
  /** Extra warm-up sets before the first heavy compound exercise. */
  rampUp: 120,
  /** Changing equipment and setting up between exercises. */
  transition: 60,
  secondsPerRep: 3.5,
  /** Getting into position and unracking, per set. */
  setOverhead: 8,
  /** Fraction of the maximum hold a timed set lasts on average. */
  holdFraction: 0.8,
  /** Minutes per exercise used to cap the number of exercises. */
  minutesPerExercise: 7.5,
  minExercises: 3,
  maxExercises: 8,
} as const;

/** Body weight assumed when the log is empty, in kg. */
export const DEFAULT_BODY_WEIGHT = 75;

/**
 * Strength relative to a man of the same body weight and level. The gap is
 * larger for the upper body than for the lower body.
 */
export const FEMALE_FACTORS = {
  weighted: { upper: 0.55, lower: 0.72 },
  bodyweight: { upper: 0.6, lower: 0.9 },
} as const;

/** After 40, expected strength drops by 0.8 % per year, down to 70 % at most. */
export const AGE = { from: 40, lossPerYear: 0.008, floor: 0.7 } as const;

/** Reps in reserve a rating adds to (or takes from) the prescribed amount. */
export const RATING_RIR: Record<Rating, number> = { easy: 2, ok: 0, hard: -1, fail: -2 };

/** Deload weeks use this share of the regular load. */
export const DELOAD_LOAD = 0.9;

/** Plate sizes in kg, heaviest first, used to load a bar. */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5] as const;

/** A set counts in full for primary muscles and as this fraction for secondary ones. */
export const SECONDARY_SET_VALUE = 0.5;

/**
 * Small muscles need less direct volume: their optimal weekly range is the
 * goal's range multiplied by this factor.
 */
export const SMALL_MUSCLE_SCALE: Partial<Record<MuscleId, number>> = {
  neck: 0.4,
  forearms: 0.5,
  adductors: 0.5,
  abductors: 0.5,
  traps: 0.6,
  lower_back: 0.6,
  calves: 0.8,
};

/** Hours a muscle needs before the next hard session. */
export const RECOVERY_HOURS = 48;
