import type { Run, WeightEntry, Workout } from '../types';
import { addDaysIso, computeWorkoutSummary, todayIso } from './metrics';

export function generateDemoDataset(): {
  workouts: Workout[];
  runs: Run[];
  weights: WeightEntry[];
} {
  const today = todayIso();
  const makeWorkout = (
    id: string,
    daysAgo: number,
    title: string,
    durationMin: number,
    exercises: Workout['exercises']
  ): Workout => {
    const date = addDaysIso(today, -daysAgo);
    const summary = computeWorkoutSummary(exercises);
    return {
      id,
      ownerId: 'demo',
      title,
      date,
      durationMin,
      exercises,
      ...summary,
      createdAt: `${date}T18:00:00Z`,
      updatedAt: `${date}T18:00:00Z`,
    };
  };

  const workouts: Workout[] = [
    makeWorkout('demo-w1', 42, 'Pierna y Glúteo', 58, [
      {
        name: 'Hip thrust con barra',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 60, reps: 10 },
          { weightKg: 65, reps: 10 },
          { weightKg: 65, reps: 8 },
        ],
      },
      {
        name: 'Sentadilla con barra',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 40, reps: 8 },
          { weightKg: 42.5, reps: 8 },
          { weightKg: 42.5, reps: 8 },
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
    ]),
    makeWorkout('demo-w2', 39, 'Torso · Empuje', 50, [
      {
        name: 'Press banca con barra',
        muscleGroup: 'Pecho',
        sets: [
          { weightKg: 30, reps: 8 },
          { weightKg: 32.5, reps: 8 },
          { weightKg: 32.5, reps: 7 },
        ],
      },
      {
        name: 'Press militar con mancuernas',
        muscleGroup: 'Hombros',
        sets: [
          { weightKg: 8, reps: 10 },
          { weightKg: 10, reps: 10 },
          { weightKg: 10, reps: 8 },
        ],
      },
      {
        name: 'Extensión de tríceps en polea',
        muscleGroup: 'Brazos',
        sets: [
          { weightKg: 18, reps: 12 },
          { weightKg: 18, reps: 12 },
          { weightKg: 20, reps: 10 },
        ],
      },
    ]),
    makeWorkout('demo-w3', 32, 'Pierna y Glúteo', 62, [
      {
        name: 'Hip thrust con barra',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 65, reps: 10 },
          { weightKg: 70, reps: 10 },
          { weightKg: 72.5, reps: 8 },
        ],
      },
      {
        name: 'Sentadilla con barra',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 42.5, reps: 8 },
          { weightKg: 45, reps: 8 },
          { weightKg: 45, reps: 8 },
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
    ]),
    makeWorkout('demo-w4', 28, 'Torso · Tirón', 52, [
      {
        name: 'Jalón al pecho',
        muscleGroup: 'Espalda',
        sets: [
          { weightKg: 35, reps: 10 },
          { weightKg: 40, reps: 10 },
          { weightKg: 40, reps: 9 },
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
        name: 'Curl de bíceps con mancuernas',
        muscleGroup: 'Brazos',
        sets: [
          { weightKg: 8, reps: 12 },
          { weightKg: 8, reps: 12 },
          { weightKg: 8, reps: 10 },
        ],
      },
    ]),
    makeWorkout('demo-w5', 20, 'Pierna y Glúteo', 64, [
      {
        name: 'Hip thrust con barra',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 70, reps: 10 },
          { weightKg: 75, reps: 10 },
          { weightKg: 77.5, reps: 8 },
        ],
      },
      {
        name: 'Sentadilla con barra',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 45, reps: 8 },
          { weightKg: 47.5, reps: 8 },
          { weightKg: 47.5, reps: 7 },
        ],
      },
      {
        name: 'Peso muerto rumano',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 45, reps: 10 },
          { weightKg: 47.5, reps: 10 },
          { weightKg: 47.5, reps: 8 },
        ],
      },
    ]),
    makeWorkout('demo-w6', 14, 'Torso · Empuje', 54, [
      {
        name: 'Press banca con barra',
        muscleGroup: 'Pecho',
        sets: [
          { weightKg: 32.5, reps: 8 },
          { weightKg: 35, reps: 8 },
          { weightKg: 35, reps: 8 },
        ],
      },
      {
        name: 'Press militar con mancuernas',
        muscleGroup: 'Hombros',
        sets: [
          { weightKg: 10, reps: 10 },
          { weightKg: 10, reps: 10 },
          { weightKg: 12, reps: 8 },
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
    ]),
    makeWorkout('demo-w7', 7, 'Pierna y Glúteo', 65, [
      {
        name: 'Hip thrust con barra',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 75, reps: 10 },
          { weightKg: 80, reps: 10 },
          { weightKg: 82.5, reps: 8 },
        ],
      },
      {
        name: 'Sentadilla con barra',
        muscleGroup: 'Piernas',
        sets: [
          { weightKg: 47.5, reps: 8 },
          { weightKg: 50, reps: 8 },
          { weightKg: 50, reps: 8 },
        ],
      },
      {
        name: 'Peso muerto rumano',
        muscleGroup: 'Glúteos',
        sets: [
          { weightKg: 47.5, reps: 10 },
          { weightKg: 50, reps: 10 },
          { weightKg: 50, reps: 8 },
        ],
      },
    ]),
    makeWorkout('demo-w8', 2, 'Torso completo + Core', 58, [
      {
        name: 'Press banca con barra',
        muscleGroup: 'Pecho',
        sets: [
          { weightKg: 35, reps: 8 },
          { weightKg: 37.5, reps: 8 },
          { weightKg: 37.5, reps: 6 },
        ],
      },
      {
        name: 'Jalón al pecho',
        muscleGroup: 'Espalda',
        sets: [
          { weightKg: 40, reps: 10 },
          { weightKg: 42.5, reps: 10 },
          { weightKg: 42.5, reps: 8 },
        ],
      },
      {
        name: 'Press militar con mancuernas',
        muscleGroup: 'Hombros',
        sets: [
          { weightKg: 10, reps: 10 },
          { weightKg: 12, reps: 8 },
          { weightKg: 12, reps: 8 },
        ],
      },
      {
        name: 'Crunch en polea',
        muscleGroup: 'Core',
        sets: [
          { weightKg: 25, reps: 15 },
          { weightKg: 25, reps: 15 },
          { weightKg: 25, reps: 15 },
        ],
      },
    ]),
  ];

  const makeRun = (
    id: string,
    daysAgo: number,
    title: string,
    distanceKm: number,
    paceSecPerKm: number,
    elevationGainM: number,
    avgHeartRate: number
  ): Run => {
    const date = addDaysIso(today, -daysAgo);
    return {
      id,
      ownerId: 'demo',
      title,
      date,
      distanceKm,
      durationSec: Math.round(distanceKm * paceSecPerKm),
      paceSecPerKm,
      elevationGainM,
      avgHeartRate,
      source: 'strava',
      stravaId: `demo-${id}`,
      createdAt: `${date}T08:30:00Z`,
    };
  };

  const runs: Run[] = [
    makeRun('demo-r1', 44, 'Rodaje suave parque', 5.2, 362, 42, 152),
    makeRun('demo-r2', 37, 'Rodaje 6K progresivo', 6.1, 354, 58, 156),
    makeRun('demo-r3', 30, 'Tirada domingo', 8.4, 358, 95, 158),
    makeRun('demo-r4', 25, 'Series 5K ritmo', 5.5, 336, 35, 165),
    makeRun('demo-r5', 18, 'Tirada media', 9.2, 349, 110, 157),
    makeRun('demo-r6', 12, 'Rodaje regenerativo', 6.0, 344, 48, 151),
    makeRun('demo-r7', 6, '10K por el río', 10.1, 338, 124, 161),
    makeRun('demo-r8', 1, 'Rodaje vivo 7K', 7.2, 329, 64, 159),
  ];

  const weightSamples: [number, number][] = [
    [45, 64.4],
    [40, 64.1],
    [35, 63.9],
    [30, 63.7],
    [25, 63.5],
    [20, 63.2],
    [15, 63.0],
    [10, 62.7],
    [5, 62.5],
    [1, 62.3],
  ];

  const weights: WeightEntry[] = weightSamples.map(([daysAgo, kg], i) => {
    const date = addDaysIso(today, -daysAgo);
    return {
      id: `demo-wt-${i}`,
      ownerId: 'demo',
      date,
      weightKg: kg,
      createdAt: `${date}T07:30:00Z`,
    };
  });

  return { workouts, runs, weights };
}
