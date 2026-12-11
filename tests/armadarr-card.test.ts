import { afterEach, describe, expect, it, vi } from 'vitest';
import '../src/armadarr-card';
import '../src/editor';
import { ArmadarrCard } from '../src/armadarr-card';
import { ArmadarrCardEditor } from '../src/editor';
import { ArmadarrCardConfig, HomeAssistant } from '../src/types';

function makeHass(overrides?: Partial<HomeAssistant>): HomeAssistant {
  return {
    language: 'en',
    locale: { language: 'en' },
    states: {
      'sensor.sonarr_upcoming_media': {
        entity_id: 'sensor.sonarr_upcoming_media',
        state: '1',
        attributes: {
          entry_id: 'entry-sonarr',
          app_type: 'Sonarr',
          type: 'upcoming_media',
          data: [
            { title_default: '$title', line1_default: '$episode' },
            {
              id: 101,
              title: 'Severance',
              episode: 'Hello, Ms. Cobel',
              number: 'S02E01',
              airdate: '2026-12-20T20:00:00Z',
              rating: 8.7,
              studio: 'Apple TV+',
              genres: 'Drama, Sci-Fi',
              summary: '<img src=x onerror="window.__xss=true">Mark returns to Lumon.',
              poster: '/api/armadarr/image/entry-sonarr?path=/MediaCover/1/poster.jpg&token=abc',
              fanart: '/api/armadarr/image/entry-sonarr?path=/MediaCover/1/fanart.jpg&token=def',
            },
          ],
        },
      },
      'sensor.radarr_wanted_media': {
        entity_id: 'sensor.radarr_wanted_media',
        state: '1',
        attributes: {
          entry_id: 'entry-radarr',
          app_type: 'Radarr',
          type: 'wanted_media',
          data: [
            { title_default: '$title', line1_default: '$release' },
            {
              id: 202,
              title: 'Dune: Part Two',
              airdate: '2026-11-01T00:00:00Z',
              rating: 8.5,
              studio: 'Warner Bros.',
              genres: 'Sci-Fi',
              summary: 'Paul Atreides unites with the Fremen.',
              poster: 'https://image.tmdb.org/t/p/w500/dune.jpg',
            },
          ],
        },
      },
    },
    callService: vi.fn().mockResolvedValue({}),
    callWS: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ArmadarrCard', () => {
  it('auto-selects an Armadarr sensor in getStubConfig and renders without throwing when empty', async () => {
    const hass = makeHass();
    const stub = ArmadarrCard.getStubConfig(hass);
    expect(stub.entity).toBe('sensor.sonarr_upcoming_media');

    const card = document.createElement('armadarr-card') as ArmadarrCard;
    card.setConfig({ type: 'custom:armadarr-card', entity: '' });
    card.hass = hass;
    document.body.appendChild(card);
    await card.updateComplete;

    expect(card.shadowRoot?.querySelector('.armadarr-empty')?.textContent).toContain(
      'Select an Armadarr sensor entity',
    );
  });

  it('renders classic poster layout with ratings even when episode number is absent', async () => {
    const card = document.createElement('armadarr-card') as ArmadarrCard;
    card.setConfig({
      type: 'custom:armadarr-card',
      entity: 'sensor.radarr_wanted_media',
      title: 'Wanted Movies',
      image_style: 'poster',
    });
    card.hass = makeHass();
    document.body.appendChild(card);
    await card.updateComplete;

    const shadow = card.shadowRoot!;
    expect(shadow.querySelector('.armadarr-header')?.textContent).toBe('Wanted Movies');
    expect(shadow.querySelector('.armadarr-title')?.textContent).toBe('Dune: Part Two');
    expect(shadow.querySelector('.armadarr-rating')?.textContent).toContain('8.5');
    expect(shadow.querySelector('.armadarr-request-action')).not.toBeNull();
  });

  it('prevents DOM-based XSS in tooltip while keeping classic tooltip classes', async () => {
    const card = document.createElement('armadarr-card') as ArmadarrCard;
    card.setConfig({
      type: 'custom:armadarr-card',
      entity: 'sensor.sonarr_upcoming_media',
    });
    card.hass = makeHass();
    document.body.appendChild(card);
    await card.updateComplete;

    const itemEl = card.shadowRoot!.querySelector('.armadarr-item') as HTMLElement;
    itemEl.dispatchEvent(new MouseEvent('mousemove', { clientX: 50, clientY: 50, bubbles: true }));

    const tooltip = document.body.querySelector('.armadarr-tooltip') as HTMLElement;
    expect(tooltip).not.toBeNull();
    expect(tooltip.querySelector('img')).toBeNull();
    expect(tooltip.querySelector('.armadarr-tooltip-summary')?.textContent).toContain(
      '<img src=x onerror="window.__xss=true">Mark returns to Lumon.',
    );
  });

  it('combines multiple entities and opens detail modal when opt-in options are enabled', async () => {
    const card = document.createElement('armadarr-card') as ArmadarrCard;
    card.setConfig({
      type: 'custom:armadarr-card',
      entity: 'sensor.sonarr_upcoming_media',
      entities: ['sensor.radarr_wanted_media'],
      show_app_badge: true,
      detail_modal: true,
    });
    card.hass = makeHass();
    document.body.appendChild(card);
    await card.updateComplete;

    const items = card.shadowRoot!.querySelectorAll('.armadarr-item');
    expect(items.length).toBe(2);
    const badges = Array.from(card.shadowRoot!.querySelectorAll('.armadarr-app-badge')).map(
      (el) => el.textContent,
    );
    expect(badges).toContain('Sonarr');
    expect(badges).toContain('Radarr');

    (items[0] as HTMLElement).click();
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('.armadarr-modal')).not.toBeNull();
  });

  it('renders opt-in Hub tabs and status bar from armadarr/get_data WebSocket response', async () => {
    const callWS = vi.fn().mockResolvedValue({
      instances: [
        {
          entry_id: 'entry-sonarr',
          title: 'Sonarr',
          app_type: 'Sonarr',
          capabilities: {
            media: true,
            queue: true,
            search_add: true,
            health: true,
            disk_space: true,
          },
        },
      ],
      upcoming: [],
      wanted: [],
      queue: [
        {
          id: 77,
          title: 'Severance S02E01 1080p',
          status: 'downloading',
          tracked_download_status: 'ok',
          tracked_download_state: 'downloading',
          status_messages: [],
          size: 1000,
          size_left: 250,
          progress: 75,
          timeleft: '00:02:00',
          protocol: 'usenet',
          download_client: 'SABnzbd',
          quality: 'WEBDL-1080p',
          entry_id: 'entry-sonarr',
          app_type: 'Sonarr',
          instance_title: 'Sonarr',
        },
      ],
      history: [],
      status: [
        {
          entry_id: 'entry-sonarr',
          title: 'Sonarr',
          app_type: 'Sonarr',
          connected: true,
          version: '4.0.19',
          update_available: false,
          latest_version: null,
          queue_size: 1,
          missing_count: 2,
          unmonitored_count: 0,
          health: [],
          disk_space: [{ path: '/tv', free_gb: 250.5, total_gb: 1000 }],
        },
      ],
    });

    const card = document.createElement('armadarr-card') as ArmadarrCard;
    card.hass = makeHass({ callWS });
    card.setConfig({
      type: 'custom:armadarr-card',
      entity: 'sensor.sonarr_upcoming_media',
      show_tabs: true,
      show_status_bar: true,
    });
    document.body.appendChild(card);
    await card.updateComplete;
    await new Promise((r) => setTimeout(r, 10));
    await card.updateComplete;

    expect(callWS).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'armadarr/get_data', entry_ids: ['entry-sonarr'] }),
    );
    expect(card.shadowRoot!.querySelector('.armadarr-status-bar')?.textContent).toContain('250.5');

    const tabs = Array.from(card.shadowRoot!.querySelectorAll('.armadarr-tab')) as HTMLElement[];
    const queueTab = tabs.find((t) => t.textContent?.includes('Queue'));
    expect(queueTab).toBeDefined();
    queueTab!.click();
    await card.updateComplete;

    expect(card.shadowRoot!.querySelector('.armadarr-queue-title')?.textContent).toBe(
      'Severance S02E01 1080p',
    );
  });

  it('cleans default keys properly in ArmadarrCardEditor.getCleanConfig', () => {
    const editor = document.createElement('armadarr-card-editor') as ArmadarrCardEditor;
    const cleaned = editor.getCleanConfig({
      type: 'custom:armadarr-card',
      entity: 'sensor.sonarr_upcoming_media',
      image_style: 'poster',
      max: 5,
      collapse: 5,
      show_tabs: true,
      entities: [],
    } as ArmadarrCardConfig);

    expect(cleaned.entity).toBe('sensor.sonarr_upcoming_media');
    expect(cleaned.show_tabs).toBe(true);
    expect('image_style' in cleaned).toBe(false);
    expect('max' in cleaned).toBe(false);
    expect('entities' in cleaned).toBe(false);
  });
});
