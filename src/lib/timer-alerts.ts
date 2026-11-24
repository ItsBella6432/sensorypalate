const pending = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Web alerts use the browser Notification API. The in-app banner still fires
 * when permission is denied or the tab stays open.
 */
export async function scheduleTimerAlert(
  seconds: number,
  title: string,
  body: string
): Promise<string | null> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined')
    return null;
  try {
    let permission = Notification.permission;
    if (permission === 'default')
      permission = await Notification.requestPermission();
    if (permission !== 'granted') return null;
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const timeout = setTimeout(
      () => {
        pending.delete(id);
        try {
          new Notification(title, { body });
        } catch {
          // The in-app banner covers a blocked notification.
        }
      },
      Math.max(1, Math.round(seconds)) * 1000
    );
    pending.set(id, timeout);
    return id;
  } catch {
    return null;
  }
}

export async function cancelTimerAlert(id: string | null): Promise<void> {
  if (!id) return;
  const timeout = pending.get(id);
  if (timeout) clearTimeout(timeout);
  pending.delete(id);
}
