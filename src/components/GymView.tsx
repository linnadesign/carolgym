import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Trash2 } from 'lucide-react';
import { ALL_EXERCISES, findExerciseDef, ROUTINES } from '../data/routines';
import type { PeriodEntry, RoutineId, Workout, WorkoutExercise } from '../types';
import {
  buildGymEvolution,
  calcEstimated1RM,
  computeWorkoutSummary,
  formatMonthLabel,
  formatShortDate,
  getExerciseRecommendation,
  getPeriodDayInfo,
  todayIso,
} from '../utils/metrics';
import { DropletBadgeIcon, SparkIcon, TimerIcon } from './Icons';

interface GymViewProps {
  workouts: Workout[];
  periods: PeriodEntry[];
  onSaveWorkout: (
    data: Omit<Workout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    editingId?: string
  ) => Promise<void>;
  onDeleteWorkout: (id: string) => Promise<void>;
  startRoutineSignal: RoutineId | null;
  onConsumedStartSignal: () => void;
}

export const GymView: React.FC<GymViewProps> = ({
  workouts,
  periods,
  onSaveWorkout,
  onDeleteWorkout,
  startRoutineSignal,
  onConsumedStartSignal,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [activeRoutineId, setActiveRoutineId] = useState<RoutineId>('rutina1');
  const [title, setTitle] = useState('Rutina 1');
  const [date, setDate] = useState(todayIso());
  const [durationMin, setDurationMin] = useState('55');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [saving, setSaving] = useState(false);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Month/Year chart filters
  const [chartEx, setChartEx] = useState('Prensa inclinada');
  const [chartMode, setChartMode] = useState<'month' | 'year'>('month');
  const [chartMonth, setChartMonth] = useState(todayIso().slice(0, 7));
  const [chartYear, setChartYear] = useState(todayIso().slice(0, 4));

  const today = todayIso();
  const todayPeriodInfo = useMemo(() => getPeriodDayInfo(today, periods, today), [periods, today]);
  const editorPeriodInfo = useMemo(() => getPeriodDayInfo(date, periods, today), [date, periods, today]);

  const startRoutine = (routineId: RoutineId) => {
    const rt = ROUTINES[routineId];
    setEditingId(undefined);
    setActiveRoutineId(routineId);
    setTitle(rt.name);
    setDate(todayIso());
    setDurationMin('55');
    setExercises(
      rt.exercises.map((ex) => {
        const rec = getExerciseRecommendation(workouts, ex);
        return {
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          sets: Array.from({ length: ex.targetSets }, () => ({
            weightKg: rec.suggestedWeight,
            reps: rec.suggestedReps,
            done: false,
          })),
        };
      })
    );
    setRestRemaining(null);
    setEditorOpen(true);
  };

  useEffect(() => {
    if (startRoutineSignal) {
      startRoutine(startRoutineSignal);
      onConsumedStartSignal();
    }
  }, [startRoutineSignal]);

  useEffect(() => {
    if (restRemaining === null || restRemaining <= 0) return;
    const t = window.setInterval(() => {
      setRestRemaining((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [restRemaining]);

  const availableMonths = useMemo(() => {
    const ms = Array.from(new Set(workouts.map((w) => w.date.slice(0, 7)))).sort((a, b) =>
      b.localeCompare(a)
    );
    return ms.length ? ms : [todayIso().slice(0, 7)];
  }, [workouts]);

  const availableYears = useMemo(() => {
    const ys = Array.from(new Set(workouts.map((w) => w.date.slice(0, 4)))).sort((a, b) =>
      b.localeCompare(a)
    );
    return ys.length ? ys : [todayIso().slice(0, 4)];
  }, [workouts]);

  const activeMonth = availableMonths.includes(chartMonth) ? chartMonth : availableMonths[0];
  const activeYear = availableYears.includes(chartYear) ? chartYear : availableYears[0];
  const chartDef = findExerciseDef(chartEx);
  const chartRec = useMemo(() => getExerciseRecommendation(workouts, chartDef), [workouts, chartDef]);
  const chartPoints = useMemo(
    () => buildGymEvolution(workouts, chartEx, chartMode, activeMonth, activeYear),
    [workouts, chartEx, chartMode, activeMonth, activeYear]
  );

  const updateSet = (
    exIdx: number,
    setIdx: number,
    patch: Partial<WorkoutExercise['sets'][number]>
  ) => {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, j) => (j !== setIdx ? s : { ...s, ...patch })),
            }
      )
    );
  };

  const addSet = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx || ex.sets.length >= 10) return ex;
        const last = ex.sets[ex.sets.length - 1] || { weightKg: 0, reps: 8 };
        return {
          ...ex,
          sets: [...ex.sets, { weightKg: last.weightKg, reps: last.reps, done: false }],
        };
      })
    );
  };

  const draftSummary = useMemo(() => computeWorkoutSummary(exercises), [exercises]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanExercises = exercises
      .map((ex) => ({
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        sets: ex.sets
          .filter((s) => Number(s.reps) > 0)
          .map((s) => ({
            weightKg: Math.max(0, Number(s.weightKg) || 0),
            reps: Math.max(1, Math.round(Number(s.reps) || 1)),
          })),
      }))
      .filter((ex) => ex.sets.length > 0);

    if (cleanExercises.length === 0) return;

    const summary = computeWorkoutSummary(cleanExercises);
    setSaving(true);
    try {
      await onSaveWorkout(
        {
          routineId: activeRoutineId,
          title: title.trim().slice(0, 100) || ROUTINES[activeRoutineId].name,
          date,
          durationMin: Math.max(1, Math.min(600, Math.round(Number(durationMin) || 55))),
          exercises: cleanExercises,
          ...summary,
        },
        editingId
      );
      setEditorOpen(false);
      setRestRemaining(null);
    } finally {
      setSaving(false);
    }
  };

  const history = useMemo(
    () => [...workouts].sort((a, b) => b.date.localeCompare(a.date)),
    [workouts]
  );

  // Fullscreen Routine Session Editor
  if (editorOpen) {
    return (
      <form onSubmit={handleSubmit} className="space-y-4 pb-8">
        <div className="bento-card p-3.5 flex items-center justify-between gap-2 sticky top-16 z-20">
          <button
            type="button"
            onClick={() => {
              setEditorOpen(false);
              setRestRemaining(null);
            }}
            className="rounded-full bg-[#FAF7F2] px-3.5 py-2 text-xs font-extrabold"
          >
            Cancelar
          </button>
          <div className="text-center">
            <p className="text-sm font-black inline-flex items-center gap-1.5">
              {title}
              {editorPeriodInfo.isPeriod && (
                <span className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-2 py-0.5 text-[11px] font-extrabold inline-flex items-center gap-0.5">
                  <DropletBadgeIcon size={10} color="#E11D48" /> D{editorPeriodInfo.dayNumber}
                </span>
              )}
            </p>
            <p className="text-xs font-bold text-[#7B46F8]">
              {draftSummary.totalSets} series · {draftSummary.totalVolumeKg.toLocaleString()} kg
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#161618] text-[#D9FB5F] px-4 py-2 text-xs font-extrabold disabled:opacity-50 active:scale-95 transition"
          >
            {saving ? '...' : 'Guardar'}
          </button>
        </div>

        {/* Rest timer */}
        <div className="rounded-[24px] bg-[#161618] text-white p-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs inline-flex items-center gap-1.5">
            <TimerIcon size={15} color="#D9FB5F" />
            <span className="text-white/70">Descanso:</span>
            <span className="font-mono font-extrabold text-sm text-[#D9FB5F]">
              {restRemaining === null
                ? 'Listo'
                : restRemaining === 0
                  ? '¡Siguiente serie!'
                  : `${Math.floor(restRemaining / 60)}:${String(restRemaining % 60).padStart(2, '0')}`}
            </span>
          </div>
          <div className="flex gap-1.5">
            {[60, 90, 120, 180].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setRestRemaining(sec)}
                className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-xs font-bold"
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="bento-card p-4 grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Fecha</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full rounded-2xl bg-[#FAF7F2] border border-[#161618]/10 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Duración (min)</label>
            <input
              type="number"
              min={1}
              max={600}
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              className="w-full rounded-2xl bg-[#FAF7F2] border border-[#161618]/10 px-3 py-2 text-sm font-bold"
            />
          </div>
        </div>

        {exercises.map((ex, exIdx) => {
          const def = ROUTINES[activeRoutineId].exercises[exIdx] || findExerciseDef(ex.name);
          const rec = getExerciseRecommendation(workouts, def);
          return (
            <div key={ex.name} className="bento-card p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black">
                    {exIdx + 1}. {ex.name}
                  </h3>
                  <p className="text-xs text-[#6B6A6E] mt-0.5">
                    Objetivo: {def.targetSets}×{def.repMin}–{def.repMax}
                    {def.isTimed ? ' seg' : ' reps'}
                    {def.unitHint ? ` (${def.unitHint})` : ''}
                  </p>
                </div>
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold whitespace-nowrap"
                  style={{ background: rec.bg, color: rec.fg }}
                >
                  {rec.badge}
                </span>
              </div>

              <p className="rounded-2xl bg-[#FAF7F2] px-3 py-2 text-xs text-[#4A494E]">
                {rec.reason}
              </p>

              <div className="space-y-1.5">
                <div
                  className={`grid ${
                    def.isTimed
                      ? 'grid-cols-[32px_1fr_38px]'
                      : 'grid-cols-[32px_1fr_1fr_54px_38px]'
                  } gap-1.5 text-xs font-bold text-[#6B6A6E] px-1`}
                >
                  <span>#</span>
                  {def.isTimed ? (
                    <span>Segundos</span>
                  ) : (
                    <>
                      <span>{def.unit === 'kg/lado' ? 'Kg/lado' : 'Peso (kg)'}</span>
                      <span>Reps</span>
                      <span className="text-right">1RM</span>
                    </>
                  )}
                  <span className="text-center">OK</span>
                </div>

                {ex.sets.map((s, sIdx) => (
                  <div
                    key={sIdx}
                    className={`grid ${
                      def.isTimed
                        ? 'grid-cols-[32px_1fr_38px]'
                        : 'grid-cols-[32px_1fr_1fr_54px_38px]'
                    } items-center gap-1.5 rounded-2xl p-1.5 ${
                      s.done ? 'bg-[#D9FB5F]/45' : 'bg-[#FAF7F2]'
                    }`}
                  >
                    <span className="text-center text-xs font-black">{sIdx + 1}</span>
                    {!def.isTimed && (
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="500"
                        value={s.weightKg}
                        onChange={(e) =>
                          updateSet(exIdx, sIdx, {
                            weightKg: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-xl bg-white border border-[#161618]/12 px-2 py-1.5 text-center text-sm font-extrabold"
                      />
                    )}
                    <input
                      type="number"
                      min="0"
                      max="300"
                      value={s.reps}
                      onChange={(e) =>
                        updateSet(exIdx, sIdx, {
                          reps: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full rounded-xl bg-white border border-[#161618]/12 px-2 py-1.5 text-center text-sm font-extrabold"
                    />
                    {!def.isTimed && (
                      <span className="text-right text-xs font-mono font-bold text-[#7B46F8]">
                        {calcEstimated1RM(s.weightKg, s.reps) || '—'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const nextDone = !s.done;
                        updateSet(exIdx, sIdx, { done: nextDone });
                        if (nextDone) setRestRemaining(90);
                      }}
                      className={`h-9 w-9 rounded-xl text-xs font-black transition ${
                        s.done
                          ? 'bg-[#161618] text-[#D9FB5F]'
                          : 'bg-white border border-[#161618]/12 text-[#6B6A6E]'
                      }`}
                    >
                      ✓
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => addSet(exIdx)}
                className="w-full rounded-full border border-dashed border-[#161618]/20 py-2 text-xs font-bold text-[#6B6A6E] hover:text-[#161618]"
              >
                + Añadir serie
              </button>
            </div>
          );
        })}
      </form>
    );
  }

  return (
    <div className="space-y-5">
      {todayPeriodInfo.isPeriod && (
        <div className="rounded-[22px] bg-[#FFE4EC] border border-[#E11D48]/20 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-[#9F1239]">
          <DropletBadgeIcon size={15} color="#E11D48" />
          <span>
            Hoy estás con la regla (Día {todayPeriodInfo.dayNumber}). Tu sesión de hoy se marcará
            automáticamente; escucha tu cuerpo si hoy toca mantener carga.
          </span>
        </div>
      )}

      {/* ONLY YOUR 2 ROUTINES */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[ROUTINES.rutina1, ROUTINES.rutina2].map((rt) => {
          const readyUp = rt.exercises.filter(
            (e) => getExerciseRecommendation(workouts, e).status === 'up'
          );
          return (
            <div key={rt.id} className="bento-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#161618]/6">
                  <div className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: rt.accent }} />
                    <h2 className="text-lg font-black">{rt.name}</h2>
                  </div>
                  {readyUp.length > 0 ? (
                    <span className="rounded-full bg-[#D9FB5F] text-[#161618] px-3 py-1 text-xs font-extrabold inline-flex items-center gap-1">
                      <SparkIcon size={11} color="#161618" /> {readyUp.length} sube de peso
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#F2EFE8] text-[#55545A] px-3 py-1 text-xs font-bold">
                      6 ejercicios
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  {rt.exercises.map((ex, idx) => {
                    const rec = getExerciseRecommendation(workouts, ex);
                    return (
                      <div
                        key={ex.name}
                        className="rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">
                            {idx + 1}. {ex.name}
                          </p>
                          <p className="text-xs text-[#6B6A6E] mt-0.5">
                            {ex.targetSets}×{ex.repMin}–{ex.repMax}
                            {ex.isTimed ? 's' : ' reps'}
                            {ex.unitHint ? ` · ${ex.unitHint}` : ''} · {rec.lastSummary}
                          </p>
                        </div>
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold whitespace-nowrap"
                          style={{ background: rec.bg, color: rec.fg }}
                        >
                          {rec.badge}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => startRoutine(rt.id)}
                className="w-full rounded-full py-3.5 text-sm font-extrabold shadow-sm active:scale-[0.98] transition"
                style={{ background: rt.accent, color: rt.textOnAccent }}
              >
                ▶ Empezar {rt.name}
              </button>
            </div>
          );
        })}
      </div>

      {/* Evolución de cargas por mes y por año */}
      <section className="bento-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold">Evolución de cargas por ejercicio</h2>
            <p className="text-xs text-[#6B6A6E]">
              1RM estimado (morado) y peso levantado (rosa)
            </p>
          </div>
          <div className="inline-flex rounded-full bg-[#F2EFE8] p-1">
            <button
              type="button"
              onClick={() => setChartMode('month')}
              className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${
                chartMode === 'month' ? 'bg-[#161618] text-[#D9FB5F]' : 'text-[#6B6A6E]'
              }`}
            >
              Por mes
            </button>
            <button
              type="button"
              onClick={() => setChartMode('year')}
              className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${
                chartMode === 'year' ? 'bg-[#161618] text-[#D9FB5F]' : 'text-[#6B6A6E]'
              }`}
            >
              Por año
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={chartEx}
            onChange={(e) => setChartEx(e.target.value)}
            className="flex-1 min-w-[180px] rounded-full bg-[#FAF7F2] border border-[#161618]/12 px-3.5 py-2 text-xs font-extrabold"
          >
            {ALL_EXERCISES.map((e) => (
              <option key={e.name} value={e.name}>
                {e.name} ({e.unit})
              </option>
            ))}
          </select>

          {chartMode === 'month' ? (
            <select
              value={activeMonth}
              onChange={(e) => setChartMonth(e.target.value)}
              className="rounded-full bg-[#FAF7F2] border border-[#161618]/12 px-3.5 py-2 text-xs font-bold"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={activeYear}
              onChange={(e) => setChartYear(e.target.value)}
              className="rounded-full bg-[#FAF7F2] border border-[#161618]/12 px-3.5 py-2 text-xs font-bold"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Año {y}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold whitespace-nowrap"
            style={{ background: chartRec.bg, color: chartRec.fg }}
          >
            {chartRec.badge}
          </span>
          <span className="text-xs text-[#6B6A6E]">{chartRec.reason}</span>
        </div>

        {chartPoints.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#6B6A6E] text-center px-4">
            Aún no hay registros de este ejercicio en este periodo. Cuando guardes una sesión
            aparecerá tu curva aquí.
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartPoints} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(22,22,24,0.08)" />
                <XAxis dataKey="label" stroke="#6B6A6E" fontSize={11} tickLine={false} />
                <YAxis stroke="#6B6A6E" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid rgba(22,22,24,0.1)',
                    borderRadius: '16px',
                    fontSize: '12px',
                  }}
                  formatter={(value: number, name: string) => [
                    `${value} ${chartDef.unit}`,
                    name === 'best1RM' ? '1RM estimado' : 'Carga levantada',
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="best1RM"
                  stroke="#7B46F8"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#7B46F8', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                {!chartDef.isTimed && (
                  <Line
                    type="monotone"
                    dataKey="maxLoad"
                    stroke="#FF66A9"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={{ r: 4.5, fill: '#FF66A9', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* History */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6B6A6E] px-1">
          Historial de Gym ({history.length})
        </h3>
        {history.map((w) => {
          const open = expandedId === w.id;
          const hasDetails = w.exercises && w.exercises.length > 0;
          const pInfo = getPeriodDayInfo(w.date, periods, today);
          return (
            <div
              key={w.id}
              className={`bento-card overflow-hidden ${pInfo.isPeriod ? 'ring-1 ring-[#E11D48]/35' : ''}`}
            >
              <div className="p-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => hasDetails && setExpandedId(open ? null : w.id)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-extrabold truncate">{w.title}</span>
                    <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-xs font-bold text-[#6B6A6E] shrink-0">
                      {formatShortDate(w.date)}
                    </span>
                    {pInfo.isPeriod && (
                      <span className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-2.5 py-0.5 text-xs font-extrabold inline-flex items-center gap-1 shrink-0">
                        <DropletBadgeIcon size={11} color="#E11D48" /> Regla · D{pInfo.dayNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6B6A6E] mt-1">
                    {hasDetails
                      ? `${w.totalSets} series · ${w.totalVolumeKg.toLocaleString()} kg · `
                      : 'Historial previo · '}
                    {w.durationMin || 50} min
                  </p>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  {hasDetails && (
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : w.id)}
                      className="h-8 w-8 rounded-full bg-[#FAF7F2] text-xs font-bold text-[#6B6A6E]"
                    >
                      {open ? '▲' : '▼'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteWorkout(w.id)}
                    className="h-8 w-8 rounded-full bg-[#FAF7F2] hover:bg-red-50 text-[#6B6A6E] hover:text-red-500 flex items-center justify-center"
                    aria-label="Eliminar entreno"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {open && hasDetails && (
                <div className="px-4 pb-4 pt-2 border-t border-[#161618]/6 space-y-2">
                  {w.exercises.map((ex, i) => {
                    const def = findExerciseDef(ex.name);
                    const best = Math.max(
                      0,
                      ...ex.sets.map((s) => calcEstimated1RM(s.weightKg, s.reps))
                    );
                    return (
                      <div key={`${ex.name}-${i}`} className="rounded-2xl bg-[#FAF7F2] p-3 text-xs">
                        <div className="flex justify-between mb-1.5">
                          <span className="font-extrabold">{ex.name}</span>
                          {!def.isTimed && best > 0 && (
                            <span className="font-mono font-bold text-[#7B46F8]">
                              1RM est. {best} {def.unit}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {ex.sets.map((s, si) => (
                            <span
                              key={si}
                              className="rounded-full bg-white border border-[#161618]/10 px-2.5 py-0.5 font-mono font-bold"
                            >
                              {def.isTimed ? `${s.reps}s` : `${s.weightKg} ${def.unit} × ${s.reps}`}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
};
