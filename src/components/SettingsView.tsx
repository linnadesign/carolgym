import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Download, ExternalLink, LogIn, LogOut, Save, Sparkles } from 'lucide-react';
import { getStandaloneUrl } from '../firebase';
import type { UserSettings } from '../types';

interface SettingsViewProps {
  user: User | null;
  authFallbackVisible: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  userSettings: UserSettings | null;
  onSaveSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onImportInitialHistory: () => Promise<void>;
  importingHistory: boolean;
  onExportBackup: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  authFallbackVisible,
  onSignIn,
  onSignOut,
  userSettings,
  onSaveSettings,
  onImportInitialHistory,
  importingHistory,
  onExportBackup,
}) => {
  const [geminiKey, setGeminiKey] = useState(userSettings?.geminiApiKey || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setGeminiKey(userSettings?.geminiApiKey || '');
  }, [userSettings]);

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveSettings({ geminiApiKey: geminiKey.trim() });
      setSavedMsg('Configuración guardada.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Account card */}
      <section className="bento-card p-5 space-y-3">
        <h2 className="text-base font-extrabold">Tu cuenta</h2>
        {user ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Cuenta'}
                  className="h-11 w-11 rounded-full border border-[#161618]/10"
                />
              ) : (
                <div className="h-11 w-11 rounded-full bg-[#D9FB5F] text-[#161618] flex items-center justify-center font-black">
                  {(user.displayName || user.email || 'C')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-extrabold truncate">{user.displayName || 'Carol'}</p>
                <p className="text-xs text-[#6B6A6E] truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-full bg-[#FAF7F2] border border-[#161618]/10 px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" /> Salir
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-[#6B6A6E]">
              Inicia sesión con Google para guardar tus entrenos, capturas de running y peso en tu
              cuenta personal.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full rounded-full bg-[#161618] text-[#D9FB5F] py-3 text-sm font-extrabold inline-flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <LogIn className="h-4 w-4" /> Iniciar sesión con Google
            </button>
            {authFallbackVisible && (
              <a
                href={getStandaloneUrl().toString()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full rounded-full border border-[#161618]/15 py-2 text-xs font-bold text-[#7B46F8] flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Abrir en el navegador para iniciar sesión
              </a>
            )}
          </div>
        )}
      </section>

      {/* One-click import of August–December real history */}
      <section className="rounded-[26px] bg-[#D9FB5F] p-5 space-y-3">
        <h2 className="text-base font-black text-[#161618]">Tu historial real (ago–dic 2026)</h2>
        <p className="text-xs text-[#161618]/80 leading-relaxed">
          Guarda de golpe en tu cuenta tus <strong>35 entrenos de running</strong> (incluyendo tus{' '}
          <strong>3 carreras oficiales</strong>) y tus <strong>11 sesiones de gym</strong> con los
          pesos iniciales de Rutina 1. No duplica registros si ya los cargaste.
        </p>
        <button
          type="button"
          onClick={onImportInitialHistory}
          disabled={importingHistory}
          className="w-full rounded-full bg-[#161618] text-[#D9FB5F] py-3 text-xs font-extrabold active:scale-[0.98] disabled:opacity-50"
        >
          {importingHistory
            ? 'Cargando tu historial...'
            : userSettings?.historySeeded
              ? 'Volver a comprobar / completar historial'
              : 'Cargar mi historial real ahora'}
        </button>
      </section>

      {/* Optional free Gemini AI Vision key for instant screenshot reading */}
      <section className="bento-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#7B46F8]" />
          <h2 className="text-sm font-extrabold">Lectura de capturas de Mi Fitness</h2>
        </div>
        <p className="text-xs text-[#6B6A6E] leading-relaxed">
          El botón <strong>+ → Subir foto de running</strong> ya funciona gratis sin configurar
          nada. Si quieres lectura instantánea con IA al 100 % de precisión, puedes pegar aquí una
          clave gratuita de{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#7B46F8] underline font-bold"
          >
            Google AI Studio
          </a>{' '}
          (opcional, sin tarjeta).
        </p>
        <form onSubmit={handleSaveKey} className="flex gap-2">
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            maxLength={120}
            placeholder="Clave gratuita de AI Studio (opcional)"
            className="flex-1 rounded-full bg-[#FAF7F2] border border-[#161618]/10 px-3.5 py-2 text-xs font-bold"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#161618] text-white px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? '...' : 'Guardar'}
          </button>
        </form>
        {savedMsg && <p className="text-xs font-bold text-[#7B46F8]">{savedMsg}</p>}
      </section>

      {/* Install PWA + Export */}
      <section className="bento-card p-5 space-y-3">
        <h2 className="text-sm font-extrabold">Instalar en el móvil como app</h2>
        <p className="text-xs text-[#6B6A6E] leading-relaxed">
          <strong>iPhone (Safari):</strong> pulsa Compartir y elige{' '}
          <em>“Añadir a pantalla de inicio”</em>.
          <br />
          <strong>Android (Chrome):</strong> pulsa el menú ⋮ y elige{' '}
          <em>“Instalar aplicación”</em>.
        </p>
        <button
          type="button"
          onClick={onExportBackup}
          className="rounded-full bg-[#FAF7F2] border border-[#161618]/10 px-4 py-2.5 text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <Download className="h-3.5 w-3.5" /> Exportar copia de seguridad (JSON)
        </button>
      </section>
    </div>
  );
};
