import { HomeAssistant } from './types';

const STRINGS: Record<string, Record<string, string>> = {
  en: {
    entity_not_found: 'Entity not found: {entity}',
    entity_unavailable: 'Entity unavailable: {entity}',
    no_entity_configured: 'Select an Armadarr sensor entity in the card configuration.',
    no_media_data: 'No media items to display',
    no_matching_media: 'No media items match your filter',
    no_summary: 'No summary available',
    available_prefix: 'Available {date}',
    aired_prefix: 'Released {date}',
    request_download: 'Request Download',
    requested: 'Requested',
    request_failed: 'Request Failed',
    search_all_missing: 'Search All Missing',
    search_placeholder: 'Filter media...',
    all_filter: 'All',
    expand: 'Expand list',
    collapse: 'Collapse list',
    watch_trailer: 'Watch trailer',
    open_external: 'Open external link',
    close: 'Close',
    minutes_short: '{min}m',
    // Date groups
    group_past: 'Earlier',
    group_today: 'Today',
    group_tomorrow: 'Tomorrow',
    group_this_week: 'This Week',
    group_later: 'Later',
    group_unknown: 'Unknown Date',
    // Hub tabs
    tab_upcoming: 'Upcoming',
    tab_wanted: 'Wanted',
    tab_queue: 'Queue',
    tab_history: 'History',
    queue_empty: 'Download queue is empty',
    history_empty: 'No recent history',
    remove_queue_item: 'Remove from queue',
    remove_confirm: 'Remove "{title}" from queue?',
    blocklist_release: 'Also blocklist release',
    remove_from_client: 'Remove from download client',
    cancel: 'Cancel',
    remove: 'Remove',
    refresh: 'Refresh',
    // Status bar
    online: 'Online',
    offline: 'Offline',
    update_available: 'Update available',
    health_issues: '{count} health issue(s)',
    free_space: '{gb} GB free',
    // Search & Add
    search_add_title: 'Search & Add Media',
    search_add_button: 'Search & Add',
    instance_label: 'Instance',
    search_term_placeholder: 'Enter title, artist, or author...',
    search_action: 'Search',
    searching: 'Searching...',
    no_results: 'No results found',
    quality_profile: 'Quality Profile',
    metadata_profile: 'Metadata Profile',
    root_folder: 'Root Folder',
    search_immediately: 'Search immediately after adding',
    add_action: 'Add',
    adding: 'Adding...',
    added_success: 'Added "{title}" successfully',
    add_failed: 'Failed to add media',
    no_add_instances: 'No supported Armadarr media instances found',
  },
};

export function getLocale(hass?: HomeAssistant): string {
  return hass?.locale?.language || hass?.language || 'en';
}

export function localize(
  hass: HomeAssistant | undefined,
  key: string,
  replacements?: Record<string, string | number>,
): string {
  const lang = getLocale(hass).split('-')[0].toLowerCase();
  const dict = STRINGS[lang] || STRINGS.en;
  let text = dict[key] ?? STRINGS.en[key] ?? key;

  if (replacements) {
    for (const [k, v] of Object.entries(replacements)) {
      text = text.split(`{${k}}`).join(String(v));
    }
  }
  return text;
}
