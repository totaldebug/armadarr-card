# Armadarr Card

A custom Home Assistant Lovelace card to display upcoming and wanted media, download queues, instance health/status, and in-card Search & Add workflows from the [Armadarr integration](https://github.com/totaldebug/armadarr).

> [!TIP]
> This card is designed to work best with the [Armadarr integration](https://github.com/totaldebug/armadarr). By default it keeps the classic upcoming/wanted poster look, while all hub, layout, filtering, and Search & Add features can be enabled per-card in the visual editor.

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=for-the-badge)](https://github.com/hacs/integration)
![Version](https://img.shields.io/github/v/release/totaldebug/armadarr-card?style=for-the-badge)
![License](https://img.shields.io/github/license/totaldebug/armadarr-card?style=for-the-badge)

## Features

- **Dynamic Media Display**: Automatically shows upcoming or wanted media from Sonarr, Radarr, Lidarr, Readarr, and Whisparr via the Armadarr integration.
- **Four Layout Styles**:
  - **Poster View** *(default)*: Classic vertical posters with a side-info panel.
  - **Fanart View**: Wide horizontal banners with theme-aware contrast.
  - **Compact List**: Dense single-row list ideal for mobile & narrow Sections columns.
  - **Poster Grid**: Multi-column poster grid for wide dashboards.
- **Multi-Entity Unified Feed** *(opt-in)*: Combine multiple instances (e.g. Sonarr + Radarr + Sonarr-4K) into one chronologically sorted feed with optional app badges and filter chips.
- **Interactive Requesting**: One-click "Request Download" button on wanted media, plus an optional "Search All Missing" header action.
- **Hub Tabs & Status Bar** *(opt-in)*: Powered by Armadarr's WebSocket API—switch between **Upcoming**, **Wanted**, **Queue** (progress bars, ETA, remove/blocklist), and **History**, with a compact connectivity/disk/update/health bar.
- **Built-in Search & Add Media** *(opt-in)*: Search TVDB/TMDB/MusicBrainz/Readarr and add media straight from the card with live quality profile, metadata profile, and root folder pickers.
- **Smart Collapsing, Grouping, Filtering & Sorting**: Date grouping (*Today*, *Tomorrow*, *This Week*, *Later*), live search filter, sort options, and relative dates.
- **Tooltips & Detail Modal**: Safe hover tooltips by default, or enable tap-to-open detail modals for touchscreens and mobile dashboards.
- **HA Sections & Theme Ready**: Supports `getGridOptions()`, responsive container queries, light & dark themes, keyboard accessibility, and `card-mod` classes.

## Screenshots

| Poster View | Fanart View | Wanted View |
| :---: | :---: | :---: |
| ![Poster View](https://raw.githubusercontent.com/totaldebug/armadarr-card/main/screenshots/poster_view.png) | ![Fanart View](https://raw.githubusercontent.com/totaldebug/armadarr-card/main/screenshots/fanart_view.png) | ![Wanted View](https://raw.githubusercontent.com/totaldebug/armadarr-card/main/screenshots/wanted_view.png) |

*Note: Screenshots are illustrative. Actual appearance depends on your Home Assistant theme.*

## Installation

### HACS (Recommended)
1. Open HACS in Home Assistant.
2. Click the three dots in the top right and select **Custom repositories**.
3. Add `https://github.com/totaldebug/armadarr-card` with category **Dashboard** (or **Lovelace** on older HACS versions).
4. Click **Download** on **Armadarr Card**.

### Manual
1. **Build the card**:
   ```bash
   pnpm install
   pnpm run build
   ```
2. **Upload to Home Assistant**:
   Copy `dist/armadarr-card.js` to your Home Assistant `www/` directory (e.g., `/config/www/armadarr-card.js`).
3. **Add as Resource**:
   Add `/local/armadarr-card.js` as a `JavaScript Module` under Lovelace resources.

## Configuration Options

All new features default to `false` / `'default'` so existing cards keep their exact classic appearance until you opt in via the visual card editor or YAML.

### Main Settings

| Name | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `type` | string | **Required** | Must be `custom:armadarr-card`. |
| `entity` | string | **Required** | Primary Armadarr sensor entity (e.g. `sensor.sonarr_upcoming_media`). |
| `entities` | list | Optional | Additional Armadarr media sensors to merge into a unified feed. |
| `title` | string | Optional | Title displayed at the top of the card. |
| `image_style` | string | `poster` | Layout style: `poster`, `fanart`, `compact`, or `grid`. |
| `max` | number | `5` | Maximum number of items to show (1–50). |
| `collapse` | number | `5` | Number of items shown before showing the expand/collapse button. |
| `relative_time` | boolean | `false` | Format air/release dates as relative time (e.g. "in 2 days", "3 hours ago"). |
| `url_pattern` | string | Optional | External URL pattern when clicking items. See [URL Pattern Placeholders](#url-pattern-placeholders). |

### Display & Filtering *(Opt-in)*

| Name | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `show_app_badge` | boolean | `false` | Display the source app badge (`Sonarr`, `Radarr`, etc.) on each item. |
| `group_by_date` | boolean | `false` | Group items under *Earlier*, *Today*, *Tomorrow*, *This Week*, and *Later* headers. |
| `sort_by` | string | `default` | Sort order: `default`, `airdate_asc`, `airdate_desc`, `title`, or `rating`. |
| `show_search` | boolean | `false` | Show a client-side filter search bar above the list. |
| `show_filters` | boolean | `false` | Show app filter chips when multiple apps are present. |
| `show_search_missing` | boolean | `false` | Show a header button on Wanted views to trigger `armadarr.search_missing`. |

### Hub & Search / Add *(Opt-in, powered by Armadarr WebSocket API)*

| Name | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `show_status_bar` | boolean | `false` | Show a compact strip with connectivity, queue count, disk free space, update badge, and clickable health warnings. |
| `show_tabs` | boolean | `false` | Enable **Upcoming**, **Wanted**, **Queue** (progress & remove/blocklist), and **History** tabs. |
| `enable_search_add` | boolean | `false` | Show a `+` button in the header to search and add new media directly into your `*arr` apps. |

### Interactions *(Opt-in)*

| Name | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `detail_modal` | boolean | `false` | Open an accessible detail modal on tap (great for mobile/touchscreens). |
| `tap_action` | string | `default` | Action on tap: `default`, `dialog`, `url`, `more-info`, or `none`. |
| `hold_action` | string | `none` | Action on press-and-hold: `none`, `dialog`, `url`, or `more-info`. |

## URL Pattern Placeholders

| Placeholder | Description | Example Value |
| :--- | :--- | :--- |
| `{title}` | The title of the media item. | `The Mandalorian` |
| `{id}` | The unique ID of the item from the source application. | `12345` |
| `{airdate}` | The date the item airs/aired. | `2026-10-27` |
| `{number}` | The season and episode number (if applicable). | `S03E01` |
| `{episode}` | The title of the episode (if applicable). | `Chapter 17: The Apostate` |
| `{studio}` | The studio or network. | `Disney+` |
| `{genres}` | A comma-separated list of genres. | `Action, Adventure, Sci-Fi` |

## Example Usage

### Classic Card
```yaml
type: custom:armadarr-card
entity: sensor.sonarr_upcoming_media
title: Upcoming TV Shows
image_style: poster
max: 10
collapse: 5
relative_time: true
url_pattern: "https://www.thetvdb.com/search?query={title}"
```

### Full Unified Hub Card
```yaml
type: custom:armadarr-card
entity: sensor.sonarr_upcoming_media
entities:
  - sensor.radarr_upcoming_media
title: Media Hub
image_style: compact
max: 20
collapse: 8
show_status_bar: true
show_tabs: true
enable_search_add: true
show_app_badge: true
show_search: true
show_filters: true
group_by_date: true
detail_modal: true
```

## CSS Classes for Styling (Card Mod)

All original `.armadarr-*` CSS classes remain preserved for `card-mod` customization:

- `.armadarr-card`, `.armadarr-card-container`, `.armadarr-card-header`, `.armadarr-header`
- `.armadarr-collapse-control`, `.armadarr-collapse-icon`, `.armadarr-list`
- `.armadarr-item`, `.armadarr-poster-item`, `.armadarr-fanart-item`, `.armadarr-compact-item`, `.armadarr-grid-item`
- `.armadarr-image-container`, `.armadarr-image`, `.armadarr-fanart-container`, `.armadarr-fanart-fade`
- `.armadarr-info`, `.armadarr-title`, `.armadarr-subtitle`, `.armadarr-meta`, `.armadarr-meta-item`
- `.armadarr-airdate`, `.armadarr-number`, `.armadarr-rating`, `.armadarr-studio`, `.armadarr-genres`
- `.armadarr-request-action`, `.armadarr-request-icon`, `.armadarr-request-progress`
- `.armadarr-trailer`, `.armadarr-trailer-icon`
- `.armadarr-tooltip`, `.armadarr-tooltip-title`, `.armadarr-tooltip-summary` *(global, non-Shadow DOM)*

## Development

```bash
pnpm install
pnpm run typecheck
pnpm run lint
pnpm run format:check
pnpm run test
pnpm run build
```

---
*Inspired by the original `upcoming-media-card` by @custom-cards.*
