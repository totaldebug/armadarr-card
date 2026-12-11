export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed?: string;
  last_updated?: string;
}

export interface HassLocale {
  language: string;
  number_format?: string;
  time_format?: '12' | '24' | 'language' | 'system';
}

export interface HassConnection {
  subscribeEvents: (
    callback: (event: Record<string, unknown>) => void,
    eventType?: string,
  ) => Promise<() => void>;
}

export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  language?: string;
  locale?: HassLocale;
  connection?: HassConnection;
  callService: (
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
  ) => Promise<unknown>;
  callWS: <T = unknown>(message: Record<string, unknown>) => Promise<T>;
}

export interface LovelaceGridOptions {
  columns?: number | 'full';
  min_columns?: number;
  max_columns?: number;
  rows?: number | 'auto';
  min_rows?: number;
  max_rows?: number;
}

export interface LovelaceCard extends HTMLElement {
  hass?: HomeAssistant;
  setConfig(config: ArmadarrCardConfig): void;
  getCardSize(): number | Promise<number>;
  getGridOptions?(): LovelaceGridOptions;
}

export interface LovelaceCardEditor extends HTMLElement {
  hass?: HomeAssistant;
  setConfig(config: ArmadarrCardConfig): void;
}

export type ImageStyle = 'poster' | 'fanart' | 'compact' | 'grid';
export type SortOption = 'default' | 'airdate_asc' | 'airdate_desc' | 'title' | 'rating';
export type CardActionType = 'default' | 'dialog' | 'url' | 'more-info' | 'none';
export type HubTab = 'upcoming' | 'wanted' | 'queue' | 'history';

export interface ArmadarrMediaItem {
  id: number;
  title: string;
  poster?: string;
  fanart?: string;
  airdate?: string;
  number?: string;
  episode?: string;
  summary?: string;
  genres?: string;
  studio?: string;
  rating?: number;
  runtime?: number;
  trailer?: string;
  // Added when aggregating multi-entity or WS results
  entry_id?: string;
  app_type?: string;
  instance_title?: string;
  media_type?: 'upcoming_media' | 'wanted_media';
}

export interface ArmadarrQueueItem {
  id: number;
  title: string;
  status: string;
  tracked_download_status: string;
  tracked_download_state: string;
  status_messages: string[];
  size: number;
  size_left: number;
  progress: number;
  timeleft: string;
  protocol: string;
  download_client: string;
  quality: string;
  entry_id: string;
  app_type: string;
  instance_title: string;
}

export interface ArmadarrHistoryItem {
  id: number;
  event_type: string;
  source_title: string;
  date: string;
  quality: string;
  entry_id: string;
  app_type: string;
  instance_title: string;
}

export interface ArmadarrHealthItem {
  type: string;
  source: string;
  message: string;
  wiki_url: string;
}

export interface ArmadarrDiskSpaceItem {
  path: string;
  free_gb: number;
  total_gb: number;
}

export interface ArmadarrStatusInfo {
  entry_id: string;
  title: string;
  app_type: string;
  connected: boolean;
  version: string | null;
  update_available: boolean;
  latest_version: string | null;
  queue_size: number;
  missing_count: number;
  unmonitored_count: number;
  health: ArmadarrHealthItem[];
  disk_space: ArmadarrDiskSpaceItem[];
}

export interface ArmadarrInstanceCapabilities {
  media: boolean;
  queue: boolean;
  search_add: boolean;
  health: boolean;
  disk_space: boolean;
}

export interface ArmadarrInstanceInfo {
  entry_id: string;
  title: string;
  app_type: string;
  capabilities: ArmadarrInstanceCapabilities;
}

export interface ArmadarrWsDataResponse {
  instances: ArmadarrInstanceInfo[];
  upcoming: ArmadarrMediaItem[];
  wanted: ArmadarrMediaItem[];
  queue: ArmadarrQueueItem[];
  history: ArmadarrHistoryItem[];
  status: ArmadarrStatusInfo[];
}

export interface ArmadarrLookupItem {
  title?: string;
  artistName?: string;
  authorName?: string;
  year?: number;
  overview?: string;
  tvdbId?: number;
  tmdbId?: number;
  foreignArtistId?: string;
  foreignAuthorId?: string;
  remotePoster?: string;
  images?: Array<{ coverType?: string; remoteUrl?: string; url?: string }>;
}

export interface ArmadarrConfigData {
  root_folders?: Array<{ id: number; path: string; freeSpace?: number }>;
  quality_profiles?: Array<{ id: number; name: string }>;
  metadata_profiles?: Array<{ id: number; name: string }>;
}

export interface ArmadarrCardConfig {
  type: string;
  entity: string;
  entities?: string[];
  title?: string;
  image_style?: ImageStyle;
  max?: number;
  collapse?: number;
  url_pattern?: string;
  relative_time?: boolean;
  // Opt-in display & filtering options (all default false / 'default' to preserve classic look)
  show_app_badge?: boolean;
  group_by_date?: boolean;
  sort_by?: SortOption;
  show_search?: boolean;
  show_filters?: boolean;
  show_search_missing?: boolean;
  // Opt-in interaction options
  detail_modal?: boolean;
  tap_action?: CardActionType;
  hold_action?: CardActionType;
  // Opt-in cross-repo hub & Search/Add features
  show_status_bar?: boolean;
  show_tabs?: boolean;
  enable_search_add?: boolean;
}

export const DEFAULT_CONFIG: Omit<
  Required<ArmadarrCardConfig>,
  'type' | 'entity' | 'entities' | 'title' | 'url_pattern'
> = {
  image_style: 'poster',
  max: 5,
  collapse: 5,
  relative_time: false,
  show_app_badge: false,
  group_by_date: false,
  sort_by: 'default',
  show_search: false,
  show_filters: false,
  show_search_missing: false,
  detail_modal: false,
  tap_action: 'default',
  hold_action: 'none',
  show_status_bar: false,
  show_tabs: false,
  enable_search_add: false,
};
