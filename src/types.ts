export const MUSCLE_GROUPS = [
  'Pecho',
  'Espalda',
  'Piernas',
  'Glúteos',
  'Hombros',
  'Brazos',
  'Core',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export interface ExerciseSet {
  weightKg: number;
  reps: number;
  isWarmup?: boolean;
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

export type RunSource = 'strava' | 'manual' | 'import';

export interface Run {
  id: string;
  ownerId: string;
  title: string;
  date: string; // YYYY-MM-DD
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number;
  elevationGainM?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  source: RunSource;
  stravaId?: string;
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

export interface CustomExercise {
  id: string;
  ownerId: string;
  name: string;
  muscleGroup: MuscleGroup;
  createdAt: string;
}

export interface StravaConfig {
  ownerId: string;
  clientId?: string;
  clientSecret?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  athleteName?: string;
  lastSyncedAt?: string;
  updatedAt: string;
}

export type TabId = 'dashboard' | 'gym' | 'running' | 'weight' | 'settings';
