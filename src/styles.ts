import { css } from 'lit';

export const cardStyles = css`
  :host {
    position: relative;
    display: block;
    container-type: inline-size;
  }

  .armadarr-card {
    height: 100%;
    overflow: hidden;
  }

  .armadarr-card-container {
    padding: 16px;
  }

  .armadarr-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding-bottom: 16px;
  }

  .armadarr-card-header.compact-header {
    padding-bottom: 10px;
  }

  .armadarr-header {
    font-size: 1.5em;
    color: var(--primary-text-color);
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .armadarr-collapse-control,
  .armadarr-icon-button {
    cursor: pointer;
    color: var(--secondary-text-color);
    transition:
      color 0.2s,
      background-color 0.2s;
    background: var(--secondary-background-color, rgba(255, 255, 255, 0.05));
    border: none;
    border-radius: 50%;
    width: 32px;
    height: 32px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font: inherit;
  }

  .armadarr-collapse-control:hover,
  .armadarr-icon-button:hover {
    color: var(--primary-color);
    background: var(--divider-color, rgba(255, 255, 255, 0.12));
  }

  .armadarr-collapse-control:focus-visible,
  .armadarr-icon-button:focus-visible,
  .armadarr-item:focus-visible,
  .armadarr-request-action:focus-visible,
  .armadarr-tab:focus-visible,
  .armadarr-chip:focus-visible,
  .armadarr-btn:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: 2px;
  }

  /* Status bar (opt-in) */
  .armadarr-status-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    margin-bottom: 12px;
    border-radius: 8px;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.1));
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.2));
    font-size: 0.8em;
    color: var(--secondary-text-color);
  }

  .armadarr-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 12px;
    background: var(--card-background-color, rgba(0, 0, 0, 0.15));
    color: var(--primary-text-color);
    white-space: nowrap;
  }

  .armadarr-status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--success-color, #4caf50);
  }

  .armadarr-status-dot.offline {
    background: var(--error-color, #f44336);
  }

  .armadarr-status-pill.warning {
    color: var(--warning-color, #ff9800);
    cursor: pointer;
    border: none;
    font: inherit;
  }

  .armadarr-status-pill.update {
    color: var(--info-color, #2196f3);
  }

  /* Hub tabs (opt-in) */
  .armadarr-tabs {
    display: flex;
    gap: 4px;
    margin-bottom: 12px;
    border-bottom: 1px solid var(--divider-color, rgba(127, 127, 127, 0.2));
    overflow-x: auto;
  }

  .armadarr-tab {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    color: var(--secondary-text-color);
    padding: 8px 12px;
    cursor: pointer;
    font: inherit;
    font-size: 0.9em;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    transition:
      color 0.2s,
      border-color 0.2s;
  }

  .armadarr-tab:hover {
    color: var(--primary-text-color);
  }

  .armadarr-tab.active {
    color: var(--primary-color);
    border-bottom-color: var(--primary-color);
  }

  .armadarr-tab-badge {
    font-size: 0.78em;
    padding: 1px 6px;
    border-radius: 10px;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.2));
    color: var(--primary-text-color);
  }

  /* Search & filter controls (opt-in) */
  .armadarr-controls {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 12px;
  }

  .armadarr-search-input {
    width: 100%;
    box-sizing: border-box;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.3));
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.08));
    color: var(--primary-text-color);
    font: inherit;
    font-size: 0.9em;
  }

  .armadarr-search-input:focus {
    outline: 2px solid var(--primary-color);
    border-color: transparent;
  }

  .armadarr-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .armadarr-chip {
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.3));
    background: transparent;
    color: var(--secondary-text-color);
    border-radius: 16px;
    padding: 4px 10px;
    font: inherit;
    font-size: 0.8em;
    cursor: pointer;
    transition:
      background-color 0.15s,
      color 0.15s,
      border-color 0.15s;
  }

  .armadarr-chip.active {
    background: var(--primary-color);
    border-color: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }

  /* Date group headers (opt-in) */
  .armadarr-date-group-header {
    font-size: 0.8em;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--secondary-text-color);
    margin: 4px 0 -8px;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--divider-color, rgba(127, 127, 127, 0.15));
  }

  .armadarr-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .armadarr-list.armadarr-grid-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: 14px;
  }

  .armadarr-list.armadarr-compact-list {
    gap: 8px;
  }

  .armadarr-item {
    position: relative;
    display: flex;
    cursor: pointer;
    transition: transform 0.2s;
    will-change: transform;
    outline: none;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  .armadarr-item:hover {
    transform: scale(1.01);
  }

  .armadarr-app-badge {
    display: inline-block;
    font-size: 0.7em;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 2px 6px;
    border-radius: 4px;
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
    width: fit-content;
    margin-bottom: 2px;
  }

  .armadarr-image-placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--secondary-background-color, #2a2a2a);
    color: var(--secondary-text-color, #888);
  }

  /* Poster Style (classic appearance preserved) */
  .armadarr-poster-item {
    flex-direction: row;
    align-items: center;
  }

  .armadarr-poster-item .armadarr-image-container {
    width: 120px;
    flex-shrink: 0;
    aspect-ratio: 2 / 3;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
    position: relative;
    z-index: 2;
  }

  .armadarr-poster-item .armadarr-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .armadarr-poster-item .armadarr-info {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    background: linear-gradient(to right, transparent, rgba(0, 0, 0, 0.9) 20%, rgba(0, 0, 0, 0.9));
    margin-left: -40px;
    padding: 12px 44px 12px 56px;
    min-height: 100px;
    justify-content: center;
    border-radius: 0 8px 8px 0;
    z-index: 1;
  }

  .armadarr-poster-item .armadarr-title {
    font-weight: bold;
    font-size: 1.2em;
    color: white;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .armadarr-poster-item .armadarr-subtitle {
    color: var(--accent-color, #e5c07b);
    font-size: 0.95em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-poster-item .armadarr-meta {
    color: rgba(255, 255, 255, 0.78);
    font-size: 0.85em;
  }

  /* Fanart Style (classic dark look preserved, light-theme contrast fixed) */
  .armadarr-fanart-item {
    height: 160px;
    border-radius: 8px;
    overflow: hidden;
    background: var(--card-background-color, #1c1c1c);
    box-shadow:
      0 4px 12px rgba(0, 0, 0, 0.35),
      inset 0 0 0 1px var(--divider-color, rgba(255, 255, 255, 0.1));
    position: relative;
    box-sizing: border-box;
  }

  .armadarr-fanart-container {
    position: absolute;
    top: 0;
    right: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    background-size: cover;
    background-position: right center;
    background-repeat: no-repeat;
  }

  .armadarr-fanart-fade {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(
      to right,
      var(--card-background-color, #1c1c1c) 35%,
      transparent 75%
    );
  }

  .armadarr-fanart-item .armadarr-info {
    position: relative;
    z-index: 1;
    padding: 16px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    width: 65%;
    min-width: 0;
    height: 100%;
    box-sizing: border-box;
  }

  .armadarr-fanart-item .armadarr-title {
    font-weight: bold;
    font-size: 1.4em;
    color: var(--primary-text-color, white);
    margin-bottom: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .armadarr-fanart-item .armadarr-subtitle {
    color: var(--secondary-text-color);
    font-size: 0.95em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-fanart-item .armadarr-meta {
    color: var(--secondary-text-color);
    font-size: 0.85em;
    margin-top: 4px;
  }

  /* Compact Style (opt-in) */
  .armadarr-compact-item {
    flex-direction: row;
    align-items: center;
    gap: 12px;
    padding: 8px 44px 8px 8px;
    border-radius: 8px;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.08));
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.15));
  }

  .armadarr-compact-item .armadarr-image-container {
    width: 44px;
    height: 64px;
    flex-shrink: 0;
    border-radius: 6px;
    overflow: hidden;
  }

  .armadarr-compact-item .armadarr-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .armadarr-compact-item .armadarr-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .armadarr-compact-item .armadarr-title {
    font-weight: 600;
    font-size: 0.98em;
    color: var(--primary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-compact-item .armadarr-subtitle {
    font-size: 0.85em;
    color: var(--secondary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-compact-item .armadarr-meta {
    font-size: 0.78em;
    color: var(--secondary-text-color);
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  /* Grid Style (opt-in) */
  .armadarr-grid-item {
    flex-direction: column;
    border-radius: 8px;
    overflow: hidden;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.1));
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.15));
  }

  .armadarr-grid-item .armadarr-image-container {
    width: 100%;
    aspect-ratio: 2 / 3;
    position: relative;
    overflow: hidden;
  }

  .armadarr-grid-item .armadarr-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .armadarr-grid-item .armadarr-info {
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .armadarr-grid-item .armadarr-title {
    font-weight: 600;
    font-size: 0.9em;
    color: var(--primary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-grid-item .armadarr-subtitle {
    font-size: 0.78em;
    color: var(--secondary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-grid-item .armadarr-meta {
    font-size: 0.74em;
    color: var(--secondary-text-color);
  }

  /* Common Elements */
  .armadarr-trailer {
    position: absolute;
    bottom: 8px;
    right: 8px;
    color: white;
    z-index: 3;
    opacity: 0.85;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.45);
    border-radius: 50%;
    padding: 2px;
  }

  .armadarr-trailer:hover {
    opacity: 1;
  }

  .armadarr-request-action {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 10;
    width: 36px;
    height: 36px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.6);
    border-radius: 50%;
    cursor: pointer;
    pointer-events: auto;
    border: 1px solid rgba(255, 255, 255, 0.2);
    transition:
      background-color 0.2s,
      transform 0.2s;
    backdrop-filter: blur(4px);
  }

  .armadarr-request-action:hover {
    background: rgba(0, 0, 0, 0.9);
    transform: scale(1.1);
  }

  .armadarr-request-action.requested {
    cursor: default;
  }

  .armadarr-request-action.error {
    animation: shake 0.4s;
  }

  .armadarr-request-action.requesting {
    cursor: wait;
    animation: pulse 1.5s infinite;
  }

  .armadarr-request-icon {
    color: var(--accent-color, #e5c07b);
  }

  .armadarr-request-action.requested .armadarr-request-icon {
    color: var(--success-color, #4caf50);
  }

  .armadarr-request-action.error .armadarr-request-icon {
    color: var(--error-color, #f44336);
  }

  .armadarr-request-progress {
    display: block;
    width: 20px;
    height: 20px;
    --ha-spinner-indicator-color: var(--accent-color, #e5c07b);
  }

  .armadarr-css-spinner {
    width: 18px;
    height: 18px;
    border: 2px solid rgba(255, 255, 255, 0.25);
    border-top-color: var(--accent-color, #e5c07b);
    border-radius: 50%;
    animation: armadarr-spin 0.8s linear infinite;
  }

  @keyframes armadarr-spin {
    to {
      transform: rotate(360deg);
    }
  }

  @keyframes pulse {
    0% {
      box-shadow: 0 0 0 0 rgba(229, 192, 123, 0.4);
    }
    70% {
      box-shadow: 0 0 0 10px rgba(229, 192, 123, 0);
    }
    100% {
      box-shadow: 0 0 0 0 rgba(229, 192, 123, 0);
    }
  }

  @keyframes shake {
    0%,
    100% {
      transform: translateX(0);
    }
    25% {
      transform: translateX(-4px);
    }
    75% {
      transform: translateX(4px);
    }
  }

  /* Queue & History Views (opt-in Hub tabs) */
  .armadarr-queue-list,
  .armadarr-history-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .armadarr-queue-item,
  .armadarr-history-item {
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.08));
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.15));
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .armadarr-queue-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  .armadarr-queue-title {
    font-weight: 600;
    font-size: 0.92em;
    color: var(--primary-text-color);
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .armadarr-queue-meta {
    font-size: 0.8em;
    color: var(--secondary-text-color);
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .armadarr-queue-warning {
    font-size: 0.78em;
    color: var(--warning-color, #ff9800);
  }

  .armadarr-progress-track {
    width: 100%;
    height: 6px;
    border-radius: 3px;
    background: var(--divider-color, rgba(127, 127, 127, 0.25));
    overflow: hidden;
  }

  .armadarr-progress-fill {
    height: 100%;
    background: var(--primary-color, #03a9f4);
    border-radius: 3px;
    transition: width 0.3s ease;
  }

  .armadarr-progress-fill.warning {
    background: var(--warning-color, #ff9800);
  }

  /* Modal (Detail Modal, Health Modal, Queue Remove Confirm, Search & Add) */
  .armadarr-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.65);
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    backdrop-filter: blur(4px);
  }

  .armadarr-modal {
    width: 100%;
    max-width: 520px;
    max-height: 85vh;
    overflow-y: auto;
    border-radius: 12px;
    background: var(--ha-card-background, var(--card-background-color, #1e1e1e));
    color: var(--primary-text-color);
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.15));
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55);
    padding: 18px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .armadarr-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
  }

  .armadarr-modal-title {
    font-size: 1.2em;
    font-weight: 700;
    margin: 0;
  }

  .armadarr-modal-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 0.92em;
    line-height: 1.45;
  }

  .armadarr-detail-hero {
    display: flex;
    gap: 14px;
  }

  .armadarr-detail-poster {
    width: 100px;
    aspect-ratio: 2 / 3;
    object-fit: cover;
    border-radius: 8px;
    flex-shrink: 0;
  }

  .armadarr-modal-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
  }

  .armadarr-btn {
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.35));
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
    color: var(--primary-text-color);
    border-radius: 8px;
    padding: 8px 14px;
    font: inherit;
    font-size: 0.88em;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    text-decoration: none;
  }

  .armadarr-btn.primary {
    background: var(--primary-color);
    border-color: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }

  .armadarr-btn.danger {
    background: var(--error-color, #f44336);
    border-color: var(--error-color, #f44336);
    color: #fff;
  }

  .armadarr-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .armadarr-form-row {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .armadarr-form-row label {
    font-size: 0.82em;
    font-weight: 600;
    color: var(--secondary-text-color);
  }

  .armadarr-select {
    width: 100%;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.35));
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.1));
    color: var(--primary-text-color);
    font: inherit;
  }

  .armadarr-search-row {
    display: flex;
    gap: 8px;
  }

  .armadarr-lookup-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 240px;
    overflow-y: auto;
  }

  .armadarr-lookup-item {
    display: flex;
    gap: 10px;
    padding: 8px;
    border-radius: 8px;
    border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.2));
    cursor: pointer;
    align-items: center;
    background: transparent;
    color: inherit;
    text-align: left;
    font: inherit;
  }

  .armadarr-lookup-item.selected {
    border-color: var(--primary-color);
    background: rgba(3, 169, 244, 0.12);
  }

  .armadarr-lookup-thumb {
    width: 40px;
    height: 60px;
    object-fit: cover;
    border-radius: 4px;
    flex-shrink: 0;
  }

  .armadarr-checkbox-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.88em;
    cursor: pointer;
  }

  .armadarr-feedback {
    padding: 8px 10px;
    border-radius: 8px;
    font-size: 0.86em;
  }

  .armadarr-feedback.success {
    background: rgba(76, 175, 80, 0.16);
    color: var(--success-color, #4caf50);
  }

  .armadarr-feedback.error {
    background: rgba(244, 67, 54, 0.16);
    color: var(--error-color, #f44336);
  }

  /* Empty & Error States */
  .armadarr-error {
    color: var(--error-color);
    padding: 16px;
    text-align: center;
  }

  .armadarr-empty {
    color: var(--secondary-text-color);
    padding: 20px 16px;
    text-align: center;
    font-size: 0.95em;
  }

  /* Responsive Container Queries for Narrow Columns / Mobile */
  @container (max-width: 360px) {
    .armadarr-card-container {
      padding: 12px;
    }

    .armadarr-poster-item .armadarr-image-container {
      width: 84px;
    }

    .armadarr-poster-item .armadarr-info {
      margin-left: -24px;
      padding: 10px 40px 10px 34px;
      min-height: 84px;
    }

    .armadarr-poster-item .armadarr-title {
      font-size: 1.05em;
    }

    .armadarr-fanart-item {
      height: 136px;
    }

    .armadarr-fanart-item .armadarr-info {
      width: 80%;
      padding: 12px;
    }

    .armadarr-fanart-item .armadarr-title {
      font-size: 1.15em;
    }

    .armadarr-detail-hero {
      flex-direction: column;
      align-items: center;
      text-align: center;
    }
  }
`;
