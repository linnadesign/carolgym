import React, { useMemo, useState } from 'react';
import {
  Bar,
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
import { Check, Pencil, Trash2, X } from 'lucide-react';
import type { PeriodEntry, Run } from '../types';
import {
  buildCadenceStrideEvolution,
  buildRunningEvolution,
  formatDuration,
  formatMonthLabel,
  formatPace,
  formatShortDate,
  getPeriodDayInfo,
  todayIso,
} from '../utils/metrics';
import { DropletBadgeIcon, RunningNavIcon, TrophyIcon } from './Icons';

interface RunningViewProps {
  runs: Run[];
  periods: PeriodEntry[];
  onToggleRace: (run: Run) => Promise<void>;
  onUpdateRunMetrics: (
    run: Run,
    patch: { cadenceSpm?: number; strideLengthCm?: number; avgHeartRate?: number }
  ) => Promise<void>;
  onDeleteRun: (id: string) => Promise<void>;
  onOpenPhotoModal: () => void;
}

export const RunningView: React.FC<RunningViewProps> = ({
  runs,
  periods,
  onToggleRace,
  onUpdateRunMetrics,
  onDeleteRun,
  onOpenPhotoModal,
}) => {
  const today = todayIso();
  const [chartMode, setChartMode] = useState<'month' | 'year'>('year');
  const [chartMonth, setChartMonth] = useState(today.slice(0, 7));
  const [chartYear, setChartYear] = useState(today.slice(0, 4));
  const [filter, setFilter] = useState<'all' | 'races' | 'outdoor' | 'treadmill' | 'period'>('all');

  // Inline quick-edit state for adding/updating cadence, stride & HR on existing runs
  const [editingRunId, setEditingRunId] = useState<string | null>(null);
  const [editCadence, setEditCadence] = useState('');
  const [editStride, setEditStride] = useState('');
  const [editHr, setEditHr] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const sorted = useMemo(
    () => [...runs].sort((a, b) => b.date.localeCompare(a.date)),
    [runs]
  );
  const races = useMemo(() => sorted.filter((r) => r.isRace), [sorted]);
  const outdoorRuns = useMemo(() => sorted.filter((r) => r.surface === 'outdoor'), [sorted]);
  const periodRuns = useMemo(
    () => sorted.filter((r) => getPeriodDayInfo(r.date, periods, today).isPeriod),
    [sorted, periods, today]
  );

  const availableMonths = useMemo(() => {
    const ms = Array.from(new Set(runs.map((r) => r.date.slice(0, 7)))).sort((a, b) =>
      b.localeCompare(a)
    );
    return ms.length ? ms : [today.slice(0, 7)];
  }, [runs, today]);

  const availableYears = useMemo(() => {
    const ys = Array.from(new Set(runs.map((r) => r.date.slice(0, 4)))).sort((a, b) =>
      b.localeCompare(a)
    );
    return ys.length ? ys : [today.slice(0, 4)];
  }, [runs, today]);

  const activeMonth = availableMonths.includes(chartMonth) ? chartMonth : availableMonths[0];
  const activeYear = availableYears.includes(chartYear) ? chartYear : availableYears[0];

  const evoData = useMemo(
    () => buildRunningEvolution(runs, chartMode, activeMonth, activeYear),
    [runs, chartMode, activeMonth, activeYear]
  );
  const evoKm = useMemo(
    () => Number(evoData.reduce((s, d) => s + d.km, 0).toFixed(1)),
    [evoData]
  );

  const cadenceStrideData = useMemo(
    () => buildCadenceStrideEvolution(runs, chartMode, activeMonth, activeYear),
    [runs, chartMode, activeMonth, activeYear]
  );

  const periodCadenceStrideAvg = useMemo(() => {
    const cads = cadenceStrideData
      .map((d) => d.cadenceSpm)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    const strides = cadenceStrideData
      .map((d) => d.strideLengthCm)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    return {
      avgCadence: cads.length ? Math.round(cads.reduce((a, b) => a + b, 0) / cads.length) : null,
      avgStride: strides.length
        ? Math.round(strides.reduce((a, b) => a + b, 0) / strides.length)
        : null,
    };
  }, [cadenceStrideData]);

  const shown = useMemo(() => {
    if (filter === 'races') return races;
    if (filter === 'outdoor') return outdoorRuns;
    if (filter === 'treadmill') return sorted.filter((r) => r.surface === 'treadmill');
    if (filter === 'period') return periodRuns;
    return sorted;
  }, [filter, races, outdoorRuns, periodRuns, sorted]);

  const stats = useMemo(() => {
    const totalKm = Number(sorted.reduce((s, r) => s + r.distanceKm, 0).toFixed(1));
    const outKm = outdoorRuns.reduce((s, r) => s + r.distanceKm, 0);
    const outSec = outdoorRuns.reduce((s, r) => s + r.durationSec, 0);
    const avgOutPace = outKm > 0 ? outSec / outKm : 0;
    const bestPace = sorted.length ? Math.min(...sorted.map((r) => r.paceSecPerKm)) : 0;
    return { totalKm, avgOutPace, bestPace };
  }, [sorted, outdoorRuns]);

  const startEditingRun = (run: Run) => {
    if (editingRunId === run.id) {
      setEditingRunId(null);
      return;
    }
    setEditingRunId(run.id);
    setEditCadence(run.cadenceSpm ? String(run.cadenceSpm) : '');
    setEditStride(run.strideLengthCm ? String(run.strideLengthCm) : '');
    setEditHr(run.avgHeartRate ? String(run.avgHeartRate) : '');
  };

  const handleSaveInlineMetrics = async (run: Run) => {
    const parsedCad = editCadence.trim() ? Math.round(Number(editCadence)) : undefined;
    const parsedStride = editStride.trim() ? Math.round(Number(editStride)) : undefined;
    const parsedHr = editHr.trim() ? Math.round(Number(editHr)) : undefined;

    const validCad =
      parsedCad !== undefined && Number.isFinite(parsedCad) && parsedCad >= 60 && parsedCad <= 260
        ? parsedCad
        : undefined;
    const validStride =
      parsedStride !== undefined &&
      Number.isFinite(parsedStride) &&
      parsedStride >= 30 &&
      parsedStride <= 250
        ? parsedStride
        : undefined;
    const validHr =
      parsedHr !== undefined && Number.isFinite(parsedHr) && parsedHr >= 30 && parsedHr <= 250
        ? parsedHr
        : undefined;

    setSavingEdit(true);
    try {
      await onUpdateRunMetrics(run, {
        cadenceSpm: validCad,
        strideLengthCm: validStride,
        avgHeartRate: validHr,
      });
      setEditingRunId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Official Races Bento Card */}
      {races.length > 0 && (
        <section className="rounded-[26px] bg-[#FF66A9] text-white p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black inline-flex items-center gap-2">
              <TrophyIcon size={18} color="#FFFFFF" /> Tus Carreras Oficiales ({races.length})
            </h2>
            {stats.bestPace > 0 && (
              <span className="rounded-full bg-[#161618] text-[#D9FB5F] px-2.5 py-0.5 text-xs font-extrabold">
                PR {formatPace(stats.bestPace)}/km
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {races.map((r) => (
              <div key={r.id} className="rounded-2xl bg-white text-[#161618] p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold truncate">{r.title}</span>
                  <span className="text-[#6B6A6E] font-bold shrink-0">
                    {formatShortDate(r.date)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <strong className="text-sm">{r.distanceKm} km</strong>
                  <span className="rounded-full bg-[#D9FB5F] px-2 py-0.5 font-mono font-extrabold">
                    {formatPace(r.paceSecPerKm)}/km
                  </span>
                  <span className="text-[#6B6A6E] font-semibold">
                    {formatDuration(r.durationSec)}
                  </span>
                  {r.avgHeartRate && (
                    <span className="text-[#FF66A9] font-bold">♥ {r.avgHeartRate}</span>
                  )}
                  {r.cadenceSpm && (
                    <span className="text-[#7B46F8] font-bold">{r.cadenceSpm} p/m</span>
                  )}
                  {r.strideLengthCm && (
                    <span className="text-[#D95B00] font-bold">{r.strideLengthCm} cm</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Running Evolution Chart by Month & Year */}
      <section className="bento-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold">Evolución de Running</h2>
            <p className="text-xs text-[#6B6A6E]">
              Distancia (naranja · rosa en carreras) y ritmo medio (morado)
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

        <div className="flex flex-wrap items-center justify-between gap-2">
          {chartMode === 'month' ? (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {availableMonths.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChartMonth(m)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold ${
                    activeMonth === m ? 'bg-[#FE8616] text-white' : 'bg-[#FAF7F2] text-[#55545A]'
                  }`}
                >
                  {formatMonthLabel(m)}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex gap-1.5">
              {availableYears.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setChartYear(y)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                    activeYear === y ? 'bg-[#FE8616] text-white' : 'bg-[#FAF7F2] text-[#55545A]'
                  }`}
                >
                  Año {y}
                </button>
              ))}
            </div>
          )}
          <span className="rounded-full bg-[#FAF7F2] px-3 py-1 text-xs font-extrabold text-[#161618]">
            Total periodo: {evoKm} km
          </span>
        </div>

        {evoData.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#6B6A6E]">
            No hay sesiones en este periodo. Pulsa el botón + para subir tu captura.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={evoData} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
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
                <Bar yAxisId="km" dataKey="km" radius={[8, 8, 0, 0]} maxBarSize={34}>
                  {evoData.map((entry, idx) => (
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

      {/* Cadence & Stride Length Evolution Chart */}
      <section className="bento-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold">Evolución de Cadencia y Zancada</h2>
            <p className="text-xs text-[#6B6A6E]">
              Cadencia media en pasos/min (morado) y zancada media en cm (rosa)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {periodCadenceStrideAvg.avgCadence && (
              <span className="rounded-full bg-[#EDE4FF] text-[#5B21E6] px-2.5 py-1 text-xs font-extrabold">
                Media {periodCadenceStrideAvg.avgCadence} p/m
              </span>
            )}
            {periodCadenceStrideAvg.avgStride && (
              <span className="rounded-full bg-[#FFE4F1] text-[#C2186A] px-2.5 py-1 text-xs font-extrabold">
                Media {periodCadenceStrideAvg.avgStride} cm
              </span>
            )}
          </div>
        </div>

        {cadenceStrideData.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF7F2] px-4 py-6 text-center space-y-1.5">
            <p className="text-xs font-extrabold text-[#161618]">
              Todavía no hay datos de cadencia ni zancada en este periodo
            </p>
            <p className="text-[11px] text-[#6B6A6E]">
              Al subir una nueva captura de Mi Fitness con <strong>+</strong> la IA los leerá
              automáticamente, o pulsa el lápiz en cualquier carrera abajo para añadirlos.
            </p>
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={cadenceStrideData}
                margin={{ top: 10, right: 6, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(22,22,24,0.08)" />
                <XAxis dataKey="label" stroke="#6B6A6E" fontSize={11} tickLine={false} />
                <YAxis
                  yAxisId="cadence"
                  stroke="#7B46F8"
                  fontSize={11}
                  tickLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => `${v}`}
                />
                <YAxis
                  yAxisId="stride"
                  orientation="right"
                  stroke="#FF66A9"
                  fontSize={11}
                  tickLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => `${v}cm`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid rgba(22,22,24,0.1)',
                    borderRadius: '16px',
                    fontSize: '12px',
                  }}
                  formatter={(value: number, name: string) =>
                    name === 'cadenceSpm'
                      ? [`${value} pasos/min`, 'Cadencia']
                      : [`${value} cm`, 'Zancada']
                  }
                />
                <Line
                  yAxisId="cadence"
                  type="monotone"
                  dataKey="cadenceSpm"
                  stroke="#7B46F8"
                  strokeWidth={3}
                  connectNulls
                  dot={{ r: 4.5, fill: '#7B46F8', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                <Line
                  yAxisId="stride"
                  type="monotone"
                  dataKey="strideLengthCm"
                  stroke="#FF66A9"
                  strokeWidth={3}
                  connectNulls
                  dot={{ r: 4.5, fill: '#FF66A9', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bento-card p-3.5">
          <p className="text-xs font-bold text-[#6B6A6E]">Total km</p>
          <p className="mt-1 text-lg font-black">{stats.totalKm} km</p>
        </div>
        <div className="bento-card p-3.5">
          <p className="text-xs font-bold text-[#6B6A6E]">Ritmo aire libre</p>
          <p className="mt-1 text-lg font-black text-[#FE8616]">{formatPace(stats.avgOutPace)}</p>
        </div>
        <div className="bento-card p-3.5">
          <p className="text-xs font-bold text-[#6B6A6E]">Mejor ritmo</p>
          <p className="mt-1 text-lg font-black text-[#7B46F8]">{formatPace(stats.bestPace)}</p>
        </div>
      </div>

      {/* Filter Pills + Quick Photo Upload */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {([
            ['all', `Todos (${sorted.length})`],
            ['races', `Carreras (${races.length})`],
            ['outdoor', `Aire libre (${outdoorRuns.length})`],
            ['treadmill', `Cinta (${sorted.length - outdoorRuns.length})`],
            ['period', `Con regla (${periodRuns.length})`],
          ] as const).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                filter === id
                  ? id === 'period'
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-[#161618] text-[#D9FB5F]'
                  : 'bg-white border border-[#161618]/10 text-[#55545A]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onOpenPhotoModal}
          className="rounded-full bg-[#FE8616] text-white px-3.5 py-1.5 text-xs font-extrabold shadow-sm active:scale-95 transition"
        >
          Subir foto
        </button>
      </div>

      {/* Runs List */}
      <div className="space-y-2">
        {shown.map((r) => {
          const pInfo = getPeriodDayInfo(r.date, periods, today);
          const isEditing = editingRunId === r.id;
          return (
            <div
              key={r.id}
              className={`bento-card p-3.5 space-y-2.5 ${
                r.isRace
                  ? 'ring-2 ring-[#FF66A9]'
                  : pInfo.isPeriod
                    ? 'ring-1 ring-[#E11D48]/35'
                    : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-extrabold truncate inline-flex items-center gap-1.5">
                      {r.isRace ? (
                        <TrophyIcon size={14} color="#FF66A9" />
                      ) : (
                        <RunningNavIcon
                          className={`h-3.5 w-3.5 ${
                            r.surface === 'treadmill' ? 'text-[#7B46F8]' : 'text-[#FE8616]'
                          }`}
                        />
                      )}
                      {r.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        r.surface === 'treadmill'
                          ? 'bg-[#EDE4FF] text-[#7B46F8]'
                          : 'bg-[#FFF0DF] text-[#D95B00]'
                      }`}
                    >
                      {r.surface === 'treadmill' ? 'Cinta' : 'Aire libre'}
                    </span>
                    {pInfo.isPeriod && (
                      <span className="shrink-0 rounded-full bg-[#FFE4EC] text-[#BE123C] px-2.5 py-0.5 text-xs font-extrabold inline-flex items-center gap-1">
                        <DropletBadgeIcon size={11} color="#E11D48" /> Regla · D{pInfo.dayNumber}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#6B6A6E]">
                    <span className="font-semibold">{formatShortDate(r.date)}</span>
                    <strong className="text-[#161618]">{r.distanceKm} km</strong>
                    <span className="text-[#7B46F8] font-mono font-bold">
                      {formatPace(r.paceSecPerKm)} /km
                    </span>
                    <span>{formatDuration(r.durationSec)}</span>
                    {r.avgHeartRate && (
                      <span className="text-[#FF66A9] font-bold">♥ {r.avgHeartRate}</span>
                    )}
                    {r.cadenceSpm && (
                      <span className="rounded-full bg-[#EDE4FF] text-[#5B21E6] px-2 py-0.5 font-bold">
                        {r.cadenceSpm} p/m
                      </span>
                    )}
                    {r.strideLengthCm && (
                      <span className="rounded-full bg-[#FFE4F1] text-[#C2186A] px-2 py-0.5 font-bold">
                        {r.strideLengthCm} cm
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditingRun(r)}
                    title="Añadir o editar cadencia, zancada y pulso"
                    aria-label="Editar cadencia y zancada"
                    className={`h-9 w-9 rounded-full flex items-center justify-center transition ${
                      isEditing
                        ? 'bg-[#7B46F8] text-white'
                        : 'bg-[#FAF7F2] text-[#6B6A6E] hover:text-[#161618]'
                    }`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleRace(r)}
                    title="Marcar o desmarcar como carrera oficial"
                    className={`h-9 w-9 rounded-full flex items-center justify-center ${
                      r.isRace ? 'bg-[#FF66A9]' : 'bg-[#FAF7F2]'
                    }`}
                  >
                    <TrophyIcon size={15} color={r.isRace ? '#FFFFFF' : '#6B6A6E'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRun(r.id)}
                    className="h-9 w-9 rounded-full bg-[#FAF7F2] hover:bg-red-50 text-[#6B6A6E] hover:text-red-500 flex items-center justify-center"
                    aria-label="Eliminar carrera"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {isEditing && (
                <div className="rounded-2xl bg-[#FAF7F2] p-3 border border-[#161618]/8 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-[#6B6A6E] mb-1">
                        Cadencia (p/m)
                      </label>
                      <input
                        type="number"
                        min="60"
                        max="260"
                        value={editCadence}
                        onChange={(e) => setEditCadence(e.target.value)}
                        placeholder="Ej. 156"
                        className="w-full rounded-xl bg-white border border-[#161618]/10 px-2.5 py-1.5 text-xs font-extrabold text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#6B6A6E] mb-1">
                        Zancada (cm)
                      </label>
                      <input
                        type="number"
                        min="30"
                        max="250"
                        value={editStride}
                        onChange={(e) => setEditStride(e.target.value)}
                        placeholder="Ej. 92"
                        className="w-full rounded-xl bg-white border border-[#161618]/10 px-2.5 py-1.5 text-xs font-extrabold text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#6B6A6E] mb-1">
                        FC media
                      </label>
                      <input
                        type="number"
                        min="30"
                        max="250"
                        value={editHr}
                        onChange={(e) => setEditHr(e.target.value)}
                        placeholder="Ej. 145"
                        className="w-full rounded-xl bg-white border border-[#161618]/10 px-2.5 py-1.5 text-xs font-extrabold text-center"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingRunId(null)}
                      className="rounded-full bg-white border border-[#161618]/10 px-3 py-1.5 text-xs font-bold text-[#6B6A6E] inline-flex items-center gap-1"
                    >
                      <X className="h-3.5 w-3.5" /> Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveInlineMetrics(r)}
                      disabled={savingEdit}
                      className="rounded-full bg-[#161618] text-[#D9FB5F] px-3.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" /> {savingEdit ? 'Guardando...' : 'Guardar'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
