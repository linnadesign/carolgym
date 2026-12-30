import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AlertCircle,
  BarChart3,
  Dumbbell,
  ExternalLink,
  Footprints,
  LogIn,
  Scale,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { GymView } from './components/GymView';
import { RunningView } from './components/RunningView';
import { SettingsView } from './components/SettingsView';
import { WeightView } from './components/WeightView';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedIframe,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import type {
  CustomExercise,
  MuscleGroup,
  Run,
  StravaConfig,
  TabId,
  WeightEntry,
  Workout,
} from './types';
import { generateDemoDataset } from './utils/demoData';
import { exchangeStravaCode, fetchStravaRuns } from './utils/strava';

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Tablero', icon: BarChart3 },
  { id: 'gym', label: 'Gym', icon: Dumbbell },
  { id: 'running', label: 'Running', icon: Footprints },
  { id: 'weight', label: 'Peso', icon: Scale },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authFallbackVisible, setAuthFallbackVisible] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [openNewWorkout, setOpenNewWorkout] = useState(false);

  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [stravaConfig, setStravaConfig] = useState<StravaConfig | null>(null);

  const [demoMode, setDemoMode] = useState(false);
  const [syncingStrava, setSyncingStrava] = useState(false);
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const handledStravaCodeRef = useRef<string | null>(null);

  const demoData = useMemo(() => generateDemoDataset(), []);

  const showToast = useCallback((type: 'error' | 'success', text: string) => {
    setBanner({ type, text });
  }, []);

  // Auth + scoped Firestore listeners
  useEffect(() => {
    let unsubs: Unsubscribe[] = [];

    const clearListeners = () => {
      unsubs.forEach((u) => u());
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      clearListeners();
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setWorkouts([]);
        setRuns([]);
        setWeights([]);
        setCustomExercises([]);
        setStravaConfig(null);
        return;
      }

      setDemoMode(false);
      const uid = currentUser.uid;

      const uWorkouts = onSnapshot(
        query(collection(db, 'workouts'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Workout, 'id'>) }));
          items.sort((a, b) => b.date.localeCompare(a.date));
          setWorkouts(items);
        },
        (err) => {
          showToast('error', 'No se pudieron cargar los entrenamientos. Revisa permisos de la base de datos.');
          try {
            handleFirestoreError(err, OperationType.LIST, 'workouts');
          } catch {
            // logged
          }
        }
      );

      const uRuns = onSnapshot(
        query(collection(db, 'runs'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Run, 'id'>) }));
          items.sort((a, b) => b.date.localeCompare(a.date));
          setRuns(items);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'runs');
          } catch {
            // logged
          }
        }
      );

      const uWeights = onSnapshot(
        query(collection(db, 'weights'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<WeightEntry, 'id'>),
          }));
          items.sort((a, b) => b.date.localeCompare(a.date));
          setWeights(items);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'weights');
          } catch {
            // logged
          }
        }
      );

      const uCustom = onSnapshot(
        query(collection(db, 'customExercises'), where('ownerId', '==', uid)),
        (snap) => {
          setCustomExercises(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomExercise, 'id'>) }))
          );
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'customExercises');
          } catch {
            // logged
          }
        }
      );

      const uStrava = onSnapshot(
        doc(db, 'stravaConfigs', uid),
        (snap) => {
          if (snap.exists()) {
            setStravaConfig(snap.data() as StravaConfig);
          } else {
            setStravaConfig(null);
          }
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, `stravaConfigs/${uid}`);
          } catch {
            // logged
          }
        }
      );

      unsubs = [uWorkouts, uRuns, uWeights, uCustom, uStrava];
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, [showToast]);

  const handleGoogleSignIn = useCallback(async (): Promise<User | null> => {
    try {
      if (isEmbeddedIframe()) {
        setAuthFallbackVisible(true);
      }
      const signedIn = await signInWithGoogle();
      setAuthFallbackVisible(false);
      return signedIn;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setAuthFallbackVisible(true);
      }
      showToast(
        'error',
        code === 'auth/unauthorized-domain'
          ? 'Dominio aún propagándose en inicio de sesión. Espera unos segundos y recarga.'
          : 'No se pudo completar el inicio de sesión con Google.'
      );
      return null;
    }
  }, [showToast]);

  const requireSignedInUser = useCallback(async (): Promise<User> => {
    if (auth.currentUser) return auth.currentUser;
    const signed = await handleGoogleSignIn();
    if (!signed) {
      throw new Error('Necesitas iniciar sesión con Google para guardar tus datos.');
    }
    return signed;
  }, [handleGoogleSignIn]);

  // Save Strava config
  const handleSaveStravaConfig = useCallback(
    async (patch: Partial<StravaConfig>) => {
      const current = await requireSignedInUser();
      const now = new Date().toISOString();
      const payload: StravaConfig = {
        ...(stravaConfig || {}),
        ...patch,
        ownerId: current.uid,
        updatedAt: now,
      };
      // Remove undefined fields for Firestore
      const clean = Object.fromEntries(
        Object.entries(payload).filter(([, v]) => v !== undefined)
      );
      try {
        await setDoc(doc(db, 'stravaConfigs', current.uid), clean, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `stravaConfigs/${current.uid}`);
      }
    },
    [requireSignedInUser, stravaConfig]
  );

  // Import runs (deduplicating by stravaId)
  const handleImportRuns = useCallback(
    async (incoming: Omit<Run, 'id' | 'ownerId' | 'createdAt'>[]): Promise<number> => {
      const current = await requireSignedInUser();
      const existingStravaIds = new Set(runs.map((r) => r.stravaId).filter(Boolean));
      let added = 0;
      const now = new Date().toISOString();

      for (const run of incoming) {
        if (run.stravaId && existingStravaIds.has(run.stravaId)) continue;
        const clean = Object.fromEntries(
          Object.entries({
            ...run,
            ownerId: current.uid,
            createdAt: now,
          }).filter(([, v]) => v !== undefined)
        );
        try {
          await addDoc(collection(db, 'runs'), clean);
          if (run.stravaId) existingStravaIds.add(run.stravaId);
          added += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'runs');
        }
      }
      return added;
    },
    [requireSignedInUser, runs]
  );

  // Sync runs from Strava
  const handleSyncStrava = useCallback(
    async (overrideConfig?: StravaConfig) => {
      const cfg = overrideConfig || stravaConfig;
      if (!cfg || (!cfg.refreshToken && !cfg.accessToken)) {
        setActiveTab('settings');
        showToast('error', 'Configura primero tus credenciales de Strava en Ajustes.');
        return;
      }
      setSyncingStrava(true);
      try {
        const { runs: fetched, updatedTokens } = await fetchStravaRuns(cfg);
        const added = await handleImportRuns(fetched);
        await handleSaveStravaConfig({
          ...(updatedTokens || {}),
          lastSyncedAt: new Date().toISOString(),
        });
        showToast(
          'success',
          added > 0
            ? `Strava sincronizado: ${added} carreras nuevas importadas.`
            : `Strava al día (${fetched.length} carreras revisadas).`
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Error al sincronizar con Strava.'
        );
      } finally {
        setSyncingStrava(false);
      }
    },
    [stravaConfig, handleImportRuns, handleSaveStravaConfig, showToast]
  );

  // Automatically handle Strava OAuth ?code=... callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (!code || handledStravaCodeRef.current === code) return;
    if (!user || !stravaConfig?.clientId || !stravaConfig?.clientSecret) return;

    handledStravaCodeRef.current = code;
    (async () => {
      setSyncingStrava(true);
      try {
        const tokenData = await exchangeStravaCode(
          stravaConfig.clientId!,
          stravaConfig.clientSecret!,
          code
        );
        const athleteName = [tokenData.athlete?.firstname, tokenData.athlete?.lastname]
          .filter(Boolean)
          .join(' ');
        const updated: StravaConfig = {
          ...stravaConfig,
          ownerId: user.uid,
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          expiresAt: tokenData.expires_at,
          athleteName: athleteName || stravaConfig.athleteName,
          updatedAt: new Date().toISOString(),
        };
        await handleSaveStravaConfig(updated);
        // Clean URL
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('code');
        cleanUrl.searchParams.delete('scope');
        cleanUrl.searchParams.delete('state');
        window.history.replaceState({}, '', cleanUrl.toString());
        await handleSyncStrava(updated);
        setActiveTab('running');
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'No se pudo completar la conexión con Strava.'
        );
      } finally {
        setSyncingStrava(false);
      }
    })();
  }, [user, stravaConfig, handleSaveStravaConfig, handleSyncStrava, showToast]);

  // CRUD handlers
  const handleSaveWorkout = async (
    data: Omit<Workout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    editingId?: string
  ) => {
    const current = await requireSignedInUser();
    const now = new Date().toISOString();
    const clean = Object.fromEntries(
      Object.entries({
        ...data,
        ownerId: current.uid,
        updatedAt: now,
      }).filter(([, v]) => v !== undefined)
    );

    try {
      if (editingId) {
        const existing = workouts.find((w) => w.id === editingId);
        await setDoc(doc(db, 'workouts', editingId), {
          ...clean,
          createdAt: existing?.createdAt || now,
        });
        showToast('success', 'Entreno actualizado.');
      } else {
        await addDoc(collection(db, 'workouts'), {
          ...clean,
          createdAt: now,
        });
        showToast('success', '¡Entreno guardado!');
      }
    } catch (err) {
      showToast('error', 'Error al guardar el entreno.');
      handleFirestoreError(err, OperationType.WRITE, 'workouts');
    }
  };

  const handleDeleteWorkout = async (id: string) => {
    if (demoMode) return;
    await requireSignedInUser();
    try {
      await deleteDoc(doc(db, 'workouts', id));
      showToast('success', 'Entreno eliminado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `workouts/${id}`);
    }
  };

  const handleAddCustomExercise = async (name: string, muscleGroup: MuscleGroup) => {
    const current = await requireSignedInUser();
    try {
      await addDoc(collection(db, 'customExercises'), {
        ownerId: current.uid,
        name: name.slice(0, 80),
        muscleGroup,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'customExercises');
    }
  };

  const handleAddRun = async (run: Omit<Run, 'id' | 'ownerId' | 'createdAt'>) => {
    const added = await handleImportRuns([run]);
    if (added > 0) showToast('success', 'Carrera guardada.');
  };

  const handleDeleteRun = async (id: string) => {
    if (demoMode) return;
    await requireSignedInUser();
    try {
      await deleteDoc(doc(db, 'runs', id));
      showToast('success', 'Carrera eliminada.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `runs/${id}`);
    }
  };

  const handleAddWeight = async (entry: Omit<WeightEntry, 'id' | 'ownerId' | 'createdAt'>) => {
    const current = await requireSignedInUser();
    const clean = Object.fromEntries(
      Object.entries({
        ...entry,
        ownerId: current.uid,
        createdAt: new Date().toISOString(),
      }).filter(([, v]) => v !== undefined)
    );
    try {
      await addDoc(collection(db, 'weights'), clean);
      showToast('success', 'Peso registrado.');
    } catch (err) {
      showToast('error', 'Error al guardar el peso.');
      handleFirestoreError(err, OperationType.CREATE, 'weights');
    }
  };

  const handleDeleteWeight = async (id: string) => {
    if (demoMode) return;
    await requireSignedInUser();
    try {
      await deleteDoc(doc(db, 'weights', id));
      showToast('success', 'Registro de peso eliminado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `weights/${id}`);
    }
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workouts,
      runs,
      weights,
      customExercises,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carolgym-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayedWorkouts = demoMode ? demoData.workouts : workouts;
  const displayedRuns = demoMode ? demoData.runs : runs;
  const displayedWeights = demoMode ? demoData.weights : weights;

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#090b10]/90 backdrop-blur-md border-b border-slate-800/80 safe-pt">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="CarolGym" className="h-8 w-8 rounded-xl" />
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
                CarolGym
              </h1>
              <p className="text-[11px] text-slate-400 mt-0.5">Gym · Running · Peso</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!user && authReady && (
              <button
                type="button"
                onClick={() => setDemoMode((d) => !d)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 border ${
                  demoMode
                    ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {demoMode ? 'Demo' : 'Demo'}
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="flex items-center gap-2 rounded-full bg-slate-900 border border-slate-700/80 pl-1 pr-2.5 py-1"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Cuenta'}
                    className="h-6 w-6 rounded-full"
                  />
                ) : (
                  <span className="h-6 w-6 rounded-full bg-lime-400/20 text-lime-300 text-xs font-bold flex items-center justify-center">
                    {(user.displayName || 'C')[0]}
                  </span>
                )}
                <span className="text-xs font-medium text-slate-200 max-w-[90px] truncate hidden sm:inline">
                  {user.displayName?.split(' ')[0] || 'Cuenta'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="rounded-xl bg-white text-slate-950 px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 active:scale-[0.98]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Entrar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Banners */}
      <div className="max-w-5xl w-full mx-auto px-4 pt-3 space-y-2">
        {demoMode && (
          <div className="rounded-xl bg-violet-500/15 border border-violet-400/35 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-violet-200">
            <span>
              Viendo <strong>datos de ejemplo</strong>. Inicia sesión con Google para guardar tus
              propios entrenos.
            </span>
            <button
              type="button"
              onClick={() => setDemoMode(false)}
              className="text-violet-300 underline shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {authFallbackVisible && !user && (
          <div className="rounded-xl bg-sky-500/15 border border-sky-400/35 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-sky-200">
            <span>Si la ventana de Google fue bloqueada, ábrela en tu navegador:</span>
            <a
              href={getStandaloneUrl().toString()}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1 font-bold text-white underline"
            >
              Abrir <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        {banner && (
          <div
            role="alert"
            className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs border ${
              banner.type === 'error'
                ? 'bg-red-500/15 border-red-500/40 text-red-200'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{banner.text}</span>
            </div>
            <button type="button" onClick={() => setBanner(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 pt-3 pb-24">
        {activeTab === 'dashboard' && (
          <DashboardView
            workouts={displayedWorkouts}
            runs={displayedRuns}
            weights={displayedWeights}
            onQuickAddWorkout={() => {
              setOpenNewWorkout(true);
              setActiveTab('gym');
            }}
            onQuickAddWeight={() => setActiveTab('weight')}
            onQuickSyncStrava={() => {
              if (stravaConfig?.refreshToken || stravaConfig?.accessToken) {
                handleSyncStrava();
              } else {
                setActiveTab('settings');
              }
            }}
            stravaConnected={Boolean(stravaConfig?.refreshToken || stravaConfig?.accessToken)}
            syncingStrava={syncingStrava}
          />
        )}

        {activeTab === 'gym' && (
          <GymView
            workouts={displayedWorkouts}
            customExercises={customExercises}
            onSaveWorkout={handleSaveWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            onAddCustomExercise={handleAddCustomExercise}
            openNewOnMount={openNewWorkout}
            onConsumedOpenNew={() => setOpenNewWorkout(false)}
          />
        )}

        {activeTab === 'running' && (
          <RunningView
            runs={displayedRuns}
            stravaConfig={stravaConfig}
            syncingStrava={syncingStrava}
            onSyncStrava={() => handleSyncStrava()}
            onOpenSettings={() => setActiveTab('settings')}
            onAddRun={handleAddRun}
            onImportRuns={handleImportRuns}
            onDeleteRun={handleDeleteRun}
          />
        )}

        {activeTab === 'weight' && (
          <WeightView
            weights={displayedWeights}
            onAddWeight={handleAddWeight}
            onDeleteWeight={handleDeleteWeight}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            user={user}
            authFallbackVisible={authFallbackVisible}
            onSignIn={async () => {
              await handleGoogleSignIn();
            }}
            onSignOut={signOutUser}
            stravaConfig={stravaConfig}
            onSaveStravaConfig={handleSaveStravaConfig}
            onSyncStrava={() => handleSyncStrava()}
            syncingStrava={syncingStrava}
            demoMode={demoMode}
            onToggleDemoMode={() => setDemoMode((d) => !d)}
            onExportBackup={handleExportBackup}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0d1018]/95 backdrop-blur-lg border-t border-slate-800/90 safe-pb">
        <div className="max-w-lg mx-auto grid grid-cols-5 px-2 pt-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? 'text-lime-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'scale-110' : ''} transition-transform`} />
                <span className="text-[10px] font-semibold mt-1">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
