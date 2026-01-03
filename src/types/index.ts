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
  | 'EXPORT_AND_CLEAR';

export interface Message {
  type: MessageType;
  payload?: unknown;
}

export interface MessageResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
