import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useThemeMode, brand } from '../theme';

/* ---------- StatusChip: theme-aware pill ---------- */
const KIND: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  PAID: 'success', READY: 'success', SETTLED: 'success', ACCEPTED: 'success', approved: 'success', Enabled: 'success', Active: 'success', Available: 'success',
  PREPARING: 'warning', PROCESSING: 'warning', PENDING: 'warning', pending: 'warning', under_review: 'warning',
  FAILED: 'error', CANCELLED: 'error', REFUNDED: 'error', REVERSED: 'error', rejected: 'error', suspended: 'error',
  PICKED_UP: 'info',
  active: 'success', scheduled: 'info', awaiting_approval: 'warning', payment_pending: 'warning', paused: 'warning',
  expired: 'default', cancelled: 'default', refunded: 'info', rejected_promo: 'error',
};
export function StatusChip({ status }: { status: string }) {
  return <Chip label={status || 'Unknown'} size="small" color={KIND[status] || 'default'} sx={{ fontWeight: 700 }} />;
}

/* ---------- PageHeader ---------- */
export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap', mb: 2 }}>
      <Box>
        <Typography variant="h5" fontWeight={700}>{title}</Typography>
        {sub && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{sub}</Typography>}
      </Box>
      {action}
    </Box>
  );
}

/* ---------- StatCard ---------- */
export function StatCard({ value, label, highlight }: { value: ReactNode; label: string; highlight?: boolean }) {
  const { mode } = useThemeMode();
  void mode;
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 3, p: { xs: 1.5, sm: 2.5 }, overflowWrap: 'anywhere', bgcolor: highlight ? brand.primary : 'background.paper', color: highlight ? '#191919' : 'text.primary', height: '100%' }}>
      <Typography variant="h4" fontWeight={800} sx={{ fontSize: { xs: '1.35rem', sm: '2rem' } }}>{value ?? '—'}</Typography>
      <Typography color={highlight ? 'inherit' : 'text.secondary'} variant="body2">{label}</Typography>
    </Box>
  );
}

/* ---------- DataTable: bordered table + server pagination ---------- */
interface Col<T> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  value?: (row: T) => ReactNode;
}
interface TableProps<T> {
  cols: Col<T>[];
  rows: T[];
  total: number;
  page: number;
  limit: number;
  onPage: (page: number, limit: number) => void;
  rowKey: (row: T) => string;
  empty?: string;
}
function cellValue(value: ReactNode) {
  return value == null || (typeof value === 'string' && !value.trim()) ? '—' : value;
}

export function DataTable<T>({ cols, rows, total, page, limit, onPage, rowKey, empty = 'No records.' }: TableProps<T>) {
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
      {rows.length === 0 ? (
        <Typography align="center" color="text.secondary" sx={{ py: 3 }}>{empty}</Typography>
      ) : (
        <TableContainer>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead>
              <TableRow>
                {cols.map((c) => (
                  <TableCell key={c.key}><b>{c.label}</b></TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={rowKey(r)} hover>
                  {cols.map((c) => (
                    <TableCell key={c.key}>{cellValue(c.render ? c.render(r) : c.value?.(r))}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <TablePagination
        sx={{ '& .MuiTablePagination-toolbar': { flexWrap: 'wrap', justifyContent: 'center', px: 1 }, '& .MuiTablePagination-spacer': { display: { xs: 'none', sm: 'block' } } }}
        component="div"
        count={total}
        page={page - 1}
        rowsPerPage={limit}
        rowsPerPageOptions={[10, 20, 50]}
        onPageChange={(_, p) => onPage(p + 1, limit)}
        onRowsPerPageChange={(e) => onPage(1, parseInt(e.target.value, 10))}
      />
    </Box>
  );
}

/* ---------- SearchFilterBar ---------- */
export function SearchFilterBar({ search, onSearch, children, placeholder = 'Search…' }: { search: string; onSearch: (v: string) => void; children?: ReactNode; placeholder?: string }) {
  return (
    <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', mb: 2, '& > .MuiFormControl-root': { flexGrow: { xs: 1, sm: 0 }, maxWidth: '100%' } }}>
      <TextField size="small" placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} sx={{ minWidth: 0, width: { xs: '100%', sm: 260 } }} aria-label="Search" />
      {children}
    </Box>
  );
}

/* ---------- ConfirmDialog ---------- */
interface ConfirmProps {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  reasonRequired?: boolean;
  reason?: string;
  onReason?: (v: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}
export function ConfirmDialog({ open, title, body, confirmLabel = 'Confirm', danger = false, busy = false, reasonRequired = false, reason = '', onReason, onClose, onConfirm }: ConfirmProps) {
  const valid = !reasonRequired || reason.trim().length > 0;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle fontWeight={700}>{title}</DialogTitle>
      <DialogContent>
        <Box sx={{ mb: reasonRequired ? 2 : 0 }}>{body}</Box>
        {reasonRequired && (
          <TextField label="Reason (required)" value={reason} onChange={(e) => onReason?.(e.target.value)} fullWidth multiline rows={2} error={reasonRequired && !reason.trim()} helperText={reasonRequired && !reason.trim() ? 'A reason is required' : ''} />
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} variant="outlined" sx={{ minHeight: 40, flex: 1 }}>Cancel</Button>
        <Button onClick={onConfirm} variant="contained" color={danger ? 'error' : 'primary'} disabled={busy || !valid} sx={{ minHeight: 40, flex: 1 }}>
          {busy ? <CircularProgress size={18} color="inherit" /> : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ---------- States ---------- */
export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={52} />
      ))}
    </Box>
  );
}
export function ErrorState({ message, onRetry, details }: { message: string; onRetry?: () => void; details?: string }) {
  return (
    <Alert severity="error" role="alert" action={onRetry ? <Button size="small" onClick={onRetry}>Retry</Button> : undefined}>
      {message}
      {details && import.meta.env.DEV && (
        <Typography variant="caption" display="block" sx={{ mt: 0.5, opacity: 0.8 }}>
          {details}
        </Typography>
      )}
    </Alert>
  );
}
export function EmptyState({ message, hint }: { message: string; hint?: string }) {
  return (
    <Alert severity="info">
      {message}
      {hint && <Typography variant="body2" sx={{ mt: 0.5 }}>{hint}</Typography>}
    </Alert>
  );
}
