import { ArmadarrMediaItem, SortOption } from './types';

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const relativeFormatterCache = new Map<string, Intl.RelativeTimeFormat>();

function getDateFormatter(locale: string): Intl.DateTimeFormat {
  let formatter = dateFormatterCache.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    dateFormatterCache.set(locale, formatter);
  }
  return formatter;
}

function getRelativeFormatter(locale: string): Intl.RelativeTimeFormat {
  let formatter = relativeFormatterCache.get(locale);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    relativeFormatterCache.set(locale, formatter);
  }
  return formatter;
}

export function formatDate(
  dateStr: string | undefined,
  locale: string,
  relativeTime: boolean,
  now: Date = new Date(),
): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;

  if (relativeTime) {
    const diffInSeconds = Math.trunc((date.getTime() - now.getTime()) / 1000);
    const absSeconds = Math.abs(diffInSeconds);
    const rtf = getRelativeFormatter(locale);

    if (absSeconds < 3600) {
      const minutes = Math.trunc(diffInSeconds / 60);
      return rtf.format(minutes, 'minute');
    }
    if (absSeconds < 86400) {
      const hours = Math.trunc(diffInSeconds / 3600);
      return rtf.format(hours, 'hour');
    }
    const days = Math.trunc(diffInSeconds / 86400);
    if (Math.abs(days) < 30) {
      return rtf.format(days, 'day');
    }
    const months = Math.trunc(days / 30);
    if (Math.abs(months) < 12) {
      return rtf.format(months, 'month');
    }
    return rtf.format(Math.trunc(days / 365), 'year');
  }

  return getDateFormatter(locale).format(date);
}

export function isFutureDate(dateStr: string | undefined, now: Date = new Date()): boolean {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() > now.getTime();
}

export function isTemplateSentinel(entry: unknown): boolean {
  if (!entry || typeof entry !== 'object') return false;
  const obj = entry as Record<string, unknown>;
  return 'title_default' in obj && !('id' in obj) && !('title' in obj);
}

export function parseMediaData(rawData: unknown): ArmadarrMediaItem[] {
  if (!rawData) return [];

  let parsed: unknown = rawData;
  if (typeof rawData === 'string') {
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return [];
  }

  const startIdx = isTemplateSentinel(parsed[0]) ? 1 : 0;
  return parsed
    .slice(startIdx)
    .filter((item): item is ArmadarrMediaItem => Boolean(item && typeof item === 'object'));
}

export function isSafeUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildItemUrl(pattern: string, item: ArmadarrMediaItem): string | null {
  if (!pattern) return null;
  let url = pattern;
  const replacements: Record<string, string> = {
    '{title}': item.title ?? '',
    '{id}': item.id !== undefined && item.id !== null ? String(item.id) : '',
    '{airdate}': item.airdate ?? '',
    '{number}': item.number ?? '',
    '{episode}': item.episode ?? '',
    '{studio}': item.studio ?? '',
    '{genres}': item.genres ?? '',
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    url = url.split(placeholder).join(encodeURIComponent(value));
  }

  return isSafeUrl(url) ? url : null;
}

export function buildTrailerUrl(trailer: string | undefined): string | null {
  if (!trailer) return null;
  if (trailer.startsWith('http://') || trailer.startsWith('https://')) {
    return isSafeUrl(trailer) ? trailer : null;
  }
  if (/^[a-zA-Z0-9_-]{5,32}$/.test(trailer)) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(trailer)}`;
  }
  return null;
}

export function resolveItemImage(
  item: ArmadarrMediaItem,
  preferred: 'poster' | 'fanart',
): string | null {
  const primary = preferred === 'poster' ? item.poster : item.fanart;
  const fallback = preferred === 'poster' ? item.fanart : item.poster;
  const candidate = primary || fallback || '';
  return candidate && isSafeUrl(candidate) ? candidate : null;
}

export function escapeCssUrl(url: string): string {
  return url.replace(/["\\\n\r]/g, (ch) => `\\${ch}`);
}

export function sortMediaItems(
  items: ArmadarrMediaItem[],
  sortBy: SortOption,
): ArmadarrMediaItem[] {
  if (sortBy === 'default') return items;
  const copy = [...items];
  switch (sortBy) {
    case 'airdate_asc':
      return copy.sort((a, b) => (a.airdate || '').localeCompare(b.airdate || ''));
    case 'airdate_desc':
      return copy.sort((a, b) => (b.airdate || '').localeCompare(a.airdate || ''));
    case 'title':
      return copy.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    case 'rating':
      return copy.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    default:
      return copy;
  }
}

export function filterMediaItems(
  items: ArmadarrMediaItem[],
  searchQuery: string,
  appFilter: string,
): ArmadarrMediaItem[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    if (appFilter && appFilter !== 'all' && item.app_type !== appFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      item.title,
      item.episode,
      item.genres,
      item.studio,
      item.number,
      item.app_type,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export interface DateGroup {
  key: string;
  items: ArmadarrMediaItem[];
}

export function groupItemsByDate(items: ArmadarrMediaItem[], now: Date = new Date()): DateGroup[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 86400 * 1000;
  const groups = new Map<string, ArmadarrMediaItem[]>();

  for (const item of items) {
    let key = 'group_unknown';
    if (item.airdate) {
      const dt = new Date(item.airdate);
      if (!Number.isNaN(dt.getTime())) {
        const startOfItem = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
        const diffDays = Math.round((startOfItem - startOfToday) / dayMs);
        if (diffDays < 0) key = 'group_past';
        else if (diffDays === 0) key = 'group_today';
        else if (diffDays === 1) key = 'group_tomorrow';
        else if (diffDays <= 7) key = 'group_this_week';
        else key = 'group_later';
      }
    }
    const bucket = groups.get(key) ?? [];
    bucket.push(item);
    groups.set(key, bucket);
  }

  return Array.from(groups.entries()).map(([key, groupedItems]) => ({
    key,
    items: groupedItems,
  }));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${value.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

export function fireEvent(
  node: HTMLElement,
  type: string,
  detail: Record<string, unknown> = {},
  options: { bubbles?: boolean; cancelable?: boolean; composed?: boolean } = {},
): CustomEvent {
  const event = new CustomEvent(type, {
    bubbles: options.bubbles ?? true,
    cancelable: Boolean(options.cancelable),
    composed: options.composed ?? true,
    detail,
  });
  node.dispatchEvent(event);
  return event;
}
