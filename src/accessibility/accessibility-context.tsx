import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type FontScale = 1 | 1.25 | 1.5;

type AccessibilitySettings = {
  fontScale: FontScale;
  highContrast: boolean;
  setFontScale: (scale: FontScale) => void;
  setHighContrast: (value: boolean) => void;
  reset: () => void;
};

const AccessibilityContext = createContext<AccessibilitySettings | null>(null);

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [fontScale, setFontScale] = useState<FontScale>(1);
  const [highContrast, setHighContrast] = useState(false);

  const value = useMemo(
    () => ({
      fontScale,
      highContrast,
      setFontScale,
      setHighContrast,
      reset: () => {
        setFontScale(1);
        setHighContrast(false);
      },
    }),
    [fontScale, highContrast]
  );

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error(
      'useAccessibility must be used inside AccessibilityProvider'
    );
  }
  return ctx;
}
