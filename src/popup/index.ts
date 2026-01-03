import type { Message, MessageResponse, SavedLink, NotionConfig, NotionSyncStatus, AppSettings } from '@/types';
import './styles.css';

async function sendMessage<T>(message: Message): Promise<MessageResponse<T>> {
  return chrome.runtime.sendMessage(message);
}

let syncPollInterval: number | null = null;
let lastSyncTime: number | null = null;

async function updateSyncStatus(): Promise<void> {
  const statusEl = document.getElementById('sync-status');
  if (!statusEl) return;

  const configResponse = await sendMessage<NotionConfig | null>({ type: 'GET_NOTION_CONFIG' });
  const config = configResponse.data;

  if (!config?.enabled) {
    statusEl.innerHTML = `
      <span class="sync-disabled">Notion sync disabled</span>
      <a href="#" id="open-settings" class="settings-link">Settings</a>
    `;
    stopSyncPolling();
  } else {
    const statusResponse = await sendMessage<NotionSyncStatus>({ type: 'GET_SYNC_STATUS' });
    const status = statusResponse.data || { pending: 0 };

    if (status.pending > 0) {
      statusEl.innerHTML = `
        <span class="sync-pending">Syncing ${status.pending} link${status.pending > 1 ? 's' : ''}...</span>
        <a href="#" id="open-settings" class="settings-link">Settings</a>
      `;
      startSyncPolling();
    } else if (status.lastError) {
      statusEl.innerHTML = `
        <span class="sync-error" title="${status.lastError}">Sync error</span>
        <a href="#" id="open-settings" class="settings-link">Settings</a>
      `;
      stopSyncPolling();
    } else if (status.lastSync && (!lastSyncTime || status.lastSync > lastSyncTime)) {
      // Sync just completed
      lastSyncTime = status.lastSync;
      statusEl.innerHTML = `
        <span class="sync-complete">Sync complete</span>
        <a href="#" id="open-settings" class="settings-link">Settings</a>
      `;
      stopSyncPolling();
      // Revert to "connected" after 3 seconds
      setTimeout(() => {
        const el = document.getElementById('sync-status');
        if (el && el.querySelector('.sync-complete')) {
          updateSyncStatus();
        }
      }, 3000);
    } else {
      statusEl.innerHTML = `
        <span class="sync-ok">Notion connected</span>
        <a href="#" id="open-settings" class="settings-link">Settings</a>
      `;
      stopSyncPolling();
    }
  }

  document.getElementById('open-settings')?.addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
}

function startSyncPolling(): void {
  if (syncPollInterval) return;
  syncPollInterval = window.setInterval(updateSyncStatus, 1000);
}

function stopSyncPolling(): void {
  if (syncPollInterval) {
    clearInterval(syncPollInterval);
    syncPollInterval = null;
  }
}

function downloadJSON(links: SavedLink[], filename: string): void {
  const data = JSON.stringify(links, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function renderLinks(): Promise<void> {
  const container = document.getElementById('links-container');
  if (!container) return;

  const response = await sendMessage<SavedLink[]>({ type: 'GET_SAVED_LINKS' });

  if (!response.success || !response.data) {
    container.innerHTML = '<p class="error">Failed to load saved links</p>';
    return;
  }

  if (response.data.length === 0) {
    container.innerHTML = '<p class="empty">No saved links yet. Click "Save Current Tab" to get started!</p>';
    return;
  }

  container.innerHTML = response.data.map(link => `
    <div class="link-item" data-id="${link.id}">
      <div class="link-info">
        ${link.favicon ? `<img class="favicon" src="${link.favicon}" alt="" />` : '<span class="favicon-placeholder"></span>'}
        <div class="link-details">
          <a href="${link.url}" class="link-title" target="_blank" title="${link.title}">${link.title}</a>
          <span class="link-url" title="${link.url}">${new URL(link.url).hostname}</span>
        </div>
      </div>
      <button class="delete-btn" data-id="${link.id}" title="Delete">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>
    </div>
  `).join('');

  // Add delete event listeners
  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      const id = (e.currentTarget as HTMLElement).dataset.id;
      if (id) {
        await sendMessage({ type: 'DELETE_LINK', payload: { id } });
        await renderLinks();
      }
    });
  });
}

function init(): void {
  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = `
    <div class="popup-container">
      <header class="header">
        <h1>History Manager</h1>
      </header>
      <div id="sync-status" class="sync-status"></div>
      <div class="actions">
        <button id="save-current" class="btn btn-primary">Save Current Tab</button>
        <button id="save-all" class="btn btn-secondary">Save All Tabs</button>
      </div>
      <div class="actions">
        <button id="export-clear" class="btn btn-danger">Download & Delete All</button>
      </div>
      <div id="links-container" class="links-container">
        <p class="loading">Loading...</p>
      </div>
    </div>
  `;

  document.getElementById('save-current')?.addEventListener('click', async () => {
    await sendMessage({ type: 'SAVE_CURRENT_TAB' });
    await renderLinks();
    await updateSyncStatus();
  });

  document.getElementById('save-all')?.addEventListener('click', async () => {
    await sendMessage({ type: 'SAVE_ALL_TABS' });
    await renderLinks();
    await updateSyncStatus();
  });

  document.getElementById('export-clear')?.addEventListener('click', async () => {
    const settingsResponse = await sendMessage<AppSettings>({ type: 'GET_APP_SETTINGS' });
    const settings = settingsResponse.data;

    if (settings?.downloadOnDelete) {
      // Download then clear
      const response = await sendMessage<SavedLink[]>({ type: 'EXPORT_AND_CLEAR' });
      if (response.success && response.data && response.data.length > 0) {
        const date = new Date().toISOString().split('T')[0];
        downloadJSON(response.data, `history-manager-${date}.json`);
      }
    } else {
      // Just clear without download
      await sendMessage({ type: 'CLEAR_ALL_LINKS' });
    }
    await renderLinks();
  });

  renderLinks();
  updateSyncStatus();
}

document.addEventListener('DOMContentLoaded', init);
