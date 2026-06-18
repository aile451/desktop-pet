import { useState, useEffect } from 'react';

// The pet mirrors a daily routine based on the local clock.
export type PetState = 'sleeping' | 'working' | 'napping' | 'playing';

// Map an hour (0–23) to the pet's activity.
//   00:00–07:00  sleeping
//   07:00–12:00  working
//   12:00–14:00  napping (lunch break)
//   14:00–19:00  working
//   19:00–24:00  playing (phone)
export function getPetStateForHour(hour: number): PetState {
  if (hour < 7) return 'sleeping';
  if (hour < 12) return 'working';
  if (hour < 14) return 'napping';
  if (hour < 19) return 'working';
  return 'playing';
}

function isPetState(v: unknown): v is PetState {
  return v === 'sleeping' || v === 'working' || v === 'napping' || v === 'playing';
}

// Re-evaluates the clock-based state once a minute. A tray menu can override
// it (forcing a specific state for preview); passing null resumes the clock.
export function usePetState(): PetState {
  const [override, setOverride] = useState<PetState | null>(null);
  const [timeState, setTimeState] = useState<PetState>(() =>
    getPetStateForHour(new Date().getHours())
  );

  useEffect(() => {
    const tick = () => setTimeState(getPetStateForHour(new Date().getHours()));
    tick();
    const id = window.setInterval(tick, 60_000);

    window.petAPI?.onStateOverride?.((s) => {
      setOverride(isPetState(s) ? s : null);
    });

    return () => window.clearInterval(id);
  }, []);

  return override ?? timeState;
}
