import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useCooking, type RecipeTarget } from '@/cooking/cooking-context';
import {
  completedCount,
  emptySession,
  isFinished,
  remainingSeconds,
  type CookingSession,
  type CookingTimer,
} from '@/lib/cooking-session';
import {
  formatClock,
  formatDuration,
  parseStep,
  type ParsedTimer,
} from '@/lib/parse-step-timers';
import type { StoredRecipe } from '@/lib/recipes';
import { useTheme } from '@/hooks/use-theme';

function stepStatus(session: CookingSession, index: number): string {
  if (session.completed[index]) return 'Done';
  if (index === session.currentIndex) return 'Now';
  return 'Not yet';
}

export function RecipeCook({ recipe }: { recipe: StoredRecipe }) {
  const cooking = useCooking();
  const theme = useTheme();
  const target: RecipeTarget = {
    id: recipe.id,
    title: recipe.title,
    stepCount: recipe.steps.length,
  };
  const saved = cooking.sessionFor(recipe.id);
  const session =
    saved && saved.stepCount === recipe.steps.length
      ? saved
      : emptySession(recipe.id, recipe.title, recipe.steps.length, cooking.now);
  const steps = recipe.steps.map((text) => ({ text, ...parseStep(text) }));
  const current = steps[session.currentIndex];
  const done = completedCount(session);
  const finished = isFinished(session);

  if (!recipe.steps.length) {
    return <ThemedText>No directions available.</ThemedText>;
  }

  return (
    <View style={styles.section}>
      <ThemedText type="subtitle">Cook</ThemedText>
      <ThemedText accessibilityLiveRegion="polite">
        {session.paused
          ? `Paused. Your place is saved on step ${session.currentIndex + 1} of ${recipe.steps.length}.`
          : `Step ${session.currentIndex + 1} of ${recipe.steps.length}. ${done} done.`}
      </ThemedText>
      <View style={styles.row}>
        {session.paused ? (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.primary}
            onPress={() => cooking.resumeRecipe(target)}
          >
            <ThemedText style={styles.primaryText}>Resume recipe</ThemedText>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.secondary, { borderColor: theme.text }]}
            onPress={() => cooking.pauseRecipe(target)}
          >
            <ThemedText>Pause recipe</ThemedText>
          </TouchableOpacity>
        )}
        {saved && (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.secondary, { borderColor: theme.text }]}
            onPress={() => cooking.clearSession(recipe.id)}
          >
            <ThemedText>Clear progress</ThemedText>
          </TouchableOpacity>
        )}
      </View>

      {session.timers.some(
        (timer) => timer.status !== 'done' || !timer.alertSeen
      ) && (
        <View style={styles.stack}>
          <ThemedText type="smallBold">Timers</ThemedText>
          {session.timers
            .filter((timer) => timer.status !== 'done' || !timer.alertSeen)
            .map((timer) => (
              <TimerRow
                key={timer.id}
                timer={timer}
                now={cooking.now}
                onOpen={() => cooking.goToStep(target, timer.stepIndex)}
              />
            ))}
        </View>
      )}

      {finished ? (
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Recipe complete</ThemedText>
          <ThemedText>
            Every step is marked done. You can clear progress to cook it again.
          </ThemedText>
        </ThemedView>
      ) : (
        current && (
          <ThemedView
            type="backgroundElement"
            style={[styles.card, styles.currentCard]}
            accessibilityLabel={`Now, step ${session.currentIndex + 1}. ${current.text}`}
          >
            <ThemedText type="smallBold">
              Now · Step {session.currentIndex + 1}
            </ThemedText>
            <ThemedText style={styles.instruction}>{current.text}</ThemedText>
            {current.needsWatch && current.timers.length === 0 && (
              <ThemedText>
                Watch this step. It asks you to stay with the food, and it does
                not give a set time.
              </ThemedText>
            )}
            {current.timers.map((timer, index) => {
              const timerKey = `${session.currentIndex}:${index}`;
              return (
                <StepTimer
                  key={timerKey}
                  timerKey={timerKey}
                  timer={timer}
                  session={session}
                  paused={session.paused}
                  now={cooking.now}
                  deviceAlerts={cooking.deviceAlerts}
                  onStart={() =>
                    cooking.startTimer(
                      target,
                      session.currentIndex,
                      timerKey,
                      timer
                    )
                  }
                  onStop={(timerId) => cooking.stopTimer(recipe.id, timerId)}
                />
              );
            })}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Mark step ${session.currentIndex + 1} done`}
              style={styles.primary}
              onPress={() =>
                cooking.markStep(target, session.currentIndex, true)
              }
            >
              <ThemedText style={styles.primaryText}>
                {session.currentIndex === recipe.steps.length - 1 &&
                done === recipe.steps.length - 1
                  ? 'Finish recipe'
                  : 'Mark this step done'}
              </ThemedText>
            </TouchableOpacity>
          </ThemedView>
        )
      )}

      <ThemedText type="smallBold">All steps</ThemedText>
      {steps.map((step, index) => {
        const status = stepStatus(session, index);
        const selected = index === session.currentIndex;
        return (
          <ThemedView
            key={`${recipe.id}-step-${index}`}
            type="backgroundElement"
            style={[
              styles.stepRow,
              { borderColor: selected ? '#1877f2' : theme.textSecondary },
            ]}
          >
            <View style={styles.stepCopy}>
              <ThemedText type="smallBold">
                {index + 1}. {status}
              </ThemedText>
              <ThemedText>{step.text}</ThemedText>
            </View>
            <View style={styles.row}>
              {!selected && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Go to step ${index + 1}`}
                  style={[styles.secondary, { borderColor: theme.text }]}
                  onPress={() => cooking.goToStep(target, index)}
                >
                  <ThemedText>Go to step</ThemedText>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ checked: session.completed[index] }}
                accessibilityLabel={
                  session.completed[index]
                    ? `Mark step ${index + 1} not done`
                    : `Mark step ${index + 1} done`
                }
                style={[styles.secondary, { borderColor: theme.text }]}
                onPress={() =>
                  cooking.markStep(target, index, !session.completed[index])
                }
              >
                <ThemedText>
                  {session.completed[index] ? 'Undo' : 'Mark done'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </ThemedView>
        );
      })}
    </View>
  );
}

function TimerRow({
  timer,
  now,
  onOpen,
}: {
  timer: CookingTimer;
  now: number;
  onOpen: () => void;
}) {
  const left = now > 0 ? remainingSeconds(timer, now) : timer.remainingSeconds;
  const status =
    timer.status === 'running'
      ? `${formatClock(left)} left`
      : timer.status === 'paused'
        ? `Paused at ${formatClock(left)}`
        : 'Timer finished';
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onOpen}>
      <ThemedText>
        {`Step ${timer.stepIndex + 1}. ${status}. ${timer.label}. Open step.`}
      </ThemedText>
    </TouchableOpacity>
  );
}

function StepTimer({
  timerKey,
  timer,
  session,
  paused,
  now,
  deviceAlerts,
  onStart,
  onStop,
}: {
  timerKey: string;
  timer: ParsedTimer;
  session: CookingSession;
  paused: boolean;
  now: number;
  deviceAlerts: 'unknown' | 'on' | 'off';
  onStart: () => void;
  onStop: (timerId: string) => void;
}) {
  const theme = useTheme();
  const active = session.timers.find((item) => item.id === timerKey);
  const left = active
    ? now > 0
      ? remainingSeconds(active, now)
      : active.remainingSeconds
    : timer.seconds;
  const running = active?.status === 'running' || active?.status === 'paused';

  return (
    <ThemedView style={[styles.timerCard, { borderColor: theme.text }]}>
      <ThemedText type="smallBold">Timer · {timer.label}</ThemedText>
      {active?.status === 'running' && (
        <ThemedText accessibilityLiveRegion="polite">
          {formatClock(left)} left. {formatDuration(left)} remaining.
        </ThemedText>
      )}
      {active?.status === 'paused' && (
        <ThemedText>
          Paused at {formatClock(left)}. Resume the recipe to continue this
          timer.
        </ThemedText>
      )}
      {active?.status === 'done' && (
        <ThemedText>Timer finished. Check the food.</ThemedText>
      )}
      {!active && timer.windowSeconds > timer.seconds && (
        <ThemedText>
          The reminder rings at the start of this range. You can wait the rest
          of the time after it rings.
        </ThemedText>
      )}
      {paused && (
        <ThemedText>Resume the recipe before starting a timer.</ThemedText>
      )}
      {deviceAlerts === 'off' && !paused && (
        <ThemedText>
          Phone alerts are off. Keep this screen open so the timer can ring
          here.
        </ThemedText>
      )}
      {running && active ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Stop ${timer.label} timer`}
          style={[styles.secondary, { borderColor: theme.text }]}
          onPress={() => onStop(active.id)}
        >
          <ThemedText>Stop timer</ThemedText>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Start ${timer.label} timer`}
          disabled={paused}
          style={[styles.primary, paused && styles.disabled]}
          onPress={onStart}
        >
          <ThemedText style={styles.primaryText}>
            {active?.status === 'done'
              ? 'Start timer again'
              : `Start ${timer.label} timer`}
          </ThemedText>
        </TouchableOpacity>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16 },
  stack: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { padding: 16, borderRadius: 16, gap: 12 },
  currentCard: { borderWidth: 2, borderColor: '#1877f2' },
  instruction: { fontSize: 22, lineHeight: 32 },
  stepRow: { padding: 16, borderRadius: 16, borderWidth: 2, gap: 12 },
  stepCopy: { gap: 4 },
  timerCard: { padding: 12, borderRadius: 12, borderWidth: 2, gap: 8 },
  primary: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#1877f2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  secondary: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  disabled: { opacity: 0.45 },
});
