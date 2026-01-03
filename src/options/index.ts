import type { Message, MessageResponse, NotionConfig, AppSettings } from '@/types';
import './styles.css';

async function sendMessage<T>(message: Message): Promise<MessageResponse<T>> {
  return chrome.runtime.sendMessage(message);
}

const DEFAULT_CONFIG: NotionConfig = {
  enabled: false,
  integrationToken: '',
  databaseId: '',
  propertyNames: {
    title: 'Title',
    url: 'URL',
    dateSaved: 'Date Saved'
  }
};

const DEFAULT_APP_SETTINGS: AppSettings = {
  urlBlocklist: [],
  downloadOnDelete: true
};

async function loadConfig(): Promise<NotionConfig> {
  const response = await sendMessage<NotionConfig | null>({ type: 'GET_NOTION_CONFIG' });
  return response.data || DEFAULT_CONFIG;
}

async function saveConfig(config: NotionConfig): Promise<boolean> {
  const response = await sendMessage({ type: 'SAVE_NOTION_CONFIG', payload: config });
  return response.success;
}

async function testConnection(config: NotionConfig): Promise<{ success: boolean; error?: string }> {
  const response = await sendMessage<{ success: boolean; error?: string }>({
    type: 'TEST_NOTION_CONNECTION',
    payload: config
  });
  return response.data || { success: false, error: 'Unknown error' };
}

async function loadAppSettings(): Promise<AppSettings> {
  const response = await sendMessage<AppSettings>({ type: 'GET_APP_SETTINGS' });
  return response.data || DEFAULT_APP_SETTINGS;
}

async function saveAppSettings(settings: AppSettings): Promise<boolean> {
  const response = await sendMessage({ type: 'SAVE_APP_SETTINGS', payload: settings });
  return response.success;
}

function showStatus(element: HTMLElement, message: string, type: 'success' | 'error' | 'info'): void {
  element.textContent = message;
  element.className = `status status-${type}`;
  element.style.display = 'block';
}

function hideStatus(element: HTMLElement): void {
  element.style.display = 'none';
}

function init(): void {
  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = `
    <div class="options-container">
      <header class="header">
        <h1>History Manager Settings</h1>
        <p class="subtitle">Configure Notion integration to sync your saved links</p>
      </header>

      <section class="section">
        <h2>General Settings</h2>

        <div class="form-group">
          <label class="toggle-label">
            <input type="checkbox" id="download-on-delete" checked />
            <span class="toggle-text">Download backup when deleting all links</span>
          </label>
          <p class="help-text">When enabled, clicking "Delete All" will download a JSON backup first</p>
        </div>

        <div class="form-group">
          <label for="url-blocklist">URL Blocklist</label>
          <textarea id="url-blocklist" rows="4" placeholder="claude.ai&#10;chat.openai.com&#10;chatgpt.com"></textarea>
          <p class="help-text">
            URLs containing these patterns will never be saved (one per line)
          </p>
        </div>

        <div class="actions section-actions">
          <button id="save-general" class="btn btn-primary">Save General Settings</button>
          <div id="general-status" class="status" style="display: none;"></div>
        </div>
      </section>

      <section class="section">
        <h2>Notion Integration</h2>

        <div class="form-group">
          <label class="toggle-label">
            <input type="checkbox" id="notion-enabled" />
            <span class="toggle-text">Enable Notion Sync</span>
          </label>
        </div>

        <div id="notion-settings" class="notion-settings">
          <div class="form-group">
            <label for="integration-token">Integration Token</label>
            <input type="password" id="integration-token" placeholder="ntn_..." />
            <p class="help-text">
              Get this from <a href="https://www.notion.so/my-integrations" target="_blank">Notion Integrations</a>
            </p>
          </div>

          <div class="form-group">
            <label for="database-id">Database ID</label>
            <input type="text" id="database-id" placeholder="abc123..." />
            <p class="help-text">
              The ID from your database URL: notion.so/[workspace]/[database-id]?v=...
            </p>
          </div>

          <h3>Property Names</h3>
          <p class="help-text section-help">
            Enter the exact column names from your Notion database
          </p>

          <div class="form-row">
            <div class="form-group">
              <label for="prop-title">Title Column</label>
              <input type="text" id="prop-title" value="Title" />
            </div>

            <div class="form-group">
              <label for="prop-url">URL Column</label>
              <input type="text" id="prop-url" value="URL" />
            </div>

            <div class="form-group">
              <label for="prop-date">Date Column (optional)</label>
              <input type="text" id="prop-date" value="Date Saved" />
            </div>
          </div>

          <div class="button-row">
            <button id="test-connection" class="btn btn-secondary">Test Connection</button>
            <div id="test-status" class="status" style="display: none;"></div>
          </div>
        </div>
      </section>

      <div class="actions">
        <button id="save-settings" class="btn btn-primary">Save Settings</button>
        <div id="save-status" class="status" style="display: none;"></div>
      </div>

      <section class="section info-section">
        <h2>Setup Instructions</h2>
        <ol class="instructions">
          <li>Go to <a href="https://www.notion.so/my-integrations" target="_blank">Notion Integrations</a> and create a new integration</li>
          <li>Copy the "Internal Integration Secret"</li>
          <li>Create a database in Notion with columns: Title, URL, and optionally Date Saved</li>
          <li>Click the ••• menu on your database, go to "Connections", and add your integration</li>
          <li>Copy the database ID from the URL and paste it above</li>
          <li>Click "Test Connection" to verify everything works</li>
        </ol>
      </section>
    </div>
  `;

  // General settings elements
  const downloadOnDeleteCheckbox = document.getElementById('download-on-delete') as HTMLInputElement;
  const urlBlocklistTextarea = document.getElementById('url-blocklist') as HTMLTextAreaElement;
  const saveGeneralButton = document.getElementById('save-general') as HTMLButtonElement;
  const generalStatus = document.getElementById('general-status') as HTMLDivElement;

  // Notion settings elements
  const enabledCheckbox = document.getElementById('notion-enabled') as HTMLInputElement;
  const settingsDiv = document.getElementById('notion-settings') as HTMLDivElement;
  const tokenInput = document.getElementById('integration-token') as HTMLInputElement;
  const databaseInput = document.getElementById('database-id') as HTMLInputElement;
  const titleInput = document.getElementById('prop-title') as HTMLInputElement;
  const urlInput = document.getElementById('prop-url') as HTMLInputElement;
  const dateInput = document.getElementById('prop-date') as HTMLInputElement;
  const testButton = document.getElementById('test-connection') as HTMLButtonElement;
  const testStatus = document.getElementById('test-status') as HTMLDivElement;
  const saveButton = document.getElementById('save-settings') as HTMLButtonElement;
  const saveStatus = document.getElementById('save-status') as HTMLDivElement;

  function updateSettingsVisibility(): void {
    settingsDiv.style.display = enabledCheckbox.checked ? 'block' : 'none';
  }

  function getFormConfig(): NotionConfig {
    return {
      enabled: enabledCheckbox.checked,
      integrationToken: tokenInput.value.trim(),
      databaseId: databaseInput.value.trim(),
      propertyNames: {
        title: titleInput.value.trim() || 'Title',
        url: urlInput.value.trim() || 'URL',
        dateSaved: dateInput.value.trim()
      }
    };
  }

  function setFormConfig(config: NotionConfig): void {
    enabledCheckbox.checked = config.enabled;
    tokenInput.value = config.integrationToken;
    databaseInput.value = config.databaseId;
    titleInput.value = config.propertyNames.title;
    urlInput.value = config.propertyNames.url;
    dateInput.value = config.propertyNames.dateSaved;
    updateSettingsVisibility();
  }

  function getGeneralSettings(): AppSettings {
    return {
      downloadOnDelete: downloadOnDeleteCheckbox.checked,
      urlBlocklist: urlBlocklistTextarea.value
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0)
    };
  }

  function setGeneralSettings(settings: AppSettings): void {
    downloadOnDeleteCheckbox.checked = settings.downloadOnDelete;
    urlBlocklistTextarea.value = settings.urlBlocklist.join('\n');
  }

  // Load existing configs
  loadConfig().then(setFormConfig);
  loadAppSettings().then(setGeneralSettings);

  // Event listeners
  enabledCheckbox.addEventListener('change', updateSettingsVisibility);

  saveGeneralButton.addEventListener('click', async () => {
    const settings = getGeneralSettings();
    saveGeneralButton.disabled = true;
    showStatus(generalStatus, 'Saving...', 'info');

    const success = await saveAppSettings(settings);

    if (success) {
      showStatus(generalStatus, 'Settings saved!', 'success');
      setTimeout(() => hideStatus(generalStatus), 3000);
    } else {
      showStatus(generalStatus, 'Failed to save settings', 'error');
    }

    saveGeneralButton.disabled = false;
  });

  testButton.addEventListener('click', async () => {
    const config = getFormConfig();

    if (!config.integrationToken || !config.databaseId) {
      showStatus(testStatus, 'Please fill in the Integration Token and Database ID', 'error');
      return;
    }

    testButton.disabled = true;
    showStatus(testStatus, 'Testing connection...', 'info');

    const result = await testConnection(config);

    if (result.success) {
      showStatus(testStatus, 'Connection successful!', 'success');
    } else {
      showStatus(testStatus, `Connection failed: ${result.error}`, 'error');
    }

    testButton.disabled = false;
  });

  saveButton.addEventListener('click', async () => {
    const config = getFormConfig();

    if (config.enabled && (!config.integrationToken || !config.databaseId)) {
      showStatus(saveStatus, 'Please fill in the Integration Token and Database ID', 'error');
      return;
    }

    saveButton.disabled = true;
    showStatus(saveStatus, 'Saving...', 'info');

    const success = await saveConfig(config);

    if (success) {
      showStatus(saveStatus, 'Settings saved!', 'success');
      setTimeout(() => hideStatus(saveStatus), 3000);
    } else {
      showStatus(saveStatus, 'Failed to save settings', 'error');
    }

    saveButton.disabled = false;
  });
}

document.addEventListener('DOMContentLoaded', init);
