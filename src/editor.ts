import {
  LitElement,
  html,
  TemplateResult,
  css,
  CSSResultGroup,
  PropertyValues,
  nothing,
} from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ArmadarrCardConfig, DEFAULT_CONFIG, HomeAssistant, LovelaceCardEditor } from './types';
import { fireEvent } from './utils';

interface HaFormSchemaItem {
  name: string;
  label?: string;
  required?: boolean;
  selector: Record<string, unknown>;
}

interface CardHelpers {
  createCardElement: (config: Record<string, unknown>) => Promise<HTMLElement> | HTMLElement;
}

declare global {
  interface Window {
    loadCardHelpers?: () => Promise<CardHelpers>;
  }
}

const MAIN_SCHEMA: HaFormSchemaItem[] = [
  {
    name: 'entity',
    label: 'Primary Entity',
    required: true,
    selector: { entity: { filter: { integration: 'armadarr', domain: 'sensor' } } },
  },
  {
    name: 'entities',
    label: 'Additional Entities (Unified Feed)',
    selector: {
      entity: { multiple: true, filter: { integration: 'armadarr', domain: 'sensor' } },
    },
  },
  { name: 'title', label: 'Card Title', selector: { text: {} } },
  {
    name: 'image_style',
    label: 'Layout Style',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'poster', label: 'Poster (Classic)' },
          { value: 'fanart', label: 'Fanart (Banner)' },
          { value: 'compact', label: 'Compact List' },
          { value: 'grid', label: 'Poster Grid' },
        ],
      },
    },
  },
  { name: 'max', label: 'Max Items', selector: { number: { min: 1, max: 50, mode: 'box' } } },
  {
    name: 'collapse',
    label: 'Collapsed Item Limit',
    selector: { number: { min: 1, max: 50, mode: 'box' } },
  },
  { name: 'relative_time', label: 'Relative Dates', selector: { boolean: {} } },
  { name: 'url_pattern', label: 'External URL Pattern', selector: { text: {} } },
];

const DISPLAY_SCHEMA: HaFormSchemaItem[] = [
  { name: 'show_app_badge', label: 'Show App Type Badge', selector: { boolean: {} } },
  { name: 'group_by_date', label: 'Group Items by Date', selector: { boolean: {} } },
  {
    name: 'sort_by',
    label: 'Sort Order',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'default', label: 'Default' },
          { value: 'airdate_asc', label: 'Air Date (Earliest First)' },
          { value: 'airdate_desc', label: 'Air Date (Latest First)' },
          { value: 'title', label: 'Title (A–Z)' },
          { value: 'rating', label: 'Rating (Highest First)' },
        ],
      },
    },
  },
  { name: 'show_search', label: 'Show Filter Search Bar', selector: { boolean: {} } },
  { name: 'show_filters', label: 'Show App Filter Chips', selector: { boolean: {} } },
  {
    name: 'show_search_missing',
    label: 'Show "Search All Missing" Button',
    selector: { boolean: {} },
  },
];

const HUB_SCHEMA: HaFormSchemaItem[] = [
  {
    name: 'show_status_bar',
    label: 'Show Status Bar (Connectivity, Queue, Disk, Health)',
    selector: { boolean: {} },
  },
  {
    name: 'show_tabs',
    label: 'Enable Hub Tabs (Upcoming, Wanted, Queue, History)',
    selector: { boolean: {} },
  },
  {
    name: 'enable_search_add',
    label: 'Enable Search & Add Media Button',
    selector: { boolean: {} },
  },
];

const INTERACTION_SCHEMA: HaFormSchemaItem[] = [
  {
    name: 'detail_modal',
    label: 'Open Detail Modal on Tap',
    selector: { boolean: {} },
  },
  {
    name: 'tap_action',
    label: 'Tap Action',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'default', label: 'Default (URL or Modal)' },
          { value: 'dialog', label: 'Detail Modal' },
          { value: 'url', label: 'Open External URL' },
          { value: 'more-info', label: 'Entity More Info' },
          { value: 'none', label: 'None' },
        ],
      },
    },
  },
  {
    name: 'hold_action',
    label: 'Hold Action',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'none', label: 'None' },
          { value: 'dialog', label: 'Detail Modal' },
          { value: 'url', label: 'Open External URL' },
          { value: 'more-info', label: 'Entity More Info' },
        ],
      },
    },
  },
];

const MAX_HELPER_RETRIES = 10;

@customElement('armadarr-card-editor')
export class ArmadarrCardEditor extends LitElement implements LovelaceCardEditor {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config?: ArmadarrCardConfig;
  @state() private _helpersReady = false;

  private _retryCount = 0;
  private _retryTimer?: ReturnType<typeof setTimeout>;

  public setConfig(config: ArmadarrCardConfig): void {
    this._config = { ...DEFAULT_CONFIG, ...config };
    void this._ensureFormComponents();
  }

  public connectedCallback(): void {
    super.connectedCallback();
    void this._ensureFormComponents();
  }

  public disconnectedCallback(): void {
    if (this._retryTimer) {
      clearTimeout(this._retryTimer);
      this._retryTimer = undefined;
    }
    super.disconnectedCallback();
  }

  protected shouldUpdate(changedProps: PropertyValues): boolean {
    if (changedProps.size > 1 || !changedProps.has('hass')) {
      return true;
    }
    const oldHass = changedProps.get('hass') as HomeAssistant | undefined;
    return !oldHass || oldHass.language !== this.hass?.language;
  }

  private async _ensureFormComponents(): Promise<void> {
    if (this._helpersReady || customElements.get('ha-form')) {
      this._helpersReady = true;
      return;
    }

    if (!window.loadCardHelpers) {
      if (this._retryCount < MAX_HELPER_RETRIES) {
        this._retryCount += 1;
        this._retryTimer = setTimeout(() => {
          void this._ensureFormComponents();
        }, 500);
      } else {
        this._helpersReady = true;
      }
      return;
    }

    try {
      const helpers = await window.loadCardHelpers();
      if (helpers) {
        await helpers.createCardElement({ type: 'entity', entity: 'sun.sun' });
      }
    } catch {
      // Proceed even if preloading the helper fails.
    }
    this._helpersReady = true;
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.hass || !this._config) {
      return nothing;
    }

    return html`
      <div class="card-config">
        <div class="sponsor">
          <div class="sponsor-text">
            Please consider sponsoring this project. <br />
            This helps keep development active.
          </div>
          <a
            class="sponsor-link"
            href="https://github.com/sponsors/marksie1988"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ha-icon .icon="${'mdi:heart'}" class="sponsor-heart"></ha-icon>
            <span>Sponsor</span>
          </a>
        </div>

        ${
          this._helpersReady
            ? html`
                <ha-expansion-panel outlined expanded>
                  <div slot="header" class="title">Main Settings</div>
                  <div class="values">
                    <ha-form
                      .hass=${this.hass}
                      .data=${this._config}
                      .schema=${MAIN_SCHEMA}
                      .computeLabel=${this._computeLabel}
                      @value-changed=${this._valueChanged}
                    ></ha-form>
                  </div>
                </ha-expansion-panel>

                <ha-expansion-panel outlined>
                  <div slot="header" class="title">Display &amp; Filtering</div>
                  <div class="values">
                    <ha-form
                      .hass=${this.hass}
                      .data=${this._config}
                      .schema=${DISPLAY_SCHEMA}
                      .computeLabel=${this._computeLabel}
                      @value-changed=${this._valueChanged}
                    ></ha-form>
                  </div>
                </ha-expansion-panel>

                <ha-expansion-panel outlined>
                  <div slot="header" class="title">Hub &amp; Search / Add</div>
                  <div class="values">
                    <ha-form
                      .hass=${this.hass}
                      .data=${this._config}
                      .schema=${HUB_SCHEMA}
                      .computeLabel=${this._computeLabel}
                      @value-changed=${this._valueChanged}
                    ></ha-form>
                  </div>
                </ha-expansion-panel>

                <ha-expansion-panel outlined>
                  <div slot="header" class="title">Interactions</div>
                  <div class="values">
                    <ha-form
                      .hass=${this.hass}
                      .data=${this._config}
                      .schema=${INTERACTION_SCHEMA}
                      .computeLabel=${this._computeLabel}
                      @value-changed=${this._valueChanged}
                    ></ha-form>
                  </div>
                </ha-expansion-panel>
              `
            : html`<div class="loading">Loading configuration editor...</div>`
        }
      </div>
    `;
  }

  private _computeLabel = (schema: HaFormSchemaItem): string => {
    if (schema.label) return schema.label;
    return schema.name.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  public getCleanConfig(config: ArmadarrCardConfig): ArmadarrCardConfig {
    const newConfig: Record<string, unknown> = { ...config };
    const defaultEntries = DEFAULT_CONFIG as Record<string, unknown>;
    for (const [key, value] of Object.entries(newConfig)) {
      if (key in defaultEntries && JSON.stringify(value) === JSON.stringify(defaultEntries[key])) {
        delete newConfig[key];
      } else if (Array.isArray(value) && value.length === 0) {
        delete newConfig[key];
      } else if (value === '' && key !== 'entity') {
        delete newConfig[key];
      }
    }
    return newConfig as unknown as ArmadarrCardConfig;
  }

  private _valueChanged(ev: CustomEvent<{ value: ArmadarrCardConfig }>): void {
    const merged: ArmadarrCardConfig = {
      ...(this._config || ({} as ArmadarrCardConfig)),
      ...ev.detail.value,
    };
    const config = this.getCleanConfig(merged);
    fireEvent(this, 'config-changed', { config });
  }

  static get styles(): CSSResultGroup {
    return css`
      .card-config {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .sponsor {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        padding: 12px;
        background: var(--secondary-background-color);
        border-radius: 8px;
        border: 1px solid var(--divider-color);
      }
      .sponsor-text {
        font-size: 13px;
        line-height: 1.4;
        color: var(--primary-text-color);
      }
      .sponsor-link {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        border-radius: 6px;
        background: var(--card-background-color, #1c1c1c);
        border: 1px solid var(--divider-color);
        color: var(--primary-text-color);
        text-decoration: none;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
      }
      .sponsor-heart {
        color: #ea4aaa;
        --mdc-icon-size: 16px;
      }
      .title {
        font-size: 15px;
        font-weight: 600;
      }
      .values {
        padding: 16px;
      }
      .loading {
        padding: 16px;
        color: var(--secondary-text-color);
      }
      ha-expansion-panel {
        display: block;
        --expansion-panel-content-padding: 0;
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'armadarr-card-editor': ArmadarrCardEditor;
  }
}
