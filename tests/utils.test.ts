import { describe, expect, it } from 'vitest';
import {
  buildItemUrl,
  buildTrailerUrl,
  escapeCssUrl,
  filterMediaItems,
  formatBytes,
  formatDate,
  groupItemsByDate,
  isSafeUrl,
  parseMediaData,
  resolveItemImage,
  sortMediaItems,
} from '../src/utils';
import { ArmadarrMediaItem } from '../src/types';

describe('formatDate', () => {
  const fixedNow = new Date('2026-12-10T12:00:00Z');

  it('formats absolute dates cleanly', () => {
    const formatted = formatDate('2026-12-15T12:00:00Z', 'en-US', false, fixedNow);
    expect(formatted).toContain('2026');
    expect(formatted).toContain('Dec');
  });

  it('formats past relative minutes accurately without rounding down to yesterday', () => {
    const oneMinuteAgo = formatDate('2026-12-10T11:59:00Z', 'en-US', true, fixedNow);
    expect(oneMinuteAgo).toBe('1 minute ago');

    const twoHoursAgo = formatDate('2026-12-10T10:00:00Z', 'en-US', true, fixedNow);
    expect(twoHoursAgo).toBe('2 hours ago');
  });

  it('formats future relative days accurately', () => {
    const inThreeDays = formatDate('2026-12-13T12:00:00Z', 'en-US', true, fixedNow);
    expect(inThreeDays).toBe('in 3 days');
  });

  it('returns raw string for invalid date and empty string for missing date', () => {
    expect(formatDate(undefined, 'en', false)).toBe('');
    expect(formatDate('not-a-date', 'en', false)).toBe('not-a-date');
  });
});

describe('parseMediaData', () => {
  it('strips upcoming-media-card template sentinel at index 0', () => {
    const raw = [
      { title_default: '$title', line1_default: '$episode', icon: 'mdi:television' },
      { id: 1, title: 'Andor' },
    ];
    const items = parseMediaData(raw);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('Andor');
  });

  it('does not drop index 0 when no template sentinel is present', () => {
    const raw = [
      { id: 1, title: 'Andor' },
      { id: 2, title: 'Dune' },
    ];
    expect(parseMediaData(raw)).toHaveLength(2);
  });

  it('parses JSON strings and returns empty array on malformed JSON', () => {
    expect(parseMediaData(JSON.stringify([{ id: 7, title: 'Severance' }]))).toHaveLength(1);
    expect(parseMediaData('{broken-json')).toEqual([]);
  });
});

describe('URL & image safety helpers', () => {
  const sampleItem: ArmadarrMediaItem = {
    id: 42,
    title: 'The Mandalorian',
    number: 'S03E01',
    studio: 'Disney+',
  };

  it('replaces placeholders and strips missing placeholders cleanly', () => {
    const url = buildItemUrl(
      'https://example.com/search?q={title}&id={id}&ep={episode}',
      sampleItem,
    );
    expect(url).toBe('https://example.com/search?q=The%20Mandalorian&id=42&ep=');
  });

  it('blocks unsafe javascript: URLs', () => {
    expect(buildItemUrl('javascript:alert({title})', sampleItem)).toBeNull();
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('//evil.example/foo')).toBe(false);
    expect(isSafeUrl('/api/armadarr/image/entry1?path=/MediaCover/1/poster.jpg&token=abc')).toBe(
      true,
    );
  });

  it('builds safe trailer URLs from YouTube IDs or full https URLs', () => {
    expect(buildTrailerUrl('dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(buildTrailerUrl('https://youtu.be/dQw4w9WgXcQ')).toBe('https://youtu.be/dQw4w9WgXcQ');
    expect(buildTrailerUrl('javascript:alert(1)')).toBeNull();
  });

  it('falls back between poster and fanart and escapes CSS URLs', () => {
    expect(resolveItemImage({ id: 1, title: 'A', fanart: '/img/f.jpg' }, 'poster')).toBe(
      '/img/f.jpg',
    );
    expect(resolveItemImage({ id: 1, title: 'A' }, 'poster')).toBeNull();
    expect(escapeCssUrl('https://example.com/a"b\\c.jpg')).toBe(
      'https://example.com/a\\"b\\\\c.jpg',
    );
  });
});

describe('sorting, filtering, grouping and formatting', () => {
  const items: ArmadarrMediaItem[] = [
    { id: 1, title: 'Zeta', airdate: '2026-12-10T18:00:00Z', rating: 7.2, app_type: 'Sonarr' },
    { id: 2, title: 'Alpha', airdate: '2026-12-11T18:00:00Z', rating: 9.1, app_type: 'Radarr' },
    { id: 3, title: 'Beta', airdate: '2026-12-14T18:00:00Z', rating: 8.0, app_type: 'Sonarr' },
  ];

  it('sorts items by title and rating', () => {
    expect(sortMediaItems(items, 'title').map((i) => i.title)).toEqual(['Alpha', 'Beta', 'Zeta']);
    expect(sortMediaItems(items, 'rating').map((i) => i.id)).toEqual([2, 3, 1]);
  });

  it('filters items by query and app_type', () => {
    expect(filterMediaItems(items, 'alp', 'all').map((i) => i.id)).toEqual([2]);
    expect(filterMediaItems(items, '', 'Sonarr').map((i) => i.id)).toEqual([1, 3]);
  });

  it('groups items into Today, Tomorrow, and This Week', () => {
    const now = new Date('2026-12-10T10:00:00Z');
    const groups = groupItemsByDate(items, now);
    expect(groups.map((g) => g.key)).toEqual(['group_today', 'group_tomorrow', 'group_this_week']);
  });

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024 * 1024 * 512)).toBe('512.0 MB');
  });
});
