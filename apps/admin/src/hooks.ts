import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Page } from './services/api';

interface ListOpts {
  limit?: number;
  extra?: Record<string, any>;
}

/** Server-paginated list state: page/limit/search + react-query fetch. */
export function useAdminList<T>(
  key: string,
  fetcher: (p: Record<string, any>) => Promise<Page<T>>,
  opts: ListOpts = {}
) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(opts.limit || 20);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState<Record<string, any>>(opts.extra || {});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const setSearchDebounced = (v: string) => {
    setSearch(v);
    setPage(1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebounced(v.trim()), 400);
  };
  const setFilter = (k: string, v: any) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };

  const query = useQuery({
    queryKey: [key, page, limit, debounced, filters],
    queryFn: () => fetcher({ page, limit, search: debounced || undefined, ...filters }),
    placeholderData: keepPreviousData,
  });

  return {
    page,
    limit,
    search,
    filters,
    setPage,
    setLimit,
    setSearch: setSearchDebounced,
    setFilter,
    ...query,
    rows: records<T>(query.data?.data),
    total: query.data?.total || 0,
    onPage: (p: number, l: number) => {
      setPage(p);
      setLimit(l);
    },
  };
}

export function records<T = any>(value: unknown): T[] {
  return Array.isArray(value) ? value.filter(row => row && typeof row === 'object') : [];
}

export function fmtINR(value: unknown) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return '—';
  const amount = Number(value);
  return Number.isFinite(amount) ? '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—';
}

export function fmtDate(value: unknown, dateOnly = false) {
  if (typeof value !== 'string' && typeof value !== 'number') return '—';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return dateOnly ? date.toLocaleDateString() : date.toLocaleString();
}

export const fmtDay = (value: unknown) => fmtDate(value, true);
