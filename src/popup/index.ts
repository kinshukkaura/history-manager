import type { Message, MessageResponse, SavedLink } from '@/types';
import './styles.css';

async function sendMessage<T>(message: Message): Promise<MessageResponse<T>> {
  return chrome.runtime.sendMessage(message);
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
  });

  document.getElementById('save-all')?.addEventListener('click', async () => {
    await sendMessage({ type: 'SAVE_ALL_TABS' });
    await renderLinks();
  });

  document.getElementById('export-clear')?.addEventListener('click', async () => {
    const response = await sendMessage<SavedLink[]>({ type: 'EXPORT_AND_CLEAR' });
    if (response.success && response.data && response.data.length > 0) {
      const date = new Date().toISOString().split('T')[0];
      downloadJSON(response.data, `history-manager-${date}.json`);
    }
    await renderLinks();
  });

  renderLinks();
}

document.addEventListener('DOMContentLoaded', init);
