import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Scale, Trash2 } from 'lucide-react';
import type { WeightEntry } from '../types';
import { buildWeightSeries, formatShortDate, todayIso } from '../utils/metrics';

interface WeightViewProps {
  weights: WeightEntry[];
  onAddWeight: (entry: Omit<WeightEntry, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onDeleteWeight: (id: string) => Promise<void>;
}

export const WeightView: React.FC<WeightViewProps> = ({
  weights,
  onAddWeight,
  onDeleteWeight,
}) => {
  const sortedDesc = useMemo(
    () => [...weights].sort((a, b) => b.date.localeCompare(a.date)),
    [weights]
  );

  const [date, setDate] = useState(todayIso());
  const [weightKg, setWeightKg] = useState(
    sortedDesc[0] ? String(sortedDesc[0].weightKg) : ''
  );
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [range, setRange] = useState<30 | 90 | 365 | undefined>(90);

  const series = useMemo(() => buildWeightSeries(weights, range), [weights, range]);

  const summary = useMemo(() => {
    if (sortedDesc.length === 0) return null;
    const latest = sortedDesc[0].weightKg;
    const min = Math.min(...sortedDesc.map((w) => w.weightKg));
    const max = Math.max(...sortedDesc.map((w) => w.weightKg));
    const first = sortedDesc[sortedDesc.length - 1].weightKg;
    return {
      latest,
      min,
      max,
      totalDiff: Number((latest - first).toFixed(1)),
    };
  }, [sortedDesc]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kg = parseFloat(weightKg);
    if (!Number.isFinite(kg) || kg < 20 || kg > 350) return;

    const fat = bodyFatPct ? parseFloat(bodyFatPct) : undefined;
    setSaving(true);
    try {
      await onAddWeight({
        date,
        weightKg: Number(kg.toFixed(1)),
        ...(fat && fat >= 2 && fat <= 70 ? { bodyFatPct: Number(fat.toFixed(1)) } : {}),
        ...(notes.trim() ? { notes: notes.trim().slice(0, 300) } : {}),
      });
      setNotes('');
      setBodyFatPct('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Quick weight logger */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-gradient-to-br from-sky-400/15 via-[#11151f] to-[#11151f] border border-sky-400/30 p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Registrar peso</h2>
            <p className="text-xs text-slate-400">
              Guarda tu peso y analiza la media móvil de 7 días
            </p>
          </div>
          <Scale className="h-6 w-6 text-sky-400" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Peso (kg)</label>
            <input
              type="number"
              step="0.1"
              min="20"
              max="350"
              required
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="Ej. 62.4"
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-base font-bold text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Fecha</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-xs text-slate-400 mb-1">% Grasa (opcional)</label>
            <input
              type="number"
              step="0.1"
              min="2"
              max="70"
              value={bodyFatPct}
              onChange={(e) => setBodyFatPct(e.target.value)}
              placeholder="Ej. 22.5"
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
            placeholder="Nota opcional (ej. en ayunas)"
            className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-sky-400 px-4 py-2 text-sm font-bold text-slate-950 flex items-center gap-1.5 active:scale-[0.98] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {saving ? '...' : 'Guardar'}
          </button>
        </div>
      </form>

      {/* Summary strip */}
      {summary && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Actual</p>
            <p className="mt-1 text-xl font-bold text-white">{summary.latest} kg</p>
          </div>
          <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Mín / Máx</p>
            <p className="mt-1 text-sm font-bold text-slate-200">
              {summary.min} / {summary.max} kg
            </p>
          </div>
          <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Cambio total</p>
            <p
              className={`mt-1 text-xl font-bold ${
                summary.totalDiff <= 0 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {summary.totalDiff > 0 ? `+${summary.totalDiff}` : summary.totalDiff} kg
            </p>
          </div>
        </div>
      )}

      {/* Chart */}
      <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white">Curva de peso</h3>
          <div className="flex gap-1">
            {([
              [30, '30d'],
              [90, '90d'],
              [365, '1a'],
              [undefined, 'Todo'],
            ] as const).map(([val, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setRange(val)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                  range === val ? 'bg-sky-400 text-slate-950' : 'bg-slate-900 text-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {series.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-xs text-slate-500">
            Añade tus pesajes para visualizar tu evolución.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="wtGrad" x1="0" y1="0" x2="0" y2="1">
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
                  fill="url(#wtGrad)"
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

      {/* History */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Historial ({sortedDesc.length})
        </h3>
        {sortedDesc.map((entry, idx) => {
          const prev = sortedDesc[idx + 1];
          const diff = prev ? Number((entry.weightKg - prev.weightKg).toFixed(1)) : null;
          return (
            <div
              key={entry.id}
              className="rounded-2xl bg-[#11151f] border border-slate-800/80 px-4 py-3 flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-base font-bold text-white">
                    {entry.weightKg.toFixed(1)} kg
                  </span>
                  {diff !== null && (
                    <span
                      className={`text-xs font-medium ${
                        diff <= 0 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {diff > 0 ? `+${diff}` : diff} kg
                    </span>
                  )}
                  {entry.bodyFatPct !== undefined && (
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {entry.bodyFatPct}% grasa
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {formatShortDate(entry.date)}
                  {entry.notes ? ` · ${entry.notes}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteWeight(entry.id)}
                className="rounded-lg p-2 text-slate-500 hover:bg-red-500/15 hover:text-red-400"
                aria-label="Eliminar registro de peso"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
};
