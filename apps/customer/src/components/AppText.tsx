/** Typography primitive bound to the token scale + active palette. */
import React from 'react';
import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from 'react-native-paper';
import { type, palette } from '../theme/tokens';
import { useAppThemeMode } from '../theme/ThemeContext';

type Variant = keyof typeof type;
type Tone = 'text' | 'muted' | 'faint' | 'primary' | 'success' | 'warning' | 'error' | 'info' | 'onPrimary' | 'star';

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
  children: React.ReactNode;
  style?: TextStyle;
}

export function AppText({ variant = 'body', tone = 'text', children, style, ...rest }: Props) {
  const theme = useTheme();
  const { mode } = useAppThemeMode();
  const colors: Record<Tone, string> = {
    text: theme.colors.onBackground,
    muted: theme.colors.onSurfaceVariant,
    faint: theme.colors.onSurfaceVariant,
    primary: theme.dark ? '#FFD65A' : '#805000',
    success: theme.dark ? '#78E2AC' : '#116943',
    warning: theme.dark ? '#FFD082' : '#914400',
    error: theme.colors.error,
    info: theme.dark ? '#A2C7FF' : '#1852AC',
    onPrimary: theme.colors.onPrimary,
    star: theme.dark ? palette[mode].star : '#996000',
  };
  return (
    <RNText accessibilityRole={['title', 'display', 'heading'].includes(variant) ? 'header' : undefined} style={[{ ...type[variant] } as TextStyle, { color: colors[tone] }, style]} {...rest}>
      {typeof children === 'number' && !Number.isFinite(children) ? '—' : children}
    </RNText>
  );
}
