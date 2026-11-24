import { useAccessibility } from '@/accessibility/accessibility-context';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const HIGH_CONTRAST = {
  light: {
    text: '#000000',
    textSecondary: '#000000',
    textInactive: '#4d4d4d',
    background: '#ffffff',
    backgroundElement: '#e6e6e6',
    backgroundSelected: '#cccccc',
  },
  dark: {
    text: '#ffffff',
    textSecondary: '#ffffff',
    textInactive: '#b3b3b3',
    background: '#000000',
    backgroundElement: '#1a1a1a',
    backgroundSelected: '#333333',
  },
} as const;

export function useTheme() {
  const scheme = useColorScheme();
  const { highContrast } = useAccessibility();
  const theme = scheme === 'unspecified' ? 'light' : scheme;

  if (highContrast) {
    return { ...Colors[theme], ...HIGH_CONTRAST[theme] };
  }

  return Colors[theme];
}
