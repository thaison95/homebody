import type { Exercise, PatternId } from '@/data/schema';

import {
  BLOCK_WITH_DELOAD,
  BLOCK_WITHOUT_DELOAD,
  DELOAD_RIR,
  GOALS,
  PATTERN_FALLBACKS,
  PROGRAM_SPLITS,
  PROGRAM_TEMPLATES,
  SPLITS,
  TEMPLATES,
  TIMING,
} from './constants';
import { addDays, weekday } from './dates';
import { hasEquipment } from './equipment';
import type {
  Catalog,
  EngineInput,
  Goal,
  OwnedEquipment,
  Plan,
  RepRange,
  Session,
  SlotFocus,
  SlotKey,
  SlotPick,
  TemplateId,
  TemplatePlan,
} from './types';

export function slotKey(template: TemplateId, index: number): SlotKey {
  return `${template}|${index}`;
}

/** Target, minimum and maximum reps of an exercise for a goal. */
export function repRange(exercise: Exercise, goal: Goal): RepRange {
  if (exercise.repRange) return exercise.repRange;
  return exercise.compound ? GOALS[goal].compound : GOALS[goal].isolation;
}

/** Rest between sets, in seconds. */
export function restSeconds(exercise: Exercise, goal: Goal): number {
  return exercise.compound ? GOALS[goal].restCompound : GOALS[goal].restIsolation;
}

/** Estimated duration of one working set, in seconds. */
export function setSeconds(exercise: Exercise, reps: number): number {
  const work =
    exercise.type === 'timed'
      ? exercise.baseline * TIMING.holdFraction
      : reps * TIMING.secondsPerRep;
  return (work + TIMING.setOverhead) * (exercise.unilateral ? 2 : 1);
}

/**
 * Exercises that can fill a pattern with the owned equipment, in order of
 * preference: weighted ones first, then dataset order.
 */
export function candidates(
  pattern: PatternId,
  owned: OwnedEquipment,
  pool: readonly Exercise[],
): Exercise[] {
  const fitting = pool.filter((e) => e.patterns.includes(pattern) && hasEquipment(e, owned));
  return [
    ...fitting.filter((e) => e.type === 'weighted'),
    ...fitting.filter((e) => e.type !== 'weighted'),
  ];
}

/** Picks one exercise per slot of a template. Slots nothing fits are dropped. */
export function fillTemplate(
  template: TemplateId,
  input: Pick<EngineInput, 'equipment' | 'swaps' | 'excluded'>,
  catalog: Catalog,
): SlotPick[] {
  const pool = catalog.list.filter((e) => !input.excluded[e.id]);
  const { slots, variant } = TEMPLATES[template];
  const used = new Set<string>();
  const picks: SlotPick[] = [];

  slots.forEach((slot, index) => {
    const key = slotKey(template, index);
    let pattern = slot;
    let options = candidates(pattern, input.equipment, pool);
    const fallback = PATTERN_FALLBACKS[pattern];
    if (options.length === 0 && fallback) {
      pattern = fallback;
      options = candidates(pattern, input.equipment, pool);
    }
    if (options.length === 0) return;

    let pick: Exercise | undefined;

    // A swap chosen by the user wins as long as it is still doable.
    const swapId = input.swaps[key];
    const swap = swapId === undefined ? undefined : catalog.byId.get(swapId);
    if (
      swap &&
      hasEquipment(swap, input.equipment) &&
      !used.has(swap.id) &&
      !input.excluded[swap.id]
    ) {
      pick = swap;
    }

    if (!pick) {
      const free = options.filter((e) => !used.has(e.id));
      // Swap-only exercises are picked only when nothing else is left.
      const regular = free.filter((e) => !e.swapOnly);
      const preferred = regular.length > 0 ? regular : free;
      const best = preferred[0];
      if (!best) return;
      // Rotate among the top three of the best kind so A/B/C days differ.
      const rotation = preferred.filter((e) => e.type === best.type).slice(0, 3);
      pick = rotation[variant % rotation.length];
    }

    if (!pick) return;
    used.add(pick.id);
    picks.push({ key, pattern, exerciseId: pick.id });
  });

  return picks;
}

/**
 * Fits a template into the time budget: decides how many of the picked
 * exercises are kept and how many sets each gets.
 */
export function fitToTime(
  picks: readonly SlotPick[],
  input: Pick<EngineInput, 'profile' | 'schedule'>,
  catalog: Catalog,
): TemplatePlan {
  const goal = input.profile.goal;
  const budget = input.schedule.minutes * 60;
  const exercises = picks.map((pick) => {
    const exercise = catalog.byId.get(pick.exerciseId);
    if (!exercise) throw new Error(`Unknown exercise id "${pick.exerciseId}"`);
    return exercise;
  });
  const sets = picks.map(() => 0);
  const firstHeavy = exercises.findIndex((e) => e.type === 'weighted' && e.compound);

  const cost = (): number => {
    let seconds: number = TIMING.warmUp;
    exercises.forEach((exercise, i) => {
      const n = sets[i] ?? 0;
      if (n === 0) return;
      const perSet = setSeconds(exercise, repRange(exercise, goal).target);
      seconds += n * perSet + (n - 1) * restSeconds(exercise, goal) + TIMING.transition;
      if (i === firstHeavy) seconds += TIMING.rampUp;
    });
    return seconds;
  };

  // 1. Keep as many exercises as fit with two sets each, most important first.
  const maxExercises = Math.max(
    TIMING.minExercises,
    Math.min(TIMING.maxExercises, Math.floor(input.schedule.minutes / TIMING.minutesPerExercise)),
  );
  let count = 0;
  for (let i = 0; i < picks.length && count < maxExercises; i++) {
    sets[i] = 2;
    if (cost() > budget) {
      sets[i] = 0;
      continue;
    }
    count++;
  }
  if (count === 0 && picks.length > 0) sets[0] = 2;

  // 2. Spend the remaining time on a third set, then a fourth for compounds.
  const byImportance = picks
    .map((_, i) => i)
    .sort((a, b) => Number(exercises[b]?.compound) - Number(exercises[a]?.compound) || a - b);
  for (const target of [3, 4]) {
    for (const i of byImportance) {
      const current = sets[i] ?? 0;
      if (current === 0 || current >= target) continue;
      if (target === 4 && (!exercises[i]?.compound || goal === 'endurance')) continue;
      sets[i] = current + 1;
      if (cost() > budget) sets[i] = current;
    }
  }

  return {
    items: picks
      .map((pick, i) => ({ ...pick, sets: sets[i] ?? 0 }))
      .filter((item) => item.sets > 0),
    minutes: Math.round(cost() / 60),
  };
}

/** A deload session drops one set per exercise, but never below two. */
function deloadSets(sets: number): number {
  return Math.max(Math.min(2, sets), sets - 1);
}

/** Maps a curated sport slot focus and block phase to the appropriate reps in reserve. */
function slotRir(focus: SlotFocus, sessionRir: number, deload: boolean): number {
  if (focus === 'power') return deload ? 5 : Math.max(3, sessionRir + 1);
  return deload ? 4 : Math.max(2, sessionRir);
}

/** Extracts the original template slot index encoded in `SlotKey` (`<template>|<index>`). */
function slotIndexOf(key: SlotKey): number {
  const raw = key.split('|')[1];
  return raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : -1;
}

/** Builds a fixed template from a curated program while respecting swaps and exclusions. */
function buildFixedTemplate(
  template: TemplateId,
  input: Pick<EngineInput, 'equipment' | 'swaps' | 'excluded'>,
  catalog: Catalog,
): TemplatePlan {
  const spec = PROGRAM_TEMPLATES[template];
  if (!spec) return { items: [], minutes: 0 };

  const pool = catalog.list.filter((e) => !input.excluded[e.id]);
  const used = new Set<string>();
  const items: (SlotPick & { sets: number })[] = [];
  let seconds = spec.warmupSeconds;

  spec.items.forEach((slot, index) => {
    const key = slotKey(template, index);
    const swapId = input.swaps[key];
    const swap = swapId === undefined ? undefined : catalog.byId.get(swapId);
    const defaultEx = catalog.byId.get(slot.exerciseId);

    let exercise: Exercise | undefined;
    if (
      swap &&
      hasEquipment(swap, input.equipment) &&
      !used.has(swap.id) &&
      !input.excluded[swap.id]
    ) {
      exercise = swap;
    } else if (
      defaultEx &&
      hasEquipment(defaultEx, input.equipment) &&
      !input.excluded[defaultEx.id] &&
      !used.has(defaultEx.id)
    ) {
      exercise = defaultEx;
    } else {
      exercise =
        candidates(slot.pattern, input.equipment, pool).find((e) => !used.has(e.id)) ??
        (defaultEx && !input.excluded[defaultEx.id] && !used.has(defaultEx.id)
          ? defaultEx
          : undefined);
    }

    if (!exercise) return;
    used.add(exercise.id);
    items.push({ key, pattern: slot.pattern, exerciseId: exercise.id, sets: slot.sets });

    const work =
      exercise.type === 'timed'
        ? exercise.baseline * TIMING.holdFraction
        : (slot.reps?.target ?? 10) * 2.5;
    const perSet = (work + TIMING.setOverhead) * (exercise.unilateral ? 2 : 1);
    seconds += slot.sets * perSet + (slot.sets - 1) * slot.rest + 45;
  });

  return { items, minutes: Math.round(seconds / 60) };
}

/**
 * Builds the whole plan: one session per training day for the length of the
 * schedule, rotating through the templates of the split.
 */
export function buildPlan(input: EngineInput, catalog: Catalog): Plan {
  const { schedule, profile } = input;
  const days = [...schedule.days].sort((a, b) => a - b);
  const program = input.program ?? 'auto';
  const isFixed = program !== 'auto';
  const split = isFixed
    ? days.length > 0
      ? PROGRAM_SPLITS[program]
      : []
    : (SPLITS[Math.min(7, Math.max(1, days.length))] ?? []);

  const templates: Partial<Record<TemplateId, TemplatePlan>> = {};
  for (const template of new Set(split)) {
    templates[template] = isFixed
      ? buildFixedTemplate(template, input, catalog)
      : fitToTime(fillTemplate(template, input, catalog), input, catalog);
  }

  const block = schedule.deload ? BLOCK_WITH_DELOAD : BLOCK_WITHOUT_DELOAD;
  const shifts = input.shifts.filter((shift) => shift.at && shift.days);
  const sessions: Session[] = [];

  for (let offset = 0; offset < schedule.weeks * 7; offset++) {
    const id = addDays(schedule.start, offset);
    if (!days.includes(weekday(id))) continue;

    const template = split[sessions.length % split.length];
    const templatePlan = template && templates[template];
    if (!template || !templatePlan) continue;

    const week = Math.floor(offset / 7);
    const phase = block[week % block.length];
    const deload = phase === 'deload';
    const sessionRir = typeof phase === 'number' ? phase : DELOAD_RIR;
    const shift = shifts.reduce((total, s) => total + (id >= s.at ? s.days : 0), 0);
    const fixedSpec = isFixed ? PROGRAM_TEMPLATES[template] : undefined;

    sessions.push({
      id,
      date: shift ? addDays(id, shift) : id,
      shift,
      week,
      template,
      deload,
      rir: sessionRir,
      minutes: templatePlan.minutes,
      items: templatePlan.items.map((item) => {
        const exercise = catalog.byId.get(item.exerciseId);
        if (!exercise) throw new Error(`Unknown exercise id "${item.exerciseId}"`);
        const fixedSlot = fixedSpec?.items[slotIndexOf(item.key)];
        const applyFixed = Boolean(fixedSlot && exercise.type !== 'timed');
        return {
          ...item,
          sets: deload ? deloadSets(item.sets) : item.sets,
          reps: fixedSlot?.reps ?? repRange(exercise, profile.goal),
          rest: fixedSlot?.rest ?? restSeconds(exercise, profile.goal),
          ...(applyFixed &&
            fixedSlot && {
              rir: slotRir(fixedSlot.focus, sessionRir, deload),
              focus: fixedSlot.focus,
              fixedRange: true,
            }),
        };
      }),
    });
  }

  return { sessions, split, templates, program };
}

export type Phase = 'intro' | 'working' | 'peak' | 'deload';

/** The phase of the block a session belongs to, derived from its prescribed effort. */
export function sessionPhase(session: Pick<Session, 'deload' | 'rir'>): Phase {
  if (session.deload) return 'deload';
  if (session.rir >= 3) return 'intro';
  return session.rir === 2 ? 'working' : 'peak';
}
