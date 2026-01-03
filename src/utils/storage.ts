import type { SavedLink, StorageData, AppSettings } from '@/types';

const STORAGE_KEY = 'history_manager_data';
const APP_SETTINGS_KEY = 'app_settings';

const DEFAULT_APP_SETTINGS: AppSettings = {
  urlBlocklist: [],
  downloadOnDelete: true
};

export async function getStorageData(): Promise<StorageData> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return result[STORAGE_KEY] || { links: [] };
}

export async function setStorageData(data: StorageData): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: data });
}

export async function getSavedLinks(): Promise<SavedLink[]> {
  const data = await getStorageData();
  return data.links;
}

export async function saveLink(link: Omit<SavedLink, 'id' | 'savedAt'>): Promise<SavedLink | null> {
  const data = await getStorageData();

  // Check for duplicate URL
  if (data.links.some(existing => existing.url === link.url)) {
    return null;
  }

  const newLink: SavedLink = {
    ...link,
    id: crypto.randomUUID(),
    savedAt: Date.now(),
  };
  data.links.unshift(newLink);
  await setStorageData(data);
  return newLink;
}

export async function deleteLink(id: string): Promise<boolean> {
  const data = await getStorageData();
  const index = data.links.findIndex(link => link.id === id);
  if (index === -1) return false;
  data.links.splice(index, 1);
  await setStorageData(data);
  return true;
}

export async function updateLink(id: string, updates: Partial<SavedLink>): Promise<SavedLink | null> {
  const data = await getStorageData();
  const index = data.links.findIndex(link => link.id === id);
  if (index === -1) return null;
  data.links[index] = { ...data.links[index], ...updates };
  await setStorageData(data);
  return data.links[index];
}

export async function linkExists(url: string): Promise<boolean> {
  const links = await getSavedLinks();
  return links.some(link => link.url === url);
}

export async function clearAllLinks(): Promise<SavedLink[]> {
  const data = await getStorageData();
  const links = data.links;
  await setStorageData({ links: [] });
  return links;
}

// App Settings
export async function getAppSettings(): Promise<AppSettings> {
  const result = await chrome.storage.local.get(APP_SETTINGS_KEY);
  return { ...DEFAULT_APP_SETTINGS, ...result[APP_SETTINGS_KEY] };
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await chrome.storage.local.set({ [APP_SETTINGS_KEY]: settings });
}

export function isUrlBlocked(url: string, blocklist: string[]): boolean {
  if (blocklist.length === 0) return false;
  const urlLower = url.toLowerCase();
  return blocklist.some(pattern => {
    const patternLower = pattern.toLowerCase().trim();
    if (!patternLower) return false;
    return urlLower.includes(patternLower);
  });
}
