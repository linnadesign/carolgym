import {
  MUSCLE_GROUPS,
  type MuscleGroup,
  type Run,
  type WeightEntry,
  type Workout,
  type WorkoutExercise,
} from '../types';

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function formatShortDate(iso: string): string {
  const [, m, d] = iso.split('-');
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  return `${Number(d)} ${months[Number(m) - 1] || m}`;
}

export function calcEstimated1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(reps) || reps <= 0) {
    return 0;
  }
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  // Epley formula, clamped to sensible rep range for accuracy
  const effectiveReps = Math.min(reps, 20);
  return Math.round(weightKg * (1 + effectiveReps / 30) * 10) / 10;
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
    for (const s of ex.sets) {
      if (s.isWarmup) continue;
      totalSets += 1;
      totalVolumeKg += Math.max(0, Number(s.weightKg) || 0) * Math.max(0, Number(s.reps) || 0);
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
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getMondayOfWeek(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export interface WeightChartPoint {
  date: string;
  label: string;
  weightKg: number;
  movingAvg7: number;
  bodyFatPct?: number;
}

export function buildWeightSeries(weights: WeightEntry[], rangeDays?: number): WeightChartPoint[] {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const cutoff = rangeDays ? addDaysIso(todayIso(), -rangeDays) : null;
  const filtered = cutoff ? sorted.filter((w) => w.date >= cutoff) : sorted;

  return filtered.map((entry, idx) => {
    const windowStart = Math.max(0, idx - 6);
    const slice = filtered.slice(windowStart, idx + 1);
    const avg = slice.reduce((acc, item) => acc + item.weightKg, 0) / slice.length;
    return {
      date: entry.date,
      label: formatShortDate(entry.date),
      weightKg: Number(entry.weightKg.toFixed(1)),
      movingAvg7: Number(avg.toFixed(1)),
      bodyFatPct: entry.bodyFatPct,
    };
  });
}

export interface WeeklyRunPoint {
  weekStart: string;
  label: string;
  distanceKm: number;
  runsCount: number;
  avgPaceSec: number | null;
  avgPaceMin: number | null;
  elevationM: number;
}

export function buildWeeklyRunStats(runs: Run[], numWeeks = 10): WeeklyRunPoint[] {
  const currentMonday = getMondayOfWeek(todayIso());
  const weeks: WeeklyRunPoint[] = [];

  for (let i = numWeeks - 1; i >= 0; i--) {
    const ws = addDaysIso(currentMonday, -i * 7);
    const we = addDaysIso(ws, 6);
    const weekRuns = runs.filter((r) => r.date >= ws && r.date <= we);
    const distanceKm = weekRuns.reduce((sum, r) => sum + r.distanceKm, 0);
    const totalSec = weekRuns.reduce((sum, r) => sum + r.durationSec, 0);
    const elevationM = weekRuns.reduce((sum, r) => sum + (r.elevationGainM || 0), 0);
    const avgPaceSec = distanceKm > 0 ? totalSec / distanceKm : null;

    weeks.push({
      weekStart: ws,
      label: formatShortDate(ws),
      distanceKm: Number(distanceKm.toFixed(1)),
      runsCount: weekRuns.length,
      avgPaceSec: avgPaceSec ? Math.round(avgPaceSec) : null,
      avgPaceMin: avgPaceSec ? Number((avgPaceSec / 60).toFixed(2)) : null,
      elevationM: Math.round(elevationM),
    });
  }

  return weeks;
}

export interface ExerciseProgressPoint {
  date: string;
  label: string;
  maxWeightKg: number;
  best1RM: number;
  totalVolumeKg: number;
  bestSetLabel: string;
}

export function getLoggedExerciseNames(workouts: Workout[]): string[] {
  const counts = new Map<string, number>();
  for (const w of workouts) {
    for (const ex of w.exercises) {
      counts.set(ex.name, (counts.get(ex.name) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
}

export function buildExerciseProgress(
  workouts: Workout[],
  exerciseName: string
): {
  points: ExerciseProgressPoint[];
  pr1RM: number;
  prWeightKg: number;
  prDate: string | null;
} {
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
  const points: ExerciseProgressPoint[] = [];
  let pr1RM = 0;
  let prWeightKg = 0;
  let prDate: string | null = null;

  for (const w of sorted) {
    const matching = w.exercises.filter(
      (ex) => ex.name.toLowerCase() === exerciseName.toLowerCase()
    );
    if (!matching.length) continue;

    let sessionMaxWeight = 0;
    let sessionBest1RM = 0;
    let sessionVol = 0;
    let bestSetLabel = '';

    for (const ex of matching) {
      for (const s of ex.sets) {
        if (s.isWarmup) continue;
        const est = calcEstimated1RM(s.weightKg, s.reps);
        sessionVol += s.weightKg * s.reps;
        if (s.weightKg > sessionMaxWeight) sessionMaxWeight = s.weightKg;
        if (est > sessionBest1RM) {
          sessionBest1RM = est;
          bestSetLabel = `${s.weightKg}kg × ${s.reps}`;
        }
      }
    }

    if (sessionBest1RM > pr1RM) {
      pr1RM = sessionBest1RM;
      prDate = w.date;
    }
    if (sessionMaxWeight > prWeightKg) {
      prWeightKg = sessionMaxWeight;
    }

    if (sessionBest1RM > 0 || sessionMaxWeight > 0) {
      points.push({
        date: w.date,
        label: formatShortDate(w.date),
        maxWeightKg: Number(sessionMaxWeight.toFixed(1)),
        best1RM: Number(sessionBest1RM.toFixed(1)),
        totalVolumeKg: Math.round(sessionVol),
        bestSetLabel,
      });
    }
  }

  return { points, pr1RM, prWeightKg, prDate };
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
  const currentMonday = getMondayOfWeek(todayIso());
  const startDate = mode === 'thisWeek' ? currentMonday : addDaysIso(currentMonday, -21);
  const divisor = mode === 'thisWeek' ? 1 : 4;

  const filtered = workouts.filter((w) => w.date >= startDate);
  const map = new Map<MuscleGroup, { sets: number; volumeKg: number }>();
  for (const g of MUSCLE_GROUPS) {
    map.set(g, { sets: 0, volumeKg: 0 });
  }

  for (const w of filtered) {
    for (const ex of w.exercises) {
      const bucket = map.get(ex.muscleGroup);
      if (!bucket) continue;
      for (const s of ex.sets) {
        if (s.isWarmup) continue;
        bucket.sets += 1;
        bucket.volumeKg += (s.weightKg || 0) * (s.reps || 0);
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

export interface CalendarDayCell {
  date: string;
  hasGym: boolean;
  hasRun: boolean;
  hasWeight: boolean;
  gymCount: number;
  runKm: number;
  weightKg?: number;
  isFuture: boolean;
}

export function buildConsistencyCalendar(
  workouts: Workout[],
  runs: Run[],
  weights: WeightEntry[],
  weeksCount = 12
): {
  weeks: CalendarDayCell[][];
  activeDaysLast30: number;
  weeklyStreak: number;
  totalSessions30: number;
} {
  const today = todayIso();
  const currentMonday = getMondayOfWeek(today);
  const startMonday = addDaysIso(currentMonday, -(weeksCount - 1) * 7);

  const gymByDate = new Map<string, number>();
  for (const w of workouts) {
    gymByDate.set(w.date, (gymByDate.get(w.date) || 0) + 1);
  }

  const runByDate = new Map<string, number>();
  for (const r of runs) {
    runByDate.set(r.date, (runByDate.get(r.date) || 0) + r.distanceKm);
  }

  const weightByDate = new Map<string, number>();
  for (const wt of weights) {
    weightByDate.set(wt.date, wt.weightKg);
  }

  const weeks: CalendarDayCell[][] = [];
  for (let w = 0; w < weeksCount; w++) {
    const col: CalendarDayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const iso = addDaysIso(startMonday, w * 7 + d);
      const gymCount = gymByDate.get(iso) || 0;
      const runKm = Number((runByDate.get(iso) || 0).toFixed(1));
      col.push({
        date: iso,
        hasGym: gymCount > 0,
        hasRun: runKm > 0,
        hasWeight: weightByDate.has(iso),
        gymCount,
        runKm,
        weightKg: weightByDate.get(iso),
        isFuture: iso > today,
      });
    }
    weeks.push(col);
  }

  // Last 30 days active days & sessions
  const cutoff30 = addDaysIso(today, -29);
  const activeDates30 = new Set<string>();
  let totalSessions30 = 0;
  for (const w of workouts) {
    if (w.date >= cutoff30 && w.date <= today) {
      activeDates30.add(w.date);
      totalSessions30 += 1;
    }
  }
  for (const r of runs) {
    if (r.date >= cutoff30 && r.date <= today) {
      activeDates30.add(r.date);
      totalSessions30 += 1;
    }
  }

  // Weekly consistency streak (consecutive weeks with >= 2 training sessions, gym or run)
  let weeklyStreak = 0;
  for (let w = 0; w < 52; w++) {
    const ws = addDaysIso(currentMonday, -w * 7);
    const we = addDaysIso(ws, 6);
    const count =
      workouts.filter((x) => x.date >= ws && x.date <= we).length +
      runs.filter((x) => x.date >= ws && x.date <= we).length;
    if (count >= 2) {
      weeklyStreak += 1;
    } else if (w === 0) {
      // Current week is still in progress, check previous weeks
      continue;
    } else {
      break;
    }
  }

  return {
    weeks,
    activeDaysLast30: activeDates30.size,
    weeklyStreak,
    totalSessions30,
  };
}
