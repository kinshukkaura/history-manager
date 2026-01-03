import type { Message, MessageResponse, SavedLink } from '@/types';
import { saveLink, getSavedLinks, deleteLink, updateLink, clearAllLinks } from '@utils/storage';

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
        const link = await saveLink({
          url: tab.url,
          title: tab.title,
          favicon: tab.favIconUrl,
        });
        return { success: true, data: link };
      }

      case 'SAVE_ALL_TABS': {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        const savedLinks: SavedLink[] = [];
        for (const tab of tabs) {
          if (tab.url && tab.title && !tab.url.startsWith('chrome://')) {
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
