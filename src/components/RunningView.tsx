import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Footprints,
  Heart,
  Mountain,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Run, StravaConfig } from '../types';
import { formatDuration, formatPace, formatShortDate, todayIso } from '../utils/metrics';
import { parseImportedRunsFile } from '../utils/strava';

interface RunningViewProps {
  runs: Run[];
  stravaConfig: StravaConfig | null;
  syncingStrava: boolean;
  onSyncStrava: () => Promise<void>;
  onOpenSettings: () => void;
  onAddRun: (run: Omit<Run, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onImportRuns: (runs: Omit<Run, 'id' | 'ownerId' | 'createdAt'>[]) => Promise<number>;
  onDeleteRun: (id: string) => Promise<void>;
}

export const RunningView: React.FC<RunningViewProps> = ({
  runs,
  stravaConfig,
  syncingStrava,
  onSyncStrava,
  onOpenSettings,
  onAddRun,
  onImportRuns,
  onDeleteRun,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('Rodaje');
  const [date, setDate] = useState(todayIso());
  const [distanceKm, setDistanceKm] = useState('5.0');
  const [minutes, setMinutes] = useState('28');
  const [seconds, setSeconds] = useState('00');
  const [elevationGainM, setElevationGainM] = useState('');
  const [avgHeartRate, setAvgHeartRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isStravaReady = Boolean(stravaConfig?.refreshToken || stravaConfig?.accessToken);

  const stats = useMemo(() => {
    const totalKm = runs.reduce((sum, r) => sum + r.distanceKm, 0);
    const totalSec = runs.reduce((sum, r) => sum + r.durationSec, 0);
    const totalElev = runs.reduce((sum, r) => sum + (r.elevationGainM || 0), 0);
    const avgPace = totalKm > 0 ? totalSec / totalKm : 0;
    const bestPace = runs.length > 0 ? Math.min(...runs.map((r) => r.paceSecPerKm)) : 0;
    return {
      totalKm: Number(totalKm.toFixed(1)),
      totalElev: Math.round(totalElev),
      avgPace,
      bestPace,
    };
  }, [runs]);

  const sortedRuns = useMemo(
    () => [...runs].sort((a, b) => b.date.localeCompare(a.date)),
    [runs]
  );

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dist = parseFloat(distanceKm);
    const durSec = (parseInt(minutes, 10) || 0) * 60 + (parseInt(seconds, 10) || 0);
    if (!Number.isFinite(dist) || dist <= 0 || durSec <= 0) return;

    setSaving(true);
    try {
      await onAddRun({
        title: title.trim().slice(0, 140) || 'Carrera',
        date,
        distanceKm: Number(dist.toFixed(2)),
        durationSec: durSec,
        paceSecPerKm: Math.round(durSec / dist),
        ...(elevationGainM ? { elevationGainM: Math.round(Number(elevationGainM)) } : {}),
        ...(avgHeartRate ? { avgHeartRate: Math.round(Number(avgHeartRate)) } : {}),
        source: 'manual',
      });
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(null);
    try {
      const text = await file.text();
      const parsed = parseImportedRunsFile(file.name, text);
      if (parsed.length === 0) {
        setImportStatus('No se encontraron carreras válidas en el archivo.');
      } else {
        const added = await onImportRuns(parsed);
        setImportStatus(`Importadas ${added} carreras desde ${file.name}.`);
      }
    } catch (err) {
      setImportStatus(
        `Error al leer archivo: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Strava Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#fc4c02]/20 via-[#11151f] to-[#11151f] border border-[#fc4c02]/35 p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fc4c02]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#ff7c43]">
              <Footprints className="h-3 w-3" />
              Strava · Mi Fitness
            </div>
            <h2 className="mt-1.5 text-base font-bold text-white">
              {isStravaReady
                ? `Conectado${stravaConfig?.athleteName ? ` · ${stravaConfig.athleteName}` : ''}`
                : 'Sincroniza tus carreras de Strava'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isStravaReady
                ? stravaConfig?.lastSyncedAt
                  ? `Última sincronización: ${new Date(stravaConfig.lastSyncedAt).toLocaleString('es-ES')}`
                  : 'Pulsa sincronizar para traer tus carreras de Mi Fitness → Strava.'
                : 'Conecta tu cuenta gratuita de Strava en Ajustes o importa un archivo GPX/CSV.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isStravaReady ? (
            <button
              type="button"
              onClick={onSyncStrava}
              disabled={syncingStrava}
              className="flex-1 rounded-xl bg-[#fc4c02] py-2.5 px-4 text-sm font-bold text-white flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${syncingStrava ? 'animate-spin' : ''}`} />
              {syncingStrava ? 'Sincronizando...' : 'Sincronizar Strava'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex-1 rounded-xl bg-[#fc4c02] py-2.5 px-4 text-sm font-bold text-white flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <Settings className="h-4 w-4" />
              Configurar Strava
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2.5 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Manual
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
          >
            <Upload className="h-4 w-4" />
            GPX/CSV
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".gpx,.csv,.json"
            onChange={handleFileImport}
            className="hidden"
          />
        </div>

        {importStatus && (
          <p className="rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs text-slate-200">
            {importStatus}
          </p>
        )}
      </div>

      {/* Manual Run Form */}
      {showForm && (
        <form
          onSubmit={handleManualSubmit}
          className="rounded-2xl bg-[#11151f] border border-slate-700 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Añadir carrera manual</h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Título</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={140}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-[#fc4c02] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Fecha</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-[#fc4c02] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Distancia (km)</label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                max="500"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Minutos</label>
              <input
                type="number"
                min="0"
                max="1440"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Segundos</label>
              <input
                type="number"
                min="0"
                max="59"
                value={seconds}
                onChange={(e) => setSeconds(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Desnivel + (m, opcional)</label>
              <input
                type="number"
                min="0"
                max="20000"
                value={elevationGainM}
                onChange={(e) => setElevationGainM(e.target.value)}
                placeholder="Ej. 85"
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">FC media (ppm, opcional)</label>
              <input
                type="number"
                min="40"
                max="240"
                value={avgHeartRate}
                onChange={(e) => setAvgHeartRate(e.target.value)}
                placeholder="Ej. 156"
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#fc4c02] py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar carrera'}
          </button>
        </form>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3.5">
          <p className="text-[11px] text-slate-400">Distancia total</p>
          <p className="mt-1 text-xl font-bold text-white">{stats.totalKm} km</p>
        </div>
        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3.5">
          <p className="text-[11px] text-slate-400">Ritmo medio</p>
          <p className="mt-1 text-xl font-bold text-amber-300">
            {stats.avgPace > 0 ? `${formatPace(stats.avgPace)}` : '—'}
            <span className="text-xs font-normal text-slate-400"> /km</span>
          </p>
        </div>
        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3.5">
          <p className="text-[11px] text-slate-400">Mejor ritmo</p>
          <p className="mt-1 text-xl font-bold text-lime-400">
            {stats.bestPace > 0 ? `${formatPace(stats.bestPace)}` : '—'}
            <span className="text-xs font-normal text-slate-400"> /km</span>
          </p>
        </div>
        <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-3.5">
          <p className="text-[11px] text-slate-400">Desnivel acum.</p>
          <p className="mt-1 text-xl font-bold text-white">+{stats.totalElev} m</p>
        </div>
      </div>

      {/* Runs list */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Carreras ({sortedRuns.length})
        </h3>
        {sortedRuns.length === 0 ? (
          <div className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-6 text-center text-xs text-slate-500">
            Aún no hay carreras registradas. Conecta Strava o añade una carrera manual.
          </div>
        ) : (
          sortedRuns.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white truncate">{r.title}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      r.source === 'strava'
                        ? 'bg-[#fc4c02]/20 text-[#ff8652]'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {r.source === 'strava' ? 'Strava' : r.source === 'import' ? 'Importada' : 'Manual'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span className="text-slate-400">{formatShortDate(r.date)}</span>
                  <span className="font-bold text-white">{r.distanceKm} km</span>
                  <span className="text-amber-300 font-mono">
                    {formatPace(r.paceSecPerKm)} /km
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Activity className="h-3 w-3" /> {formatDuration(r.durationSec)}
                  </span>
                  {r.elevationGainM !== undefined && r.elevationGainM > 0 && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Mountain className="h-3 w-3" /> +{r.elevationGainM}m
                    </span>
                  )}
                  {r.avgHeartRate !== undefined && r.avgHeartRate > 0 && (
                    <span className="inline-flex items-center gap-1 text-rose-400">
                      <Heart className="h-3 w-3" /> {r.avgHeartRate}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteRun(r.id)}
                className="rounded-lg p-2 text-slate-500 hover:bg-red-500/15 hover:text-red-400 shrink-0"
                aria-label="Eliminar carrera"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
};
