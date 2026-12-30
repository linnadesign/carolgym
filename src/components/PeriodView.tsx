import React, { useMemo, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { PeriodEntry, Run, Workout } from '../types';
import {
  computeCycleAnalytics,
  diffDaysIso,
  formatPace,
  formatShortDate,
  todayIso,
} from '../utils/metrics';
import { DropletBadgeIcon, GymNavIcon, RunningNavIcon } from './Icons';

interface PeriodViewProps {
  periods: PeriodEntry[];
  workouts: Workout[];
  runs: Run[];
  onSavePeriod: (
    data: { startDate: string; endDate?: string; notes?: string },
    editingId?: string
  ) => Promise<void>;
  onDeletePeriod: (id: string) => Promise<void>;
}

const NOTE_CHIPS = ['Energía bien', 'Cansancio', 'Dolor leve', 'Dolor fuerte', 'Hinchazón'];

export const PeriodView: React.FC<PeriodViewProps> = ({
  periods,
  workouts,
  runs,
  onSavePeriod,
  onDeletePeriod,
}) => {
  const today = todayIso();
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const sorted = useMemo(
    () => [...periods].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [periods]
  );

  const analytics = useMemo(
    () => computeCycleAnalytics(periods, workouts, runs, today),
    [periods, workouts, runs, today]
  );

  const handleQuickStartToday = async () => {
    setSaving(true);
    try {
      await onSavePeriod({ startDate: today });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickEndToday = async (period: PeriodEntry) => {
    setSaving(true);
    try {
      await onSavePeriod(
        {
          startDate: period.startDate,
          endDate: today >= period.startDate ? today : period.startDate,
          ...(period.notes ? { notes: period.notes } : {}),
        },
        period.id
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p: PeriodEntry) => {
    setEditingId(p.id);
    setStartDate(p.startDate);
    setEndDate(p.endDate || '');
    setNotes(p.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setEditingId(undefined);
    setStartDate(today);
    setEndDate('');
    setNotes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate) return;
    if (endDate && endDate < startDate) return;
    setSaving(true);
    try {
      await onSavePeriod(
        {
          startDate,
          ...(endDate ? { endDate } : {}),
          ...(notes.trim() ? { notes: notes.trim().slice(0, 300) } : {}),
        },
        editingId
      );
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const toggleNoteChip = (chip: string) => {
    setNotes((prev) => {
      const clean = prev.trim();
      if (!clean) return chip;
      if (clean.toLowerCase().includes(chip.toLowerCase())) return prev;
      return `${clean}, ${chip}`.slice(0, 300);
    });
  };

  return (
    <div className="space-y-4">
      {/* Status Hero Card */}
      <section
        className={`rounded-[26px] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm ${
          analytics.activePeriod
            ? 'bg-[#E11D48] text-white'
            : 'bg-[#161618] text-white'
        }`}
      >
        <div className="space-y-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
              analytics.activePeriod
                ? 'bg-white/20 text-white'
                : 'bg-[#FF3B6B] text-white'
            }`}
          >
            <DropletBadgeIcon size={12} color="#FFFFFF" />
            {analytics.activePeriod
              ? `Regla activa · Día ${analytics.activePeriodDay}`
              : analytics.currentCycleDay
                ? `Día ${analytics.currentCycleDay} del ciclo`
                : 'Seguimiento de regla'}
          </span>

          <h2 className="text-xl font-black tracking-tight pt-1">
            {analytics.activePeriod
              ? `Empezó el ${formatShortDate(analytics.activePeriod.startDate)}`
              : analytics.nextEstimatedStart
                ? `Próxima aprox.: ${formatShortDate(analytics.nextEstimatedStart)}`
                : 'Registra cuándo te viene y cuándo se va'}
          </h2>
          <p className="text-xs text-white/80">
            {analytics.activePeriod
              ? 'Tus entrenos de hoy se marcarán automáticamente con la regla.'
              : 'Se cruzará automáticamente con tu calendario, Gym y Running.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {analytics.activePeriod && !analytics.activePeriod.endDate ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleQuickEndToday(analytics.activePeriod!)}
              className="rounded-full bg-white text-[#E11D48] px-4 py-2.5 text-xs font-black shadow-sm active:scale-95 transition disabled:opacity-50"
            >
              Ya se me ha ido hoy
            </button>
          ) : !analytics.activePeriod ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleQuickStartToday}
              className="rounded-full bg-[#FF3B6B] text-white px-4 py-2.5 text-xs font-black shadow-sm active:scale-95 transition disabled:opacity-50"
            >
              + Me ha venido hoy
            </button>
          ) : null}
        </div>
      </section>

      {/* 3 Cycle KPI Tiles */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bento-card p-3.5">
          <p className="text-xs font-bold text-[#6B6A6E]">Ciclo medio</p>
          <p className="mt-1 text-lg font-black text-[#161618]">
            {analytics.avgCycleDays ? `${analytics.avgCycleDays} d` : '—'}
          </p>
        </div>
        <div className="bento-card p-3.5">
          <p className="text-xs font-bold text-[#6B6A6E]">Duración regla</p>
          <p className="mt-1 text-lg font-black text-[#E11D48]">
            {analytics.avgPeriodDays ? `${analytics.avgPeriodDays} d` : '—'}
          </p>
        </div>
        <div className="bento-card p-3.5">
          <p className="text-xs font-bold text-[#6B6A6E]">Registradas</p>
          <p className="mt-1 text-lg font-black text-[#7B46F8]">{sorted.length}</p>
        </div>
      </div>

      {/* Training Impact Comparison (With vs Without Period) */}
      <section className="bento-card p-5 space-y-3.5">
        <div>
          <h3 className="text-base font-extrabold">Entrenos con regla vs sin regla</h3>
          <p className="text-xs text-[#6B6A6E]">
            Cruce automático con tus datos de Running y Gym
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Running comparison */}
          <div className="rounded-[22px] bg-[#FAF7F2] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black inline-flex items-center gap-1.5 text-[#161618]">
                <RunningNavIcon className="h-4 w-4 text-[#FE8616]" /> Running
              </span>
              <span className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-2.5 py-0.5 text-xs font-extrabold">
                {analytics.runsOnPeriod.length} con regla
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl bg-white p-2.5 border border-[#E11D48]/15">
                <p className="text-[11px] font-bold text-[#BE123C]">Con regla</p>
                <p className="font-mono text-sm font-black mt-0.5">
                  {analytics.avgPaceOnPeriod ? `${formatPace(analytics.avgPaceOnPeriod)} /km` : '—'}
                </p>
                <p className="text-[11px] text-[#6B6A6E] mt-0.5">
                  {analytics.avgHrOnPeriod ? `♥ ${analytics.avgHrOnPeriod} ppm` : `${analytics.runsOnPeriod.length} carreras`}
                </p>
              </div>
              <div className="rounded-2xl bg-white p-2.5 border border-[#161618]/8">
                <p className="text-[11px] font-bold text-[#6B6A6E]">Sin regla</p>
                <p className="font-mono text-sm font-black mt-0.5">
                  {analytics.avgPaceOffPeriod ? `${formatPace(analytics.avgPaceOffPeriod)} /km` : '—'}
                </p>
                <p className="text-[11px] text-[#6B6A6E] mt-0.5">
                  {analytics.avgHrOffPeriod ? `♥ ${analytics.avgHrOffPeriod} ppm` : `${analytics.runsOffPeriod.length} carreras`}
                </p>
              </div>
            </div>
          </div>

          {/* Gym comparison */}
          <div className="rounded-[22px] bg-[#FAF7F2] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black inline-flex items-center gap-1.5 text-[#161618]">
                <GymNavIcon className="h-4 w-4 text-[#161618]" /> Gym
              </span>
              <span className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-2.5 py-0.5 text-xs font-extrabold">
                {analytics.workoutsOnPeriod.length} con regla
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl bg-white p-2.5 border border-[#E11D48]/15">
                <p className="text-[11px] font-bold text-[#BE123C]">Con regla</p>
                <p className="text-sm font-black mt-0.5">
                  {analytics.workoutsOnPeriod.length} ses.
                </p>
                <p className="text-[11px] text-[#6B6A6E] mt-0.5">
                  {analytics.avgVolOnPeriod ? `${analytics.avgVolOnPeriod.toLocaleString()} kg/ses` : 'Sin volumen aún'}
                </p>
              </div>
              <div className="rounded-2xl bg-white p-2.5 border border-[#161618]/8">
                <p className="text-[11px] font-bold text-[#6B6A6E]">Sin regla</p>
                <p className="text-sm font-black mt-0.5">
                  {analytics.workoutsOffPeriod.length} ses.
                </p>
                <p className="text-[11px] text-[#6B6A6E] mt-0.5">
                  {analytics.avgVolOffPeriod ? `${analytics.avgVolOffPeriod.toLocaleString()} kg/ses` : 'Sin volumen aún'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Log / Edit Period Form */}
      <form onSubmit={handleSubmit} className="bento-card p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold">
              {editingId ? 'Editar periodo' : 'Añadir regla (actual o anterior)'}
            </h3>
            <p className="text-xs text-[#6B6A6E]">
              Deja la fecha de fin vacía si todavía la tienes
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full bg-[#FAF7F2] px-3 py-1 text-xs font-bold text-[#6B6A6E]"
            >
              Cancelar
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Me vino el</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
              className="w-full rounded-2xl bg-[#FAF7F2] border border-[#161618]/10 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6B6A6E] mb-1">
              Se fue el (opcional)
            </label>
            <input
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-2xl bg-[#FAF7F2] border border-[#161618]/10 px-3 py-2 text-sm font-bold"
            />
          </div>
        </div>

        {endDate && endDate < startDate && (
          <p className="text-xs font-bold text-[#E11D48]">
            La fecha de fin no puede ser anterior al inicio.
          </p>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {NOTE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => toggleNoteChip(chip)}
                className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-2.5 py-1 text-xs font-bold active:scale-95 transition"
              >
                + {chip}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
            placeholder="Notas opcionales (energía, síntomas, descanso...)"
            className="w-full rounded-2xl bg-[#FAF7F2] border border-[#161618]/10 px-3.5 py-2.5 text-sm font-medium"
          />
        </div>

        <button
          type="submit"
          disabled={saving || Boolean(endDate && endDate < startDate)}
          className="w-full rounded-full bg-[#E11D48] text-white py-3 text-sm font-extrabold active:scale-[0.98] transition disabled:opacity-50"
        >
          {saving ? 'Guardando...' : editingId ? 'Actualizar regla' : 'Guardar regla'}
        </button>
      </form>

      {/* Period History */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6B6A6E] px-1">
          Historial de ciclos ({sorted.length})
        </h3>
        {sorted.length === 0 ? (
          <div className="bento-card p-6 text-center text-xs text-[#6B6A6E]">
            Aún no has registrado ninguna regla. Añade las fechas de tus últimos meses y se
            marcarán automáticamente en el calendario, Gym y Running.
          </div>
        ) : (
          sorted.map((p) => {
            const effectiveEnd = p.endDate || today;
            const days = Math.max(1, diffDaysIso(p.startDate, effectiveEnd) + 1);
            const gCount = workouts.filter(
              (w) => w.date >= p.startDate && w.date <= effectiveEnd
            ).length;
            const rCount = runs.filter(
              (r) => r.date >= p.startDate && r.date <= effectiveEnd
            ).length;

            return (
              <div
                key={p.id}
                className={`bento-card p-4 flex items-center justify-between gap-2 ${
                  !p.endDate ? 'ring-2 ring-[#E11D48]' : ''
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold inline-flex items-center gap-1.5">
                      <DropletBadgeIcon size={14} color="#E11D48" />
                      {formatShortDate(p.startDate)} →{' '}
                      {p.endDate ? formatShortDate(p.endDate) : 'En curso'}
                    </span>
                    <span className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-2.5 py-0.5 text-xs font-extrabold">
                      {days} {days === 1 ? 'día' : 'días'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5 text-xs text-[#6B6A6E]">
                    <span>{gCount} gym</span>
                    <span>·</span>
                    <span>{rCount} running</span>
                    {p.notes && (
                      <>
                        <span>·</span>
                        <span className="text-[#161618] font-medium truncate max-w-[220px]">
                          {p.notes}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!p.endDate && (
                    <button
                      type="button"
                      onClick={() => handleQuickEndToday(p)}
                      className="rounded-full bg-[#E11D48] text-white px-2.5 py-1.5 text-xs font-extrabold"
                    >
                      Fin hoy
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    className="h-8 w-8 rounded-full bg-[#FAF7F2] text-[#6B6A6E] hover:text-[#161618] flex items-center justify-center"
                    aria-label="Editar regla"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePeriod(p.id)}
                    className="h-8 w-8 rounded-full bg-[#FAF7F2] hover:bg-red-50 text-[#6B6A6E] hover:text-red-500 flex items-center justify-center"
                    aria-label="Eliminar regla"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};
