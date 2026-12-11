import { LitElement, html, PropertyValues, TemplateResult, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { cardStyles } from './styles';
import { getLocale, localize } from './localize';
import {
  ArmadarrCardConfig,
  ArmadarrConfigData,
  ArmadarrHistoryItem,
  ArmadarrInstanceInfo,
  ArmadarrLookupItem,
  ArmadarrMediaItem,
  ArmadarrQueueItem,
  ArmadarrStatusInfo,
  ArmadarrWsDataResponse,
  CardActionType,
  DEFAULT_CONFIG,
  HomeAssistant,
  HubTab,
  ImageStyle,
  LovelaceCard,
  LovelaceCardEditor,
  LovelaceGridOptions,
} from './types';
import {
  buildItemUrl,
  buildTrailerUrl,
  escapeCssUrl,
  filterMediaItems,
  fireEvent,
  formatBytes,
  formatDate,
  groupItemsByDate,
  isFutureDate,
  parseMediaData,
  resolveItemImage,
  sortMediaItems,
} from './utils';

interface CustomCardRegistration {
  type: string;
  name: string;
  preview: boolean;
  description: string;
}

@customElement('armadarr-card')
export class ArmadarrCard extends LitElement implements LovelaceCard {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private config!: ArmadarrCardConfig;
  @state() private _collapsed = true;
  @state() private _requesting: Record<string, boolean> = {};
  @state() private _requested: Record<string, boolean> = {};
  @state() private _errors: Record<string, boolean> = {};

  // Opt-in UI state
  @state() private _searchQuery = '';
  @state() private _appFilter = 'all';
  @state() private _activeTab: HubTab = 'upcoming';
  @state() private _detailItem: ArmadarrMediaItem | null = null;
  @state() private _healthModalStatus: ArmadarrStatusInfo[] | null = null;
  @state() private _queueRemoveItem: ArmadarrQueueItem | null = null;
  @state() private _queueRemoveFromClient = true;
  @state() private _queueBlocklist = false;
  @state() private _removingQueue = false;
  @state() private _searchingMissing = false;

  // Cross-repo WebSocket Hub state
  @state() private _wsData: ArmadarrWsDataResponse | null = null;
  @state() private _wsAvailable = true;
  @state() private _wsLoading = false;

  // Cross-repo Search & Add state
  @state() private _searchAddOpen = false;
  @state() private _addInstances: ArmadarrInstanceInfo[] = [];
  @state() private _selectedAddEntryId = '';
  @state() private _lookupTerm = '';
  @state() private _lookupLoading = false;
  @state() private _lookupResults: ArmadarrLookupItem[] = [];
  @state() private _selectedLookupIndex = 0;
  @state() private _addConfigData: ArmadarrConfigData | null = null;
  @state() private _selectedQualityId = '';
  @state() private _selectedMetadataId = '';
  @state() private _selectedRootFolder = '';
  @state() private _searchImmediately = true;
  @state() private _addingMedia = false;
  @state() private _addFeedback: { type: 'success' | 'error'; message: string } | null = null;

  private _tooltipElement?: HTMLElement;
  private _tooltipTitleEl?: HTMLElement;
  private _tooltipSummaryEl?: HTMLElement;
  private _tooltipItemKey?: string;
  private _errorTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private _holdTimer?: ReturnType<typeof setTimeout>;
  private _holdTriggered = false;
  private _relativeTimer?: ReturnType<typeof setInterval>;
  private _unsubHistory?: () => void;
  private _boundHideTooltip = () => this._handleMouseLeave();

  public static async getConfigElement(): Promise<LovelaceCardEditor> {
    await import('./editor');
    return document.createElement('armadarr-card-editor') as LovelaceCardEditor;
  }

  public static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    let defaultEntity = '';
    if (hass?.states) {
      const candidate = Object.keys(hass.states).find(
        (id) =>
          id.startsWith('sensor.') &&
          (hass.states[id]?.attributes?.type === 'upcoming_media' ||
            hass.states[id]?.attributes?.type === 'wanted_media'),
      );
      if (candidate) {
        defaultEntity = candidate;
      }
    }
    return {
      entity: defaultEntity,
      ...DEFAULT_CONFIG,
    };
  }

  public setConfig(config: ArmadarrCardConfig): void {
    if (!config) {
      throw new Error('Invalid configuration');
    }
    this.config = { ...DEFAULT_CONFIG, ...config };
    this._requesting = {};
    this._requested = {};
    this._errors = {};
    this._wsAvailable = true;
    this._wsData = null;

    if (this.hass && (this.config.show_tabs || this.config.show_status_bar)) {
      void this._fetchWsData();
    }
  }

  public getCardSize(): number {
    if (!this.config || !this.hass) return 3;
    const items = this._getDisplayItems();
    const limit = this._collapsed
      ? (this.config.collapse ?? this.config.max ?? 5)
      : (this.config.max ?? 5);
    const visible = Math.min(items.length, limit);
    const perItem = this.config.image_style === 'compact' ? 1 : 2;
    return Math.max(2, Math.min(12, 1 + visible * perItem));
  }

  public getGridOptions(): LovelaceGridOptions {
    const isGrid = this.config?.image_style === 'grid';
    return {
      columns: isGrid ? 12 : 6,
      min_columns: 4,
      rows: 'auto',
      min_rows: 2,
    };
  }

  public connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('scroll', this._boundHideTooltip, true);
    this._setupTimersAndSubscriptions();
  }

  public disconnectedCallback(): void {
    window.removeEventListener('scroll', this._boundHideTooltip, true);
    this._destroyTooltip();
    this._clearTimersAndSubscriptions();
    super.disconnectedCallback();
  }

  protected shouldUpdate(changedProps: PropertyValues): boolean {
    if (!changedProps.has('hass') || changedProps.size > 1) {
      return true;
    }

    const oldHass = changedProps.get('hass') as HomeAssistant | undefined;
    if (!oldHass || !this.config) return true;

    if (
      oldHass.language !== this.hass.language ||
      oldHass.locale?.language !== this.hass.locale?.language
    ) {
      return true;
    }

    for (const entityId of this._getConfiguredEntities()) {
      if (oldHass.states[entityId] !== this.hass.states[entityId]) {
        return true;
      }
    }

    return false;
  }

  protected updated(changedProps: PropertyValues): void {
    super.updated(changedProps);
    if (changedProps.has('config') || changedProps.has('hass')) {
      if (this.config) {
        this.setAttribute('image_style', this.config.image_style || 'poster');
        this._setupTimersAndSubscriptions();
      }
      if (
        this.hass &&
        this.config &&
        (this.config.show_tabs || this.config.show_status_bar) &&
        !this._wsData &&
        !this._wsLoading &&
        this._wsAvailable
      ) {
        void this._fetchWsData();
      }
    }
  }

  private _setupTimersAndSubscriptions(): void {
    if (this.config?.relative_time && !this._relativeTimer) {
      this._relativeTimer = setInterval(() => this.requestUpdate(), 60_000);
    } else if (!this.config?.relative_time && this._relativeTimer) {
      clearInterval(this._relativeTimer);
      this._relativeTimer = undefined;
    }

    if (
      (this.config?.show_tabs || this.config?.show_status_bar) &&
      this.hass?.connection &&
      !this._unsubHistory
    ) {
      void this.hass.connection
        .subscribeEvents(() => {
          void this._fetchWsData();
        }, 'armadarr_history_event')
        .then((unsub) => {
          this._unsubHistory = unsub;
        })
        .catch(() => {
          // Subscription is optional; ignore if unavailable.
        });
    }
  }

  private _clearTimersAndSubscriptions(): void {
    if (this._relativeTimer) {
      clearInterval(this._relativeTimer);
      this._relativeTimer = undefined;
    }
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = undefined;
    }
    for (const timer of this._errorTimers.values()) {
      clearTimeout(timer);
    }
    this._errorTimers.clear();
    if (this._unsubHistory) {
      this._unsubHistory();
      this._unsubHistory = undefined;
    }
  }

  private _getConfiguredEntities(): string[] {
    const ids: string[] = [];
    if (this.config?.entity) {
      ids.push(this.config.entity);
    }
    if (Array.isArray(this.config?.entities)) {
      for (const id of this.config.entities) {
        if (id && !ids.includes(id)) {
          ids.push(id);
        }
      }
    }
    return ids;
  }

  private _getEntryIdsFromEntities(): string[] {
    const entryIds: string[] = [];
    for (const entityId of this._getConfiguredEntities()) {
      const entryId = this.hass?.states?.[entityId]?.attributes?.entry_id;
      if (typeof entryId === 'string' && entryId && !entryIds.includes(entryId)) {
        entryIds.push(entryId);
      }
    }
    return entryIds;
  }

  private async _fetchWsData(): Promise<void> {
    if (!this.hass?.callWS || !this._wsAvailable) return;
    this._wsLoading = true;
    try {
      const entryIds = this._getEntryIdsFromEntities();
      const payload: Record<string, unknown> = { type: 'armadarr/get_data' };
      if (entryIds.length > 0) {
        payload.entry_ids = entryIds;
      }
      const response = await this.hass.callWS<ArmadarrWsDataResponse>(payload);
      if (response && typeof response === 'object') {
        this._wsData = response;
      }
    } catch {
      this._wsAvailable = false;
    } finally {
      this._wsLoading = false;
    }
  }

  private async _handleRefresh(): Promise<void> {
    const entryIds = this._getEntryIdsFromEntities();
    if (this.hass?.callWS && this._wsAvailable) {
      try {
        await this.hass.callWS({
          type: 'armadarr/refresh',
          ...(entryIds.length > 0 ? { entry_ids: entryIds } : {}),
          scope: 'all',
        });
      } catch {
        // Ignore and still re-fetch.
      }
      await this._fetchWsData();
    }
  }

  private _collectSensorMediaItems(): {
    items: ArmadarrMediaItem[];
    primaryType: string;
    primaryEntryId: string;
    missingEntity?: string;
    unavailableEntity?: string;
  } {
    const entityIds = this._getConfiguredEntities();
    const collected: ArmadarrMediaItem[] = [];
    let primaryType = '';
    let primaryEntryId = '';
    let missingEntity: string | undefined;
    let unavailableEntity: string | undefined;

    for (const entityId of entityIds) {
      const stateObj = this.hass.states[entityId];
      if (!stateObj) {
        if (!missingEntity) missingEntity = entityId;
        continue;
      }
      if (stateObj.state === 'unavailable' || stateObj.state === 'unknown') {
        if (!unavailableEntity) unavailableEntity = entityId;
        continue;
      }

      const type = String(stateObj.attributes.type || '');
      const entryId = String(stateObj.attributes.entry_id || '');
      const appType = String(stateObj.attributes.app_type || '');
      if (!primaryType && type) primaryType = type;
      if (!primaryEntryId && entryId) primaryEntryId = entryId;

      const parsed = parseMediaData(stateObj.attributes.data);
      for (const item of parsed) {
        collected.push({
          ...item,
          entry_id: item.entry_id || entryId,
          app_type: item.app_type || appType,
          media_type: type === 'wanted_media' || type === 'upcoming_media' ? type : item.media_type,
        });
      }
    }

    // If combining multiple entities and user kept default sort, sort chronologically
    if (entityIds.length > 1 && this.config.sort_by === 'default') {
      const desc = primaryType === 'wanted_media';
      collected.sort((a, b) =>
        desc
          ? (b.airdate || '').localeCompare(a.airdate || '')
          : (a.airdate || '').localeCompare(b.airdate || ''),
      );
    }

    return {
      items: collected,
      primaryType,
      primaryEntryId,
      missingEntity,
      unavailableEntity,
    };
  }

  private _getDisplayItems(): ArmadarrMediaItem[] {
    if (this.config.show_tabs && this._wsData) {
      if (this._activeTab === 'upcoming') {
        return this._wsData.upcoming.map((item) => ({ ...item, media_type: 'upcoming_media' }));
      }
      if (this._activeTab === 'wanted') {
        return this._wsData.wanted.map((item) => ({ ...item, media_type: 'wanted_media' }));
      }
      return [];
    }
    return this._collectSensorMediaItems().items;
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.config || !this.hass) {
      return nothing;
    }

    const configuredEntities = this._getConfiguredEntities();
    if (configuredEntities.length === 0 && !this.config.show_tabs) {
      return html`
        <ha-card class="armadarr-card armadarr-no-data">
          <div class="armadarr-card-container">
            ${
              this.config.title
                ? html`<div class="armadarr-header">${this.config.title}</div>`
                : nothing
            }
            <div class="armadarr-empty">${localize(this.hass, 'no_entity_configured')}</div>
          </div>
        </ha-card>
      `;
    }

    const sensorResult = this._collectSensorMediaItems();
    const onlyMissing =
      !this.config.show_tabs &&
      sensorResult.items.length === 0 &&
      Boolean(sensorResult.missingEntity) &&
      configuredEntities.every((id) => !this.hass.states[id]);

    if (onlyMissing && sensorResult.missingEntity) {
      return html`
        <ha-card class="armadarr-card armadarr-error-card">
          <div class="armadarr-error">
            ${localize(this.hass, 'entity_not_found', { entity: sensorResult.missingEntity })}
          </div>
        </ha-card>
      `;
    }

    const onlyUnavailable =
      !this.config.show_tabs &&
      sensorResult.items.length === 0 &&
      Boolean(sensorResult.unavailableEntity) &&
      configuredEntities.every((id) => {
        const st = this.hass.states[id]?.state;
        return st === 'unavailable' || st === 'unknown';
      });

    if (onlyUnavailable && sensorResult.unavailableEntity) {
      return html`
        <ha-card class="armadarr-card armadarr-no-data">
          <div class="armadarr-card-container">
            ${
              this.config.title
                ? html`<div class="armadarr-header">${this.config.title}</div>`
                : nothing
            }
            <div class="armadarr-empty">
              ${localize(this.hass, 'entity_unavailable', {
                entity: sensorResult.unavailableEntity,
              })}
            </div>
          </div>
        </ha-card>
      `;
    }

    const imageStyle: ImageStyle = this.config.image_style || 'poster';
    const maxLimit = this.config.max ?? 5;
    const collapseLimit = this.config.collapse ?? maxLimit;

    const rawItems = this._getDisplayItems();
    const sorted = sortMediaItems(rawItems, this.config.sort_by || 'default');
    const filtered = filterMediaItems(sorted, this._searchQuery, this._appFilter);
    const mediaItems = filtered.slice(0, maxLimit);
    const isCollapsible = mediaItems.length > collapseLimit;
    const itemsToShow =
      isCollapsible && this._collapsed ? mediaItems.slice(0, collapseLimit) : mediaItems;

    const isWantedContext =
      (this.config.show_tabs && this._activeTab === 'wanted') ||
      (!this.config.show_tabs && sensorResult.primaryType === 'wanted_media');

    const availableApps = Array.from(
      new Set(rawItems.map((i) => i.app_type).filter((a): a is string => Boolean(a))),
    );

    const hasHeaderContent =
      Boolean(this.config.title) ||
      isCollapsible ||
      Boolean(this.config.enable_search_add) ||
      (Boolean(this.config.show_search_missing) && isWantedContext) ||
      Boolean(this.config.show_tabs);

    // Classic empty state when no hub features are active
    if (
      !this.config.show_tabs &&
      !this.config.show_status_bar &&
      !this.config.enable_search_add &&
      rawItems.length === 0
    ) {
      return html`
        <ha-card class="armadarr-card armadarr-no-data">
          <div class="armadarr-card-container">
            ${
              this.config.title
                ? html`<div class="armadarr-header">${this.config.title}</div>`
                : nothing
            }
            <div class="armadarr-empty">${localize(this.hass, 'no_media_data')}</div>
          </div>
        </ha-card>
      `;
    }

    return html`
      <ha-card class="armadarr-card">
        <div class="armadarr-card-container">
          ${
            hasHeaderContent
              ? html`
                  <div class="armadarr-card-header">
                    ${
                      this.config.title
                        ? html`<div class="armadarr-header">${this.config.title}</div>`
                        : html`<div></div>`
                    }
                    <div class="armadarr-header-actions">
                      ${
                        this.config.show_search_missing && isWantedContext
                          ? html`
                              <button
                                type="button"
                                class="armadarr-icon-button"
                                @click="${this._handleSearchMissing}"
                                ?disabled="${this._searchingMissing}"
                                title="${localize(this.hass, 'search_all_missing')}"
                                aria-label="${localize(this.hass, 'search_all_missing')}"
                              >
                                <ha-icon
                                  .icon="${this._searchingMissing ? 'mdi:loading' : 'mdi:magnify-scan'}"
                                ></ha-icon>
                              </button>
                            `
                          : nothing
                      }
                      ${
                        this.config.enable_search_add
                          ? html`
                              <button
                                type="button"
                                class="armadarr-icon-button"
                                @click="${this._openSearchAddModal}"
                                title="${localize(this.hass, 'search_add_button')}"
                                aria-label="${localize(this.hass, 'search_add_button')}"
                              >
                                <ha-icon .icon="${'mdi:plus'}"></ha-icon>
                              </button>
                            `
                          : nothing
                      }
                      ${
                        this.config.show_tabs || this.config.show_status_bar
                          ? html`
                              <button
                                type="button"
                                class="armadarr-icon-button"
                                @click="${this._handleRefresh}"
                                title="${localize(this.hass, 'refresh')}"
                                aria-label="${localize(this.hass, 'refresh')}"
                              >
                                <ha-icon .icon="${'mdi:refresh'}"></ha-icon>
                              </button>
                            `
                          : nothing
                      }
                      ${
                        isCollapsible &&
                        (!this.config.show_tabs ||
                          this._activeTab === 'upcoming' ||
                          this._activeTab === 'wanted')
                          ? html`
                              <button
                                type="button"
                                class="armadarr-collapse-control"
                                @click="${this._toggleCollapse}"
                                aria-expanded="${String(!this._collapsed)}"
                                aria-label="${localize(
                                  this.hass,
                                  this._collapsed ? 'expand' : 'collapse',
                                )}"
                                title="${localize(this.hass, this._collapsed ? 'expand' : 'collapse')}"
                              >
                                <ha-icon
                                  class="armadarr-collapse-icon"
                                  .icon="${this._collapsed ? 'mdi:chevron-down' : 'mdi:chevron-up'}"
                                ></ha-icon>
                              </button>
                            `
                          : nothing
                      }
                    </div>
                  </div>
                `
              : nothing
          }
          ${this.config.show_status_bar ? this._renderStatusBar() : nothing}
          ${this.config.show_tabs ? this._renderTabs() : nothing}
          ${
            !this.config.show_tabs || this._activeTab === 'upcoming' || this._activeTab === 'wanted'
              ? html`
                  ${this._renderFilterControls(availableApps)}
                  ${this._renderMediaList(itemsToShow, rawItems.length, sensorResult, imageStyle)}
                `
              : this._activeTab === 'queue'
                ? this._renderQueueView()
                : this._renderHistoryView()
          }
        </div>
      </ha-card>
      ${this._detailItem ? this._renderDetailModal(this._detailItem) : nothing}
      ${this._healthModalStatus ? this._renderHealthModal(this._healthModalStatus) : nothing}
      ${this._queueRemoveItem ? this._renderQueueRemoveModal(this._queueRemoveItem) : nothing}
      ${this._searchAddOpen ? this._renderSearchAddModal() : nothing}
    `;
  }

  private _renderStatusBar(): TemplateResult | typeof nothing {
    const statuses = this._wsData?.status || [];
    if (statuses.length === 0) return nothing;

    const allConnected = statuses.every((s) => s.connected);
    const totalQueue = statuses.reduce((sum, s) => sum + (s.queue_size || 0), 0);
    const totalHealth = statuses.reduce((sum, s) => sum + (s.health?.length || 0), 0);
    const hasUpdate = statuses.some((s) => s.update_available);
    const minFreeGb = statuses
      .flatMap((s) => s.disk_space || [])
      .reduce<number | null>((min, d) => (min === null || d.free_gb < min ? d.free_gb : min), null);

    return html`
      <div class="armadarr-status-bar">
        <span class="armadarr-status-pill">
          <span class="armadarr-status-dot ${allConnected ? '' : 'offline'}"></span>
          ${localize(this.hass, allConnected ? 'online' : 'offline')}
        </span>
        ${
          totalQueue > 0
            ? html`<span class="armadarr-status-pill">
                <ha-icon .icon="${'mdi:tray-full'}" style="--mdc-icon-size: 14px;"></ha-icon>
                ${totalQueue}
              </span>`
            : nothing
        }
        ${
          minFreeGb !== null
            ? html`<span class="armadarr-status-pill">
                <ha-icon .icon="${'mdi:harddisk'}" style="--mdc-icon-size: 14px;"></ha-icon>
                ${localize(this.hass, 'free_space', { gb: minFreeGb.toFixed(1) })}
              </span>`
            : nothing
        }
        ${
          hasUpdate
            ? html`<span class="armadarr-status-pill update">
                <ha-icon .icon="${'mdi:package-up'}" style="--mdc-icon-size: 14px;"></ha-icon>
                ${localize(this.hass, 'update_available')}
              </span>`
            : nothing
        }
        ${
          totalHealth > 0
            ? html`<button
                type="button"
                class="armadarr-status-pill warning"
                @click="${() => {
                  this._healthModalStatus = statuses.filter((s) => s.health.length > 0);
                }}"
              >
                <ha-icon .icon="${'mdi:alert-circle'}" style="--mdc-icon-size: 14px;"></ha-icon>
                ${localize(this.hass, 'health_issues', { count: totalHealth })}
              </button>`
            : nothing
        }
      </div>
    `;
  }

  private _renderTabs(): TemplateResult {
    const tabs: Array<{ id: HubTab; label: string; count?: number }> = [
      {
        id: 'upcoming',
        label: localize(this.hass, 'tab_upcoming'),
        count: this._wsData?.upcoming.length,
      },
      {
        id: 'wanted',
        label: localize(this.hass, 'tab_wanted'),
        count: this._wsData?.wanted.length,
      },
      { id: 'queue', label: localize(this.hass, 'tab_queue'), count: this._wsData?.queue.length },
      {
        id: 'history',
        label: localize(this.hass, 'tab_history'),
        count: this._wsData?.history.length,
      },
    ];

    return html`
      <div class="armadarr-tabs" role="tablist">
        ${tabs.map(
          (tab) => html`
            <button
              type="button"
              role="tab"
              aria-selected="${String(this._activeTab === tab.id)}"
              class="armadarr-tab ${this._activeTab === tab.id ? 'active' : ''}"
              @click="${() => {
                this._activeTab = tab.id;
              }}"
            >
              <span>${tab.label}</span>
              ${
                tab.count !== undefined
                  ? html`<span class="armadarr-tab-badge">${tab.count}</span>`
                  : nothing
              }
            </button>
          `,
        )}
      </div>
    `;
  }

  private _renderFilterControls(availableApps: string[]): TemplateResult | typeof nothing {
    const showSearch = Boolean(this.config.show_search);
    const showFilters = Boolean(this.config.show_filters) && availableApps.length > 1;
    if (!showSearch && !showFilters) return nothing;

    return html`
      <div class="armadarr-controls">
        ${
          showSearch
            ? html`
                <input
                  type="search"
                  class="armadarr-search-input"
                  .value="${this._searchQuery}"
                  placeholder="${localize(this.hass, 'search_placeholder')}"
                  aria-label="${localize(this.hass, 'search_placeholder')}"
                  @input="${(e: Event) => {
                    this._searchQuery = (e.target as HTMLInputElement).value;
                  }}"
                />
              `
            : nothing
        }
        ${
          showFilters
            ? html`
                <div class="armadarr-chips" role="group">
                  <button
                    type="button"
                    class="armadarr-chip ${this._appFilter === 'all' ? 'active' : ''}"
                    @click="${() => {
                      this._appFilter = 'all';
                    }}"
                  >
                    ${localize(this.hass, 'all_filter')}
                  </button>
                  ${availableApps.map(
                    (app) => html`
                      <button
                        type="button"
                        class="armadarr-chip ${this._appFilter === app ? 'active' : ''}"
                        @click="${() => {
                          this._appFilter = app;
                        }}"
                      >
                        ${app}
                      </button>
                    `,
                  )}
                </div>
              `
            : nothing
        }
      </div>
    `;
  }

  private _renderMediaList(
    itemsToShow: ArmadarrMediaItem[],
    rawCount: number,
    sensorResult: { primaryType: string; primaryEntryId: string },
    imageStyle: ImageStyle,
  ): TemplateResult {
    if (itemsToShow.length === 0) {
      const msgKey = rawCount > 0 ? 'no_matching_media' : 'no_media_data';
      return html`<div class="armadarr-empty">${localize(this.hass, msgKey)}</div>`;
    }

    const listClass =
      imageStyle === 'grid'
        ? 'armadarr-list armadarr-grid-list'
        : imageStyle === 'compact'
          ? 'armadarr-list armadarr-compact-list'
          : 'armadarr-list';

    if (this.config.group_by_date && imageStyle !== 'grid') {
      const groups = groupItemsByDate(itemsToShow);
      return html`
        <div class="${listClass}">
          ${groups.map(
            (group) => html`
              <div class="armadarr-date-group-header">${localize(this.hass, group.key)}</div>
              ${repeat(
                group.items,
                (item) =>
                  `${item.entry_id || sensorResult.primaryEntryId}:${item.id}:${item.title}`,
                (item) => this._renderItem(item, sensorResult, imageStyle),
              )}
            `,
          )}
        </div>
      `;
    }

    return html`
      <div class="${listClass}">
        ${repeat(
          itemsToShow,
          (item) => `${item.entry_id || sensorResult.primaryEntryId}:${item.id}:${item.title}`,
          (item) => this._renderItem(item, sensorResult, imageStyle),
        )}
      </div>
    `;
  }

  private _itemKey(entryId: string, itemId: number): string {
    return `${entryId}:${itemId}`;
  }

  private _renderMediaImage(
    image: string | null,
    title: string,
    fallbackIcon: string,
  ): TemplateResult {
    if (!image) {
      return html`
        <div class="armadarr-image-placeholder">
          <ha-icon .icon="${fallbackIcon}"></ha-icon>
        </div>
      `;
    }
    return html`
      <img src="${image}" alt="${title}" class="armadarr-image" loading="lazy" decoding="async" />
    `;
  }

  private _renderItem(
    item: ArmadarrMediaItem,
    sensorResult: { primaryType: string; primaryEntryId: string },
    imageStyle: ImageStyle,
  ): TemplateResult {
    const entryId = item.entry_id || sensorResult.primaryEntryId;
    const type = item.media_type || sensorResult.primaryType;
    const key = this._itemKey(entryId, item.id);
    const isRequesting = Boolean(this._requesting[key]);
    const isRequested = Boolean(this._requested[key]);
    const isError = Boolean(this._errors[key]);
    const locale = getLocale(this.hass);
    const formattedDate = formatDate(item.airdate, locale, Boolean(this.config.relative_time));
    const trailerUrl = buildTrailerUrl(item.trailer);
    const fallbackIcon =
      item.app_type === 'Lidarr'
        ? 'mdi:music'
        : item.app_type === 'Readarr'
          ? 'mdi:book'
          : item.app_type === 'Radarr'
            ? 'mdi:movie'
            : 'mdi:television';

    const ratingText = item.rating ? `★ ${item.rating}` : '';
    const fanartSubtitleParts: string[] = [];
    if (item.number) fanartSubtitleParts.push(item.number);
    if (item.episode) fanartSubtitleParts.push(item.episode);
    if (formattedDate) {
      const datePrefixKey = isFutureDate(item.airdate) ? 'available_prefix' : 'aired_prefix';
      fanartSubtitleParts.push(localize(this.hass, datePrefixKey, { date: formattedDate }));
    }

    const ratingStudioParts = [ratingText, item.studio].filter(Boolean);
    const posterNumberRatingParts = [item.number, ratingText].filter(Boolean);

    let itemContent: TemplateResult;

    if (imageStyle === 'poster') {
      const image = resolveItemImage(item, 'poster');
      itemContent = html`
        <div class="armadarr-image-container">
          ${this._renderMediaImage(image, item.title, fallbackIcon)}
          ${
            trailerUrl
              ? html`
                  <a
                    href="${trailerUrl}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="armadarr-trailer"
                    aria-label="${localize(this.hass, 'watch_trailer')}"
                    title="${localize(this.hass, 'watch_trailer')}"
                    @click="${(e: Event) => e.stopPropagation()}"
                  >
                    <ha-icon .icon="${'mdi:play-circle'}" class="armadarr-trailer-icon"></ha-icon>
                  </a>
                `
              : nothing
          }
        </div>
        <div class="armadarr-info">
          ${
            this.config.show_app_badge && item.app_type
              ? html`<span class="armadarr-app-badge">${item.app_type}</span>`
              : nothing
          }
          <div class="armadarr-title">${item.title}</div>
          ${item.episode ? html`<div class="armadarr-subtitle">${item.episode}</div>` : nothing}
          <div class="armadarr-meta">
            ${
              formattedDate
                ? html`<div class="armadarr-meta-item armadarr-airdate">${formattedDate}</div>`
                : nothing
            }
            ${
              posterNumberRatingParts.length > 0
                ? html`<div class="armadarr-meta-item armadarr-number">
                    ${item.number ? html`<span>${item.number}</span>` : nothing}
                    ${item.number && ratingText ? html`<span> - </span>` : nothing}
                    ${ratingText ? html`<span class="armadarr-rating">${ratingText}</span>` : nothing}
                  </div>`
                : nothing
            }
            ${
              item.studio && !item.number
                ? html`<div class="armadarr-meta-item armadarr-studio">${item.studio}</div>`
                : nothing
            }
            ${
              item.genres
                ? html`<div class="armadarr-meta-item armadarr-genres">${item.genres}</div>`
                : nothing
            }
          </div>
        </div>
      `;
    } else if (imageStyle === 'fanart') {
      const image = resolveItemImage(item, 'fanart');
      const bgStyle = image ? `background-image: url("${escapeCssUrl(image)}")` : '';
      itemContent = html`
        <div class="armadarr-fanart-container" style="${bgStyle}">
          <div class="armadarr-fanart-fade"></div>
        </div>
        <div class="armadarr-info">
          ${
            this.config.show_app_badge && item.app_type
              ? html`<span class="armadarr-app-badge">${item.app_type}</span>`
              : nothing
          }
          <div class="armadarr-title">${item.title}</div>
          <div class="armadarr-subtitle">${fanartSubtitleParts.join(' · ')}</div>
          <div class="armadarr-meta">
            ${
              ratingStudioParts.length > 0
                ? html`<div class="armadarr-meta-item armadarr-rating-studio">
                    ${ratingText ? html`<span class="armadarr-rating">${ratingText}</span>` : nothing}
                    ${ratingText && item.studio ? html`<span> - </span>` : nothing}
                    ${
                      item.studio
                        ? html`<span class="armadarr-studio">${item.studio}</span>`
                        : nothing
                    }
                  </div>`
                : nothing
            }
            ${
              item.genres
                ? html`<div class="armadarr-meta-item armadarr-genres">${item.genres}</div>`
                : nothing
            }
          </div>
        </div>
        ${
          trailerUrl
            ? html`
                <a
                  href="${trailerUrl}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="armadarr-trailer"
                  aria-label="${localize(this.hass, 'watch_trailer')}"
                  title="${localize(this.hass, 'watch_trailer')}"
                  @click="${(e: Event) => e.stopPropagation()}"
                >
                  <ha-icon .icon="${'mdi:play-circle'}" class="armadarr-trailer-icon"></ha-icon>
                </a>
              `
            : nothing
        }
      `;
    } else if (imageStyle === 'compact') {
      const image = resolveItemImage(item, 'poster');
      itemContent = html`
        <div class="armadarr-image-container">
          ${this._renderMediaImage(image, item.title, fallbackIcon)}
        </div>
        <div class="armadarr-info">
          ${
            this.config.show_app_badge && item.app_type
              ? html`<span class="armadarr-app-badge">${item.app_type}</span>`
              : nothing
          }
          <div class="armadarr-title">${item.title}</div>
          ${
            item.episode || item.number
              ? html`<div class="armadarr-subtitle">
                  ${[item.number, item.episode].filter(Boolean).join(' · ')}
                </div>`
              : nothing
          }
          <div class="armadarr-meta">
            ${
              formattedDate ? html`<span class="armadarr-airdate">${formattedDate}</span>` : nothing
            }
            ${ratingText ? html`<span class="armadarr-rating">${ratingText}</span>` : nothing}
            ${item.studio ? html`<span class="armadarr-studio">${item.studio}</span>` : nothing}
          </div>
        </div>
      `;
    } else {
      // grid
      const image = resolveItemImage(item, 'poster');
      itemContent = html`
        <div class="armadarr-image-container">
          ${this._renderMediaImage(image, item.title, fallbackIcon)}
          ${
            trailerUrl
              ? html`
                  <a
                    href="${trailerUrl}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="armadarr-trailer"
                    aria-label="${localize(this.hass, 'watch_trailer')}"
                    title="${localize(this.hass, 'watch_trailer')}"
                    @click="${(e: Event) => e.stopPropagation()}"
                  >
                    <ha-icon .icon="${'mdi:play-circle'}" class="armadarr-trailer-icon"></ha-icon>
                  </a>
                `
              : nothing
          }
        </div>
        <div class="armadarr-info">
          ${
            this.config.show_app_badge && item.app_type
              ? html`<span class="armadarr-app-badge">${item.app_type}</span>`
              : nothing
          }
          <div class="armadarr-title">${item.title}</div>
          <div class="armadarr-subtitle">${item.episode || formattedDate}</div>
          ${
            item.number || ratingText
              ? html`<div class="armadarr-meta">
                  ${[item.number, ratingText].filter(Boolean).join(' · ')}
                </div>`
              : nothing
          }
        </div>
      `;
    }

    const requestLabel = isError
      ? localize(this.hass, 'request_failed')
      : isRequested
        ? localize(this.hass, 'requested')
        : localize(this.hass, 'request_download');

    return html`
      <div
        class="armadarr-item armadarr-${imageStyle}-item"
        role="button"
        tabindex="0"
        aria-label="${item.title}"
        @click="${() => this._handleItemTap(item)}"
        @keydown="${(e: KeyboardEvent) => this._handleItemKeyDown(e, item)}"
        @pointerdown="${() => this._startHoldTimer(item)}"
        @pointerup="${this._cancelHoldTimer}"
        @pointercancel="${this._cancelHoldTimer}"
        @mousemove="${(e: MouseEvent) => this._handleMouseMove(e, item, key)}"
        @mouseleave="${this._handleMouseLeave}"
      >
        ${itemContent}
        ${
          type === 'wanted_media' && entryId
            ? html`
                <button
                  type="button"
                  class="armadarr-request-action ${isRequested ? 'requested' : ''} ${
                    isRequesting ? 'requesting' : ''
                  } ${isError ? 'error' : ''}"
                  @click="${(e: Event) => this._requestItem(e, entryId, item.id)}"
                  title="${requestLabel}"
                  aria-label="${requestLabel}"
                  ?disabled="${isRequesting}"
                >
                  ${
                    isRequesting
                      ? customElements.get('ha-spinner')
                        ? html`<ha-spinner
                            class="armadarr-request-progress"
                            size="small"
                          ></ha-spinner>`
                        : html`<span class="armadarr-css-spinner" aria-hidden="true"></span>`
                      : html`<ha-icon
                          class="armadarr-request-icon"
                          .icon="${
                            isError
                              ? 'mdi:alert-circle'
                              : isRequested
                                ? 'mdi:check-circle'
                                : 'mdi:cloud-download'
                          }"
                        ></ha-icon>`
                  }
                </button>
              `
            : nothing
        }
      </div>
    `;
  }

  private _renderQueueView(): TemplateResult {
    const queue = this._wsData?.queue || [];
    if (queue.length === 0) {
      return html`<div class="armadarr-empty">${localize(this.hass, 'queue_empty')}</div>`;
    }

    return html`
      <div class="armadarr-queue-list">
        ${repeat(
          queue,
          (q) => `${q.entry_id}:${q.id}`,
          (q) => {
            const hasWarning =
              q.tracked_download_status === 'warning' ||
              q.tracked_download_status === 'error' ||
              q.status_messages.length > 0;
            return html`
              <div class="armadarr-queue-item">
                <div class="armadarr-queue-row">
                  <div class="armadarr-queue-title" title="${q.title}">${q.title}</div>
                  <button
                    type="button"
                    class="armadarr-icon-button"
                    title="${localize(this.hass, 'remove_queue_item')}"
                    aria-label="${localize(this.hass, 'remove_queue_item')}"
                    @click="${() => {
                      this._queueRemoveItem = q;
                      this._queueRemoveFromClient = true;
                      this._queueBlocklist = false;
                    }}"
                  >
                    <ha-icon .icon="${'mdi:delete-outline'}"></ha-icon>
                  </button>
                </div>
                <div class="armadarr-progress-track">
                  <div
                    class="armadarr-progress-fill ${hasWarning ? 'warning' : ''}"
                    style="width: ${Math.max(0, Math.min(100, q.progress))}%"
                  ></div>
                </div>
                <div class="armadarr-queue-meta">
                  <span>${q.progress.toFixed(0)}%</span>
                  ${q.timeleft ? html`<span>ETA ${q.timeleft}</span>` : nothing}
                  ${
                    q.size > 0
                      ? html`<span>${formatBytes(q.size_left)} / ${formatBytes(q.size)}</span>`
                      : nothing
                  }
                  ${q.quality ? html`<span>${q.quality}</span>` : nothing}
                  ${q.download_client ? html`<span>${q.download_client}</span>` : nothing}
                  ${
                    this.config.show_app_badge && q.app_type
                      ? html`<span class="armadarr-app-badge">${q.app_type}</span>`
                      : nothing
                  }
                </div>
                ${
                  q.status_messages.length > 0
                    ? html`<div class="armadarr-queue-warning">${q.status_messages[0]}</div>`
                    : nothing
                }
              </div>
            `;
          },
        )}
      </div>
    `;
  }

  private _renderHistoryView(): TemplateResult {
    const history: ArmadarrHistoryItem[] = this._wsData?.history || [];
    if (history.length === 0) {
      return html`<div class="armadarr-empty">${localize(this.hass, 'history_empty')}</div>`;
    }
    const locale = getLocale(this.hass);

    return html`
      <div class="armadarr-history-list">
        ${repeat(
          history.slice(0, this.config.max ?? 10),
          (h) => `${h.entry_id}:${h.id}`,
          (h) => html`
            <div class="armadarr-history-item">
              <div class="armadarr-queue-title" title="${h.source_title}">
                ${h.source_title || 'Unknown'}
              </div>
              <div class="armadarr-queue-meta">
                <span>${h.event_type}</span>
                ${h.quality ? html`<span>${h.quality}</span>` : nothing}
                ${
                  h.date
                    ? html`<span
                        >${formatDate(h.date, locale, Boolean(this.config.relative_time))}</span
                      >`
                    : nothing
                }
                ${
                  this.config.show_app_badge && h.app_type
                    ? html`<span class="armadarr-app-badge">${h.app_type}</span>`
                    : nothing
                }
              </div>
            </div>
          `,
        )}
      </div>
    `;
  }

  private _renderDetailModal(item: ArmadarrMediaItem): TemplateResult {
    const locale = getLocale(this.hass);
    const formattedDate = formatDate(item.airdate, locale, Boolean(this.config.relative_time));
    const poster = resolveItemImage(item, 'poster');
    const trailerUrl = buildTrailerUrl(item.trailer);
    const externalUrl = this.config.url_pattern
      ? buildItemUrl(this.config.url_pattern, item)
      : null;
    const entryId = item.entry_id || this._collectSensorMediaItems().primaryEntryId;
    const isWanted = item.media_type === 'wanted_media';

    return html`
      <div
        class="armadarr-modal-backdrop"
        @click="${(e: Event) => {
          if (e.target === e.currentTarget) this._detailItem = null;
        }}"
      >
        <div class="armadarr-modal" role="dialog" aria-modal="true" aria-label="${item.title}">
          <div class="armadarr-modal-header">
            <h3 class="armadarr-modal-title">${item.title}</h3>
            <button
              type="button"
              class="armadarr-icon-button"
              aria-label="${localize(this.hass, 'close')}"
              @click="${() => {
                this._detailItem = null;
              }}"
            >
              <ha-icon .icon="${'mdi:close'}"></ha-icon>
            </button>
          </div>
          <div class="armadarr-modal-body">
            <div class="armadarr-detail-hero">
              ${
                poster
                  ? html`<img src="${poster}" alt="${item.title}" class="armadarr-detail-poster" />`
                  : nothing
              }
              <div>
                ${
                  item.app_type
                    ? html`<span class="armadarr-app-badge">${item.app_type}</span>`
                    : nothing
                }
                ${
                  item.episode || item.number
                    ? html`<div>
                        <strong>${[item.number, item.episode].filter(Boolean).join(' · ')}</strong>
                      </div>`
                    : nothing
                }
                ${formattedDate ? html`<div>${formattedDate}</div>` : nothing}
                ${
                  item.rating || item.runtime || item.studio
                    ? html`<div style="color: var(--secondary-text-color); margin-top: 4px;">
                        ${[
                          item.rating ? `★ ${item.rating}` : '',
                          item.runtime
                            ? localize(this.hass, 'minutes_short', { min: item.runtime })
                            : '',
                          item.studio || '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>`
                    : nothing
                }
                ${
                  item.genres
                    ? html`<div style="color: var(--secondary-text-color); margin-top: 4px;">
                        ${item.genres}
                      </div>`
                    : nothing
                }
              </div>
            </div>
            <div>${item.summary || localize(this.hass, 'no_summary')}</div>
          </div>
          <div class="armadarr-modal-actions">
            ${
              trailerUrl
                ? html`<a
                    class="armadarr-btn"
                    href="${trailerUrl}"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ha-icon .icon="${'mdi:play-circle'}" style="--mdc-icon-size: 18px;"></ha-icon>
                    ${localize(this.hass, 'watch_trailer')}
                  </a>`
                : nothing
            }
            ${
              externalUrl
                ? html`<a
                    class="armadarr-btn"
                    href="${externalUrl}"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ha-icon .icon="${'mdi:open-in-new'}" style="--mdc-icon-size: 18px;"></ha-icon>
                    ${localize(this.hass, 'open_external')}
                  </a>`
                : nothing
            }
            ${
              isWanted && entryId
                ? html`<button
                    type="button"
                    class="armadarr-btn primary"
                    @click="${(e: Event) => this._requestItem(e, entryId, item.id)}"
                  >
                    <ha-icon
                      .icon="${'mdi:cloud-download'}"
                      style="--mdc-icon-size: 18px;"
                    ></ha-icon>
                    ${localize(this.hass, 'request_download')}
                  </button>`
                : nothing
            }
            <button
              type="button"
              class="armadarr-btn"
              @click="${() => {
                this._detailItem = null;
              }}"
            >
              ${localize(this.hass, 'close')}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private _renderHealthModal(statuses: ArmadarrStatusInfo[]): TemplateResult {
    return html`
      <div
        class="armadarr-modal-backdrop"
        @click="${(e: Event) => {
          if (e.target === e.currentTarget) this._healthModalStatus = null;
        }}"
      >
        <div class="armadarr-modal" role="dialog" aria-modal="true">
          <div class="armadarr-modal-header">
            <h3 class="armadarr-modal-title">
              ${localize(this.hass, 'health_issues', {
                count: statuses.reduce((s, x) => s + x.health.length, 0),
              })}
            </h3>
            <button
              type="button"
              class="armadarr-icon-button"
              aria-label="${localize(this.hass, 'close')}"
              @click="${() => {
                this._healthModalStatus = null;
              }}"
            >
              <ha-icon .icon="${'mdi:close'}"></ha-icon>
            </button>
          </div>
          <div class="armadarr-modal-body">
            ${statuses.map((st) =>
              st.health.map(
                (h) => html`
                  <div class="armadarr-queue-item">
                    <div class="armadarr-queue-title">[${st.app_type}] ${h.source || h.type}</div>
                    <div class="armadarr-queue-warning">${h.message}</div>
                  </div>
                `,
              ),
            )}
          </div>
          <div class="armadarr-modal-actions">
            <button
              type="button"
              class="armadarr-btn"
              @click="${() => {
                this._healthModalStatus = null;
              }}"
            >
              ${localize(this.hass, 'close')}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private _renderQueueRemoveModal(item: ArmadarrQueueItem): TemplateResult {
    return html`
      <div
        class="armadarr-modal-backdrop"
        @click="${(e: Event) => {
          if (e.target === e.currentTarget && !this._removingQueue) this._queueRemoveItem = null;
        }}"
      >
        <div class="armadarr-modal" role="dialog" aria-modal="true">
          <div class="armadarr-modal-header">
            <h3 class="armadarr-modal-title">${localize(this.hass, 'remove_queue_item')}</h3>
            <button
              type="button"
              class="armadarr-icon-button"
              aria-label="${localize(this.hass, 'close')}"
              @click="${() => {
                this._queueRemoveItem = null;
              }}"
            >
              <ha-icon .icon="${'mdi:close'}"></ha-icon>
            </button>
          </div>
          <div class="armadarr-modal-body">
            <div>${localize(this.hass, 'remove_confirm', { title: item.title })}</div>
            <label class="armadarr-checkbox-row">
              <input
                type="checkbox"
                .checked="${this._queueRemoveFromClient}"
                @change="${(e: Event) => {
                  this._queueRemoveFromClient = (e.target as HTMLInputElement).checked;
                }}"
              />
              <span>${localize(this.hass, 'remove_from_client')}</span>
            </label>
            <label class="armadarr-checkbox-row">
              <input
                type="checkbox"
                .checked="${this._queueBlocklist}"
                @change="${(e: Event) => {
                  this._queueBlocklist = (e.target as HTMLInputElement).checked;
                }}"
              />
              <span>${localize(this.hass, 'blocklist_release')}</span>
            </label>
          </div>
          <div class="armadarr-modal-actions">
            <button
              type="button"
              class="armadarr-btn"
              ?disabled="${this._removingQueue}"
              @click="${() => {
                this._queueRemoveItem = null;
              }}"
            >
              ${localize(this.hass, 'cancel')}
            </button>
            <button
              type="button"
              class="armadarr-btn danger"
              ?disabled="${this._removingQueue}"
              @click="${this._confirmRemoveQueueItem}"
            >
              ${localize(this.hass, 'remove')}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private _renderSearchAddModal(): TemplateResult {
    const selectedInstance = this._addInstances.find(
      (i) => i.entry_id === this._selectedAddEntryId,
    );
    const needsMetadata =
      selectedInstance?.app_type === 'Lidarr' || selectedInstance?.app_type === 'Readarr';
    const selectedLookup = this._lookupResults[this._selectedLookupIndex];

    return html`
      <div
        class="armadarr-modal-backdrop"
        @click="${(e: Event) => {
          if (e.target === e.currentTarget && !this._addingMedia) this._searchAddOpen = false;
        }}"
      >
        <div
          class="armadarr-modal"
          role="dialog"
          aria-modal="true"
          aria-label="${localize(this.hass, 'search_add_title')}"
        >
          <div class="armadarr-modal-header">
            <h3 class="armadarr-modal-title">${localize(this.hass, 'search_add_title')}</h3>
            <button
              type="button"
              class="armadarr-icon-button"
              aria-label="${localize(this.hass, 'close')}"
              @click="${() => {
                this._searchAddOpen = false;
              }}"
            >
              <ha-icon .icon="${'mdi:close'}"></ha-icon>
            </button>
          </div>

          <div class="armadarr-modal-body">
            ${
              this._addInstances.length === 0
                ? html`<div class="armadarr-empty">${localize(this.hass, 'no_add_instances')}</div>`
                : html`
                    <div class="armadarr-form-row">
                      <label for="armadarr-add-instance">
                        ${localize(this.hass, 'instance_label')}
                      </label>
                      <select
                        id="armadarr-add-instance"
                        class="armadarr-select"
                        .value="${this._selectedAddEntryId}"
                        @change="${(e: Event) => {
                          this._selectedAddEntryId = (e.target as HTMLSelectElement).value;
                          this._lookupResults = [];
                          this._addFeedback = null;
                          void this._loadAddConfigData(this._selectedAddEntryId);
                        }}"
                      >
                        ${this._addInstances.map(
                          (inst) => html`
                            <option
                              value="${inst.entry_id}"
                              ?selected="${inst.entry_id === this._selectedAddEntryId}"
                            >
                              ${inst.title} (${inst.app_type})
                            </option>
                          `,
                        )}
                      </select>
                    </div>

                    <div class="armadarr-search-row">
                      <input
                        type="text"
                        class="armadarr-search-input"
                        .value="${this._lookupTerm}"
                        placeholder="${localize(this.hass, 'search_term_placeholder')}"
                        @input="${(e: Event) => {
                          this._lookupTerm = (e.target as HTMLInputElement).value;
                        }}"
                        @keydown="${(e: KeyboardEvent) => {
                          if (e.key === 'Enter') void this._runLookup();
                        }}"
                      />
                      <button
                        type="button"
                        class="armadarr-btn primary"
                        ?disabled="${this._lookupLoading || !this._lookupTerm.trim()}"
                        @click="${this._runLookup}"
                      >
                        ${localize(this.hass, this._lookupLoading ? 'searching' : 'search_action')}
                      </button>
                    </div>

                    ${
                      this._lookupResults.length > 0
                        ? html`
                            <div class="armadarr-lookup-list">
                              ${this._lookupResults.slice(0, 12).map((res, idx) => {
                                const label =
                                  res.title || res.artistName || res.authorName || 'Unknown';
                                const thumb =
                                  res.remotePoster ||
                                  res.images?.find(
                                    (img) =>
                                      img.coverType === 'poster' || img.coverType === 'cover',
                                  )?.remoteUrl;
                                return html`
                                  <button
                                    type="button"
                                    class="armadarr-lookup-item ${
                                      idx === this._selectedLookupIndex ? 'selected' : ''
                                    }"
                                    @click="${() => {
                                      this._selectedLookupIndex = idx;
                                    }}"
                                  >
                                    ${
                                      thumb
                                        ? html`<img
                                            src="${thumb}"
                                            alt="${label}"
                                            class="armadarr-lookup-thumb"
                                            loading="lazy"
                                          />`
                                        : nothing
                                    }
                                    <div style="min-width: 0; flex: 1;">
                                      <div class="armadarr-queue-title">
                                        ${label}${res.year ? ` (${res.year})` : ''}
                                      </div>
                                      ${
                                        res.overview
                                          ? html`<div
                                              style="font-size: 0.8em; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;"
                                            >
                                              ${res.overview}
                                            </div>`
                                          : nothing
                                      }
                                    </div>
                                  </button>
                                `;
                              })}
                            </div>
                          `
                        : nothing
                    }
                    ${
                      this._addConfigData
                        ? html`
                            <div class="armadarr-form-row">
                              <label for="armadarr-quality-profile">
                                ${localize(this.hass, 'quality_profile')}
                              </label>
                              <select
                                id="armadarr-quality-profile"
                                class="armadarr-select"
                                .value="${this._selectedQualityId}"
                                @change="${(e: Event) => {
                                  this._selectedQualityId = (e.target as HTMLSelectElement).value;
                                }}"
                              >
                                ${(this._addConfigData.quality_profiles || []).map(
                                  (qp) => html`
                                    <option
                                      value="${String(qp.id)}"
                                      ?selected="${String(qp.id) === this._selectedQualityId}"
                                    >
                                      ${qp.name}
                                    </option>
                                  `,
                                )}
                              </select>
                            </div>

                            ${
                              needsMetadata
                                ? html`
                                    <div class="armadarr-form-row">
                                      <label for="armadarr-metadata-profile">
                                        ${localize(this.hass, 'metadata_profile')}
                                      </label>
                                      <select
                                        id="armadarr-metadata-profile"
                                        class="armadarr-select"
                                        .value="${this._selectedMetadataId}"
                                        @change="${(e: Event) => {
                                          this._selectedMetadataId = (
                                            e.target as HTMLSelectElement
                                          ).value;
                                        }}"
                                      >
                                        ${(this._addConfigData.metadata_profiles || []).map(
                                          (mp) => html`
                                            <option
                                              value="${String(mp.id)}"
                                              ?selected="${String(mp.id) === this._selectedMetadataId}"
                                            >
                                              ${mp.name}
                                            </option>
                                          `,
                                        )}
                                      </select>
                                    </div>
                                  `
                                : nothing
                            }

                            <div class="armadarr-form-row">
                              <label for="armadarr-root-folder">
                                ${localize(this.hass, 'root_folder')}
                              </label>
                              <select
                                id="armadarr-root-folder"
                                class="armadarr-select"
                                .value="${this._selectedRootFolder}"
                                @change="${(e: Event) => {
                                  this._selectedRootFolder = (e.target as HTMLSelectElement).value;
                                }}"
                              >
                                ${(this._addConfigData.root_folders || []).map(
                                  (rf) => html`
                                    <option
                                      value="${rf.path}"
                                      ?selected="${rf.path === this._selectedRootFolder}"
                                    >
                                      ${rf.path}
                                    </option>
                                  `,
                                )}
                              </select>
                            </div>

                            <label class="armadarr-checkbox-row">
                              <input
                                type="checkbox"
                                .checked="${this._searchImmediately}"
                                @change="${(e: Event) => {
                                  this._searchImmediately = (e.target as HTMLInputElement).checked;
                                }}"
                              />
                              <span>${localize(this.hass, 'search_immediately')}</span>
                            </label>
                          `
                        : nothing
                    }
                  `
            }
            ${
              this._addFeedback
                ? html`<div class="armadarr-feedback ${this._addFeedback.type}">
                    ${this._addFeedback.message}
                  </div>`
                : nothing
            }
          </div>

          <div class="armadarr-modal-actions">
            <button
              type="button"
              class="armadarr-btn"
              ?disabled="${this._addingMedia}"
              @click="${() => {
                this._searchAddOpen = false;
              }}"
            >
              ${localize(this.hass, 'close')}
            </button>
            ${
              selectedInstance && selectedLookup
                ? html`
                    <button
                      type="button"
                      class="armadarr-btn primary"
                      ?disabled="${
                        this._addingMedia ||
                        !this._selectedQualityId ||
                        !this._selectedRootFolder ||
                        (needsMetadata && !this._selectedMetadataId)
                      }"
                      @click="${this._submitAddMedia}"
                    >
                      ${localize(this.hass, this._addingMedia ? 'adding' : 'add_action')}
                    </button>
                  `
                : nothing
            }
          </div>
        </div>
      </div>
    `;
  }

  private _ensureTooltipElement(): void {
    if (this._tooltipElement) return;
    const el = document.createElement('div');
    el.className = 'armadarr-tooltip';
    Object.assign(el.style, {
      position: 'fixed',
      background: 'rgba(30, 30, 30, 0.98)',
      color: 'white',
      border: '1px solid rgba(255,255,255,0.2)',
      padding: '12px',
      zIndex: '1000000',
      width: '280px',
      borderRadius: '8px',
      boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
      pointerEvents: 'none',
      backdropFilter: 'blur(8px)',
      display: 'none',
      boxSizing: 'border-box',
      fontFamily: 'var(--ha-font-family-body, Roboto, Noto, sans-serif)',
    });

    const titleEl = document.createElement('div');
    titleEl.className = 'armadarr-tooltip-title';
    Object.assign(titleEl.style, {
      fontWeight: 'bold',
      marginBottom: '6px',
      borderBottom: '1px solid rgba(255,255,255,0.1)',
      paddingBottom: '4px',
      color: 'var(--accent-color, #e5c07b)',
    });

    const summaryEl = document.createElement('div');
    summaryEl.className = 'armadarr-tooltip-summary';
    Object.assign(summaryEl.style, {
      fontSize: '0.9em',
      lineHeight: '1.4',
    });

    el.appendChild(titleEl);
    el.appendChild(summaryEl);
    document.body.appendChild(el);

    this._tooltipElement = el;
    this._tooltipTitleEl = titleEl;
    this._tooltipSummaryEl = summaryEl;
  }

  private _destroyTooltip(): void {
    if (this._tooltipElement?.parentNode) {
      this._tooltipElement.parentNode.removeChild(this._tooltipElement);
    }
    this._tooltipElement = undefined;
    this._tooltipTitleEl = undefined;
    this._tooltipSummaryEl = undefined;
    this._tooltipItemKey = undefined;
  }

  private _handleMouseMove(e: MouseEvent, item: ArmadarrMediaItem, key: string): void {
    // Preserve exact tooltip visual style while eliminating innerHTML XSS and per-pixel DOM rebuilds
    this._ensureTooltipElement();
    if (!this._tooltipElement || !this._tooltipTitleEl || !this._tooltipSummaryEl) return;

    if (this._tooltipItemKey !== key) {
      this._tooltipTitleEl.textContent = item.title || '';
      this._tooltipSummaryEl.textContent = item.summary || localize(this.hass, 'no_summary');
      this._tooltipItemKey = key;
    }

    this._tooltipElement.style.display = 'block';
    const rect = this._tooltipElement.getBoundingClientRect();
    const tooltipWidth = rect.width || 280;
    const tooltipHeight = rect.height || 150;

    let x = e.clientX + 15;
    let y = e.clientY + 15;

    if (x + tooltipWidth > window.innerWidth - 8) {
      x = Math.max(8, e.clientX - tooltipWidth - 15);
    }
    if (y + tooltipHeight > window.innerHeight - 8) {
      y = Math.max(8, e.clientY - tooltipHeight - 15);
    }

    this._tooltipElement.style.left = `${x}px`;
    this._tooltipElement.style.top = `${y}px`;
  }

  private _handleMouseLeave(): void {
    if (this._tooltipElement) {
      this._tooltipElement.style.display = 'none';
    }
  }

  private _startHoldTimer(item: ArmadarrMediaItem): void {
    this._cancelHoldTimer();
    this._holdTriggered = false;
    const holdAction = this.config.hold_action || 'none';
    if (holdAction === 'none') return;
    this._holdTimer = setTimeout(() => {
      this._holdTriggered = true;
      this._executeAction(holdAction, item);
    }, 500);
  }

  private _cancelHoldTimer(): void {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = undefined;
    }
  }

  private _handleItemTap(item: ArmadarrMediaItem): void {
    if (this._holdTriggered) {
      this._holdTriggered = false;
      return;
    }
    const configuredAction = this.config.tap_action || 'default';
    if (configuredAction !== 'default') {
      this._executeAction(configuredAction, item);
      return;
    }
    if (this.config.detail_modal) {
      this._handleMouseLeave();
      this._detailItem = item;
      return;
    }
    this._openExternalUrl(item);
  }

  private _handleItemKeyDown(e: KeyboardEvent, item: ArmadarrMediaItem): void {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this._handleItemTap(item);
    }
  }

  private _executeAction(action: CardActionType, item: ArmadarrMediaItem): void {
    this._handleMouseLeave();
    switch (action) {
      case 'dialog':
        this._detailItem = item;
        break;
      case 'url':
        this._openExternalUrl(item);
        break;
      case 'more-info':
        if (this.config.entity) {
          fireEvent(this, 'hass-more-info', { entityId: this.config.entity });
        }
        break;
      case 'default':
        if (this.config.detail_modal) {
          this._detailItem = item;
        } else {
          this._openExternalUrl(item);
        }
        break;
      case 'none':
        break;
    }
  }

  private _openExternalUrl(item: ArmadarrMediaItem): void {
    if (!this.config.url_pattern) return;
    const url = buildItemUrl(this.config.url_pattern, item);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  private _toggleCollapse(): void {
    this._collapsed = !this._collapsed;
  }

  private async _requestItem(e: Event, entryId: string, itemId: number): Promise<void> {
    e.stopPropagation();
    if (!entryId || itemId === undefined || itemId === null) return;

    const key = this._itemKey(entryId, itemId);
    if (this._requesting[key] || this._requested[key]) {
      return;
    }

    this._requesting = { ...this._requesting, [key]: true };
    this._errors = { ...this._errors, [key]: false };

    try {
      await this.hass.callService('armadarr', 'search_item', {
        entry_id: entryId,
        item_id: itemId,
      });
      this._requested = { ...this._requested, [key]: true };
    } catch (err) {
      console.error('Armadarr Card: Error requesting item', err);
      this._errors = { ...this._errors, [key]: true };
      const existing = this._errorTimers.get(key);
      if (existing) clearTimeout(existing);
      this._errorTimers.set(
        key,
        setTimeout(() => {
          this._errors = { ...this._errors, [key]: false };
          this._errorTimers.delete(key);
        }, 4000),
      );
    } finally {
      this._requesting = { ...this._requesting, [key]: false };
    }
  }

  private async _handleSearchMissing(): Promise<void> {
    if (this._searchingMissing) return;
    const entryIds = this._getEntryIdsFromEntities();
    if (entryIds.length === 0 && this._wsData?.instances) {
      for (const inst of this._wsData.instances) {
        if (inst.capabilities.media) entryIds.push(inst.entry_id);
      }
    }
    if (entryIds.length === 0) return;

    this._searchingMissing = true;
    try {
      await Promise.all(
        entryIds.map((entryId) =>
          this.hass.callService('armadarr', 'search_missing', { entry_id: entryId }),
        ),
      );
    } catch (err) {
      console.error('Armadarr Card: Error triggering search_missing', err);
    } finally {
      this._searchingMissing = false;
    }
  }

  private async _confirmRemoveQueueItem(): Promise<void> {
    if (!this._queueRemoveItem || this._removingQueue) return;
    const item = this._queueRemoveItem;
    this._removingQueue = true;
    try {
      await this.hass.callService('armadarr', 'delete_queue_item', {
        entry_id: item.entry_id,
        item_id: item.id,
        remove_from_client: this._queueRemoveFromClient,
        blocklist: this._queueBlocklist,
      });
      this._queueRemoveItem = null;
      await this._fetchWsData();
    } catch (err) {
      console.error('Armadarr Card: Error deleting queue item', err);
    } finally {
      this._removingQueue = false;
    }
  }

  private async _openSearchAddModal(): Promise<void> {
    this._searchAddOpen = true;
    this._addFeedback = null;
    this._lookupResults = [];
    this._selectedLookupIndex = 0;

    let instances: ArmadarrInstanceInfo[] = [];
    if (this.hass?.callWS) {
      try {
        const res = await this.hass.callWS<{ instances: ArmadarrInstanceInfo[] }>({
          type: 'armadarr/list_instances',
        });
        instances = (res?.instances || []).filter((i) => i.capabilities.search_add);
      } catch {
        // Fallback: derive from configured entities if older backend lacks WS command
        for (const entityId of this._getConfiguredEntities()) {
          const st = this.hass.states[entityId];
          const entryId = String(st?.attributes?.entry_id || '');
          const appType = String(st?.attributes?.app_type || '');
          if (
            entryId &&
            ['Sonarr', 'Radarr', 'Lidarr', 'Readarr', 'Whisparr'].includes(appType) &&
            !instances.some((i) => i.entry_id === entryId)
          ) {
            instances.push({
              entry_id: entryId,
              title: String(st?.attributes?.friendly_name || appType),
              app_type: appType,
              capabilities: {
                media: true,
                queue: true,
                search_add: true,
                health: true,
                disk_space: true,
              },
            });
          }
        }
      }
    }

    this._addInstances = instances;
    const primaryEntryId = this._collectSensorMediaItems().primaryEntryId;
    const initial =
      instances.find((i) => i.entry_id === primaryEntryId)?.entry_id ||
      instances[0]?.entry_id ||
      '';
    this._selectedAddEntryId = initial;
    if (initial) {
      await this._loadAddConfigData(initial);
    }
  }

  private async _callServiceWithResponse<T>(
    service: string,
    serviceData: Record<string, unknown>,
  ): Promise<T> {
    const res = await this.hass.callWS<{ response?: T }>({
      type: 'call_service',
      domain: 'armadarr',
      service,
      service_data: serviceData,
      return_response: true,
    });
    return (res?.response ?? res) as T;
  }

  private async _loadAddConfigData(entryId: string): Promise<void> {
    this._addConfigData = null;
    try {
      const res = await this._callServiceWithResponse<{ data?: ArmadarrConfigData }>(
        'get_config_data',
        { entry_id: entryId },
      );
      const data = res?.data || {};
      this._addConfigData = data;
      this._selectedQualityId = data.quality_profiles?.[0]
        ? String(data.quality_profiles[0].id)
        : '';
      this._selectedMetadataId = data.metadata_profiles?.[0]
        ? String(data.metadata_profiles[0].id)
        : '';
      this._selectedRootFolder = data.root_folders?.[0]?.path || '';
    } catch (err) {
      console.error('Armadarr Card: Error loading config data', err);
      this._addFeedback = {
        type: 'error',
        message: localize(this.hass, 'add_failed'),
      };
    }
  }

  private async _runLookup(): Promise<void> {
    const instance = this._addInstances.find((i) => i.entry_id === this._selectedAddEntryId);
    if (!instance || !this._lookupTerm.trim()) return;

    const serviceMap: Record<string, string> = {
      Sonarr: 'lookup_series',
      Whisparr: 'lookup_series',
      Radarr: 'lookup_movie',
      Lidarr: 'lookup_artist',
      Readarr: 'lookup_author',
    };
    const service = serviceMap[instance.app_type];
    if (!service) return;

    this._lookupLoading = true;
    this._addFeedback = null;
    this._lookupResults = [];
    this._selectedLookupIndex = 0;

    try {
      const res = await this._callServiceWithResponse<{ data?: ArmadarrLookupItem[] }>(service, {
        entry_id: instance.entry_id,
        term: this._lookupTerm.trim(),
      });
      this._lookupResults = Array.isArray(res?.data) ? res.data : [];
      if (this._lookupResults.length === 0) {
        this._addFeedback = {
          type: 'error',
          message: localize(this.hass, 'no_results'),
        };
      }
    } catch (err) {
      console.error('Armadarr Card: Lookup failed', err);
      this._addFeedback = {
        type: 'error',
        message: localize(this.hass, 'no_results'),
      };
    } finally {
      this._lookupLoading = false;
    }
  }

  private async _submitAddMedia(): Promise<void> {
    const instance = this._addInstances.find((i) => i.entry_id === this._selectedAddEntryId);
    const chosen = this._lookupResults[this._selectedLookupIndex];
    if (!instance || !chosen) return;

    const basePayload: Record<string, unknown> = {
      entry_id: instance.entry_id,
      quality_profile_id: Number(this._selectedQualityId),
      root_folder_path: this._selectedRootFolder,
      monitored: true,
      search_for_missing: this._searchImmediately,
    };

    let service = '';
    const displayTitle = chosen.title || chosen.artistName || chosen.authorName || 'Media';

    if (instance.app_type === 'Sonarr' || instance.app_type === 'Whisparr') {
      service = 'add_series';
      if (chosen.tvdbId) basePayload.tvdb_id = chosen.tvdbId;
      else if (chosen.title) basePayload.title = chosen.title;
    } else if (instance.app_type === 'Radarr') {
      service = 'add_movie';
      if (chosen.tmdbId) basePayload.tmdb_id = chosen.tmdbId;
      else if (chosen.title) basePayload.title = chosen.title;
    } else if (instance.app_type === 'Lidarr') {
      service = 'add_artist';
      basePayload.metadata_profile_id = Number(this._selectedMetadataId);
      if (chosen.foreignArtistId) basePayload.mb_id = chosen.foreignArtistId;
      else if (chosen.artistName) basePayload.name = chosen.artistName;
    } else if (instance.app_type === 'Readarr') {
      service = 'add_author';
      basePayload.metadata_profile_id = Number(this._selectedMetadataId);
      if (chosen.foreignAuthorId) basePayload.author_id = chosen.foreignAuthorId;
      else if (chosen.authorName) basePayload.name = chosen.authorName;
    }

    if (!service) return;

    this._addingMedia = true;
    this._addFeedback = null;
    try {
      await this.hass.callService('armadarr', service, basePayload);
      this._addFeedback = {
        type: 'success',
        message: localize(this.hass, 'added_success', { title: displayTitle }),
      };
      if (this.config.show_tabs || this.config.show_status_bar) {
        void this._fetchWsData();
      }
    } catch (err) {
      console.error('Armadarr Card: Failed to add media', err);
      this._addFeedback = {
        type: 'error',
        message: localize(this.hass, 'add_failed'),
      };
    } finally {
      this._addingMedia = false;
    }
  }

  static styles = cardStyles;
}

declare global {
  interface HTMLElementTagNameMap {
    'armadarr-card': ArmadarrCard;
  }
  interface Window {
    customCards?: CustomCardRegistration[];
  }
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'armadarr-card',
  name: 'Armadarr Card',
  preview: true,
  description:
    'Displays upcoming and wanted media, download queue, status, and Search & Add controls from the Armadarr integration.',
});
