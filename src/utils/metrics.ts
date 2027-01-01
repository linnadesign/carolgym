import { findExerciseDef } from '../data/routines';
import {
  MUSCLE_GROUPS,
  type MuscleGroup,
  type PeriodEntry,
  type RoutineExerciseDef,
  type Run,
  type WeightEntry,
  type Workout,
  type WorkoutExercise,
} from '../types';

export const MONTH_NAMES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export const MONTH_NAMES_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function diffDaysIso(startIso: string, endIso: string): number {
  const [y1, m1, d1] = startIso.split('-').map(Number);
  const [y2, m2, d2] = endIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export function getMondayOfWeek(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  dt.setDate(dt.getDate() + (day === 0 ? -6 : 1 - day));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatShortDate(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${Number(d)} ${MONTH_NAMES[Number(m) - 1] || m}`;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  return `${MONTH_NAMES_FULL[Number(m) - 1] || m} ${y}`;
}

export function calcEstimated1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(reps) || reps <= 0) {
    return 0;
  }
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + Math.min(reps, 20) / 30) * 10) / 10;
}

export function computeWorkoutSummary(exercises: WorkoutExercise[]): {
  totalVolumeKg: number;
  totalSets: number;
  muscleGroups: MuscleGroup[];
} {
  let totalVolumeKg = 0;
  let totalSets = 0;
  const groups = new Set<MuscleGroup>();

  for (const ex of exercises) {
    if (!ex.sets.length) continue;
    groups.add(ex.muscleGroup);
    const def = findExerciseDef(ex.name);
    const mult = def.unit === 'kg/lado' ? 2 : 1;
    for (const s of ex.sets) {
      totalSets += 1;
      if (!def.isTimed) {
        totalVolumeKg +=
          Math.max(0, Number(s.weightKg) || 0) * mult * Math.max(0, Number(s.reps) || 0);
      }
    }
  }

  return {
    totalVolumeKg: Math.round(totalVolumeKg),
    totalSets,
    muscleGroups: Array.from(groups),
  };
}

export function formatPace(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '—';
  const mins = Math.floor(secPerKm / 60);
  const secs = Math.round(secPerKm % 60);
  if (secs === 60) return `${mins + 1}:00`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDuration(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return '0:00';
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.round(totalSec % 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface ProgressionRecommendation {
  status: 'up' | 'reps' | 'hold' | 'new';
  badge: string;
  bg: string;
  fg: string;
  suggestedWeight: number;
  suggestedReps: number;
  lastSummary: string;
  reason: string;
}

export function getExerciseRecommendation(
  workouts: Workout[],
  exDef: RoutineExerciseDef
): ProgressionRecommendation {
  const sorted = [...workouts]
    .filter((w) => w.exercises && w.exercises.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  let lastEx: WorkoutExercise | null = null;
  let lastDate: string | null = null;
  for (const w of sorted) {
    const found = w.exercises.find(
      (e) => e.name.toLowerCase() === exDef.name.toLowerCase() && e.sets.length > 0
    );
    if (found) {
      lastEx = found;
      lastDate = w.date;
      break;
    }
  }

  if (!lastEx || !lastDate) {
    return {
      status: 'new',
      badge: 'Primer registro',
      bg: '#F2EFE8',
      fg: '#55545A',
      suggestedWeight: 0,
      suggestedReps: exDef.repMin,
      lastSummary: 'Sin registrar todavía',
      reason: exDef.isTimed
        ? `Objetivo: ${exDef.targetSets}×${exDef.repMin}–${exDef.repMax} seg.`
        : `Elige un peso inicial (${exDef.unit}${exDef.unitHint ? ` ${exDef.unitHint}` : ''}) para hacer ${exDef.targetSets}×${exDef.repMin}–${exDef.repMax}.`,
    };
  }

  if (exDef.isTimed) {
    const secs = lastEx.sets.map((s) => s.reps);
    const avgSec = Math.round(secs.reduce((a, b) => a + b, 0) / secs.length);
    const hitTop = secs.length >= exDef.targetSets && secs.every((s) => s >= exDef.repMax);
    if (hitTop) {
      const nextSec = Math.max(...secs) + exDef.increment;
      return {
        status: 'up',
        badge: `↑ Subir a ${nextSec}s`,
        bg: '#D9FB5F',
        fg: '#161618',
        suggestedWeight: 0,
        suggestedReps: nextSec,
        lastSummary: `${formatShortDate(lastDate)}: ${secs.join('s, ')}s`,
        reason: `¡Completaste ${exDef.targetSets}×${exDef.repMax}s! Sube +${exDef.increment}s.`,
      };
    }
    const nextTarget = Math.min(exDef.repMax, avgSec + 5);
    return {
      status: 'reps',
      badge: `Busca ${nextTarget}s`,
      bg: '#EDE4FF',
      fg: '#5B21E6',
      suggestedWeight: 0,
      suggestedReps: nextTarget,
      lastSummary: `${formatShortDate(lastDate)}: ${secs.join('s, ')}s`,
      reason: `Al completar ${exDef.targetSets}×${exDef.repMax}s subirás +${exDef.increment}s.`,
    };
  }

  const weights = lastEx.sets.map((s) => Number(s.weightKg) || 0);
  const reps = lastEx.sets.map((s) => Number(s.reps) || 0);
  const maxWeight = Math.max(...weights);
  const minReps = Math.min(...reps);
  const allAtTopWeight = weights.every((w) => w >= maxWeight);
  const allHitMax =
    lastEx.sets.length >= exDef.targetSets &&
    allAtTopWeight &&
    reps.every((r) => r >= exDef.repMax);
  const anyBelowMin = reps.some((r) => r < exDef.repMin);
  const u = exDef.unit;
  const lastSummary = `${formatShortDate(lastDate)}: ${maxWeight} ${u} × ${reps.join(', ')}`;

  if (allHitMax && maxWeight > 0) {
    const nextKg = Number((maxWeight + exDef.increment).toFixed(1));
    return {
      status: 'up',
      badge: `↑ Subir a ${nextKg} ${u}`,
      bg: '#D9FB5F',
      fg: '#161618',
      suggestedWeight: nextKg,
      suggestedReps: exDef.repMin,
      lastSummary,
      reason: `¡Tope logrado (${lastEx.sets.length}×${exDef.repMax} con ${maxWeight} ${u})! Sube +${exDef.increment} ${u} y empieza en ${exDef.repMin} reps.`,
    };
  }

  if (anyBelowMin) {
    return {
      status: 'hold',
      badge: `Consolida ${maxWeight} ${u}`,
      bg: '#FFE5CC',
      fg: '#C24E00',
      suggestedWeight: maxWeight,
      suggestedReps: exDef.repMin,
      lastSummary,
      reason: `Repite ${maxWeight} ${u} hasta sacar todas las series ≥${exDef.repMin} reps con buena técnica.`,
    };
  }

  const nextRepGoal = Math.min(exDef.repMax, minReps + 1);
  const nextKgWhenReady = Number((maxWeight + exDef.increment).toFixed(1));
  return {
    status: 'reps',
    badge: `${maxWeight} ${u} → ${nextRepGoal} reps`,
    bg: '#EDE4FF',
    fg: '#5B21E6',
    suggestedWeight: maxWeight,
    suggestedReps: nextRepGoal,
    lastSummary,
    reason: `Mantén ${maxWeight} ${u} buscando ${nextRepGoal}–${exDef.repMax} reps. Al lograr ${exDef.targetSets}×${exDef.repMax} subirás a ${nextKgWhenReady} ${u}.`,
  };
}

export interface PeriodDayInfo {
  isPeriod: boolean;
  dayNumber?: number;
  period?: PeriodEntry;
}

export function getPeriodDayInfo(
  isoDate: string,
  periods: PeriodEntry[],
  today: string = todayIso()
): PeriodDayInfo {
  for (const p of periods) {
    const effectiveEnd = p.endDate || today;
    if (isoDate >= p.startDate && isoDate <= effectiveEnd) {
      return {
        isPeriod: true,
        dayNumber: diffDaysIso(p.startDate, isoDate) + 1,
        period: p,
      };
    }
  }
  return { isPeriod: false };
}

export interface CycleAnalytics {
  activePeriod: PeriodEntry | null;
  activePeriodDay: number | null;
  currentCycleDay: number | null;
  avgCycleDays: number | null;
  avgPeriodDays: number | null;
  nextEstimatedStart: string | null;
  runsOnPeriod: Run[];
  runsOffPeriod: Run[];
  avgPaceOnPeriod: number | null;
  avgPaceOffPeriod: number | null;
  avgHrOnPeriod: number | null;
  avgHrOffPeriod: number | null;
  workoutsOnPeriod: Workout[];
  workoutsOffPeriod: Workout[];
  avgVolOnPeriod: number | null;
  avgVolOffPeriod: number | null;
}

export function computeCycleAnalytics(
  periods: PeriodEntry[],
  workouts: Workout[],
  runs: Run[],
  today: string = todayIso()
): CycleAnalytics {
  const sortedDesc = [...periods].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const sortedAsc = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));

  const activePeriod =
    sortedDesc.find((p) => !p.endDate && p.startDate <= today) ||
    sortedDesc.find((p) => p.startDate <= today && Boolean(p.endDate && p.endDate >= today)) ||
    null;

  const activePeriodDay = activePeriod ? diffDaysIso(activePeriod.startDate, today) + 1 : null;
  const latestStart = sortedDesc[0]?.startDate || null;
  const currentCycleDay =
    latestStart && latestStart <= today ? diffDaysIso(latestStart, today) + 1 : null;

  const cycleLengths: number[] = [];
  for (let i = 1; i < sortedAsc.length; i++) {
    const gap = diffDaysIso(sortedAsc[i - 1].startDate, sortedAsc[i].startDate);
    if (gap >= 15 && gap <= 60) cycleLengths.push(gap);
  }
  const avgCycleDays = cycleLengths.length
    ? Math.round(cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length)
    : null;

  const periodLengths = sortedAsc
    .filter((p) => Boolean(p.endDate))
    .map((p) => diffDaysIso(p.startDate, p.endDate!) + 1)
    .filter((d) => d >= 1 && d <= 15);
  const avgPeriodDays = periodLengths.length
    ? Number((periodLengths.reduce((a, b) => a + b, 0) / periodLengths.length).toFixed(1))
    : null;

  const nextEstimatedStart = latestStart
    ? addDaysIso(latestStart, avgCycleDays || 28)
    : null;

  const runsOnPeriod = runs.filter((r) => getPeriodDayInfo(r.date, periods, today).isPeriod);
  const runsOffPeriod = runs.filter((r) => !getPeriodDayInfo(r.date, periods, today).isPeriod);

  const avgPace = (arr: Run[]) => {
    const km = arr.reduce((s, r) => s + r.distanceKm, 0);
    const sec = arr.reduce((s, r) => s + r.durationSec, 0);
    return km > 0 ? Math.round(sec / km) : null;
  };
  const avgHr = (arr: Run[]) => {
    const withHr = arr.filter((r) => typeof r.avgHeartRate === 'number' && r.avgHeartRate > 0);
    if (!withHr.length) return null;
    return Math.round(withHr.reduce((s, r) => s + (r.avgHeartRate || 0), 0) / withHr.length);
  };

  const workoutsOnPeriod = workouts.filter((w) => getPeriodDayInfo(w.date, periods, today).isPeriod);
  const workoutsOffPeriod = workouts.filter((w) => !getPeriodDayInfo(w.date, periods, today).isPeriod);
  const avgVol = (arr: Workout[]) => {
    const detailed = arr.filter((w) => w.totalVolumeKg > 0);
    if (!detailed.length) return null;
    return Math.round(detailed.reduce((s, w) => s + w.totalVolumeKg, 0) / detailed.length);
  };

  return {
    activePeriod,
    activePeriodDay,
    currentCycleDay,
    avgCycleDays,
    avgPeriodDays,
    nextEstimatedStart,
    runsOnPeriod,
    runsOffPeriod,
    avgPaceOnPeriod: avgPace(runsOnPeriod),
    avgPaceOffPeriod: avgPace(runsOffPeriod),
    avgHrOnPeriod: avgHr(runsOnPeriod),
    avgHrOffPeriod: avgHr(runsOffPeriod),
    workoutsOnPeriod,
    workoutsOffPeriod,
    avgVolOnPeriod: avgVol(workoutsOnPeriod),
    avgVolOffPeriod: avgVol(workoutsOffPeriod),
  };
}

export interface MonthlyCalendarCell {
  day: number;
  iso: string;
  workouts: Workout[];
  runs: Run[];
  hasRace: boolean;
  isPeriod: boolean;
  periodDay?: number;
  weightKg?: number;
  isToday: boolean;
  isFuture: boolean;
}

export function buildMonthlyCalendar(
  ym: string,
  workouts: Workout[],
  runs: Run[],
  weights: WeightEntry[],
  periods: PeriodEntry[] = []
): {
  cells: (MonthlyCalendarCell | null)[];
  monthGymCount: number;
  monthRunCount: number;
  monthKm: number;
  monthPeriodDays: number;
} {
  const [year, month] = ym.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;
  const today = todayIso();

  const workoutsByDate = new Map<string, Workout[]>();
  for (const w of workouts) {
    const arr = workoutsByDate.get(w.date) || [];
    arr.push(w);
    workoutsByDate.set(w.date, arr);
  }

  const runsByDate = new Map<string, Run[]>();
  for (const r of runs) {
    const arr = runsByDate.get(r.date) || [];
    arr.push(r);
    runsByDate.set(r.date, arr);
  }

  const weightsByDate = new Map<string, number>();
  for (const w of weights) {
    weightsByDate.set(w.date, w.weightKg);
  }

  const cells: (MonthlyCalendarCell | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);

  let monthGymCount = 0;
  let monthRunCount = 0;
  let monthKm = 0;
  let monthPeriodDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const ws = workoutsByDate.get(iso) || [];
    const rs = runsByDate.get(iso) || [];
    const pInfo = getPeriodDayInfo(iso, periods, today);
    if (pInfo.isPeriod) monthPeriodDays += 1;
    monthGymCount += ws.length;
    monthRunCount += rs.length;
    monthKm += rs.reduce((s, r) => s + r.distanceKm, 0);
    cells.push({
      day,
      iso,
      workouts: ws,
      runs: rs,
      hasRace: rs.some((r) => r.isRace),
      isPeriod: pInfo.isPeriod,
      periodDay: pInfo.dayNumber,
      weightKg: weightsByDate.get(iso),
      isToday: iso === today,
      isFuture: iso > today,
    });
  }

  return {
    cells,
    monthGymCount,
    monthRunCount,
    monthKm: Number(monthKm.toFixed(1)),
    monthPeriodDays,
  };
}

export function computeStats30(workouts: Workout[], runs: Run[]): {
  active30: number;
  sessions30: number;
  streak: number;
} {
  const today = todayIso();
  const c30 = addDaysIso(today, -29);
  const activeSet = new Set<string>();
  let sessions30 = 0;

  for (const w of workouts) {
    if (w.date >= c30 && w.date <= today) {
      activeSet.add(w.date);
      sessions30 += 1;
    }
  }
  for (const r of runs) {
    if (r.date >= c30 && r.date <= today) {
      activeSet.add(r.date);
      sessions30 += 1;
    }
  }

  const mon = getMondayOfWeek(today);
  let streak = 0;
  for (let w = 0; w < 52; w++) {
    const ws = addDaysIso(mon, -w * 7);
    const we = addDaysIso(ws, 6);
    const cnt =
      workouts.filter((x) => x.date >= ws && x.date <= we).length +
      runs.filter((x) => x.date >= ws && x.date <= we).length;
    if (cnt >= 2) streak += 1;
    else if (w === 0) continue;
    else break;
  }

  return { active30: activeSet.size, sessions30, streak };
}

export interface RunEvolutionPoint {
  label: string;
  km: number;
  paceSec: number | null;
  paceMin: number | null;
  hasRace: boolean;
  title: string;
}

export function buildRunningEvolution(
  runs: Run[],
  mode: 'month' | 'year',
  month: string,
  year: string
): RunEvolutionPoint[] {
  if (mode === 'month') {
    return runs
      .filter((r) => r.date.startsWith(month))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        label: formatShortDate(r.date),
        km: r.distanceKm,
        paceSec: r.paceSecPerKm,
        paceMin: Number((r.paceSecPerKm / 60).toFixed(2)),
        hasRace: Boolean(r.isRace),
        title: r.title,
      }));
  }

  const inYear = runs.filter((r) => r.date.startsWith(year));
  const months = Array.from(new Set(inYear.map((r) => Number(r.date.slice(5, 7))))).sort(
    (a, b) => a - b
  );
  if (!months.length) return [];

  const out: RunEvolutionPoint[] = [];
  for (let m = months[0]; m <= months[months.length - 1]; m++) {
    const ym = `${year}-${String(m).padStart(2, '0')}`;
    const mr = inYear.filter((r) => r.date.startsWith(ym));
    const km = Number(mr.reduce((s, r) => s + r.distanceKm, 0).toFixed(1));
    const sec = mr.reduce((s, r) => s + r.durationSec, 0);
    const paceSec = km > 0 ? Math.round(sec / km) : null;
    out.push({
      label: MONTH_NAMES[m - 1],
      km,
      paceSec,
      paceMin: paceSec ? Number((paceSec / 60).toFixed(2)) : null,
      hasRace: mr.some((r) => r.isRace),
      title: `${MONTH_NAMES_FULL[m - 1]} ${year} (${mr.length} ses.)`,
    });
  }
  return out;
}

export interface CadenceStridePoint {
  label: string;
  cadenceSpm: number | null;
  strideLengthCm: number | null;
  title: string;
}

export function buildCadenceStrideEvolution(
  runs: Run[],
  mode: 'month' | 'year',
  month: string,
  year: string
): CadenceStridePoint[] {
  const withMetrics = runs.filter(
    (r) =>
      (typeof r.cadenceSpm === 'number' && r.cadenceSpm > 0) ||
      (typeof r.strideLengthCm === 'number' && r.strideLengthCm > 0)
  );

  if (mode === 'month') {
    return withMetrics
      .filter((r) => r.date.startsWith(month))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        label: formatShortDate(r.date),
        cadenceSpm: r.cadenceSpm ?? null,
        strideLengthCm: r.strideLengthCm ?? null,
        title: r.title,
      }));
  }

  const inYear = withMetrics.filter((r) => r.date.startsWith(year));
  const months = Array.from(new Set(inYear.map((r) => Number(r.date.slice(5, 7))))).sort(
    (a, b) => a - b
  );
  if (!months.length) return [];

  const out: CadenceStridePoint[] = [];
  for (let m = months[0]; m <= months[months.length - 1]; m++) {
    const ym = `${year}-${String(m).padStart(2, '0')}`;
    const mr = inYear.filter((r) => r.date.startsWith(ym));
    const cads = mr
      .map((r) => r.cadenceSpm)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    const strides = mr
      .map((r) => r.strideLengthCm)
      .filter((v): v is number => typeof v === 'number' && v > 0);

    out.push({
      label: MONTH_NAMES[m - 1],
      cadenceSpm: cads.length
        ? Math.round(cads.reduce((a, b) => a + b, 0) / cads.length)
        : null,
      strideLengthCm: strides.length
        ? Math.round(strides.reduce((a, b) => a + b, 0) / strides.length)
        : null,
      title: `${MONTH_NAMES_FULL[m - 1]} ${year} (${mr.length} reg.)`,
    });
  }
  return out;
}

export interface GymEvolutionPoint {
  label: string;
  maxLoad: number;
  best1RM: number;
  bestSet: string;
}

export function buildGymEvolution(
  workouts: Workout[],
  exerciseName: string,
  mode: 'month' | 'year',
  month: string,
  year: string
): GymEvolutionPoint[] {
  const def = findExerciseDef(exerciseName);
  const matching = workouts
    .filter((w) => w.exercises.some((e) => e.name.toLowerCase() === exerciseName.toLowerCase()))
    .filter((w) => (mode === 'month' ? w.date.startsWith(month) : w.date.startsWith(year)))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (mode === 'month') {
    const pts: GymEvolutionPoint[] = [];
    for (const w of matching) {
      const exs = w.exercises.filter((e) => e.name.toLowerCase() === exerciseName.toLowerCase());
      let maxLoad = 0;
      let best1RM = 0;
      let bestSet = '';
      for (const ex of exs) {
        for (const s of ex.sets) {
          const load = def.isTimed ? s.reps : s.weightKg;
          const r1 = def.isTimed ? s.reps : calcEstimated1RM(s.weightKg, s.reps);
          if (load > maxLoad) maxLoad = load;
          if (r1 > best1RM) {
            best1RM = r1;
            bestSet = def.isTimed ? `${s.reps}s` : `${s.weightKg} ${def.unit} × ${s.reps}`;
          }
        }
      }
      if (maxLoad > 0) {
        pts.push({ label: formatShortDate(w.date), maxLoad, best1RM, bestSet });
      }
    }
    return pts;
  }

  const byMonth = new Map<number, { maxLoad: number; best1RM: number; bestSet: string }>();
  for (const w of matching) {
    const m = Number(w.date.slice(5, 7));
    const exs = w.exercises.filter((e) => e.name.toLowerCase() === exerciseName.toLowerCase());
    for (const ex of exs) {
      for (const s of ex.sets) {
        const load = def.isTimed ? s.reps : s.weightKg;
        const r1 = def.isTimed ? s.reps : calcEstimated1RM(s.weightKg, s.reps);
        const prev = byMonth.get(m) || { maxLoad: 0, best1RM: 0, bestSet: '' };
        if (load > prev.maxLoad) prev.maxLoad = load;
        if (r1 > prev.best1RM) {
          prev.best1RM = r1;
          prev.bestSet = def.isTimed ? `${s.reps}s` : `${s.weightKg} ${def.unit} × ${s.reps}`;
        }
        byMonth.set(m, prev);
      }
    }
  }

  return Array.from(byMonth.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([m, v]) => ({ label: MONTH_NAMES[m - 1], ...v }));
}

export interface WeightChartPoint {
  date: string;
  label: string;
  weightKg: number;
  movingAvg7: number;
}

export function buildWeightSeries(weights: WeightEntry[], rangeDays?: number): WeightChartPoint[] {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const cutoff = rangeDays ? addDaysIso(todayIso(), -rangeDays) : null;
  const filtered = cutoff ? sorted.filter((w) => w.date >= cutoff) : sorted;

  return filtered.map((entry, idx) => {
    const slice = filtered.slice(Math.max(0, idx - 6), idx + 1);
    const avg = slice.reduce((acc, item) => acc + item.weightKg, 0) / slice.length;
    return {
      date: entry.date,
      label: formatShortDate(entry.date),
      weightKg: Number(entry.weightKg.toFixed(1)),
      movingAvg7: Number(avg.toFixed(1)),
    };
  });
}

export interface MuscleVolumeItem {
  muscleGroup: MuscleGroup;
  sets: number;
  volumeKg: number;
  weeklyAvgSets: number;
}

export function buildMuscleGroupVolume(
  workouts: Workout[],
  mode: 'thisWeek' | 'last4Weeks'
): MuscleVolumeItem[] {
  const mon = getMondayOfWeek(todayIso());
  const startDate = mode === 'thisWeek' ? mon : addDaysIso(mon, -21);
  const divisor = mode === 'thisWeek' ? 1 : 4;

  const map = new Map<MuscleGroup, { sets: number; volumeKg: number }>();
  for (const g of MUSCLE_GROUPS) map.set(g, { sets: 0, volumeKg: 0 });

  for (const w of workouts.filter((x) => x.date >= startDate)) {
    for (const ex of w.exercises) {
      const bucket = map.get(ex.muscleGroup);
      if (!bucket) continue;
      const def = findExerciseDef(ex.name);
      const mult = def.unit === 'kg/lado' ? 2 : 1;
      for (const s of ex.sets) {
        bucket.sets += 1;
        if (!def.isTimed) bucket.volumeKg += (s.weightKg || 0) * mult * (s.reps || 0);
      }
    }
  }

  return MUSCLE_GROUPS.map((g) => {
    const val = map.get(g)!;
    return {
      muscleGroup: g,
      sets: val.sets,
      volumeKg: Math.round(val.volumeKg),
      weeklyAvgSets: Number((val.sets / divisor).toFixed(1)),
    };
  });
}
