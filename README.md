# History Manager

A Chrome extension to save and manage links from your open tabs. Never lose track of important articles, papers, and resources again.

## Overview

History Manager helps you save and organize links you want to revisit later. Whether it's an article, an arXiv paper, a Google Colab notebook, or any web resource, you can quickly save it with a single click and access it whenever you need.

## Features

- **Save Current Tab**: Save the active tab with one click
- **Save All Tabs**: Batch save all open tabs in the current window
- **Persistent Storage**: Links are stored locally using Chrome's storage API
- **Quick Access**: View all saved links from the extension popup
- **Delete Links**: Remove saved links you no longer need
- **Favicon Display**: Visual identification of saved links with site favicons

## Tech Stack

- **TypeScript**: Type-safe JavaScript for reliable code
- **Webpack**: Module bundling and build tooling
- **Chrome Extension Manifest V3**: Modern extension architecture
- **Chrome Storage API**: Local data persistence

## Project Structure

```
history-manager/
├── public/
│   ├── manifest.json      # Chrome extension manifest
│   ├── popup.html         # Popup UI template
│   └── icons/             # Extension icons
├── src/
│   ├── background/
│   │   └── index.ts       # Service worker for background tasks
│   ├── popup/
│   │   ├── index.ts       # Popup UI logic
│   │   └── styles.css     # Popup styles
│   ├── types/
│   │   └── index.ts       # TypeScript type definitions
│   └── utils/
│       ├── index.ts
│       └── storage.ts     # Chrome storage utilities
├── dist/                  # Build output (generated)
├── package.json
├── tsconfig.json
├── webpack.config.js
└── .eslintrc.json
```

## Installation

### Prerequisites

- Node.js (v18 or higher recommended)
- npm

### Setup

1. Clone the repository:
   ```bash
   git clone <repository-url>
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
- **Background** → processes requests and interacts with storage

### Data Model

```typescript
interface SavedLink {
  id: string;          // Unique identifier
  url: string;         // Page URL
  title: string;       // Page title
  favicon?: string;    // Favicon URL
  savedAt: number;     // Timestamp
  tags?: string[];     // Optional tags (future feature)
  notes?: string;      // Optional notes (future feature)
}
```

## Permissions

The extension requires the following permissions:

- `tabs`: Access tab information (URL, title, favicon)
- `storage`: Store saved links locally
- `activeTab`: Access the currently active tab

## License

MIT
