import type { ParsedTimer } from '@/lib/parse-step-timers';

export type CookingTimer = {
  id: string;
  stepIndex: number;
  label: string;
  totalSeconds: number;
  windowSeconds: number;
  /** Wall-clock end while the timer is running. */
  endsAt: number | null;
  remainingSeconds: number;
  status: 'running' | 'paused' | 'done';
  notificationId: string | null;
  alertSeen: boolean;
};

export type CookingSession = {
  recipeId: string;
  title: string;
  stepCount: number;
  completed: boolean[];
  currentIndex: number;
  paused: boolean;
  timers: CookingTimer[];
  updatedAt: number;
};

export type CookingAlert = {
  id: string;
  recipeId: string;
  recipeTitle: string;
  stepIndex: number;
  timerId: string;
  body: string;
  restSeconds: number;
};

export function emptySession(
  recipeId: string,
  title: string,
  stepCount: number,
  now = Date.now()
): CookingSession {
  return {
    recipeId,
    title,
    stepCount,
    completed: Array.from({ length: stepCount }, () => false),
    currentIndex: 0,
    paused: false,
    timers: [],
    updatedAt: now,
  };
}

export function completedCount(session: CookingSession): number {
  return session.completed.filter(Boolean).length;
}

export function isFinished(session: CookingSession): boolean {
  return session.stepCount > 0 && completedCount(session) === session.stepCount;
}

/** A saved session the cook may need to come back to. */
export function isResumable(session: CookingSession): boolean {
  if (session.stepCount === 0) return false;
  if (!isFinished(session)) return true;
  return session.timers.some(
    (timer) => timer.status !== 'done' || !timer.alertSeen
  );
}

export function nextOpenStep(session: CookingSession, from = 0): number {
  for (let index = from; index < session.stepCount; index += 1) {
    if (!session.completed[index]) return index;
  }
  for (let index = 0; index < from; index += 1) {
    if (!session.completed[index]) return index;
  }
  return Math.max(0, session.stepCount - 1);
}

function touch(session: CookingSession, now: number): CookingSession {
  return { ...session, updatedAt: now };
}

export function markStep(
  session: CookingSession,
  index: number,
  done: boolean,
  now = Date.now()
): CookingSession {
  if (index < 0 || index >= session.stepCount) return session;
  const completed = session.completed.map((value, step) =>
    step === index ? done : value
  );
  const currentIndex = done
    ? index === session.currentIndex
      ? nextOpenStep({ ...session, completed }, index + 1)
      : session.currentIndex
    : index;
  return touch({ ...session, completed, currentIndex }, now);
}

export function goToStep(
  session: CookingSession,
  index: number,
  now = Date.now()
): CookingSession {
  if (
    index < 0 ||
    index >= session.stepCount ||
    index === session.currentIndex
  ) {
    return session;
  }
  return touch({ ...session, currentIndex: index }, now);
}

function freezeTimer(timer: CookingTimer, now: number): CookingTimer {
  if (timer.status !== 'running' || timer.endsAt === null) return timer;
  return {
    ...timer,
    status: 'paused',
    endsAt: null,
    remainingSeconds: Math.max(0, Math.ceil((timer.endsAt - now) / 1000)),
    notificationId: null,
  };
}

export function pauseSession(
  session: CookingSession,
  now = Date.now()
): CookingSession {
  if (session.paused) return session;
  return touch(
    {
      ...session,
      paused: true,
      timers: session.timers.map((timer) => freezeTimer(timer, now)),
    },
    now
  );
}

export function resumeSession(
  session: CookingSession,
  now = Date.now()
): CookingSession {
  if (!session.paused) return session;
  return touch(
    {
      ...session,
      paused: false,
      timers: session.timers.map((timer) => {
        if (timer.status !== 'paused') return timer;
        if (timer.remainingSeconds <= 0) {
          return {
            ...timer,
            status: 'done',
            remainingSeconds: 0,
            endsAt: now,
            alertSeen: false,
          };
        }
        return {
          ...timer,
          status: 'running',
          endsAt: now + timer.remainingSeconds * 1000,
          notificationId: null,
        };
      }),
    },
    now
  );
}

export function upsertTimer(
  session: CookingSession,
  stepIndex: number,
  timerKey: string,
  parsed: ParsedTimer,
  now = Date.now(),
  notificationId: string | null = null
): CookingSession {
  const next: CookingTimer = {
    id: timerKey,
    stepIndex,
    label: parsed.label,
    totalSeconds: parsed.seconds,
    windowSeconds: parsed.windowSeconds,
    endsAt: now + parsed.seconds * 1000,
    remainingSeconds: parsed.seconds,
    status: 'running',
    notificationId,
    alertSeen: false,
  };
  const timers = session.timers.some((timer) => timer.id === timerKey)
    ? session.timers.map((timer) => (timer.id === timerKey ? next : timer))
    : [...session.timers, next];
  return touch({ ...session, timers }, now);
}

export function stopTimer(
  session: CookingSession,
  timerId: string,
  now = Date.now()
): CookingSession {
  if (!session.timers.some((timer) => timer.id === timerId)) return session;
  return touch(
    {
      ...session,
      timers: session.timers.filter((timer) => timer.id !== timerId),
    },
    now
  );
}

export function acknowledgeTimer(
  session: CookingSession,
  timerId: string,
  now = Date.now()
): CookingSession {
  let changed = false;
  const timers = session.timers.map((timer) => {
    if (timer.id !== timerId || timer.alertSeen) return timer;
    changed = true;
    return { ...timer, alertSeen: true };
  });
  return changed ? touch({ ...session, timers }, now) : session;
}

export function remainingSeconds(timer: CookingTimer, now: number): number {
  if (timer.status === 'running' && timer.endsAt !== null) {
    return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  }
  return Math.max(0, timer.remainingSeconds);
}

export function pendingAlerts(session: CookingSession): CookingAlert[] {
  return session.timers
    .filter((timer) => timer.status === 'done' && !timer.alertSeen)
    .map((timer) => toAlert(session, timer, timer.endsAt ?? session.updatedAt));
}

export function collectDue(
  session: CookingSession,
  now: number
): { session: CookingSession; alerts: CookingAlert[] } {
  const alerts: CookingAlert[] = [];
  let changed = false;
  const timers = session.timers.map((timer) => {
    if (
      timer.status !== 'running' ||
      timer.endsAt === null ||
      timer.endsAt > now
    ) {
      return timer;
    }
    changed = true;
    const done = {
      ...timer,
      status: 'done' as const,
      remainingSeconds: 0,
      alertSeen: false,
    };
    if (!timer.alertSeen) alerts.push(toAlert(session, done, timer.endsAt));
    return done;
  });
  if (!changed) return { session, alerts };
  return { session: touch({ ...session, timers }, now), alerts };
}

function toAlert(
  session: CookingSession,
  timer: CookingTimer,
  endsAt: number
): CookingAlert {
  const restSeconds = Math.max(0, timer.windowSeconds - timer.totalSeconds);
  const check = restSeconds
    ? `Check now. This step can keep going for another ${formatRest(restSeconds)}.`
    : 'Time to check this step.';
  return {
    id: `${session.recipeId}:${timer.id}:${endsAt}`,
    recipeId: session.recipeId,
    recipeTitle: session.title,
    stepIndex: timer.stepIndex,
    timerId: timer.id,
    body: `Step ${timer.stepIndex + 1}: ${check}`,
    restSeconds,
  };
}

function formatRest(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (seconds < 60) return seconds === 1 ? '1 second' : `${seconds} seconds`;
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}

function normalizeTimer(timer: CookingTimer): CookingTimer {
  const remainingSeconds =
    typeof timer.remainingSeconds === 'number'
      ? timer.remainingSeconds
      : timer.totalSeconds;
  const endsAt = typeof timer.endsAt === 'number' ? timer.endsAt : null;
  return {
    ...timer,
    endsAt,
    remainingSeconds,
    notificationId:
      typeof timer.notificationId === 'string' ? timer.notificationId : null,
    alertSeen: Boolean(timer.alertSeen),
    status:
      timer.status === 'running' && endsAt === null ? 'paused' : timer.status,
  };
}

function isTimer(value: unknown): value is CookingTimer {
  if (!value || typeof value !== 'object') return false;
  const timer = value as CookingTimer;
  return (
    typeof timer.id === 'string' &&
    Number.isInteger(timer.stepIndex) &&
    typeof timer.label === 'string' &&
    typeof timer.totalSeconds === 'number' &&
    typeof timer.windowSeconds === 'number' &&
    (timer.status === 'running' ||
      timer.status === 'paused' ||
      timer.status === 'done')
  );
}

export function parseStoredSessions(
  raw: string | null
): Record<string, CookingSession> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const sessions: Record<string, CookingSession> = {};
    for (const value of Object.values(parsed)) {
      if (!value || typeof value !== 'object') continue;
      const session = value as CookingSession;
      if (
        typeof session.recipeId !== 'string' ||
        !Array.isArray(session.completed)
      )
        continue;
      const stepCount = session.completed.length;
      sessions[session.recipeId] = {
        recipeId: session.recipeId,
        title: typeof session.title === 'string' ? session.title : 'Recipe',
        stepCount,
        completed: session.completed.map(Boolean),
        currentIndex: Math.min(
          Math.max(0, Number(session.currentIndex) || 0),
          Math.max(0, stepCount - 1)
        ),
        paused: Boolean(session.paused),
        timers: Array.isArray(session.timers)
          ? session.timers.filter(isTimer).map(normalizeTimer)
          : [],
        updatedAt: Number(session.updatedAt) || Date.now(),
      };
    }
    return sessions;
  } catch {
    return {};
  }
}
