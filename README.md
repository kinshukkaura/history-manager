# History Manager

A Chrome extension for people who have too many tabs open. Just save all your tab links to notion (or local) without bogging down your RAM with the browser and get to it later.

## Overview

History Manager helps you save and organize links you want to revisit later. Whether it's an article, an arXiv paper, a Google Colab notebook, or any web resource, you can quickly save it with a single click and access it whenever you need.

## Features

- **Save Current Tab**: Save the active tab with one click
- **Save All Tabs**: Batch save all open tabs in the current window
- **Persistent Storage**: Links are stored locally using Chrome's storage API
- **Notion Sync**: Optionally sync saved links to a Notion database
- **URL Blocklist**: Exclude certain sites (e.g., AI chat sessions) from being saved
- **Export to JSON**: Download all saved links as a JSON file
- **Duplicate Prevention**: Automatically skips URLs that are already saved
- **Quick Access**: View all saved links from the extension popup

## Tech Stack

- **TypeScript**: Type-safe JavaScript for reliable code
- **Webpack**: Module bundling and build tooling
- **Chrome Extension Manifest V3**: Modern extension architecture
- **Chrome Storage API**: Local data persistence
- **Notion API**: Optional cloud sync to Notion databases

## Project Structure

```
history-manager/
├── public/
│   ├── manifest.json      # Chrome extension manifest
│   ├── popup.html         # Popup UI template
│   ├── options.html       # Settings page template
│   └── icons/             # Extension icons
├── src/
│   ├── background/
│   │   └── index.ts       # Service worker for background tasks
│   ├── popup/
│   │   ├── index.ts       # Popup UI logic
│   │   └── styles.css     # Popup styles
│   ├── options/
│   │   ├── index.ts       # Settings page logic
│   │   └── styles.css     # Settings page styles
│   ├── types/
│   │   └── index.ts       # TypeScript type definitions
│   └── utils/
│       ├── storage.ts     # Chrome storage utilities
│       └── notion.ts      # Notion API integration
├── dist/                  # Build output (generated)
├── package.json
├── tsconfig.json
└── webpack.config.js
```

## Installation

### Prerequisites

- Node.js (v18 or higher recommended)
- npm

### Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/history-manager.git
   cd history-manager
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Build the extension:
   ```bash
   npm run build
   ```

4. Load in Chrome:
   - Navigate to `chrome://extensions`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `dist/` folder

## Configuration

### General Settings

Access settings by clicking "Settings" in the extension popup.

- **Download on Delete**: Toggle whether to download a JSON backup when clearing all links
- **URL Blocklist**: Add URL patterns (one per line) to exclude from saving. For example:
  ```
  claude.ai
  chat.openai.com
  chatgpt.com
  ```

### Notion Sync (Optional)

To sync saved links to Notion:

1. Go to [Notion Integrations](https://www.notion.so/my-integrations) and create a new integration
2. Copy the "Internal Integration Secret"
3. Create a database in Notion with columns:
   - **Title** (title type)
   - **URL** (url type)
   - **Date Saved** (date type, optional)
4. Click the ••• menu on your database → "Connections" → Add your integration
5. Copy the database ID from the URL
6. Enter credentials in the extension settings and test the connection

## Development

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run build` | Production build |
| `npm run dev` | Development build with watch mode |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | TypeScript type checking |
| `npm run clean` | Remove dist folder |

### Development Workflow

1. Run `npm run dev` to start watch mode
2. Make changes to source files in `src/`
3. Reload the extension in Chrome (`chrome://extensions` > Reload)

## Architecture

### Message Passing

The extension uses Chrome's message passing API for communication between the popup and background service worker:

- **Popup** → sends messages like `SAVE_CURRENT_TAB`, `GET_SAVED_LINKS`
- **Background** → processes requests and interacts with storage/Notion API

### Notion Sync Queue

Links are synced to Notion via a queue system:
- Links are added to a queue when saved
- Queue processes with 350ms delay between requests (under Notion's 3 req/sec limit)
- Failed syncs retry up to 3 times
- Sync status is displayed in the popup

## Permissions

The extension requires the following permissions:

- `tabs`: Access tab information (URL, title, favicon)
- `storage`: Store saved links and settings locally
- `activeTab`: Access the currently active tab
- `host_permissions` for `api.notion.com`: Sync to Notion (only used if enabled)

## License

MIT
