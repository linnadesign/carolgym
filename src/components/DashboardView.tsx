import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALL_EXERCISES, MUSCLE_COLORS } from '../data/routines';
import type { PeriodEntry, RoutineId, Run, WeightEntry, Workout } from '../types';
import {
  addDaysIso,
  buildMonthlyCalendar,
  buildMuscleGroupVolume,
  buildRunningEvolution,
  computeStats30,
  formatMonthLabel,
  formatPace,
  formatShortDate,
  getExerciseRecommendation,
  getMondayOfWeek,
  getPeriodDayInfo,
  shiftMonth,
  todayIso,
} from '../utils/metrics';
import {
  DropletBadgeIcon,
  GymNavIcon,
  RunningNavIcon,
  SparkIcon,
  TrophyIcon,
  WeightNavIcon,
} from './Icons';

interface DashboardViewProps {
  workouts: Workout[];
  runs: Run[];
  weights: WeightEntry[];
  periods: PeriodEntry[];
  onStartRoutine: (id: RoutineId) => void;
  onGoRunning: () => void;
  onGoWeight: () => void;
  onGoGym: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  workouts,
  runs,
  weights,
  periods,
  onStartRoutine,
  onGoRunning,
  onGoWeight,
  onGoGym,
}) => {
  const today = todayIso();
  const [calMonth, setCalMonth] = useState(today.slice(0, 7));
  const [selectedDayIso, setSelectedDayIso] = useState(today);
  const [musclePeriod, setMusclePeriod] = useState<'thisWeek' | 'last4Weeks'>('last4Weeks');
  const [muscleMetric, setMuscleMetric] = useState<'sets' | 'volumeKg'>('sets');

  const mon = getMondayOfWeek(today);
  const gymWeek = useMemo(() => workouts.filter((w) => w.date >= mon).length, [workouts, mon]);
  const kmWeek = useMemo(
    () => Number(runs.filter((r) => r.date >= mon).reduce((s, r) => s + r.distanceKm, 0).toFixed(1)),
    [runs, mon]
  );
  const totalKmAll = useMemo(
    () => Number(runs.reduce((s, r) => s + r.distanceKm, 0).toFixed(1)),
    [runs]
  );
  const racesCount = useMemo(() => runs.filter((r) => r.isRace).length, [runs]);

  const latestWeight = useMemo(() => {
    const sorted = [...weights].sort((a, b) => b.date.localeCompare(a.date));
    return sorted[0] || null;
  }, [weights]);

  const stats30 = useMemo(() => computeStats30(workouts, runs), [workouts, runs]);
  const score = Math.min(10, Number(((stats30.sessions30 / 16) * 10).toFixed(1)));

  const readyToLevelUp = useMemo(
    () =>
      ALL_EXERCISES.map((ex) => ({ ex, rec: getExerciseRecommendation(workouts, ex) })).filter(
        (x) => x.rec.status === 'up'
      ),
    [workouts]
  );

  const weekDays = useMemo(
    () =>
      ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((lbl, idx) => {
        const iso = addDaysIso(mon, idx);
        return {
          lbl,
          iso,
          hasG: workouts.some((w) => w.date === iso),
          hasR: runs.some((r) => r.date === iso),
          isPeriod: getPeriodDayInfo(iso, periods, today).isPeriod,
          isToday: iso === today,
        };
      }),
    [mon, workouts, runs, periods, today]
  );

  const monthCal = useMemo(
    () => buildMonthlyCalendar(calMonth, workouts, runs, weights, periods),
    [calMonth, workouts, runs, weights, periods]
  );
  const selectedCell = useMemo(
    () => monthCal.cells.find((c) => c && c.iso === selectedDayIso) || null,
    [monthCal, selectedDayIso]
  );

  const currentYear = today.slice(0, 4);
  const runYearData = useMemo(
    () => buildRunningEvolution(runs, 'year', calMonth, currentYear),
    [runs, calMonth, currentYear]
  );

  const muscleVolume = useMemo(
    () => buildMuscleGroupVolume(workouts, musclePeriod),
    [workouts, musclePeriod]
  );
  const maxMus = useMemo(
    () =>
      Math.max(
        1,
        ...muscleVolume.map((m) =>
          muscleMetric === 'sets'
            ? musclePeriod === 'thisWeek'
              ? m.sets
              : m.weeklyAvgSets
            : m.volumeKg
        )
      ),
    [muscleVolume, muscleMetric, musclePeriod]
  );

  const changeCalMonth = (delta: number) => {
    const next = shiftMonth(calMonth, delta);
    setCalMonth(next);
    setSelectedDayIso(`${next}-01`);
  };

  return (
    <div className="space-y-4">
      {/* Hero Bento Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="bento-card md:col-span-5 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="rounded-full bg-[#161618] text-[#D9FB5F] px-2.5 py-1 text-xs font-extrabold">
                Constancia 30d
              </span>
              <h2 className="text-xl font-extrabold mt-2 leading-tight">¡Vas imparable!</h2>
              <p className="text-xs text-[#6B6A6E] mt-0.5">
                {stats30.sessions30} sesiones · {stats30.streak} semanas seguidas
              </p>
            </div>
            <div className="relative h-24 w-24 shrink-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                <circle cx="50" cy="50" r="39" fill="none" stroke="#F2EFE8" strokeWidth="11" />
                <circle
                  cx="50"
                  cy="50"
                  r="39"
                  fill="none"
                  stroke="#D9FB5F"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray="60 245"
                  strokeDashoffset="0"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="39"
                  fill="none"
                  stroke="#FF66A9"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray="56 245"
                  strokeDashoffset="-68"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="39"
                  fill="none"
                  stroke="#FE8616"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray="52 245"
                  strokeDashoffset="-132"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="39"
                  fill="none"
                  stroke="#7B46F8"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray="48 245"
                  strokeDashoffset="-192"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-black leading-none">{score}</span>
                <span className="text-[10px] font-bold text-[#6B6A6E]">/10</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#161618]/6">
            <p className="text-xs font-bold text-[#6B6A6E] mb-2">Esta semana</p>
            <div className="grid grid-cols-7 gap-1.5">
              {weekDays.map((d) => {
                let bg = '#F2EFE8';
                let fg = '#6B6A6E';
                if (d.hasG && d.hasR) {
                  bg = '#7B46F8';
                  fg = '#FFFFFF';
                } else if (d.hasG) {
                  bg = '#D9FB5F';
                  fg = '#161618';
                } else if (d.hasR) {
                  bg = '#FE8616';
                  fg = '#FFFFFF';
                } else if (d.isPeriod) {
                  bg = '#FFE4EC';
                  fg = '#BE123C';
                }
                return (
                  <div key={d.iso} className="flex flex-col items-center">
                    <div
                      className={`relative h-9 w-9 rounded-full flex items-center justify-center text-xs font-extrabold ${
                        d.isToday ? 'ring-2 ring-[#161618] ring-offset-2 ring-offset-white' : ''
                      }`}
                      style={{ background: bg, color: fg }}
                    >
                      {d.lbl}
                      {d.isPeriod && (
                        <span
                          title="Con regla"
                          className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#E11D48] ring-2 ring-white"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4 Vibrant Bento Tiles */}
        <div className="md:col-span-7 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onStartRoutine('rutina1')}
            className="relative overflow-hidden rounded-[26px] bg-[#D9FB5F] p-4 text-left flex flex-col justify-between min-h-[124px] active:scale-[0.97] transition"
          >
            <svg viewBox="0 0 60 60" className="h-16 w-16 absolute -right-2 -bottom-2 opacity-25" fill="#FF66A9">
              <circle cx="30" cy="14" r="11" />
              <circle cx="45" cy="25" r="11" />
              <circle cx="39" cy="43" r="11" />
              <circle cx="21" cy="43" r="11" />
              <circle cx="15" cy="25" r="11" />
            </svg>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#161618] text-[#D9FB5F] px-2.5 py-0.5 text-xs font-extrabold inline-flex items-center gap-1">
                <GymNavIcon active className="h-3.5 w-3.5" /> Gym
              </span>
              <span className="text-xs font-extrabold text-[#161618]/75">{gymWeek} sem.</span>
            </div>
            <div>
              <p className="text-lg font-black text-[#161618] leading-tight">Rutina 1</p>
              <p className="text-xs font-semibold text-[#161618]/75 mt-0.5">Empezar sesión →</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartRoutine('rutina2')}
            className="relative overflow-hidden rounded-[26px] bg-[#7B46F8] p-4 text-left text-white flex flex-col justify-between min-h-[124px] active:scale-[0.97] transition"
          >
            <svg viewBox="0 0 60 60" className="h-16 w-16 absolute -right-2 -bottom-2 opacity-25" fill="#D9FB5F">
              <circle cx="30" cy="14" r="11" />
              <circle cx="45" cy="25" r="11" />
              <circle cx="39" cy="43" r="11" />
              <circle cx="21" cy="43" r="11" />
              <circle cx="15" cy="25" r="11" />
            </svg>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-extrabold inline-flex items-center gap-1">
                <GymNavIcon className="h-3.5 w-3.5 text-white" /> Gym
              </span>
              <span className="text-xs font-bold text-white/80">6 ejerc.</span>
            </div>
            <div>
              <p className="text-lg font-black leading-tight">Rutina 2</p>
              <p className="text-xs font-semibold text-[#D9FB5F] mt-0.5">Empezar sesión →</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onGoRunning}
            className="relative overflow-hidden rounded-[26px] bg-[#FE8616] p-4 text-left text-white flex flex-col justify-between min-h-[118px] active:scale-[0.97] transition"
          >
            <span className="rounded-full bg-[#161618]/20 px-2.5 py-0.5 text-xs font-extrabold w-fit inline-flex items-center gap-1">
              <RunningNavIcon className="h-3.5 w-3.5 text-white" /> Running
            </span>
            <div>
              <p className="text-2xl font-black leading-none">
                {totalKmAll} <span className="text-xs font-bold">km</span>
              </p>
              <p className="text-xs font-semibold text-white/90 mt-1">
                {kmWeek} km sem. · {racesCount} carreras
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onGoWeight}
            className="relative overflow-hidden rounded-[26px] bg-[#FF66A9] p-4 text-left text-white flex flex-col justify-between min-h-[118px] active:scale-[0.97] transition"
          >
            <span className="rounded-full bg-[#161618]/20 px-2.5 py-0.5 text-xs font-extrabold w-fit inline-flex items-center gap-1">
              <WeightNavIcon className="h-3.5 w-3.5 text-white" /> Peso
            </span>
            <div>
              <p className="text-2xl font-black leading-none">
                {latestWeight ? `${latestWeight.weightKg.toFixed(1)} kg` : 'Añadir'}
              </p>
              <p className="text-xs font-semibold text-white/90 mt-1">
                {latestWeight ? 'Ver evolución →' : 'Tu primer registro →'}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Ready to level up banner */}
      {readyToLevelUp.length > 0 && (
        <div className="rounded-[24px] bg-[#161618] text-white p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D9FB5F] text-[#161618] font-extrabold px-2.5 py-0.5">
              <SparkIcon size={12} color="#161618" /> Sube de peso
            </span>
            <span>
              {readyToLevelUp.map((x, i) => (
                <React.Fragment key={x.ex.name}>
                  {i > 0 ? ' · ' : ''}
                  <strong>{x.ex.name}</strong> ({x.rec.badge})
                </React.Fragment>
              ))}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoGym}
            className="text-xs font-extrabold text-[#D9FB5F] underline"
          >
            Ir a Gym
          </button>
        </div>
      )}

      {/* Monthly Numbered Calendar */}
      <section className="bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold">Calendario de entrenos</h2>
            <p className="text-xs text-[#6B6A6E]">
              {monthCal.monthGymCount} gym · {monthCal.monthRunCount} running ({monthCal.monthKm}{' '}
              km)
              {monthCal.monthPeriodDays > 0 ? ` · ${monthCal.monthPeriodDays} d regla` : ''} este mes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeCalMonth(-1)}
              className="h-8 w-8 rounded-full bg-[#FAF7F2] border border-[#161618]/10 flex items-center justify-center text-sm font-black active:scale-95"
              aria-label="Mes anterior"
            >
              ‹
            </button>
            <span className="rounded-full bg-[#161618] text-white px-3.5 py-1 text-xs font-extrabold min-w-[126px] text-center">
              {formatMonthLabel(calMonth)}
            </span>
            <button
              type="button"
              onClick={() => changeCalMonth(1)}
              className="h-8 w-8 rounded-full bg-[#FAF7F2] border border-[#161618]/10 flex items-center justify-center text-sm font-black active:scale-95"
              aria-label="Mes siguiente"
            >
              ›
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-extrabold text-[#6B6A6E]">
          <span>L</span>
          <span>M</span>
          <span>X</span>
          <span>J</span>
          <span>V</span>
          <span>S</span>
          <span>D</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {monthCal.cells.map((c, i) => {
            if (!c) return <div key={`empty-${i}`} />;
            const hasG = c.workouts.length > 0;
            const hasR = c.runs.length > 0;
            let bg = 'transparent';
            let fg = c.isFuture ? '#C5C3BC' : '#161618';
            if (c.hasRace) {
              bg = '#FF66A9';
              fg = '#FFFFFF';
            } else if (hasG && hasR) {
              bg = '#7B46F8';
              fg = '#FFFFFF';
            } else if (hasG) {
              bg = '#D9FB5F';
              fg = '#161618';
            } else if (hasR) {
              bg = '#FE8616';
              fg = '#FFFFFF';
            } else if (c.isPeriod) {
              bg = '#FFE4EC';
              fg = '#BE123C';
            } else if (c.weightKg) {
              bg = '#F2EFE8';
              fg = '#161618';
            }
            const isSel = selectedDayIso === c.iso;

            return (
              <button
                key={c.iso}
                type="button"
                onClick={() => setSelectedDayIso(c.iso)}
                className="flex flex-col items-center justify-center py-1 active:scale-95 transition"
              >
                <span
                  className={`relative h-9 w-9 rounded-full flex items-center justify-center text-xs font-extrabold ${
                    isSel ? 'ring-2 ring-[#161618] ring-offset-2 ring-offset-white' : ''
                  }`}
                  style={{ background: bg, color: fg }}
                >
                  {c.day}
                  {c.isPeriod && (
                    <span
                      title={`Con regla · Día ${c.periodDay}`}
                      className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#E11D48] ring-2 ring-white"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#161618]/6 text-xs font-semibold text-[#6B6A6E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#D9FB5F]" /> Gym
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#FE8616]" /> Running
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#7B46F8]" /> Ambos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#FF66A9]" /> Carrera oficial
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#FFE4EC] border-2 border-[#E11D48]" /> Regla
          </span>
        </div>

        {selectedCell && (
          <div className="rounded-2xl bg-[#FAF7F2] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-black text-[#161618]">
                  {formatShortDate(selectedCell.iso)}
                  {selectedCell.isToday ? ' · Hoy' : ''}
                </span>
                {selectedCell.isPeriod && (
                  <span className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-2.5 py-0.5 text-xs font-extrabold inline-flex items-center gap-1">
                    <DropletBadgeIcon size={11} color="#E11D48" /> Con regla · Día{' '}
                    {selectedCell.periodDay}
                  </span>
                )}
              </div>
              {selectedCell.weightKg !== undefined && (
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold">
                  {selectedCell.weightKg} kg
                </span>
              )}
            </div>
            {selectedCell.workouts.length === 0 && selectedCell.runs.length === 0 ? (
              <p className="text-xs text-[#6B6A6E]">Día de descanso</p>
            ) : (
              <div className="space-y-1.5">
                {selectedCell.workouts.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl bg-white px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-extrabold inline-flex items-center gap-1.5">
                      <GymNavIcon className="h-3.5 w-3.5 text-[#161618]" /> {w.title}
                    </span>
                    <span className="text-[#6B6A6E] font-semibold">
                      {w.totalSets ? `${w.totalSets} series · ` : ''}
                      {w.durationMin || 50} min
                    </span>
                  </div>
                ))}
                {selectedCell.runs.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl bg-white px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-extrabold inline-flex items-center gap-1.5">
                      {r.isRace ? (
                        <TrophyIcon size={14} color="#FF66A9" />
                      ) : (
                        <RunningNavIcon className="h-3.5 w-3.5 text-[#FE8616]" />
                      )}{' '}
                      {r.title}
                    </span>
                    <span className="font-mono font-bold text-[#7B46F8]">
                      {r.distanceKm} km · {formatPace(r.paceSecPerKm)}/km
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Summary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bento-card p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-extrabold">Evolución Running {currentYear}</h2>
              <p className="text-xs text-[#6B6A6E]">Km mensuales (naranja / rosa) y ritmo (morado)</p>
            </div>
            <button
              type="button"
              onClick={onGoRunning}
              className="rounded-full bg-[#161618] text-white px-3 py-1 text-xs font-bold"
            >
              Filtrar →
            </button>
          </div>
          {runYearData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-[#6B6A6E]">
              Sube tu primera captura de Mi Fitness para ver tu evolución.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={runYearData} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" stroke="rgba(22,22,24,0.08)" />
                  <XAxis dataKey="label" stroke="#6B6A6E" fontSize={11} tickLine={false} />
                  <YAxis yAxisId="km" stroke="#6B6A6E" fontSize={11} tickLine={false} />
                  <YAxis
                    yAxisId="pace"
                    orientation="right"
                    reversed
                    stroke="#7B46F8"
                    fontSize={11}
                    tickLine={false}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => formatPace(v * 60)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid rgba(22,22,24,0.1)',
                      borderRadius: '16px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number, name: string) =>
                      name === 'km'
                        ? [`${value} km`, 'Distancia']
                        : [`${formatPace(value * 60)} /km`, 'Ritmo medio']
                    }
                  />
                  <Bar yAxisId="km" dataKey="km" radius={[8, 8, 0, 0]} maxBarSize={32}>
                    {runYearData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.hasRace ? '#FF66A9' : '#FE8616'} />
                    ))}
                  </Bar>
                  <Line
                    yAxisId="pace"
                    type="monotone"
                    dataKey="paceMin"
                    stroke="#7B46F8"
                    strokeWidth={3}
                    connectNulls
                    dot={{ r: 4.5, fill: '#7B46F8', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bento-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-extrabold">Volumen por grupo muscular</h2>
              <p className="text-xs text-[#6B6A6E]">
                {muscleMetric === 'sets' ? 'Series efectivas' : 'Tonelaje estimado (kg)'}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMusclePeriod(musclePeriod === 'thisWeek' ? 'last4Weeks' : 'thisWeek')
                }
                className="rounded-full bg-[#FAF7F2] border border-[#161618]/10 px-2.5 py-1 text-xs font-bold"
              >
                {musclePeriod === 'thisWeek' ? 'Esta semana' : 'Media 4 sem.'}
              </button>
              <button
                type="button"
                onClick={() => setMuscleMetric(muscleMetric === 'sets' ? 'volumeKg' : 'sets')}
                className="rounded-full bg-[#161618] text-[#D9FB5F] px-2.5 py-1 text-xs font-bold"
              >
                {muscleMetric === 'sets' ? 'Series' : 'Kg'}
              </button>
            </div>
          </div>
          <div className="space-y-2.5">
            {muscleVolume.map((m) => {
              const val =
                muscleMetric === 'sets'
                  ? musclePeriod === 'thisWeek'
                    ? m.sets
                    : m.weeklyAvgSets
                  : m.volumeKg;
              return (
                <div key={m.muscleGroup} className="flex items-center gap-2.5 text-xs">
                  <span className="w-16 shrink-0 font-bold text-[#4A494E]">{m.muscleGroup}</span>
                  <div className="flex-1 h-4 rounded-full bg-[#F2EFE8] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(val > 0 ? 7 : 0, (val / maxMus) * 100)}%`,
                        background: MUSCLE_COLORS[m.muscleGroup],
                      }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono font-bold">
                    {val}
                    {muscleMetric === 'sets' ? ' ser.' : ' kg'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
