import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Dumbbell,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { EXERCISE_CATALOG, MUSCLE_COLORS, WORKOUT_TEMPLATES } from '../data/exercises';
import {
  MUSCLE_GROUPS,
  type CustomExercise,
  type MuscleGroup,
  type Workout,
  type WorkoutExercise,
} from '../types';
import {
  calcEstimated1RM,
  computeWorkoutSummary,
  formatShortDate,
  todayIso,
} from '../utils/metrics';

interface GymViewProps {
  workouts: Workout[];
  customExercises: CustomExercise[];
  onSaveWorkout: (
    data: Omit<Workout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    editingId?: string
  ) => Promise<void>;
  onDeleteWorkout: (id: string) => Promise<void>;
  onAddCustomExercise: (name: string, muscleGroup: MuscleGroup) => Promise<void>;
  openNewOnMount?: boolean;
  onConsumedOpenNew?: () => void;
}

export const GymView: React.FC<GymViewProps> = ({
  workouts,
  customExercises,
  onSaveWorkout,
  onDeleteWorkout,
  onAddCustomExercise,
  openNewOnMount,
  onConsumedOpenNew,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso());
  const [durationMin, setDurationMin] = useState('55');
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [saving, setSaving] = useState(false);

  // Exercise picker modal inside editor
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerGroup, setPickerGroup] = useState<MuscleGroup | 'Todos'>('Todos');
  const [newExName, setNewExName] = useState('');
  const [newExGroup, setNewExGroup] = useState<MuscleGroup>('Piernas');

  // Rest timer inside editor
  const [restRemaining, setRestRemaining] = useState<number | null>(null);

  // History expand state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterGroup, setFilterGroup] = useState<MuscleGroup | 'Todos'>('Todos');

  useEffect(() => {
    if (openNewOnMount) {
      startBlankWorkout();
      onConsumedOpenNew?.();
    }
  }, [openNewOnMount, onConsumedOpenNew]);

  useEffect(() => {
    if (restRemaining === null || restRemaining <= 0) return;
    const t = window.setInterval(() => {
      setRestRemaining((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [restRemaining]);

  const allCatalog = useMemo(() => {
    const merged = [
      ...customExercises.map((c) => ({ name: c.name, muscleGroup: c.muscleGroup, custom: true })),
      ...EXERCISE_CATALOG.map((e) => ({ ...e, custom: false })),
    ];
    const seen = new Set<string>();
    return merged.filter((item) => {
      const key = item.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [customExercises]);

  const filteredCatalog = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return allCatalog.filter((item) => {
      if (pickerGroup !== 'Todos' && item.muscleGroup !== pickerGroup) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allCatalog, pickerGroup, pickerQuery]);

  const startBlankWorkout = () => {
    setEditingId(undefined);
    setTitle('Entreno de fuerza');
    setDate(todayIso());
    setDurationMin('55');
    setNotes('');
    setExercises([]);
    setRestRemaining(null);
    setEditorOpen(true);
  };

  const startFromTemplate = (tpl: (typeof WORKOUT_TEMPLATES)[number]) => {
    setEditingId(undefined);
    setTitle(tpl.name);
    setDate(todayIso());
    setDurationMin('55');
    setNotes('');
    setExercises(
      tpl.exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => ({ ...s, done: false })),
      }))
    );
    setRestRemaining(null);
    setEditorOpen(true);
  };

  const duplicateWorkout = (w: Workout) => {
    setEditingId(undefined);
    setTitle(w.title);
    setDate(todayIso());
    setDurationMin(String(w.durationMin || 55));
    setNotes('');
    setExercises(
      w.exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => ({ ...s, done: false })),
      }))
    );
    setRestRemaining(null);
    setEditorOpen(true);
  };

  const editWorkout = (w: Workout) => {
    setEditingId(w.id);
    setTitle(w.title);
    setDate(w.date);
    setDurationMin(String(w.durationMin || 55));
    setNotes(w.notes || '');
    setExercises(
      w.exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => ({ ...s })),
      }))
    );
    setRestRemaining(null);
    setEditorOpen(true);
  };

  const addExerciseToDraft = (name: string, muscleGroup: MuscleGroup) => {
    // Pre-fill last used set weight/reps if user logged this exercise before
    let defaultWeight = 20;
    let defaultReps = 10;
    for (const w of workouts) {
      const prev = w.exercises.find((e) => e.name.toLowerCase() === name.toLowerCase());
      if (prev && prev.sets.length > 0) {
        defaultWeight = prev.sets[0].weightKg;
        defaultReps = prev.sets[0].reps;
        break;
      }
    }
    setExercises((prev) => [
      ...prev,
      {
        name,
        muscleGroup,
        sets: [
          { weightKg: defaultWeight, reps: defaultReps, done: false },
          { weightKg: defaultWeight, reps: defaultReps, done: false },
          { weightKg: defaultWeight, reps: defaultReps, done: false },
        ],
      },
    ]);
    setPickerOpen(false);
    setPickerQuery('');
  };

  const handleCreateCustomExercise = async () => {
    const clean = newExName.trim();
    if (!clean) return;
    addExerciseToDraft(clean, newExGroup);
    setNewExName('');
    try {
      await onAddCustomExercise(clean, newExGroup);
    } catch {
      // Already added to current workout draft even if user cancels sign-in
    }
  };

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
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1] || { weightKg: 20, reps: 10 };
        return {
          ...ex,
          sets: [...ex.sets, { weightKg: last.weightKg, reps: last.reps, done: false }],
        };
      })
    );
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIdx ? ex : { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) }
      )
    );
  };

  const removeExercise = (exIdx: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== exIdx));
  };

  const draftSummary = useMemo(() => computeWorkoutSummary(exercises), [exercises]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || exercises.length === 0) return;

    const cleanExercises = exercises
      .map((ex) => ({
        name: ex.name.trim().slice(0, 80),
        muscleGroup: ex.muscleGroup,
        sets: ex.sets
          .filter((s) => Number(s.reps) > 0)
          .map((s) => ({
            weightKg: Math.max(0, Number(s.weightKg) || 0),
            reps: Math.max(1, Math.round(Number(s.reps) || 1)),
            ...(s.isWarmup ? { isWarmup: true } : {}),
          })),
      }))
      .filter((ex) => ex.sets.length > 0);

    if (cleanExercises.length === 0) return;

    const summary = computeWorkoutSummary(cleanExercises);
    setSaving(true);
    try {
      await onSaveWorkout(
        {
          title: title.trim().slice(0, 100),
          date,
          durationMin: Math.max(1, Math.min(600, Math.round(Number(durationMin) || 45))),
          ...(notes.trim() ? { notes: notes.trim().slice(0, 500) } : {}),
          exercises: cleanExercises,
          ...summary,
        },
        editingId
      );
      setEditorOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const visibleWorkouts = useMemo(() => {
    const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
    if (filterGroup === 'Todos') return sorted;
    return sorted.filter((w) => w.muscleGroups.includes(filterGroup));
  }, [workouts, filterGroup]);

  // Fullscreen Workout Editor
  if (editorOpen) {
    return (
      <form onSubmit={handleSubmit} className="space-y-4 pb-8">
        {/* Top bar */}
        <div className="sticky top-0 z-20 -mx-4 px-4 py-3 bg-[#090b10]/95 backdrop-blur border-b border-slate-800/80 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setEditorOpen(false)}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Cancelar"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="text-center">
            <p className="text-sm font-semibold text-white">
              {editingId ? 'Editar entreno' : 'Nuevo entreno'}
            </p>
            <p className="text-[11px] text-lime-400">
              {draftSummary.totalSets} series · {draftSummary.totalVolumeKg.toLocaleString()} kg
            </p>
          </div>
          <button
            type="submit"
            disabled={saving || exercises.length === 0}
            className="rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40 active:scale-[0.98]"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>

        {/* Rest timer bar */}
        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-lime-400" />
            <span className="text-xs font-medium text-slate-300">Descanso:</span>
            {restRemaining !== null ? (
              <span
                className={`font-mono text-sm font-bold ${
                  restRemaining === 0 ? 'text-lime-400 animate-pulse' : 'text-white'
                }`}
              >
                {restRemaining === 0
                  ? '¡Listo!'
                  : `${Math.floor(restRemaining / 60)}:${String(restRemaining % 60).padStart(2, '0')}`}
              </span>
            ) : (
              <span className="text-xs text-slate-500">Pulsa un tiempo</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {[60, 90, 120, 180].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setRestRemaining(sec)}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200"
              >
                {sec}s
              </button>
            ))}
            {restRemaining !== null && (
              <button
                type="button"
                onClick={() => setRestRemaining(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
                aria-label="Reiniciar temporizador"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Workout metadata */}
        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4 space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nombre del entreno</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              required
              placeholder="Ej. Pierna y Glúteo"
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-lime-400 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Fecha</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-lime-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Duración (min)</label>
              <input
                type="number"
                min={1}
                max={600}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-lime-400 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Notas (opcional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              placeholder="Sensaciones, energía, RPE..."
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-lime-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Exercises list */}
        <div className="space-y-3">
          {exercises.map((ex, exIdx) => (
            <div
              key={`${ex.name}-${exIdx}`}
              className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">{ex.name}</h3>
                  <span
                    className="inline-block mt-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: `${MUSCLE_COLORS[ex.muscleGroup]}22`,
                      color: MUSCLE_COLORS[ex.muscleGroup],
                    }}
                  >
                    {ex.muscleGroup}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeExercise(exIdx)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/15 hover:text-red-400"
                  aria-label="Eliminar ejercicio"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Sets table */}
              <div className="space-y-2">
                <div className="grid grid-cols-[36px_1fr_1fr_54px_34px_28px] gap-1.5 text-[11px] text-slate-500 px-1">
                  <span>#</span>
                  <span>Peso (kg)</span>
                  <span>Reps</span>
                  <span className="text-right">1RM</span>
                  <span className="text-center">OK</span>
                  <span />
                </div>

                {ex.sets.map((s, setIdx) => {
                  const est1rm = calcEstimated1RM(s.weightKg, s.reps);
                  return (
                    <div
                      key={setIdx}
                      className={`grid grid-cols-[36px_1fr_1fr_54px_34px_28px] items-center gap-1.5 rounded-xl p-1 ${
                        s.done ? 'bg-lime-400/10' : 'bg-slate-900/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => updateSet(exIdx, setIdx, { isWarmup: !s.isWarmup })}
                        title="Pulsa para marcar como calentamiento"
                        className={`h-8 w-8 rounded-lg text-xs font-bold ${
                          s.isWarmup
                            ? 'bg-amber-400/20 text-amber-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {s.isWarmup ? 'C' : setIdx + 1}
                      </button>

                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={600}
                        value={s.weightKg}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            weightKg: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-center text-sm font-semibold text-white focus:border-lime-400 focus:outline-none"
                      />

                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={s.reps}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            reps: Math.max(0, parseInt(e.target.value, 10) || 0),
                          })
                        }
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-center text-sm font-semibold text-white focus:border-lime-400 focus:outline-none"
                      />

                      <span className="text-right text-[11px] font-mono text-violet-300">
                        {est1rm > 0 ? `${est1rm}` : '—'}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          const nextDone = !s.done;
                          updateSet(exIdx, setIdx, { done: nextDone });
                          if (nextDone) setRestRemaining(90);
                        }}
                        className={`h-8 w-8 rounded-lg flex items-center justify-center transition ${
                          s.done
                            ? 'bg-lime-400 text-slate-950'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                        aria-label="Completar serie"
                      >
                        <Check className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => removeSet(exIdx, setIdx)}
                        className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-400"
                        aria-label="Borrar serie"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => addSet(exIdx)}
                className="w-full rounded-xl border border-dashed border-slate-700 py-2 text-xs font-semibold text-slate-300 hover:border-lime-400/60 hover:text-lime-300"
              >
                + Añadir serie
              </button>
            </div>
          ))}
        </div>

        {/* Add exercise button */}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full rounded-2xl bg-lime-400/15 border border-lime-400/40 py-3.5 text-sm font-bold text-lime-300 flex items-center justify-center gap-2 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4" />
          Añadir ejercicio
        </button>

        {/* Exercise picker sheet */}
        {pickerOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-[#11151f] border border-slate-700 flex flex-col overflow-hidden">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Seleccionar ejercicio</h3>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-4 space-y-3 border-b border-slate-800">
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Buscar ejercicio..."
                    className="w-full rounded-xl bg-slate-900 border border-slate-700 pl-9 pr-3 py-2 text-sm text-white focus:border-lime-400 focus:outline-none"
                  />
                </div>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {(['Todos', ...MUSCLE_GROUPS] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setPickerGroup(g)}
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                        pickerGroup === g
                          ? 'bg-lime-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                {filteredCatalog.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => addExerciseToDraft(item.name, item.muscleGroup)}
                    className="w-full rounded-xl bg-slate-900/70 hover:bg-slate-800 px-3.5 py-2.5 flex items-center justify-between text-left"
                  >
                    <span className="text-sm font-medium text-white">{item.name}</span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: `${MUSCLE_COLORS[item.muscleGroup]}22`,
                        color: MUSCLE_COLORS[item.muscleGroup],
                      }}
                    >
                      {item.muscleGroup}
                    </span>
                  </button>
                ))}
              </div>

              {/* Create custom exercise inline */}
              <div className="p-4 border-t border-slate-800 bg-slate-950/70 space-y-2">
                <p className="text-xs font-semibold text-slate-300">
                  ¿No está en la lista? Crea tu ejercicio:
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newExName}
                    onChange={(e) => setNewExName(e.target.value)}
                    maxLength={80}
                    placeholder="Nombre del ejercicio"
                    className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white focus:border-lime-400 focus:outline-none"
                  />
                  <select
                    value={newExGroup}
                    onChange={(e) => setNewExGroup(e.target.value as MuscleGroup)}
                    className="rounded-xl bg-slate-900 border border-slate-700 px-2 py-2 text-xs text-white"
                  >
                    {MUSCLE_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateCustomExercise}
                    className="rounded-xl bg-lime-400 px-3 py-2 text-xs font-bold text-slate-950"
                  >
                    Crear
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </form>
    );
  }

  return (
    <div className="space-y-5 pb-4">
      {/* Start workout hero */}
      <div className="rounded-2xl bg-gradient-to-br from-lime-400/15 via-[#11151f] to-[#11151f] border border-lime-400/30 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Nuevo entrenamiento</h2>
            <p className="text-xs text-slate-400">
              Registra ejercicios, series, kilos y calcula tu 1RM al instante
            </p>
          </div>
          <Dumbbell className="h-6 w-6 text-lime-400" />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={startBlankWorkout}
            className="flex-1 rounded-xl bg-lime-400 py-2.5 text-sm font-bold text-slate-950 flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Entreno libre
          </button>
          {workouts.length > 0 && (
            <button
              type="button"
              onClick={() => duplicateWorkout(workouts[0])}
              className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <Copy className="h-3.5 w-3.5" />
              Repetir último
            </button>
          )}
        </div>
      </div>

      {/* Quick templates */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Rutinas rápidas
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          {WORKOUT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => startFromTemplate(tpl)}
              className="rounded-2xl bg-[#11151f] border border-slate-800/90 hover:border-lime-400/40 p-3.5 text-left transition active:scale-[0.98]"
            >
              <p className="text-sm font-bold text-white">{tpl.name}</p>
              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{tpl.subtitle}</p>
              <p className="text-[11px] text-lime-400 font-medium mt-2">
                {tpl.exercises.length} ejercicios →
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Workout history */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Historial ({visibleWorkouts.length})
          </h3>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(['Todos', ...MUSCLE_GROUPS] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setFilterGroup(g)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                filterGroup === g
                  ? 'bg-lime-400 text-slate-950'
                  : 'bg-[#11151f] border border-slate-800 text-slate-300'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {visibleWorkouts.length === 0 ? (
          <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-6 text-center text-xs text-slate-500">
            Aún no hay entrenamientos guardados en esta categoría.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleWorkouts.map((w) => {
              const isOpen = expandedId === w.id;
              return (
                <div
                  key={w.id}
                  className="rounded-2xl bg-[#11151f] border border-slate-800/80 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : w.id)}
                    className="w-full p-4 text-left flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{w.title}</span>
                        <span className="text-xs text-slate-500">{formatShortDate(w.date)}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span>{w.totalSets} series</span>
                        <span>·</span>
                        <span>{w.totalVolumeKg.toLocaleString()} kg</span>
                        {w.durationMin && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {w.durationMin}m
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {w.muscleGroups.map((g) => (
                          <span
                            key={g}
                            className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                            style={{
                              backgroundColor: `${MUSCLE_COLORS[g]}22`,
                              color: MUSCLE_COLORS[g],
                            }}
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 border-t border-slate-800/80 space-y-3">
                      {w.notes && <p className="text-xs text-slate-400 italic">“{w.notes}”</p>}
                      <div className="space-y-2">
                        {w.exercises.map((ex, i) => {
                          const best1rm = Math.max(
                            0,
                            ...ex.sets
                              .filter((s) => !s.isWarmup)
                              .map((s) => calcEstimated1RM(s.weightKg, s.reps))
                          );
                          return (
                            <div
                              key={`${ex.name}-${i}`}
                              className="rounded-xl bg-slate-900/70 p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-semibold text-white">{ex.name}</span>
                                {best1rm > 0 && (
                                  <span className="text-[11px] text-violet-300 font-mono">
                                    1RM est. {best1rm} kg
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-300">
                                {ex.sets.map((s, si) => (
                                  <span
                                    key={si}
                                    className="rounded-md bg-slate-800 px-2 py-0.5 font-mono"
                                  >
                                    {s.isWarmup ? 'C: ' : ''}
                                    {s.weightKg}kg×{s.reps}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => duplicateWorkout(w)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200"
                        >
                          <Copy className="h-3.5 w-3.5" /> Repetir
                        </button>
                        <button
                          type="button"
                          onClick={() => editWorkout(w)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWorkout(w.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1.5 text-xs text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Borrar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
