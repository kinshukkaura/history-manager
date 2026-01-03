export interface SavedLink {
  id: string;
  url: string;
  title: string;
  favicon?: string;
  savedAt: number;
  tags?: string[];
  notes?: string;
}

export interface StorageData {
  links: SavedLink[];
}

export type MessageType =
  | 'SAVE_CURRENT_TAB'
  | 'SAVE_ALL_TABS'
  | 'GET_SAVED_LINKS'
  | 'DELETE_LINK'
  | 'UPDATE_LINK'
  | 'EXPORT_AND_CLEAR'
  | 'CLEAR_ALL_LINKS'
  | 'GET_NOTION_CONFIG'
  | 'SAVE_NOTION_CONFIG'
  | 'TEST_NOTION_CONNECTION'
  | 'GET_SYNC_STATUS'
  | 'GET_APP_SETTINGS'
  | 'SAVE_APP_SETTINGS';

export interface Message {
  type: MessageType;
  payload?: unknown;
}

export interface MessageResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// Notion Integration Types
export interface NotionConfig {
  enabled: boolean;
  integrationToken: string;
  databaseId: string;
  propertyNames: {
    title: string;
    url: string;
    dateSaved: string;
  };
}

export interface NotionSyncStatus {
  pending: number;
  lastSync?: number;
  lastError?: string;
}

export interface SyncQueueItem {
  id: string;
  link: SavedLink;
  retries: number;
  addedAt: number;
}

// App Settings
export interface AppSettings {
  urlBlocklist: string[];  // URL patterns to never save (e.g., "claude.ai", "chat.openai.com")
  downloadOnDelete: boolean;  // Whether to download JSON when using "Delete All"
}
