import type { NotionConfig, SavedLink, SyncQueueItem, NotionSyncStatus } from '@/types';

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';
const NOTION_CONFIG_KEY = 'notion_config';
const SYNC_QUEUE_KEY = 'notion_sync_queue';
const SYNC_STATUS_KEY = 'notion_sync_status';
const REQUEST_DELAY_MS = 350; // Safe under 3 req/sec limit
const MAX_RETRIES = 3;

// Configuration management
export async function getNotionConfig(): Promise<NotionConfig | null> {
  const result = await chrome.storage.local.get(NOTION_CONFIG_KEY);
  return result[NOTION_CONFIG_KEY] || null;
}

export async function saveNotionConfig(config: NotionConfig): Promise<void> {
  await chrome.storage.local.set({ [NOTION_CONFIG_KEY]: config });
}

// Sync status management
export async function getSyncStatus(): Promise<NotionSyncStatus> {
  const result = await chrome.storage.local.get(SYNC_STATUS_KEY);
  return result[SYNC_STATUS_KEY] || { pending: 0 };
}

async function updateSyncStatus(updates: Partial<NotionSyncStatus>): Promise<void> {
  const current = await getSyncStatus();
  await chrome.storage.local.set({
    [SYNC_STATUS_KEY]: { ...current, ...updates }
  });
}

// Queue management
async function getQueue(): Promise<SyncQueueItem[]> {
  const result = await chrome.storage.local.get(SYNC_QUEUE_KEY);
  return result[SYNC_QUEUE_KEY] || [];
}

async function setQueue(queue: SyncQueueItem[]): Promise<void> {
  await chrome.storage.local.set({ [SYNC_QUEUE_KEY]: queue });
  await updateSyncStatus({ pending: queue.length });
}

export async function addToQueue(link: SavedLink): Promise<void> {
  const queue = await getQueue();
  const item: SyncQueueItem = {
    id: crypto.randomUUID(),
    link,
    retries: 0,
    addedAt: Date.now()
  };
  queue.push(item);
  await setQueue(queue);
}

export async function addBatchToQueue(links: SavedLink[]): Promise<void> {
  const queue = await getQueue();
  const items: SyncQueueItem[] = links.map(link => ({
    id: crypto.randomUUID(),
    link,
    retries: 0,
    addedAt: Date.now()
  }));
  queue.push(...items);
  await setQueue(queue);
}

// Notion API calls
interface NotionApiError {
  status: number;
  code: string;
  message: string;
}

async function notionFetch(
  endpoint: string,
  token: string,
  options: RequestInit = {}
): Promise<Response> {
  const response = await fetch(`${NOTION_API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  return response;
}

export async function testConnection(config: NotionConfig): Promise<{ success: boolean; error?: string }> {
  try {
    // Try to retrieve the database to verify access
    const response = await notionFetch(
      `/databases/${config.databaseId}`,
      config.integrationToken
    );

    if (!response.ok) {
      const error = await response.json() as NotionApiError;
      return {
        success: false,
        error: `${error.code}: ${error.message}`
      };
    }

    const data = await response.json();

    // Verify the required properties exist
    const properties = data.properties || {};
    const requiredProps = [config.propertyNames.title, config.propertyNames.url];
    const missingProps = requiredProps.filter(prop => !properties[prop]);

    if (missingProps.length > 0) {
      return {
        success: false,
        error: `Missing database properties: ${missingProps.join(', ')}`
      };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed'
    };
  }
}

async function createPageInDatabase(
  config: NotionConfig,
  link: SavedLink
): Promise<{ success: boolean; error?: string }> {
  try {
    const properties: Record<string, unknown> = {
      [config.propertyNames.title]: {
        title: [
          {
            text: { content: link.title }
          }
        ]
      },
      [config.propertyNames.url]: {
        url: link.url
      }
    };

    // Add date if configured
    if (config.propertyNames.dateSaved) {
      const date = new Date(link.savedAt).toISOString().split('T')[0];
      properties[config.propertyNames.dateSaved] = {
        date: { start: date }
      };
    }

    const response = await notionFetch(
      '/pages',
      config.integrationToken,
      {
        method: 'POST',
        body: JSON.stringify({
          parent: { database_id: config.databaseId },
          properties
        })
      }
    );

    if (!response.ok) {
      const error = await response.json() as NotionApiError;

      // Handle rate limiting
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        return {
          success: false,
          error: `rate_limited:${retryAfter || '1'}`
        };
      }

      return {
        success: false,
        error: `${error.code}: ${error.message}`
      };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create page'
    };
  }
}

// Queue processor
let isProcessing = false;

export async function processQueue(): Promise<void> {
  if (isProcessing) return;

  const config = await getNotionConfig();
  if (!config?.enabled) return;

  const queue = await getQueue();
  if (queue.length === 0) return;

  isProcessing = true;

  try {
    const newQueue: SyncQueueItem[] = [];

    for (const item of queue) {
      const result = await createPageInDatabase(config, item.link);

      if (result.success) {
        await updateSyncStatus({ lastSync: Date.now(), lastError: undefined });
      } else if (result.error?.startsWith('rate_limited:')) {
        // Rate limited - put back in queue and wait
        const retryAfter = parseInt(result.error.split(':')[1]) * 1000;
        newQueue.push(item);
        await setQueue([...newQueue, ...queue.slice(queue.indexOf(item) + 1)]);
        await new Promise(resolve => setTimeout(resolve, retryAfter));
        break;
      } else {
        // Other error - retry or discard
        if (item.retries < MAX_RETRIES) {
          newQueue.push({ ...item, retries: item.retries + 1 });
        } else {
          await updateSyncStatus({ lastError: result.error });
        }
      }

      // Rate limiting delay between requests
      await new Promise(resolve => setTimeout(resolve, REQUEST_DELAY_MS));
    }

    await setQueue(newQueue);
  } finally {
    isProcessing = false;
  }
}

// Start queue processor on extension load
export function startQueueProcessor(): void {
  // Process queue every 30 seconds
  setInterval(processQueue, 30000);
  // Also process immediately on start
  processQueue();
}
