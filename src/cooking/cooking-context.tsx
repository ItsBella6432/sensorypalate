import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AppState,
  Platform,
  StyleSheet,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  acknowledgeTimer,
  collectDue,
  emptySession,
  goToStep,
  isResumable,
  markStep,
  parseStoredSessions,
  pauseSession,
  pendingAlerts,
  resumeSession,
  stopTimer,
  upsertTimer,
  type CookingAlert,
  type CookingSession,
  type CookingTimer,
} from '@/lib/cooking-session';
import type { ParsedTimer } from '@/lib/parse-step-timers';
import { cancelTimerAlert, scheduleTimerAlert } from '@/lib/timer-alerts';

const STORAGE_KEY = 'sensorypalate.cooking.v1';

export type RecipeTarget = {
  id: string;
  title: string;
  stepCount: number;
};

type CookingContextValue = {
  ready: boolean;
  now: number;
  alerts: CookingAlert[];
  deviceAlerts: 'unknown' | 'on' | 'off';
  sessionFor: (recipeId: string) => CookingSession | null;
  resumeTarget: CookingSession | null;
  markStep: (recipe: RecipeTarget, index: number, done: boolean) => void;
  goToStep: (recipe: RecipeTarget, index: number) => void;
  pauseRecipe: (recipe: RecipeTarget) => void;
  resumeRecipe: (recipe: RecipeTarget) => Promise<void>;
  startTimer: (
    recipe: RecipeTarget,
    stepIndex: number,
    timerKey: string,
    timer: ParsedTimer
  ) => Promise<void>;
  stopTimer: (recipeId: string, timerId: string) => void;
  dismissAlert: (alert: CookingAlert) => void;
  continueAlert: (alert: CookingAlert) => Promise<void>;
  clearSession: (recipeId: string) => void;
};

const CookingContext = createContext<CookingContextValue | null>(null);

function recipeSession(
  sessions: Record<string, CookingSession>,
  recipe: RecipeTarget,
  now: number
): CookingSession {
  const existing = sessions[recipe.id];
  if (!existing || existing.stepCount !== recipe.stepCount) {
    return emptySession(recipe.id, recipe.title, recipe.stepCount, now);
  }
  return existing.title === recipe.title
    ? existing
    : { ...existing, title: recipe.title };
}

async function cancelTimers(timers: CookingTimer[]): Promise<void> {
  await Promise.all(
    timers.map((timer) => cancelTimerAlert(timer.notificationId))
  );
}

async function armTimer(
  recipeTitle: string,
  stepIndex: number,
  timer: Pick<CookingTimer, 'label' | 'remainingSeconds' | 'totalSeconds'>
): Promise<string | null> {
  const seconds = timer.remainingSeconds || timer.totalSeconds;
  return scheduleTimerAlert(
    seconds,
    `Timer done: ${recipeTitle}`,
    `Step ${stepIndex + 1}. ${timer.label}. Time to check the food.`
  );
}

export function CookingProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<Record<string, CookingSession>>({});
  const [alerts, setAlerts] = useState<CookingAlert[]>([]);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const [deviceAlerts, setDeviceAlerts] = useState<'unknown' | 'on' | 'off'>(
    'unknown'
  );
  const sessionsRef = useRef(sessions);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    let cancelled = false;
    const scheduled: string[] = [];

    const restore = async () => {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (cancelled) return;
      const stored = parseStoredSessions(raw);
      const restoredAt = Date.now();
      const next: Record<string, CookingSession> = {};
      const raised: CookingAlert[] = [];

      for (const [id, session] of Object.entries(stored)) {
        raised.push(...pendingAlerts(session));
        const due = collectDue(session, restoredAt);
        const timers: CookingTimer[] = [];
        for (const timer of due.session.timers) {
          if (
            timer.status !== 'running' ||
            timer.endsAt === null ||
            timer.endsAt <= restoredAt
          ) {
            timers.push(timer);
            continue;
          }
          if (timer.notificationId)
            await cancelTimerAlert(timer.notificationId);
          const remainingSeconds = Math.max(
            1,
            Math.ceil((timer.endsAt - Date.now()) / 1000)
          );
          const notificationId = await armTimer(
            session.title,
            timer.stepIndex,
            {
              label: timer.label,
              remainingSeconds,
              totalSeconds: timer.totalSeconds,
            }
          );
          if (cancelled) {
            await cancelTimerAlert(notificationId);
            return;
          }
          if (notificationId) scheduled.push(notificationId);
          timers.push({ ...timer, notificationId, remainingSeconds });
        }
        next[id] = { ...due.session, timers };
        raised.push(...due.alerts);
      }

      if (cancelled) {
        await Promise.all(scheduled.map((id) => cancelTimerAlert(id)));
        return;
      }
      setSessions(next);
      setAlerts((current) => mergeAlerts(current, raised));
      setDeviceAlerts(scheduled.length > 0 ? 'on' : 'unknown');
      setReady(true);
    };

    restore().catch(() => {
      if (!cancelled) setReady(true);
    });

    return () => {
      cancelled = true;
      void Promise.all(scheduled.map((id) => cancelTimerAlert(id)));
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sessions)).catch(() => {
      // Progress stays in memory for this visit if the device cannot write.
    });
  }, [ready, sessions]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => {
      clearInterval(tick);
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    const current = sessionsRef.current;
    let changed = false;
    const next = { ...current };
    const raised: CookingAlert[] = [];
    for (const [id, session] of Object.entries(current)) {
      const due = collectDue(session, Date.now());
      if (due.session !== session) {
        changed = true;
        next[id] = due.session;
      }
      raised.push(...due.alerts);
    }
    if (changed) setSessions(next);
    if (raised.length) setAlerts((existing) => mergeAlerts(existing, raised));
  }, [now]);

  const rememberAlertResult = useCallback((notificationId: string | null) => {
    setDeviceAlerts(notificationId ? 'on' : 'off');
  }, []);

  const markStepDone = useCallback(
    (recipe: RecipeTarget, index: number, done: boolean) => {
      const stamped = Date.now();
      setSessions((current) => {
        const session = recipeSession(current, recipe, stamped);
        return {
          ...current,
          [recipe.id]: markStep(session, index, done, stamped),
        };
      });
    },
    []
  );

  const moveToStep = useCallback((recipe: RecipeTarget, index: number) => {
    const stamped = Date.now();
    setSessions((current) => {
      const session = recipeSession(current, recipe, stamped);
      return { ...current, [recipe.id]: goToStep(session, index, stamped) };
    });
  }, []);

  const pauseRecipe = useCallback((recipe: RecipeTarget) => {
    const stamped = Date.now();
    const existing = recipeSession(sessionsRef.current, recipe, stamped);
    void cancelTimers(existing.timers);
    setSessions((current) => ({
      ...current,
      [recipe.id]: pauseSession(
        recipeSession(current, recipe, stamped),
        stamped
      ),
    }));
  }, []);

  const resumeRecipe = useCallback(
    async (recipe: RecipeTarget) => {
      const stamped = Date.now();
      const resumed = resumeSession(
        recipeSession(sessionsRef.current, recipe, stamped),
        stamped
      );
      setSessions((current) => ({ ...current, [recipe.id]: resumed }));
      setAlerts((existing) => mergeAlerts(existing, pendingAlerts(resumed)));
      for (const timer of resumed.timers) {
        if (timer.status !== 'running') continue;
        const notificationId = await armTimer(
          recipe.title,
          timer.stepIndex,
          timer
        );
        rememberAlertResult(notificationId);
        setSessions((current) => {
          const session = current[recipe.id];
          const active = session?.timers.find((item) => item.id === timer.id);
          if (
            !session ||
            !active ||
            active.status !== 'running' ||
            active.endsAt !== timer.endsAt
          ) {
            void cancelTimerAlert(notificationId);
            return current;
          }
          return {
            ...current,
            [recipe.id]: {
              ...session,
              timers: session.timers.map((item) =>
                item.id === timer.id ? { ...item, notificationId } : item
              ),
            },
          };
        });
      }
    },
    [rememberAlertResult]
  );

  const startTimer = useCallback(
    async (
      recipe: RecipeTarget,
      stepIndex: number,
      timerKey: string,
      timer: ParsedTimer
    ) => {
      const stamped = Date.now();
      const existing = recipeSession(sessionsRef.current, recipe, stamped);
      if (existing.paused) return;
      const previous = existing.timers.find((item) => item.id === timerKey);
      if (previous) void cancelTimerAlert(previous.notificationId);
      setSessions((current) => {
        const session = recipeSession(current, recipe, stamped);
        if (session.paused) return current;
        return {
          ...current,
          [recipe.id]: upsertTimer(session, stepIndex, timerKey, timer, stamped, null),
        };
      });
      const notificationId = await armTimer(recipe.title, stepIndex, {
        label: timer.label,
        remainingSeconds: timer.seconds,
        totalSeconds: timer.seconds,
      });
      rememberAlertResult(notificationId);
      const endsAt = stamped + timer.seconds * 1000;
      setSessions((current) => {
        const session = current[recipe.id];
        const active = session?.timers.find((item) => item.id === timerKey);
        if (!session || !active || active.status !== 'running' || active.endsAt !== endsAt) {
          void cancelTimerAlert(notificationId);
          return current;
        }
        return {
          ...current,
          [recipe.id]: {
            ...session,
            timers: session.timers.map((item) =>
              item.id === timerKey ? { ...item, notificationId } : item
            ),
          },
        };
      });
    },
    [rememberAlertResult]
  );

  const removeTimer = useCallback((recipeId: string, timerId: string) => {
    const session = sessionsRef.current[recipeId];
    const timer = session?.timers.find((item) => item.id === timerId);
    void cancelTimerAlert(timer?.notificationId ?? null);
    setSessions((current) => {
      const latest = current[recipeId];
      if (!latest) return current;
      return { ...current, [recipeId]: stopTimer(latest, timerId) };
    });
    setAlerts((current) =>
      current.filter((alert) => alert.timerId !== timerId)
    );
  }, []);

  const dismissAlert = useCallback((alert: CookingAlert) => {
    setAlerts((current) => current.filter((item) => item.id !== alert.id));
    setSessions((current) => {
      const session = current[alert.recipeId];
      if (!session) return current;
      return {
        ...current,
        [alert.recipeId]: acknowledgeTimer(session, alert.timerId),
      };
    });
  }, []);

  const continueAlert = useCallback(
    async (alert: CookingAlert) => {
      const session = sessionsRef.current[alert.recipeId];
      if (!session || alert.restSeconds <= 0) return;
      dismissAlert(alert);
      await startTimer(
        {
          id: session.recipeId,
          title: session.title,
          stepCount: session.stepCount,
        },
        alert.stepIndex,
        `${alert.timerId}:rest`,
        {
          seconds: alert.restSeconds,
          windowSeconds: alert.restSeconds,
          label: 'Extra time',
        }
      );
    },
    [dismissAlert, startTimer]
  );

  const clearSession = useCallback((recipeId: string) => {
    const session = sessionsRef.current[recipeId];
    if (session) void cancelTimers(session.timers);
    setSessions((current) => {
      const next = { ...current };
      delete next[recipeId];
      return next;
    });
    setAlerts((current) =>
      current.filter((alert) => alert.recipeId !== recipeId)
    );
  }, []);

  const resumeTarget = useMemo(() => {
    return (
      Object.values(sessions)
        .filter(isResumable)
        .sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null
    );
  }, [sessions]);

  const value = useMemo<CookingContextValue>(
    () => ({
      ready,
      now,
      alerts,
      deviceAlerts,
      sessionFor: (recipeId) => sessions[recipeId] ?? null,
      resumeTarget,
      markStep: markStepDone,
      goToStep: moveToStep,
      pauseRecipe,
      resumeRecipe,
      startTimer,
      stopTimer: removeTimer,
      dismissAlert,
      continueAlert,
      clearSession,
    }),
    [
      ready,
      now,
      alerts,
      deviceAlerts,
      sessions,
      resumeTarget,
      markStepDone,
      moveToStep,
      pauseRecipe,
      resumeRecipe,
      startTimer,
      removeTimer,
      dismissAlert,
      continueAlert,
      clearSession,
    ]
  );

  return (
    <CookingContext.Provider value={value}>
      <View style={styles.shell}>
        {children}
        <TimerAlertBanner />
      </View>
    </CookingContext.Provider>
  );
}

function mergeAlerts(
  current: CookingAlert[],
  raised: CookingAlert[]
): CookingAlert[] {
  if (!raised.length) return current;
  const seen = new Set(current.map((alert) => alert.id));
  const fresh = raised.filter((alert) => !seen.has(alert.id));
  return fresh.length ? [...current, ...fresh] : current;
}

function TimerAlertBanner() {
  const cooking = useCooking();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const announced = useRef(new Set<string>());

  useEffect(() => {
    const fresh = cooking.alerts.filter(
      (alert) => !announced.current.has(alert.id)
    );
    if (!fresh.length) return;
    fresh.forEach((alert) => announced.current.add(alert.id));
    if (Platform.OS !== 'web') Vibration.vibrate([0, 400, 200, 400]);
  }, [cooking.alerts]);

  if (!cooking.alerts.length) return null;

  return (
    <View
      accessibilityLiveRegion="assertive"
      style={[styles.bannerStack, { top: insets.top + 8 }]}
    >
      {cooking.alerts.map((alert) => (
        <ThemedView
          key={alert.id}
          type="backgroundElement"
          style={styles.banner}
        >
          <ThemedText type="smallBold">Timer finished</ThemedText>
          <ThemedText>
            {alert.recipeTitle}. {alert.body}
          </ThemedText>
          <View style={styles.bannerActions}>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.bannerPrimary}
              onPress={() => {
                cooking.goToStep(
                  {
                    id: alert.recipeId,
                    title: alert.recipeTitle,
                    stepCount:
                      cooking.sessionFor(alert.recipeId)?.stepCount ??
                      alert.stepIndex + 1,
                  },
                  alert.stepIndex
                );
                router.push({
                  pathname: '/Recipe/[recipeID]',
                  params: { recipeID: alert.recipeId },
                });
                cooking.dismissAlert(alert);
              }}
            >
              <ThemedText style={styles.bannerPrimaryText}>
                Open this step
              </ThemedText>
            </TouchableOpacity>
            {alert.restSeconds > 0 && (
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.bannerSecondary}
                onPress={() => cooking.continueAlert(alert)}
              >
                <ThemedText>Wait the rest</ThemedText>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.bannerSecondary}
              onPress={() => cooking.dismissAlert(alert)}
            >
              <ThemedText>Got it</ThemedText>
            </TouchableOpacity>
          </View>
        </ThemedView>
      ))}
    </View>
  );
}

export function useCooking(): CookingContextValue {
  const value = useContext(CookingContext);
  if (!value) throw new Error('useCooking must be used within CookingProvider');
  return value;
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  bannerStack: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 20,
    gap: 8,
  },
  banner: {
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#1877f2',
    padding: 16,
    gap: 8,
  },
  bannerActions: { gap: 8 },
  bannerPrimary: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#1877f2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  bannerPrimaryText: { color: '#ffffff', fontWeight: '700' },
  bannerSecondary: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#1877f2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
