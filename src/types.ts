export const MUSCLE_GROUPS = [
  'Piernas',
  'Glúteos',
  'Pecho',
  'Espalda',
  'Hombros',
  'Brazos',
  'Core',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export type RoutineId = 'rutina1' | 'rutina2';

export type LoadUnit = 'kg' | 'kg/lado' | 'seg';

export interface RoutineExerciseDef {
  name: string;
  muscleGroup: MuscleGroup;
  targetSets: number;
  repMin: number;
  repMax: number;
  increment: number;
  unit: LoadUnit;
  unitHint?: string;
  isTimed: boolean;
}

export interface RoutineDef {
  id: RoutineId;
  name: string;
  accent: string;
  textOnAccent: string;
  summary: string;
  exercises: RoutineExerciseDef[];
}

export interface ExerciseSet {
  weightKg: number;
  reps: number;
  done?: boolean;
}

export interface WorkoutExercise {
  name: string;
  muscleGroup: MuscleGroup;
  sets: ExerciseSet[];
}

export interface Workout {
  id: string;
  ownerId: string;
  routineId?: RoutineId;
  title: string;
  date: string; // YYYY-MM-DD
  durationMin?: number;
  notes?: string;
  exercises: WorkoutExercise[];
  totalVolumeKg: number;
  totalSets: number;
  muscleGroups: MuscleGroup[];
  createdAt: string;
  updatedAt: string;
}

export type RunSource = 'photo' | 'manual' | 'import';
export type RunSurface = 'outdoor' | 'treadmill';

export interface Run {
  id: string;
  ownerId: string;
  title: string;
  date: string; // YYYY-MM-DD
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  cadenceSpm?: number;
  strideLengthCm?: number;
  surface: RunSurface;
  isRace?: boolean;
  source: RunSource;
  notes?: string;
  createdAt: string;
}

export interface WeightEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  bodyFatPct?: number;
  notes?: string;
  createdAt: string;
}

export interface PeriodEntry {
  id: string;
  ownerId: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (optional while active)
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  ownerId: string;
  geminiApiKey?: string;
  historySeeded?: boolean;
  updatedAt: string;
}

export type TabId = 'dashboard' | 'gym' | 'running' | 'weight' | 'period';
