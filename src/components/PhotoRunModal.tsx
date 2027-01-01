import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import type { Run, RunSurface } from '../types';
import { formatPace, todayIso } from '../utils/metrics';
import { parseRunningScreenshot, type ParsedRunDraft } from '../utils/photoParser';
import { CameraPhotoIcon, TrophyIcon } from './Icons';

interface PhotoRunModalProps {
  open: boolean;
  geminiApiKey?: string;
  onSaveGeminiKey: (key: string) => Promise<void>;
  onClose: () => void;
  onSaveRun: (run: Omit<Run, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
}

export const PhotoRunModal: React.FC<PhotoRunModalProps> = ({
  open,
  geminiApiKey,
  onSaveGeminiKey,
  onClose,
  onSaveRun,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [engineUsed, setEngineUsed] = useState<'gemini' | 'ocr' | null>(null);

  // Inline 1-time Gemini AI key setup (no Settings page needed)
  const hasAiKey = Boolean(geminiApiKey && geminiApiKey.trim().length > 10);
  const [editingKey, setEditingKey] = useState(false);
  const [keyInput, setKeyInput] = useState(geminiApiKey || '');
  const [savingKey, setSavingKey] = useState(false);

  const [title, setTitle] = useState('Correr al aire libre');
  const [date, setDate] = useState(todayIso());
  const [distanceKm, setDistanceKm] = useState('5.0');
  const [minutes, setMinutes] = useState('35');
  const [seconds, setSeconds] = useState('00');
  const [avgHeartRate, setAvgHeartRate] = useState('');
  const [cadenceSpm, setCadenceSpm] = useState('');
  const [strideLengthCm, setStrideLengthCm] = useState('');
  const [surface, setSurface] = useState<RunSurface>('outdoor');
  const [isRace, setIsRace] = useState(false);
  const [source, setSource] = useState<'photo' | 'manual'>('photo');

  useEffect(() => {
    setKeyInput(geminiApiKey || '');
  }, [geminiApiKey]);

  if (!open) return null;

  const applyDraft = (draft: ParsedRunDraft) => {
    setTitle(draft.title);
    setDate(draft.date);
    setDistanceKm(String(draft.distanceKm));
    setMinutes(String(Math.floor(draft.durationSec / 60)));
    setSeconds(String(draft.durationSec % 60).padStart(2, '0'));
    setAvgHeartRate(draft.avgHeartRate ? String(draft.avgHeartRate) : '');
    setCadenceSpm(draft.cadenceSpm ? String(draft.cadenceSpm) : '');
    setStrideLengthCm(draft.strideLengthCm ? String(draft.strideLengthCm) : '');
    setSurface(draft.surface);
    setIsRace(draft.isRace);
    setEngineUsed(draft.engine);
    setScanError(draft.warning || null);
    setSource('photo');
  };

  const scanFile = async (file: File, keyOverride?: string) => {
    setScanning(true);
    setScanError(null);
    setEngineUsed(null);
    try {
      const draft = await parseRunningScreenshot(file, keyOverride ?? geminiApiKey);
      applyDraft(draft);
    } catch {
      setScanError(
        'No se pudo leer automáticamente la imagen, pero puedes completar los datos aquí abajo.'
      );
      setSource('manual');
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    await scanFile(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleActivateAi = async () => {
    const trimmed = keyInput.trim().slice(0, 120);
    if (!trimmed) return;
    setSavingKey(true);
    try {
      await onSaveGeminiKey(trimmed);
      setEditingKey(false);
      // If user already picked a screenshot in this modal, immediately re-scan it with AI!
      if (selectedFile) {
        await scanFile(selectedFile, trimmed);
      }
    } finally {
      setSavingKey(false);
    }
  };

  const distNum = parseFloat(distanceKm) || 0;
  const durSec = (parseInt(minutes, 10) || 0) * 60 + (parseInt(seconds, 10) || 0);
  const computedPace = distNum > 0 && durSec > 0 ? Math.round(durSec / distNum) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (distNum <= 0 || durSec <= 0) return;
    const hrNum = avgHeartRate ? Math.round(Number(avgHeartRate)) : undefined;
    const cadNum = cadenceSpm ? Math.round(Number(cadenceSpm)) : undefined;
    const strideNum = strideLengthCm ? Math.round(Number(strideLengthCm)) : undefined;
    setSaving(true);
    try {
      await onSaveRun({
        title: title.trim().slice(0, 140) || 'Carrera',
        date,
        distanceKm: Number(distNum.toFixed(2)),
        durationSec: durSec,
        paceSecPerKm: Math.max(60, Math.min(7200, computedPace)),
        ...(hrNum && hrNum >= 30 && hrNum <= 250 ? { avgHeartRate: hrNum } : {}),
        ...(cadNum && cadNum >= 60 && cadNum <= 260 ? { cadenceSpm: cadNum } : {}),
        ...(strideNum && strideNum >= 30 && strideNum <= 250 ? { strideLengthCm: strideNum } : {}),
        surface,
        isRace,
        source,
      });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setSelectedFile(null);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-[30px] sm:rounded-[30px] bg-[#FAF7F2] border border-[#161618]/10 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-[#161618]">Subir entreno de running</h3>
            <p className="text-xs text-[#6B6A6E]">
              Carga la captura de Mi Fitness y revisa los datos
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-white border border-[#161618]/10 text-xs font-black"
          >
            ✕
          </button>
        </div>

        {/* Inline Gemini AI Activation Card (1-time setup, zero Settings page needed) */}
        {hasAiKey && !editingKey ? (
          <div className="rounded-2xl bg-[#EDE4FF] border border-[#7B46F8]/20 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-[#5B21E6] inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Lectura con IA Gemini activa
            </span>
            <button
              type="button"
              onClick={() => setEditingKey(true)}
              className="text-[11px] font-bold text-[#5B21E6] underline"
            >
              Cambiar clave
            </button>
          </div>
        ) : (
          <div className="rounded-[22px] bg-[#161618] text-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#D9FB5F] inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Lectura exacta con IA (100 % gratis)
              </span>
              {hasAiKey && (
                <button
                  type="button"
                  onClick={() => setEditingKey(false)}
                  className="text-[11px] text-white/70 font-bold"
                >
                  Cerrar
                </button>
              )}
            </div>
            <p className="text-[11px] text-white/80 leading-relaxed">
              Actívalo <strong>una sola vez</strong> para leer capturas de Mi Fitness con precisión
              total: entra con Google en{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#D9FB5F] underline font-bold inline-flex items-center gap-0.5"
              >
                Google AI Studio <ExternalLink className="h-3 w-3" />
              </a>
              , pulsa <strong>Crear clave de API</strong> (sin tarjeta) y pégala aquí:
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                maxLength={120}
                placeholder="Pega tu clave AIza..."
                className="flex-1 rounded-full bg-white/10 border border-white/15 px-3.5 py-2 text-xs font-bold text-white placeholder:text-white/45"
              />
              <button
                type="button"
                onClick={handleActivateAi}
                disabled={savingKey || keyInput.trim().length < 10}
                className="rounded-full bg-[#D9FB5F] text-[#161618] px-3.5 py-2 text-xs font-black shrink-0 disabled:opacity-45"
              >
                {savingKey ? '...' : 'Activar IA'}
              </button>
            </div>
          </div>
        )}

        {/* Photo Picker Box */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={scanning}
          className="w-full rounded-[22px] bg-[#FE8616] text-white p-4 flex items-center justify-center gap-2.5 text-sm font-extrabold shadow-sm active:scale-[0.98] transition disabled:opacity-60"
        >
          <CameraPhotoIcon size={20} color="#FFFFFF" />
          {scanning
            ? hasAiKey
              ? 'Leyendo captura con IA Gemini...'
              : 'Leyendo captura de Mi Fitness...'
            : previewUrl
              ? 'Cambiar foto de Mi Fitness'
              : 'Elegir foto de Mi Fitness'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {previewUrl && (
          <div className="flex items-center gap-3 rounded-2xl bg-white p-2.5 border border-[#161618]/8">
            <img
              src={previewUrl}
              alt="Captura Mi Fitness"
              className="h-16 w-12 object-cover object-top rounded-xl border border-[#161618]/10 shrink-0"
            />
            <div className="min-w-0 text-xs">
              {scanning ? (
                <p className="font-extrabold text-[#7B46F8]">
                  {hasAiKey
                    ? 'IA Gemini leyendo km, tiempo, pulso, cadencia y zancada...'
                    : 'Extrayendo km, tiempo, pulso, cadencia y zancada...'}
                </p>
              ) : engineUsed ? (
                <>
                  <p className="font-extrabold text-[#161618]">
                    {engineUsed === 'gemini' ? '✨ Leído con IA Gemini' : 'Leído con OCR local'}
                  </p>
                  <p className="text-[#6B6A6E] mt-0.5">
                    Comprueba los números abajo y pulsa Guardar.
                  </p>
                </>
              ) : null}
            </div>
          </div>
        )}

        {scanError && (
          <p className="rounded-2xl bg-[#FFE5CC] text-[#9A3A00] px-3 py-2 text-xs font-semibold">
            {scanError}
          </p>
        )}

        {/* Review / Manual Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Título</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={140}
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Fecha</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Tipo</label>
              <div className="grid grid-cols-2 gap-1 bg-white rounded-2xl p-1 border border-[#161618]/10">
                <button
                  type="button"
                  onClick={() => setSurface('outdoor')}
                  className={`rounded-xl py-1.5 text-xs font-extrabold ${
                    surface === 'outdoor' ? 'bg-[#FE8616] text-white' : 'text-[#6B6A6E]'
                  }`}
                >
                  Aire libre
                </button>
                <button
                  type="button"
                  onClick={() => setSurface('treadmill')}
                  className={`rounded-xl py-1.5 text-xs font-extrabold ${
                    surface === 'treadmill' ? 'bg-[#7B46F8] text-white' : 'text-[#6B6A6E]'
                  }`}
                >
                  Cinta
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Km</label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                max="500"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                required
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-extrabold text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Minutos</label>
              <input
                type="number"
                min="0"
                max="1440"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                required
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-extrabold text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">Segundos</label>
              <input
                type="number"
                min="0"
                max="59"
                value={seconds}
                onChange={(e) => setSeconds(e.target.value)}
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-extrabold text-center"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 items-center">
            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">FC media (opcional)</label>
              <input
                type="number"
                min="40"
                max="240"
                value={avgHeartRate}
                onChange={(e) => setAvgHeartRate(e.target.value)}
                placeholder="Ej. 145"
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div className="rounded-2xl bg-white border border-[#161618]/8 px-3 py-2 text-center mt-5">
              <span className="text-[11px] font-bold text-[#6B6A6E] block">Ritmo calculado</span>
              <span className="font-mono text-sm font-black text-[#7B46F8]">
                {computedPace > 0 ? `${formatPace(computedPace)} /km` : '—'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">
                Cadencia (p/m)
              </label>
              <input
                type="number"
                min="60"
                max="260"
                value={cadenceSpm}
                onChange={(e) => setCadenceSpm(e.target.value)}
                placeholder="Ej. 156"
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6B6A6E] mb-1">
                Zancada (cm)
              </label>
              <input
                type="number"
                min="30"
                max="250"
                value={strideLengthCm}
                onChange={(e) => setStrideLengthCm(e.target.value)}
                placeholder="Ej. 92"
                className="w-full rounded-2xl bg-white border border-[#161618]/10 px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-2xl bg-white border border-[#161618]/10 px-3.5 py-2.5 text-xs font-extrabold cursor-pointer">
            <input
              type="checkbox"
              checked={isRace}
              onChange={(e) => setIsRace(e.target.checked)}
              className="accent-[#FF66A9] h-4 w-4"
            />
            <TrophyIcon size={15} color="#FF66A9" />
            Marcar como carrera oficial
          </label>

          <button
            type="submit"
            disabled={saving || scanning}
            className="w-full rounded-full bg-[#161618] text-[#D9FB5F] py-3.5 text-sm font-extrabold active:scale-[0.98] transition disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar carrera'}
          </button>
        </form>
      </div>
    </div>
  );
};
