import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { AlertCircle, ExternalLink, LogIn, X } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { GymView } from './components/GymView';
import {
  BrandFlowerIcon,
  CameraPhotoIcon,
  GymNavIcon,
  HomeNavIcon,
  PlusFabIcon,
  RunningNavIcon,
  SettingsSlidersIcon,
  WeightNavIcon,
} from './components/Icons';
import { PhotoRunModal } from './components/PhotoRunModal';
import { RunningView } from './components/RunningView';
import { SettingsView } from './components/SettingsView';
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
import type { RoutineId, Run, TabId, UserSettings, WeightEntry, Workout } from './types';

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

      unsubs = [uWorkouts, uRuns, uWeights, uSettings];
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

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workouts,
      runs,
      weights,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carolgym-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Before sign-in, show Carol's real read-only history so the screen is immediately rich;
  // once signed in, show her live cloud data.
  const previewWorkouts = useMemo<Workout[]>(
    () => INITIAL_WORKOUTS.map((w, i) => ({ ...w, id: `preview-w-${i}`, ownerId: 'preview' })),
    []
  );
  const previewRuns = useMemo<Run[]>(
    () => INITIAL_RUNS.map((r, i) => ({ ...r, id: `preview-r-${i}`, ownerId: 'preview' })),
    []
  );

  const displayedWorkouts = user ? workouts : previewWorkouts;
  const displayedRuns = user ? runs : previewRuns;
  const displayedWeights = user ? weights : [];

  const showSeedPrompt =
    user && dataLoaded && runs.length === 0 && workouts.length === 0 && !userSettings?.historySeeded;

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
                {user ? `Hola ${user.displayName?.split(' ')[0] || 'Carol'}` : 'Tus rutinas y running'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {!user && authReady && (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="rounded-full bg-[#161618] text-[#D9FB5F] px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition"
              >
                <LogIn className="h-3.5 w-3.5" /> Entrar
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="h-10 w-10 rounded-full bg-white border border-[#161618]/10 flex items-center justify-center shadow-sm active:scale-95 transition"
              aria-label="Ajustes"
            >
              <SettingsSlidersIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Banners */}
      <div className="max-w-5xl w-full mx-auto px-4 pt-3 space-y-2">
        {showSeedPrompt && (
          <div className="rounded-[22px] bg-[#D9FB5F] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#161618]">
              ¿Cargamos tu historial real (35 carreras + 11 sesiones de gym)?
            </span>
            <button
              type="button"
              onClick={handleImportInitialHistory}
              disabled={importingHistory}
              className="rounded-full bg-[#161618] text-[#D9FB5F] px-3.5 py-1.5 font-extrabold disabled:opacity-50"
            >
              {importingHistory ? 'Cargando...' : 'Cargar historial'}
            </button>
          </div>
        )}

        {authFallbackVisible && !user && (
          <div className="rounded-2xl bg-white border border-[#7B46F8]/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span>Si se bloqueó la ventana de Google, ábrela en el navegador:</span>
            <a
              href={getStandaloneUrl().toString()}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1 font-extrabold text-[#7B46F8] underline"
            >
              Abrir <ExternalLink className="h-3 w-3" />
            </a>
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
            workouts={displayedWorkouts}
            runs={displayedRuns}
            weights={displayedWeights}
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
            workouts={displayedWorkouts}
            onSaveWorkout={handleSaveWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            startRoutineSignal={startRoutineSignal}
            onConsumedStartSignal={() => setStartRoutineSignal(null)}
          />
        )}

        {activeTab === 'running' && (
          <RunningView
            runs={displayedRuns}
            onToggleRace={handleToggleRace}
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
            userSettings={userSettings}
            onSaveSettings={handleSaveSettings}
            onImportInitialHistory={handleImportInitialHistory}
            importingHistory={importingHistory}
            onExportBackup={handleExportBackup}
          />
        )}
      </main>

      {/* Floating Dark Pill Bottom Nav with central Hot Pink + FAB */}
      <div className="fixed bottom-4 inset-x-0 z-30 px-4 pointer-events-none safe-pb">
        <nav className="max-w-md mx-auto bg-[#161618] text-white rounded-full px-3 py-2 shadow-2xl shadow-black/25 pointer-events-auto">
          <div className="grid grid-cols-5 items-center">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex flex-col items-center justify-center py-1 rounded-full transition"
              style={{ color: activeTab === 'dashboard' ? '#D9FB5F' : 'rgba(255,255,255,0.62)' }}
            >
              <HomeNavIcon active={activeTab === 'dashboard'} />
              <span className="text-[11px] font-extrabold mt-0.5 leading-none">Inicio</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('gym')}
              className="flex flex-col items-center justify-center py-1 rounded-full transition"
              style={{ color: activeTab === 'gym' ? '#D9FB5F' : 'rgba(255,255,255,0.62)' }}
            >
              <GymNavIcon active={activeTab === 'gym'} />
              <span className="text-[11px] font-extrabold mt-0.5 leading-none">Gym</span>
            </button>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setQuickModalOpen(true)}
                className="fab-plus"
                aria-label="Añadir entreno o foto"
              >
                <PlusFabIcon />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('running')}
              className="flex flex-col items-center justify-center py-1 rounded-full transition"
              style={{ color: activeTab === 'running' ? '#FE8616' : 'rgba(255,255,255,0.62)' }}
            >
              <RunningNavIcon active={activeTab === 'running'} />
              <span className="text-[11px] font-extrabold mt-0.5 leading-none">Running</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('weight')}
              className="flex flex-col items-center justify-center py-1 rounded-full transition"
              style={{ color: activeTab === 'weight' ? '#FF66A9' : 'rgba(255,255,255,0.62)' }}
            >
              <WeightNavIcon active={activeTab === 'weight'} />
              <span className="text-[11px] font-extrabold mt-0.5 leading-none">Peso</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Quick Action Sheet opened by central + button */}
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

            <button
              type="button"
              onClick={() => {
                setQuickModalOpen(false);
                setActiveTab('weight');
              }}
              className="w-full rounded-full bg-[#FF66A9] text-white py-3 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition"
            >
              <WeightNavIcon className="h-4 w-4 text-white" /> Registrar peso
            </button>
          </div>
        </div>
      )}

      {/* Mi Fitness Screenshot Upload & OCR Modal */}
      <PhotoRunModal
        open={photoModalOpen}
        geminiApiKey={userSettings?.geminiApiKey}
        onClose={() => setPhotoModalOpen(false)}
        onSaveRun={handleSaveRun}
      />
    </div>
  );
}
