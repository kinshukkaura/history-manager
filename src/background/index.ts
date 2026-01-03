import type { Message, MessageResponse, SavedLink, NotionConfig, AppSettings } from '@/types';
import { saveLink, getSavedLinks, deleteLink, updateLink, clearAllLinks, getAppSettings, saveAppSettings, isUrlBlocked } from '@utils/storage';
import {
  getNotionConfig,
  saveNotionConfig,
  testConnection,
  addToQueue,
  addBatchToQueue,
  getSyncStatus,
  processQueue,
  startQueueProcessor
} from '@utils/notion';

// Start the queue processor when the service worker loads
startQueueProcessor();

chrome.runtime.onMessage.addListener((
  message: Message,
  _sender,
  sendResponse: (response: MessageResponse) => void
) => {
  handleMessage(message).then(sendResponse);
  return true; // Keep the message channel open for async response
});

async function handleMessage(message: Message): Promise<MessageResponse> {
  try {
    switch (message.type) {
      case 'SAVE_CURRENT_TAB': {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.url || !tab?.title) {
          return { success: false, error: 'No active tab found' };
        }
        // Check blocklist
        const settings = await getAppSettings();
        if (isUrlBlocked(tab.url, settings.urlBlocklist)) {
          return { success: true, data: null }; // Silently skip blocked URLs
        }
        const link = await saveLink({
          url: tab.url,
          title: tab.title,
          favicon: tab.favIconUrl,
        });
        // Queue for Notion sync if enabled and link was saved (not duplicate)
        if (link) {
          const config = await getNotionConfig();
          if (config?.enabled) {
            await addToQueue(link);
            processQueue(); // Trigger immediate processing
          }
        }
        return { success: true, data: link };
      }

      case 'SAVE_ALL_TABS': {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        const savedLinks: SavedLink[] = [];
        const settings = await getAppSettings();
        for (const tab of tabs) {
          if (tab.url && tab.title && !tab.url.startsWith('chrome://')) {
            // Check blocklist
            if (isUrlBlocked(tab.url, settings.urlBlocklist)) {
              continue; // Skip blocked URLs
            }
            const link = await saveLink({
              url: tab.url,
              title: tab.title,
              favicon: tab.favIconUrl,
            });
            if (link) {
              savedLinks.push(link);
            }
          }
        }
        // Queue all saved links for Notion sync if enabled
        if (savedLinks.length > 0) {
          const config = await getNotionConfig();
          if (config?.enabled) {
            await addBatchToQueue(savedLinks);
            processQueue(); // Trigger immediate processing
          }
        }
        return { success: true, data: savedLinks };
      }

      case 'GET_SAVED_LINKS': {
        const links = await getSavedLinks();
        return { success: true, data: links };
      }

      case 'DELETE_LINK': {
        const { id } = message.payload as { id: string };
        const success = await deleteLink(id);
        return { success };
      }

      case 'UPDATE_LINK': {
        const { id, updates } = message.payload as { id: string; updates: Partial<SavedLink> };
        const link = await updateLink(id, updates);
        return { success: !!link, data: link };
      }

      case 'EXPORT_AND_CLEAR': {
        const links = await clearAllLinks();
        return { success: true, data: links };
      }

      case 'GET_NOTION_CONFIG': {
        const config = await getNotionConfig();
        return { success: true, data: config };
      }

      case 'SAVE_NOTION_CONFIG': {
        const config = message.payload as NotionConfig;
        await saveNotionConfig(config);
        return { success: true };
      }

      case 'TEST_NOTION_CONNECTION': {
        const config = message.payload as NotionConfig;
        const result = await testConnection(config);
        return { success: true, data: result };
      }

      case 'GET_SYNC_STATUS': {
        const status = await getSyncStatus();
        return { success: true, data: status };
      }

      case 'CLEAR_ALL_LINKS': {
        await clearAllLinks();
        return { success: true };
      }

      case 'GET_APP_SETTINGS': {
        const settings = await getAppSettings();
        return { success: true, data: settings };
      }

      case 'SAVE_APP_SETTINGS': {
        const settings = message.payload as AppSettings;
        await saveAppSettings(settings);
        return { success: true };
      }

      default:
        return { success: false, error: 'Unknown message type' };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
