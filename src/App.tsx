import { useCallback, useEffect, useState } from 'react';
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
import { AlertCircle, ExternalLink, LogIn, LogOut, X } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { GymView } from './components/GymView';
import {
  BrandFlowerIcon,
  CameraPhotoIcon,
  DropletBadgeIcon,
  GymNavIcon,
  HomeNavIcon,
  PeriodNavIcon,
  PlusFabIcon,
  RunningNavIcon,
  WeightNavIcon,
} from './components/Icons';
import { PeriodView } from './components/PeriodView';
import { PhotoRunModal } from './components/PhotoRunModal';
import { RunningView } from './components/RunningView';
import { WeightView } from './components/WeightView';
import { INITIAL_RUNS, INITIAL_WORKOUTS } from './data/initialHistory';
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
  PeriodEntry,
  RoutineId,
  Run,
  TabId,
  UserSettings,
  WeightEntry,
  Workout,
} from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authFallbackVisible, setAuthFallbackVisible] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [startRoutineSignal, setStartRoutineSignal] = useState<RoutineId | null>(null);

  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [periods, setPeriods] = useState<PeriodEntry[]>([]);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [importingHistory, setImportingHistory] = useState(false);

  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const showToast = useCallback((type: 'error' | 'success', text: string) => {
    setBanner({ type, text });
  }, []);

  // Scoped Firestore listeners ONLY when authenticated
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
        setPeriods([]);
        setUserSettings(null);
        setDataLoaded(false);
        return;
      }

      const uid = currentUser.uid;
      let loadedCount = 0;
      const markLoaded = () => {
        loadedCount += 1;
        if (loadedCount >= 3) setDataLoaded(true);
      };

      const uWorkouts = onSnapshot(
        query(collection(db, 'workouts'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Workout, 'id'>) }));
          items.sort((a, b) => b.date.localeCompare(a.date));
          setWorkouts(items);
          markLoaded();
        },
        (err) => {
          showToast('error', 'No se pudieron cargar los entrenos.');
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
          markLoaded();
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
          markLoaded();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'weights');
          } catch {
            // logged
          }
        }
      );

      const uPeriods = onSnapshot(
        query(collection(db, 'periods'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PeriodEntry, 'id'>),
          }));
          items.sort((a, b) => b.startDate.localeCompare(a.startDate));
          setPeriods(items);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'periods');
          } catch {
            // logged
          }
        }
      );

      const uSettings = onSnapshot(
        doc(db, 'userSettings', uid),
        (snap) => {
          setUserSettings(snap.exists() ? (snap.data() as UserSettings) : null);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, `userSettings/${uid}`);
          } catch {
            // logged
          }
        }
      );

      unsubs = [uWorkouts, uRuns, uWeights, uPeriods, uSettings];
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, [showToast]);

  const handleGoogleSignIn = useCallback(async (): Promise<User | null> => {
    try {
      if (isEmbeddedIframe()) setAuthFallbackVisible(true);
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
      showToast('error', 'No se pudo completar el inicio de sesión con Google.');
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

  const handleSaveSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const current = await requireSignedInUser();
      const now = new Date().toISOString();
      const clean = Object.fromEntries(
        Object.entries({
          ...(userSettings || {}),
          ...patch,
          ownerId: current.uid,
          updatedAt: now,
        }).filter(([, v]) => v !== undefined)
      );
      try {
        await setDoc(doc(db, 'userSettings', current.uid), clean, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `userSettings/${current.uid}`);
      }
    },
    [requireSignedInUser, userSettings]
  );

  // Import Carol's real August–December history into Firestore (deduplicated by date+title)
  const handleImportInitialHistory = useCallback(async () => {
    const current = await requireSignedInUser();
    setImportingHistory(true);
    try {
      const existingRunKeys = new Set(runs.map((r) => `${r.date}|${r.distanceKm}`));
      const existingWorkoutKeys = new Set(workouts.map((w) => `${w.date}|${w.title}`));
      let addedRuns = 0;
      let addedWorkouts = 0;

      for (const r of INITIAL_RUNS) {
        const key = `${r.date}|${r.distanceKm}`;
        if (existingRunKeys.has(key)) continue;
        const clean = Object.fromEntries(
          Object.entries({ ...r, ownerId: current.uid }).filter(([, v]) => v !== undefined)
        );
        await addDoc(collection(db, 'runs'), clean);
        existingRunKeys.add(key);
        addedRuns += 1;
      }

      for (const w of INITIAL_WORKOUTS) {
        const key = `${w.date}|${w.title}`;
        if (existingWorkoutKeys.has(key)) continue;
        const clean = Object.fromEntries(
          Object.entries({ ...w, ownerId: current.uid }).filter(([, v]) => v !== undefined)
        );
        await addDoc(collection(db, 'workouts'), clean);
        existingWorkoutKeys.add(key);
        addedWorkouts += 1;
      }

      await handleSaveSettings({ historySeeded: true });
      showToast(
        'success',
        addedRuns + addedWorkouts > 0
          ? `Historial cargado: ${addedRuns} carreras y ${addedWorkouts} sesiones de gym.`
          : 'Tu historial ya estaba completamente cargado.'
      );
    } catch (err) {
      showToast('error', 'Error al cargar el historial.');
      handleFirestoreError(err, OperationType.CREATE, 'runs');
    } finally {
      setImportingHistory(false);
    }
  }, [requireSignedInUser, runs, workouts, handleSaveSettings, showToast]);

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
        await addDoc(collection(db, 'workouts'), { ...clean, createdAt: now });
        showToast('success', '¡Entreno guardado! Próximas subidas de peso recalculadas.');
      }
    } catch (err) {
      showToast('error', 'Error al guardar el entreno.');
      handleFirestoreError(err, OperationType.WRITE, 'workouts');
    }
  };

  const handleDeleteWorkout = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'workouts', id));
      showToast('success', 'Entreno eliminado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `workouts/${id}`);
    }
  };

  const handleSaveRun = async (run: Omit<Run, 'id' | 'ownerId' | 'createdAt'>) => {
    const current = await requireSignedInUser();
    const clean = Object.fromEntries(
      Object.entries({
        ...run,
        ownerId: current.uid,
        createdAt: new Date().toISOString(),
      }).filter(([, v]) => v !== undefined)
    );
    try {
      await addDoc(collection(db, 'runs'), clean);
      showToast('success', run.isRace ? 'Carrera oficial guardada.' : 'Entreno de running guardado.');
      setActiveTab('running');
    } catch (err) {
      showToast('error', 'Error al guardar la carrera.');
      handleFirestoreError(err, OperationType.CREATE, 'runs');
    }
  };

  const handleToggleRace = async (run: Run) => {
    if (!user) {
      await handleGoogleSignIn();
      return;
    }
    const clean = Object.fromEntries(
      Object.entries({
        ...run,
        isRace: !run.isRace,
      }).filter(([k, v]) => k !== 'id' && v !== undefined)
    );
    try {
      await setDoc(doc(db, 'runs', run.id), clean);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `runs/${run.id}`);
    }
  };

  const handleUpdateRunMetrics = async (
    run: Run,
    patch: { cadenceSpm?: number; strideLengthCm?: number; avgHeartRate?: number }
  ) => {
    if (!user) return;
    const merged: Record<string, unknown> = { ...run };
    delete merged.id;
    if (patch.cadenceSpm !== undefined) merged.cadenceSpm = patch.cadenceSpm;
    else delete merged.cadenceSpm;
    if (patch.strideLengthCm !== undefined) merged.strideLengthCm = patch.strideLengthCm;
    else delete merged.strideLengthCm;
    if (patch.avgHeartRate !== undefined) merged.avgHeartRate = patch.avgHeartRate;
    else delete merged.avgHeartRate;

    const clean = Object.fromEntries(
      Object.entries(merged).filter(([, v]) => v !== undefined)
    );
    try {
      await setDoc(doc(db, 'runs', run.id), clean);
      showToast('success', 'Cadencia y zancada actualizadas.');
    } catch (err) {
      showToast('error', 'No se pudieron actualizar los datos de la carrera.');
      handleFirestoreError(err, OperationType.UPDATE, `runs/${run.id}`);
    }
  };

  const handleDeleteRun = async (id: string) => {
    if (!user) return;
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
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'weights', id));
      showToast('success', 'Registro de peso eliminado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `weights/${id}`);
    }
  };

  const handleSavePeriod = async (
    data: { startDate: string; endDate?: string; notes?: string },
    editingId?: string
  ) => {
    const current = await requireSignedInUser();
    const now = new Date().toISOString();
    const clean = Object.fromEntries(
      Object.entries({
        startDate: data.startDate,
        ...(data.endDate ? { endDate: data.endDate } : {}),
        ...(data.notes ? { notes: data.notes } : {}),
        ownerId: current.uid,
        updatedAt: now,
      }).filter(([, v]) => v !== undefined)
    );
    try {
      if (editingId) {
        const existing = periods.find((p) => p.id === editingId);
        await setDoc(doc(db, 'periods', editingId), {
          ...clean,
          createdAt: existing?.createdAt || now,
        });
        showToast('success', 'Regla actualizada.');
      } else {
        await addDoc(collection(db, 'periods'), { ...clean, createdAt: now });
        showToast('success', 'Regla guardada y marcada en tu calendario y entrenos.');
      }
    } catch (err) {
      showToast('error', 'Error al guardar la regla.');
      handleFirestoreError(err, OperationType.WRITE, 'periods');
    }
  };

  const handleDeletePeriod = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'periods', id));
      showToast('success', 'Registro de regla eliminado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `periods/${id}`);
    }
  };

  const showSeedPrompt =
    Boolean(user) &&
    user?.email?.toLowerCase() === 'carolinamartcar@gmail.com' &&
    dataLoaded &&
    (runs.length === 0 || workouts.length === 0);

  // Loading state while verifying session (prevents flash of content)
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#161618] flex flex-col items-center justify-center p-6">
        <div className="h-14 w-14 rounded-2xl bg-[#161618] flex items-center justify-center shadow-lg animate-pulse">
          <BrandFlowerIcon className="h-8 w-8" />
        </div>
        <p className="mt-4 text-xs font-extrabold text-[#6B6A6E]">Cargando tu espacio...</p>
      </div>
    );
  }

  // Mandatory Login Gate: nobody can see the app without signing in first
  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#161618] flex flex-col items-center justify-center p-5 safe-pt safe-pb">
        <div className="w-full max-w-sm bento-card p-6 sm:p-7 relative overflow-hidden space-y-6">
          <svg
            viewBox="0 0 80 80"
            className="h-28 w-28 absolute -right-7 -top-7 opacity-20 pointer-events-none"
            fill="#FF66A9"
          >
            <circle cx="40" cy="18" r="14" />
            <circle cx="60" cy="33" r="14" />
            <circle cx="52" cy="56" r="14" />
            <circle cx="28" cy="56" r="14" />
            <circle cx="20" cy="33" r="14" />
          </svg>

          <div className="relative space-y-3 text-center">
            <div className="mx-auto h-16 w-16 rounded-[22px] bg-[#161618] flex items-center justify-center shadow-md">
              <BrandFlowerIcon className="h-9 w-9" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[#161618]">CarolGym</h1>
              <p className="text-xs font-semibold text-[#6B6A6E] mt-1">
                Tu espacio privado de entrenos, running, peso y ciclo
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              <span className="rounded-full bg-[#D9FB5F] text-[#161618] px-3 py-1 text-[11px] font-extrabold">
                Gym
              </span>
              <span className="rounded-full bg-[#FE8616] text-white px-3 py-1 text-[11px] font-extrabold">
                Running
              </span>
              <span className="rounded-full bg-[#FF66A9] text-white px-3 py-1 text-[11px] font-extrabold">
                Peso
              </span>
              <span className="rounded-full bg-[#FFE4EC] text-[#BE123C] px-3 py-1 text-[11px] font-extrabold">
                Regla
              </span>
            </div>
          </div>

          {banner && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FFE5CC] text-[#9A3A00] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold"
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

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full rounded-full bg-[#161618] text-[#D9FB5F] py-3.5 px-5 text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-black/15 active:scale-[0.98] transition"
            >
              <LogIn className="h-4 w-4" /> Iniciar sesión con Google
            </button>

            {authFallbackVisible && (
              <a
                href={getStandaloneUrl().toString()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full rounded-full bg-[#FAF7F2] border border-[#7B46F8]/30 py-2.5 px-4 text-xs font-extrabold text-[#7B46F8] flex items-center justify-center gap-1.5"
              >
                Abrir en el navegador para iniciar sesión <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <p className="text-center text-[11px] font-semibold text-[#6B6A6E]">
            Acceso privado · Inicia sesión para ver y guardar tus datos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#161618] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/92 backdrop-blur-md border-b border-[#161618]/5 safe-pt">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-3 text-left"
          >
            <div className="h-10 w-10 rounded-2xl bg-[#161618] flex items-center justify-center shadow-sm shrink-0">
              <BrandFlowerIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight leading-none text-[#161618]">
                CarolGym
              </h1>
              <p className="text-xs text-[#6B6A6E] font-medium mt-0.5">
                Hola {user.displayName?.split(' ')[0] || 'Carol'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={signOutUser}
              className="rounded-full bg-white border border-[#161618]/10 px-3 py-2 text-xs font-extrabold text-[#161618] inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" /> Salir
            </button>
          </div>
        </div>
      </header>

      {/* Banners */}
      <div className="max-w-5xl w-full mx-auto px-4 pt-3 space-y-2">
        {showSeedPrompt && (
          <div className="rounded-[22px] bg-[#D9FB5F] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#161618]">
              {runs.length > 0 && workouts.length === 0
                ? 'Faltan por cargar tus 11 sesiones de Gym y los pesos iniciales de Rutina 1.'
                : '¿Cargamos tu historial real (35 carreras + 11 sesiones de gym)?'}
            </span>
            <button
              type="button"
              onClick={handleImportInitialHistory}
              disabled={importingHistory}
              className="rounded-full bg-[#161618] text-[#D9FB5F] px-3.5 py-1.5 font-extrabold disabled:opacity-50"
            >
              {importingHistory
                ? 'Cargando...'
                : runs.length > 0 && workouts.length === 0
                  ? 'Cargar rutinas de Gym'
                  : 'Cargar historial'}
            </button>
          </div>
        )}

        {banner && (
          <div
            role="alert"
            className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold shadow-sm ${
              banner.type === 'error'
                ? 'bg-[#FFE5CC] text-[#9A3A00]'
                : 'bg-[#161618] text-[#D9FB5F]'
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
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 pt-3 pb-28">
        {activeTab === 'dashboard' && (
          <DashboardView
            workouts={workouts}
            runs={runs}
            weights={weights}
            periods={periods}
            onStartRoutine={(id) => {
              setStartRoutineSignal(id);
              setActiveTab('gym');
            }}
            onGoRunning={() => setActiveTab('running')}
            onGoWeight={() => setActiveTab('weight')}
            onGoGym={() => setActiveTab('gym')}
          />
        )}

        {activeTab === 'gym' && (
          <GymView
            workouts={workouts}
            periods={periods}
            onSaveWorkout={handleSaveWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            startRoutineSignal={startRoutineSignal}
            onConsumedStartSignal={() => setStartRoutineSignal(null)}
          />
        )}

        {activeTab === 'running' && (
          <RunningView
            runs={runs}
            periods={periods}
            onToggleRace={handleToggleRace}
            onUpdateRunMetrics={handleUpdateRunMetrics}
            onDeleteRun={handleDeleteRun}
            onOpenPhotoModal={() => setPhotoModalOpen(true)}
          />
        )}

        {activeTab === 'weight' && (
          <WeightView
            weights={weights}
            onAddWeight={handleAddWeight}
            onDeleteWeight={handleDeleteWeight}
          />
        )}

        {activeTab === 'period' && (
          <PeriodView
            periods={periods}
            workouts={workouts}
            runs={runs}
            onSavePeriod={handleSavePeriod}
            onDeletePeriod={handleDeletePeriod}
          />
        )}
      </main>

      {/* Floating 5-Tab Dark Pill Bottom Nav + Hot Pink + FAB */}
      <div className="fixed bottom-4 inset-x-0 z-30 px-3 pointer-events-none safe-pb">
        <div className="max-w-md mx-auto flex items-center gap-2.5 pointer-events-auto">
          <nav className="flex-1 bg-[#161618] text-white rounded-full px-2 py-2 shadow-2xl shadow-black/25">
            <div className="grid grid-cols-5 items-center">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="flex flex-col items-center justify-center py-1 rounded-full transition"
                style={{ color: activeTab === 'dashboard' ? '#D9FB5F' : 'rgba(255,255,255,0.62)' }}
              >
                <HomeNavIcon active={activeTab === 'dashboard'} className="h-5 w-5" />
                <span className="text-[10px] font-extrabold mt-0.5 leading-none">Inicio</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('gym')}
                className="flex flex-col items-center justify-center py-1 rounded-full transition"
                style={{ color: activeTab === 'gym' ? '#D9FB5F' : 'rgba(255,255,255,0.62)' }}
              >
                <GymNavIcon active={activeTab === 'gym'} className="h-5 w-5" />
                <span className="text-[10px] font-extrabold mt-0.5 leading-none">Gym</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('running')}
                className="flex flex-col items-center justify-center py-1 rounded-full transition"
                style={{ color: activeTab === 'running' ? '#FE8616' : 'rgba(255,255,255,0.62)' }}
              >
                <RunningNavIcon active={activeTab === 'running'} className="h-5 w-5" />
                <span className="text-[10px] font-extrabold mt-0.5 leading-none">Running</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('weight')}
                className="flex flex-col items-center justify-center py-1 rounded-full transition"
                style={{ color: activeTab === 'weight' ? '#FF66A9' : 'rgba(255,255,255,0.62)' }}
              >
                <WeightNavIcon active={activeTab === 'weight'} className="h-5 w-5" />
                <span className="text-[10px] font-extrabold mt-0.5 leading-none">Peso</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('period')}
                className="flex flex-col items-center justify-center py-1 rounded-full transition"
                style={{ color: activeTab === 'period' ? '#FF3B6B' : 'rgba(255,255,255,0.62)' }}
              >
                <PeriodNavIcon active={activeTab === 'period'} className="h-5 w-5" />
                <span className="text-[10px] font-extrabold mt-0.5 leading-none">Regla</span>
              </button>
            </div>
          </nav>

          <button
            type="button"
            onClick={() => setQuickModalOpen(true)}
            className="fab-plus"
            aria-label="Añadir entreno o foto"
          >
            <PlusFabIcon />
          </button>
        </div>
      </div>

      {/* Quick Action Sheet opened by + button */}
      {quickModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[30px] bg-[#FAF7F2] border border-[#161618]/10 p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#161618]">¿Qué toca hoy?</h3>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="h-8 w-8 rounded-full bg-white border border-[#161618]/10 text-xs font-black"
              >
                ✕
              </button>
            </div>

            {/* Primary Photo Upload Button for Running */}
            <button
              type="button"
              onClick={() => {
                setQuickModalOpen(false);
                setPhotoModalOpen(true);
              }}
              className="w-full rounded-[22px] bg-[#FE8616] text-white p-4 text-left flex items-center justify-between active:scale-[0.97] transition"
            >
              <div>
                <p className="text-sm font-extrabold">Subir foto de running</p>
                <p className="text-xs text-white/85 mt-0.5">
                  Lee tu captura de Mi Fitness automáticamente
                </p>
              </div>
              <span className="h-10 w-10 rounded-full bg-[#161618] text-[#D9FB5F] flex items-center justify-center shrink-0">
                <CameraPhotoIcon size={18} color="#D9FB5F" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickModalOpen(false);
                setStartRoutineSignal('rutina1');
                setActiveTab('gym');
              }}
              className="w-full rounded-[22px] bg-[#D9FB5F] p-4 text-left flex items-center justify-between active:scale-[0.97] transition"
            >
              <div>
                <p className="text-sm font-extrabold text-[#161618]">Rutina 1</p>
                <p className="text-xs text-[#161618]/75 mt-0.5">
                  Prensa · Banca · Remo · Hip thrust · Bíceps
                </p>
              </div>
              <span className="h-9 w-9 rounded-full bg-[#161618] text-[#D9FB5F] flex items-center justify-center text-sm font-bold shrink-0">
                ▶
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickModalOpen(false);
                setStartRoutineSignal('rutina2');
                setActiveTab('gym');
              }}
              className="w-full rounded-[22px] bg-[#7B46F8] p-4 text-left text-white flex items-center justify-between active:scale-[0.97] transition"
            >
              <div>
                <p className="text-sm font-extrabold">Rutina 2</p>
                <p className="text-xs text-white/80 mt-0.5">
                  Peso muerto · Militar · Jalón · Búlgara · Tríceps
                </p>
              </div>
              <span className="h-9 w-9 rounded-full bg-[#D9FB5F] text-[#161618] flex items-center justify-center text-sm font-bold shrink-0">
                ▶
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuickModalOpen(false);
                  setActiveTab('weight');
                }}
                className="rounded-full bg-[#FF66A9] text-white py-3 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition"
              >
                <WeightNavIcon className="h-4 w-4 text-white" /> Peso
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickModalOpen(false);
                  setActiveTab('period');
                }}
                className="rounded-full bg-[#E11D48] text-white py-3 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition"
              >
                <DropletBadgeIcon size={14} color="#FFFFFF" /> Regla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mi Fitness Screenshot Upload & Gemini AI Modal */}
      <PhotoRunModal
        open={photoModalOpen}
        geminiApiKey={userSettings?.geminiApiKey}
        onSaveGeminiKey={async (key) => {
          await handleSaveSettings({ geminiApiKey: key });
          showToast('success', '✨ IA Gemini activada para leer tus capturas.');
        }}
        onClose={() => setPhotoModalOpen(false)}
        onSaveRun={handleSaveRun}
      />
    </div>
  );
}
