import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Footprints,
  LogIn,
  LogOut,
  RefreshCw,
  Save,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { getStandaloneUrl } from '../firebase';
import type { StravaConfig } from '../types';
import { buildStravaAuthUrl } from '../utils/strava';

interface SettingsViewProps {
  user: User | null;
  authFallbackVisible: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  stravaConfig: StravaConfig | null;
  onSaveStravaConfig: (patch: Partial<StravaConfig>) => Promise<void>;
  onSyncStrava: () => Promise<void>;
  syncingStrava: boolean;
  demoMode: boolean;
  onToggleDemoMode: () => void;
  onExportBackup: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  authFallbackVisible,
  onSignIn,
  onSignOut,
  stravaConfig,
  onSaveStravaConfig,
  onSyncStrava,
  syncingStrava,
  demoMode,
  onToggleDemoMode,
  onExportBackup,
}) => {
  const [clientId, setClientId] = useState(stravaConfig?.clientId || '');
  const [clientSecret, setClientSecret] = useState(stravaConfig?.clientSecret || '');
  const [refreshToken, setRefreshToken] = useState(stravaConfig?.refreshToken || '');
  const [accessToken, setAccessToken] = useState(stravaConfig?.accessToken || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setClientId(stravaConfig?.clientId || '');
    setClientSecret(stravaConfig?.clientSecret || '');
    setRefreshToken(stravaConfig?.refreshToken || '');
    setAccessToken(stravaConfig?.accessToken || '');
  }, [stravaConfig]);

  const callbackDomain =
    typeof window !== 'undefined' ? window.location.hostname : 'linnadesign.github.io';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveStravaConfig({
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
        refreshToken: refreshToken.trim(),
        accessToken: accessToken.trim(),
      });
      setSavedMsg('Configuración de Strava guardada.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartOAuth = async () => {
    if (!clientId.trim() || !clientSecret.trim()) {
      setSavedMsg('Introduce primero tu Client ID y Client Secret de Strava y guarda.');
      return;
    }
    setSaving(true);
    try {
      await onSaveStravaConfig({
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
      });
      window.location.href = buildStravaAuthUrl(clientId.trim());
    } finally {
      setSaving(false);
    }
  };

  const isConnected = Boolean(stravaConfig?.refreshToken || stravaConfig?.accessToken);

  return (
    <div className="space-y-5 pb-4">
      {/* Account card */}
      <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4 space-y-3">
        <h2 className="text-sm font-bold text-white">Cuenta personal</h2>
        {user ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Usuario'}
                  className="h-10 w-10 rounded-full border border-slate-700"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-lime-400/20 text-lime-300 flex items-center justify-center font-bold">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {user.displayName || 'Atleta'}
                </p>
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" /> Salir
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-400">
              Inicia sesión con tu cuenta de Google para sincronizar tus entrenos, peso y carreras
              en la nube en todos tus dispositivos.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full rounded-xl bg-white text-slate-950 py-2.5 text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <LogIn className="h-4 w-4" />
              Iniciar sesión con Google
            </button>
            {authFallbackVisible && (
              <a
                href={getStandaloneUrl().toString()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full rounded-xl border border-slate-700 py-2 text-xs font-semibold text-sky-300 flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir en el navegador para iniciar sesión
              </a>
            )}
          </div>
        )}
      </section>

      {/* Strava integration */}
      <section className="rounded-2xl bg-[#11151f] border border-[#fc4c02]/35 p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Footprints className="h-4 w-4 text-[#fc4c02]" />
              Conexión con Strava (gratis)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Trae automáticamente las carreras que Mi Fitness sube a tu Strava.
            </p>
          </div>
          {isConnected && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Listo
            </span>
          )}
        </div>

        <ol className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
          <li>
            Abre{' '}
            <a
              href="https://www.strava.com/settings/api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#ff8652] underline font-medium"
            >
              strava.com/settings/api
            </a>{' '}
            y crea tu app personal (es gratuita).
          </li>
          <li>
            En <strong>Authorization Callback Domain</strong> escribe exactamente:{' '}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 text-lime-300">
              {callbackDomain}
            </code>
          </li>
          <li>
            Copia aquí abajo tu <strong>Client ID</strong> y <strong>Client Secret</strong> y pulsa{' '}
            <strong>Conectar con Strava</strong>.
          </li>
        </ol>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Client ID</label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                maxLength={40}
                placeholder="Ej. 142857"
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-[#fc4c02] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Client Secret</label>
              <input
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                maxLength={120}
                placeholder="Tu Client Secret de Strava"
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-[#fc4c02] focus:outline-none"
              />
            </div>
          </div>

          <details className="rounded-xl bg-slate-900/50 border border-slate-800 p-3">
            <summary className="text-xs font-medium text-slate-300 cursor-pointer">
              Opciones avanzadas (Refresh Token / Access Token manual)
            </summary>
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Refresh Token (se rellena solo al conectar)
                </label>
                <input
                  type="password"
                  value={refreshToken}
                  onChange={(e) => setRefreshToken(e.target.value)}
                  maxLength={250}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Access Token (opcional para pruebas rápidas)
                </label>
                <input
                  type="password"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  maxLength={250}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          </details>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleStartOAuth}
              disabled={saving}
              className="flex-1 rounded-xl bg-[#fc4c02] py-2.5 px-4 text-sm font-bold text-white flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <ExternalLink className="h-4 w-4" />
              Conectar con Strava
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? '...' : 'Guardar'}
            </button>
            {isConnected && (
              <button
                type="button"
                onClick={onSyncStrava}
                disabled={syncingStrava}
                className="rounded-xl bg-lime-400/15 border border-lime-400/35 px-4 py-2.5 text-xs font-semibold text-lime-300 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingStrava ? 'animate-spin' : ''}`} />
                Sincronizar
              </button>
            )}
          </div>

          {savedMsg && <p className="text-xs text-lime-300">{savedMsg}</p>}
        </form>
      </section>

      {/* Install PWA tip */}
      <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4 space-y-2">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-sky-400" />
          Instalar en el móvil como app
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          <strong>En iPhone (Safari):</strong> pulsa el icono de Compartir y elige{' '}
          <em>“Añadir a pantalla de inicio”</em>.<br />
          <strong>En Android (Chrome):</strong> pulsa el menú ⋮ y elige{' '}
          <em>“Instalar aplicación”</em> o <em>“Añadir a pantalla de inicio”</em>.
        </p>
      </section>

      {/* Demo mode & backup */}
      <section className="rounded-2xl bg-[#11151f] border border-slate-800/80 p-4 space-y-3">
        <h2 className="text-sm font-bold text-white">Datos y vista previa</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onToggleDemoMode}
            className={`flex-1 rounded-xl border px-3.5 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
              demoMode
                ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {demoMode ? 'Salir de datos de ejemplo' : 'Ver datos de ejemplo'}
          </button>
          <button
            type="button"
            onClick={onExportBackup}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar JSON
          </button>
        </div>
      </section>
    </div>
  );
};
