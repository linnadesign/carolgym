import type { MuscleGroup, WorkoutExercise } from '../types';

export interface CatalogExercise {
  name: string;
  muscleGroup: MuscleGroup;
}

export const EXERCISE_CATALOG: CatalogExercise[] = [
  // Pecho
  { name: 'Press banca con barra', muscleGroup: 'Pecho' },
  { name: 'Press inclinado con mancuernas', muscleGroup: 'Pecho' },
  { name: 'Press banca con mancuernas', muscleGroup: 'Pecho' },
  { name: 'Aperturas en polea', muscleGroup: 'Pecho' },
  { name: 'Press en máquina', muscleGroup: 'Pecho' },
  { name: 'Fondos en paralelas', muscleGroup: 'Pecho' },
  { name: 'Flexiones', muscleGroup: 'Pecho' },

  // Espalda
  { name: 'Jalón al pecho', muscleGroup: 'Espalda' },
  { name: 'Remo en polea baja', muscleGroup: 'Espalda' },
  { name: 'Remo con barra', muscleGroup: 'Espalda' },
  { name: 'Remo con mancuerna', muscleGroup: 'Espalda' },
  { name: 'Dominadas asistidas', muscleGroup: 'Espalda' },
  { name: 'Dominadas', muscleGroup: 'Espalda' },
  { name: 'Pull-over en polea', muscleGroup: 'Espalda' },
  { name: 'Peso muerto convencional', muscleGroup: 'Espalda' },

  // Piernas
  { name: 'Sentadilla con barra', muscleGroup: 'Piernas' },
  { name: 'Prensa de piernas', muscleGroup: 'Piernas' },
  { name: 'Sentadilla búlgara', muscleGroup: 'Piernas' },
  { name: 'Extensión de cuádriceps', muscleGroup: 'Piernas' },
  { name: 'Curl femoral tumbado', muscleGroup: 'Piernas' },
  { name: 'Curl femoral sentado', muscleGroup: 'Piernas' },
  { name: 'Zancadas con mancuernas', muscleGroup: 'Piernas' },
  { name: 'Elevación de gemelos', muscleGroup: 'Piernas' },

  // Glúteos
  { name: 'Hip thrust con barra', muscleGroup: 'Glúteos' },
  { name: 'Peso muerto rumano', muscleGroup: 'Glúteos' },
  { name: 'Patada de glúteo en polea', muscleGroup: 'Glúteos' },
  { name: 'Abducción de cadera en máquina', muscleGroup: 'Glúteos' },
  { name: 'Step-up en cajón', muscleGroup: 'Glúteos' },
  { name: 'Puente de glúteo', muscleGroup: 'Glúteos' },

  // Hombros
  { name: 'Press militar con mancuernas', muscleGroup: 'Hombros' },
  { name: 'Press militar con barra', muscleGroup: 'Hombros' },
  { name: 'Elevaciones laterales', muscleGroup: 'Hombros' },
  { name: 'Pájaros / deltoide posterior', muscleGroup: 'Hombros' },
  { name: 'Face pull en polea', muscleGroup: 'Hombros' },
  { name: 'Press Arnold', muscleGroup: 'Hombros' },

  // Brazos
  { name: 'Curl de bíceps con mancuernas', muscleGroup: 'Brazos' },
  { name: 'Curl de bíceps en polea', muscleGroup: 'Brazos' },
  { name: 'Curl martillo', muscleGroup: 'Brazos' },
  { name: 'Extensión de tríceps en polea', muscleGroup: 'Brazos' },
  { name: 'Press francés', muscleGroup: 'Brazos' },
  { name: 'Extensión de tríceps sobre cabeza', muscleGroup: 'Brazos' },

  // Core
  { name: 'Plancha abdominal', muscleGroup: 'Core' },
  { name: 'Crunch en polea', muscleGroup: 'Core' },
  { name: 'Elevación de piernas colgado', muscleGroup: 'Core' },
  { name: 'Rueda abdominal', muscleGroup: 'Core' },
  { name: 'Pallof press', muscleGroup: 'Core' },
];

export interface WorkoutTemplate {
  id: string;
  name: string;
  subtitle: string;
  exercises: WorkoutExercise[];
}

export const WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'leg-glute',
    name: 'Pierna y Glúteo',
    subtitle: 'Hip thrust, sentadilla, RDL y accesorios',
    exercises: [
      {
        name: 'Hip thrust con barra',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 60, reps: 10 },
          { weightKg: 70, reps: 10 },
          { weightKg: 70, reps: 8 },
        ],
      },
      {
        name: 'Sentadilla con barra',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 40, reps: 8 },
          { weightKg: 45, reps: 8 },
          { weightKg: 45, reps: 8 },
        ],
      },
      {
        name: 'Peso muerto rumano',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 40, reps: 10 },
          { weightKg: 45, reps: 10 },
          { weightKg: 45, reps: 10 },
        ],
      },
      {
        name: 'Extensión de cuádriceps',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 35, reps: 12 },
          { weightKg: 35, reps: 12 },
        ],
      },
    ],
  },
  {
    id: 'upper-push',
    name: 'Torso · Empuje',
    subtitle: 'Pecho, hombros y tríceps',
    exercises: [
      {
        name: 'Press inclinado con mancuernas',
        muscleGroup: 'Pecho',
        sets: [
          { weightKg: 12, reps: 10 },
          { weightKg: 14, reps: 10 },
          { weightKg: 14, reps: 8 },
        ],
      },
      {
        name: 'Press militar con mancuernas',
        muscleGroup: 'Hombros',
        sets: [
          { weightKg: 10, reps: 10 },
          { weightKg: 10, reps: 10 },
          { weightKg: 10, reps: 8 },
        ],
      },
      {
        name: 'Elevaciones laterales',
        muscleGroup: 'Hombros',
        sets: [
          { weightKg: 6, reps: 14 },
          { weightKg: 6, reps: 14 },
          { weightKg: 6, reps: 12 },
        ],
      },
      {
        name: 'Extensión de tríceps en polea',
        muscleGroup: 'Brazos',
        sets: [
          { weightKg: 20, reps: 12 },
          { weightKg: 20, reps: 12 },
          { weightKg: 20, reps: 10 },
        ],
      },
    ],
  },
  {
    id: 'upper-pull',
    name: 'Torso · Tirón',
    subtitle: 'Espalda, deltoide posterior y bíceps',
    exercises: [
      {
        name: 'Jalón al pecho',
        muscleGroup: 'Espalda',
        sets: [
          { weightKg: 35, reps: 10 },
          { weightKg: 40, reps: 10 },
          { weightKg: 40, reps: 8 },
        ],
      },
      {
        name: 'Remo en polea baja',
        muscleGroup: 'Espalda',
        sets: [
          { weightKg: 35, reps: 10 },
          { weightKg: 35, reps: 10 },
          { weightKg: 35, reps: 10 },
        ],
      },
      {
        name: 'Face pull en polea',
        muscleGroup: 'Hombros',
        sets: [
          { weightKg: 15, reps: 15 },
          { weightKg: 15, reps: 15 },
        ],
      },
      {
        name: 'Curl de bíceps con mancuernas',
        muscleGroup: 'Brazos',
        sets: [
          { weightKg: 8, reps: 12 },
          { weightKg: 8, reps: 12 },
          { weightKg: 8, reps: 10 },
        ],
      },
    ],
  },
  {
    id: 'full-body',
    name: 'Full Body Runners',
    subtitle: 'Fuerza complementaria para correr mejor',
    exercises: [
      {
        name: 'Sentadilla búlgara',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 16, reps: 10 },
          { weightKg: 16, reps: 10 },
          { weightKg: 16, reps: 10 },
        ],
      },
      {
        name: 'Peso muerto rumano',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 40, reps: 10 },
          { weightKg: 40, reps: 10 },
          { weightKg: 40, reps: 10 },
        ],
      },
      {
        name: 'Remo con mancuerna',
        muscleGroup: 'Espalda',
        sets: [
          { weightKg: 14, reps: 10 },
          { weightKg: 14, reps: 10 },
        ],
      },
      {
        name: 'Elevación de gemelos',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 30, reps: 15 },
          { weightKg: 30, reps: 15 },
          { weightKg: 30, reps: 15 },
        ],
      },
      {
        name: 'Plancha abdominal',
        muscleGroup: 'Core',
        sets: [
          { weightKg: 0, reps: 60 },
          { weightKg: 0, reps: 60 },
        ],
      },
    ],
  },
];

export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  Pecho: '#a3e635',
  Espalda: '#38bdf8',
  Piernas: '#f97316',
  Glúteos: '#ec4899',
  Hombros: '#a78bfa',
  Brazos: '#facc15',
  Core: '#2dd4bf',
};
