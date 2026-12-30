import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Calendar,
  Dumbbell,
  Flame,
  Footprints,
  Scale,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { MUSCLE_COLORS } from '../data/exercises';
import type { Run, WeightEntry, Workout } from '../types';
import {
  addDaysIso,
  buildConsistencyCalendar,
  buildExerciseProgress,
  buildMuscleGroupVolume,
  buildWeeklyRunStats,
  buildWeightSeries,
  formatPace,
  formatShortDate,
  getLoggedExerciseNames,
  getMondayOfWeek,
  todayIso,
  type CalendarDayCell,
} from '../utils/metrics';

interface DashboardViewProps {
  workouts: Workout[];
  runs: Run[];
  weights: WeightEntry[];
  onQuickAddWorkout: () => void;
  onQuickAddWeight: () => void;
  onQuickSyncStrava: () => void;
  stravaConnected: boolean;
  syncingStrava: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  workouts,
  runs,
  weights,
  onQuickAddWorkout,
  onQuickAddWeight,
  onQuickSyncStrava,
  stravaConnected,
  syncingStrava,
}) => {
  const exerciseNames = useMemo(() => getLoggedExerciseNames(workouts), [workouts]);
  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const [musclePeriod, setMusclePeriod] = useState<'thisWeek' | 'last4Weeks'>('thisWeek');
  const [muscleMetric, setMuscleMetric] = useState<'sets' | 'volumeKg'>('sets');
  const [selectedDay, setSelectedDay] = useState<CalendarDayCell | null>(null);

  const activeExercise =
    selectedExercise && exerciseNames.includes(selectedExercise)
      ? selectedExercise
      : exerciseNames[0] || '';

  const today = todayIso();
  const thisMonday = getMondayOfWeek(today);

  const kpis = useMemo(() => {
    const workoutsThisWeek = workouts.filter((w) => w.date >= thisMonday).length;
    const runsThisWeek = runs.filter((r) => r.date >= thisMonday);
    const kmThisWeek = Number(
      runsThisWeek.reduce((sum, r) => sum + r.distanceKm, 0).toFixed(1)
    );

    const sortedWeights = [...weights].sort((a, b) => b.date.localeCompare(a.date));
    const latestWeight = sortedWeights[0] || null;
    const cutoff14 = addDaysIso(today, -14);
    const olderWeight = sortedWeights.find((w) => w.date <= cutoff14) || sortedWeights[sortedWeights.length - 1];
    const weightDelta =
      latestWeight && olderWeight && latestWeight.id !== olderWeight.id
        ? Number((latestWeight.weightKg - olderWeight.weightKg).toFixed(1))
        : null;

    return { workoutsThisWeek, kmThisWeek, latestWeight, weightDelta };
  }, [workouts, runs, weights, thisMonday, today]);

  const calendar = useMemo(
    () => buildConsistencyCalendar(workouts, runs, weights, 12),
    [workouts, runs, weights]
  );

  const weightSeries = useMemo(() => buildWeightSeries(weights, 90), [weights]);
  const weeklyRuns = useMemo(() => buildWeeklyRunStats(runs, 10), [runs]);
  const exerciseProgress = useMemo(
    () =>
      activeExercise
        ? buildExerciseProgress(workouts, activeExercise)
        : { points: [], pr1RM: 0, prWeightKg: 0, prDate: null },
    [workouts, activeExercise]
  );
  const muscleVolume = useMemo(
    () => buildMuscleGroupVolume(workouts, musclePeriod),
    [workouts, musclePeriod]
  );

  const hasAnyData = workouts.length > 0 || runs.length > 0 || weights.length > 0;

  return (
    <div className="space-y-5 pb-4">
      {/* Quick action strip */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          onClick={onQuickAddWorkout}
          className="shrink-0 inline-flex items-center gap-2 rounded-2xl bg-lime-400 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-lime-400/15 active:scale-[0.98] transition"
        >
          <Dumbbell className="h-4 w-4" />
          Añadir entreno
        </button>
        <button
          onClick={onQuickSyncStrava}
          disabled={syncingStrava}
          className="shrink-0 inline-flex items-center gap-2 rounded-2xl bg-[#fc4c02]/15 border border-[#fc4c02]/35 px-4 py-2.5 text-sm font-semibold text-[#ff763b] active:scale-[0.98] transition disabled:opacity-60"
        >
          <Footprints className="h-4 w-4" />
          {syncingStrava
            ? 'Sincronizando...'
            : stravaConnected
              ? 'Sincronizar Strava'
              : 'Conectar Strava'}
        </button>
        <button
          onClick={onQuickAddWeight}
          className="shrink-0 inline-flex items-center gap-2 rounded-2xl bg-sky-400/15 border border-sky-400/30 px-4 py-2.5 text-sm font-semibold text-sky-300 active:scale-[0.98] transition"
        >
          <Scale className="h-4 w-4" />
          Registrar peso
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Gym esta semana</span>
            <Dumbbell className="h-4 w-4 text-lime-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-white">{kpis.workoutsThisWeek}</span>
            <span className="text-xs text-slate-400">sesiones</span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Running semana</span>
            <Footprints className="h-4 w-4 text-[#fc4c02]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-white">{kpis.kmThisWeek}</span>
            <span className="text-xs text-slate-400">km</span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Peso actual</span>
            <Scale className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">
              {kpis.latestWeight ? `${kpis.latestWeight.weightKg.toFixed(1)}` : '—'}
            </span>
            <span className="text-xs text-slate-400">kg</span>
            {kpis.weightDelta !== null && (
              <span
                className={`ml-auto inline-flex items-center gap-0.5 text-xs font-medium ${
                  kpis.weightDelta <= 0 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {kpis.weightDelta <= 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <TrendingUp className="h-3 w-3" />
                )}
                {kpis.weightDelta > 0 ? `+${kpis.weightDelta}` : kpis.weightDelta}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Racha activa</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-white">{calendar.weeklyStreak}</span>
            <span className="text-xs text-slate-400">
              {calendar.weeklyStreak === 1 ? 'semana' : 'semanas'}
            </span>
          </div>
        </div>
      </div>

      {!hasAnyData && (
        <div className="rounded-2xl border border-dashed border-slate-700/80 bg-[#11151f]/60 p-6 text-center">
          <Activity className="mx-auto h-8 w-8 text-lime-400 mb-2" />
          <h3 className="text-base font-semibold text-white">Tu tablero está listo</h3>
          <p className="mt-1 text-sm text-slate-400 max-w-md mx-auto">
            Añade tu primer entreno de gimnasio, registra tu peso o conecta Strava para ver tus
            gráficas de progreso en tiempo real.
          </p>
        </div>
      )}

      {/* 1. Calendario de constancia */}
      <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-lime-400" />
              Calendario de constancia (12 semanas)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {calendar.activeDaysLast30} días activos · {calendar.totalSessions30} sesiones en los
              últimos 30 días
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-lime-400" /> Gym
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#fc4c02]" /> Run
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-br from-lime-400 to-[#fc4c02]" />{' '}
              Ambos
            </span>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <div className="inline-flex gap-1.5 min-w-full justify-between">
            <div className="flex flex-col justify-between py-0.5 pr-1 text-[10px] text-slate-500">
              <span>L</span>
              <span>X</span>
              <span>V</span>
              <span>D</span>
            </div>
            <div className="grid grid-cols-12 gap-1.5 flex-1">
              {calendar.weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((cell) => {
                    let bg = 'bg-slate-800/70';
                    if (cell.isFuture) bg = 'bg-slate-900/40 opacity-40';
                    else if (cell.hasGym && cell.hasRun)
                      bg = 'bg-gradient-to-br from-lime-400 to-[#fc4c02]';
                    else if (cell.hasGym) bg = 'bg-lime-400';
                    else if (cell.hasRun) bg = 'bg-[#fc4c02]';
                    else if (cell.hasWeight) bg = 'bg-sky-500/45';

                    const isSelected = selectedDay?.date === cell.date;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onClick={() => setSelectedDay(cell)}
                        title={cell.date}
                        className={`aspect-square w-full min-w-[18px] rounded-[5px] transition ${bg} ${
                          isSelected ? 'ring-2 ring-white scale-105' : 'hover:opacity-85'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {selectedDay && (
          <div className="mt-3 rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-200">{formatShortDate(selectedDay.date)}</span>
            <div className="flex flex-wrap gap-2 text-slate-300">
              {selectedDay.hasGym && (
                <span className="rounded-full bg-lime-400/15 text-lime-300 px-2 py-0.5">
                  Gym: {selectedDay.gymCount}
                </span>
              )}
              {selectedDay.hasRun && (
                <span className="rounded-full bg-[#fc4c02]/20 text-[#ff8652] px-2 py-0.5">
                  Running: {selectedDay.runKm} km
                </span>
              )}
              {selectedDay.weightKg !== undefined && (
                <span className="rounded-full bg-sky-400/15 text-sky-300 px-2 py-0.5">
                  Peso: {selectedDay.weightKg} kg
                </span>
              )}
              {!selectedDay.hasGym && !selectedDay.hasRun && selectedDay.weightKg === undefined && (
                <span className="text-slate-500">Día de descanso</span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Grid for main charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 2. Evolución de peso */}
        <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Scale className="h-4 w-4 text-sky-400" />
                Evolución de peso (90 días)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Peso diario y media móvil de 7 días</p>
            </div>
            {weightSeries.length > 0 && (
              <span className="rounded-full bg-sky-400/15 px-2.5 py-1 text-xs font-semibold text-sky-300">
                {weightSeries[weightSeries.length - 1].weightKg} kg
              </span>
            )}
          </div>
          {weightSeries.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500">
              Registra al menos un peso para ver la curva de evolución.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weightSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    domain={['dataMin - 1', 'dataMax + 1']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number, name: string) => [
                      `${value} kg`,
                      name === 'weightKg' ? 'Peso' : 'Media 7d',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="weightKg"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    fill="url(#weightFill)"
                    dot={{ r: 3, fill: '#38bdf8' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="movingAvg7"
                    stroke="#f8fafc"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 3. Volumen y ritmos de running */}
        <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Footprints className="h-4 w-4 text-[#fc4c02]" />
                Volumen y ritmos de running
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Km semanales (barras) y ritmo medio min/km (línea)
              </p>
            </div>
          </div>
          {runs.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500">
              Sincroniza Strava o añade una carrera para ver volumen y ritmos.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={weeklyRuns} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis yAxisId="km" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis
                    yAxisId="pace"
                    orientation="right"
                    reversed
                    stroke="#fb923c"
                    fontSize={11}
                    tickLine={false}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => formatPace(v * 60)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number, name: string) => {
                      if (name === 'distanceKm') return [`${value} km`, 'Distancia'];
                      return [`${formatPace(value * 60)} /km`, 'Ritmo medio'];
                    }}
                  />
                  <Bar
                    yAxisId="km"
                    dataKey="distanceKm"
                    fill="#fc4c02"
                    fillOpacity={0.75}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Line
                    yAxisId="pace"
                    type="monotone"
                    dataKey="avgPaceMin"
                    stroke="#fde047"
                    strokeWidth={2.5}
                    connectNulls
                    dot={{ r: 3.5, fill: '#fde047' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 4. Progreso de cargas y 1RM estimado por ejercicio */}
        <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Trophy className="h-4 w-4 text-violet-400" />
                Progreso de cargas y 1RM estimado
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Fórmula Epley · Peso máximo vs 1RM estimado
              </p>
            </div>
            {exerciseNames.length > 0 && (
              <select
                value={activeExercise}
                onChange={(e) => setSelectedExercise(e.target.value)}
                className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-violet-400"
              >
                {exerciseNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {exerciseProgress.points.length > 0 && (
            <div className="flex gap-2 mb-3">
              <div className="rounded-xl bg-violet-500/15 border border-violet-500/30 px-3 py-1.5 text-xs">
                <span className="text-violet-300">PR 1RM est.: </span>
                <span className="font-bold text-white">{exerciseProgress.pr1RM} kg</span>
              </div>
              <div className="rounded-xl bg-lime-400/15 border border-lime-400/30 px-3 py-1.5 text-xs">
                <span className="text-lime-300">Máx. carga: </span>
                <span className="font-bold text-white">{exerciseProgress.prWeightKg} kg</span>
              </div>
            </div>
          )}

          {exerciseProgress.points.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500">
              Registra ejercicios con peso para seguir tu progresión y 1RM.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={exerciseProgress.points}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number, name: string) => [
                      `${value} kg`,
                      name === 'best1RM' ? '1RM estimado' : 'Peso máximo',
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="best1RM"
                    stroke="#a78bfa"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#a78bfa' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="maxWeightKg"
                    stroke="#a3e635"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#a3e635' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 5. Volumen semanal por grupo muscular */}
        <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Dumbbell className="h-4 w-4 text-lime-400" />
                Volumen semanal por grupo muscular
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {muscleMetric === 'sets'
                  ? 'Series efectivas semanales por grupo'
                  : 'Tonelaje total (kg × reps) por grupo'}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMusclePeriod(musclePeriod === 'thisWeek' ? 'last4Weeks' : 'thisWeek')
                }
                className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200"
              >
                {musclePeriod === 'thisWeek' ? 'Esta semana' : 'Media 4 sem.'}
              </button>
              <button
                type="button"
                onClick={() => setMuscleMetric(muscleMetric === 'sets' ? 'volumeKg' : 'sets')}
                className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-lime-300"
              >
                {muscleMetric === 'sets' ? 'Series' : 'Kg'}
              </button>
            </div>
          </div>

          {workouts.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500">
              Añade entrenamientos de gimnasio para ver el reparto semanal por músculo.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={muscleVolume}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="muscleGroup"
                    stroke="#cbd5e1"
                    fontSize={11}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => [
                      muscleMetric === 'sets' ? `${value} series` : `${value.toLocaleString()} kg`,
                      musclePeriod === 'thisWeek' ? 'Esta semana' : 'Media semanal',
                    ]}
                  />
                  <Bar
                    dataKey={
                      muscleMetric === 'sets'
                        ? musclePeriod === 'thisWeek'
                          ? 'sets'
                          : 'weeklyAvgSets'
                        : 'volumeKg'
                    }
                    radius={[0, 6, 6, 0]}
                    barSize={18}
                  >
                    {muscleVolume.map((entry) => (
                      <Cell key={entry.muscleGroup} fill={MUSCLE_COLORS[entry.muscleGroup]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
