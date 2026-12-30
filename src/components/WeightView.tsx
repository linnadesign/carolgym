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
import { Trash2 } from 'lucide-react';
import type { WeightEntry } from '../types';
import { buildWeightSeries, formatShortDate, todayIso } from '../utils/metrics';
import { WeightNavIcon } from './Icons';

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
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [range, setRange] = useState<30 | 90 | 365 | undefined>(90);

  const series = useMemo(() => buildWeightSeries(weights, range), [weights, range]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kg = parseFloat(weightKg);
    if (!Number.isFinite(kg) || kg < 20 || kg > 350) return;

    setSaving(true);
    try {
      await onAddWeight({
        date,
        weightKg: Number(kg.toFixed(1)),
        ...(notes.trim() ? { notes: notes.trim().slice(0, 300) } : {}),
      });
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="rounded-[26px] bg-[#FF66A9] text-white p-5 space-y-3"
      >
        <h2 className="text-base font-black inline-flex items-center gap-2">
          <WeightNavIcon className="h-5 w-5 text-white" /> Registrar peso
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="number"
            step="0.1"
            min="20"
            max="350"
            required
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="Ej. 62.5"
            className="rounded-2xl bg-white text-[#161618] px-3.5 py-2.5 text-base font-black"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="rounded-2xl bg-white text-[#161618] px-3.5 py-2.5 text-sm font-bold"
          />
        </div>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={300}
          placeholder="Nota opcional (ej. en ayunas)"
          className="w-full rounded-2xl bg-white/95 text-[#161618] px-3.5 py-2 text-xs font-semibold placeholder:text-[#6B6A6E]"
        />
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-full bg-[#161618] text-[#D9FB5F] py-3 text-sm font-extrabold active:scale-[0.98] transition disabled:opacity-50"
        >
          {saving ? 'Guardando...' : '+ Guardar pesaje'}
        </button>
      </form>

      <section className="bento-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-extrabold">Evolución y media móvil 7 días</h3>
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
                className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                  range === val ? 'bg-[#161618] text-[#D9FB5F]' : 'bg-[#FAF7F2] text-[#6B6A6E]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {series.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#6B6A6E] text-center px-4">
            Añade tu primer peso para activar la gráfica con media móvil de 7 días.
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="wtPinkGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF66A9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#FF66A9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(22,22,24,0.08)" />
                <XAxis dataKey="label" stroke="#6B6A6E" fontSize={11} tickLine={false} />
                <YAxis
                  stroke="#6B6A6E"
                  fontSize={11}
                  tickLine={false}
                  domain={['dataMin - 1', 'dataMax + 1']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid rgba(22,22,24,0.1)',
                    borderRadius: '16px',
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
                  stroke="#FF66A9"
                  strokeWidth={3}
                  fill="url(#wtPinkGrad)"
                  dot={{ r: 4.5, fill: '#FF66A9', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="movingAvg7"
                  stroke="#161618"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {sortedDesc.length > 0 && (
        <div className="space-y-2">
          {sortedDesc.map((w, i) => {
            const prev = sortedDesc[i + 1];
            const diff = prev ? Number((w.weightKg - prev.weightKg).toFixed(1)) : null;
            return (
              <div
                key={w.id}
                className="bento-card px-4 py-3.5 flex items-center justify-between"
              >
                <div>
                  <span className="text-base font-black">{w.weightKg.toFixed(1)} kg</span>
                  {diff !== null && (
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-xs font-extrabold ${
                        diff <= 0 ? 'bg-[#D9FB5F] text-[#161618]' : 'bg-[#FFF0DF] text-[#D95B00]'
                      }`}
                    >
                      {diff > 0 ? `+${diff}` : diff} kg
                    </span>
                  )}
                  <p className="text-xs text-[#6B6A6E] mt-0.5">
                    {formatShortDate(w.date)}
                    {w.notes ? ` · ${w.notes}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteWeight(w.id)}
                  className="h-9 w-9 rounded-full bg-[#FAF7F2] hover:bg-red-50 text-[#6B6A6E] hover:text-red-500 flex items-center justify-center"
                  aria-label="Eliminar registro"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
