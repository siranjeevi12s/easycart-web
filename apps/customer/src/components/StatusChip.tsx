/** Status pill: semantic soft-background chip for order/payment states. */
import { Chip as PaperChip, useTheme } from 'react-native-paper';
import { orderStatusKind, palette, type StatusKind } from '../theme/tokens';
import { useAppThemeMode } from '../theme/ThemeContext';

interface Props {
  status: string;
  kind?: StatusKind;
  compact?: boolean;
}

export function StatusChip({ status, kind, compact = true }: Props) {
  const theme = useTheme();
  const { mode } = useAppThemeMode();
  const k = kind || orderStatusKind(status || '');
  const p = palette[mode];
  const bg: Record<StatusKind, string> = {
    success: p.successSoft,
    warning: p.warningSoft,
    error: p.errorSoft,
    info: p.infoSoft,
    muted: theme.colors.surfaceVariant,
  };
  const fg: Record<StatusKind, string> = {
    success: p.success,
    warning: p.warning,
    error: p.error,
    info: p.info,
    muted: p.muted,
  };
  return (
    <PaperChip compact={compact} style={{ backgroundColor: bg[k] }} textStyle={{ color: theme.dark ? fg[k] : ({ warning: '#804000', success: '#11613B', error: '#A32929', info: '#1948A4', muted: '#515965' })[k], fontSize: 12, fontWeight: '700' }}>
      {(status || 'Unknown').replace(/_/g, ' ').toLowerCase().replace(/(^|• )\w/g, c => c.toUpperCase())}
    </PaperChip>
  );
}
