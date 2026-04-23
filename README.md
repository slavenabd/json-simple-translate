# JSON Simple Translate

A browser-based tool for translating JSON localization files. Upload a master JSON file, optionally load an existing translation, then auto-translate missing keys or edit them manually — and download the result.

## Features

- **Nested JSON support** — flattens deeply nested JSON to dot-notation keys for editing, then reconstructs the original structure on export
- **Three translation backends:**
  - **OpenAI** (gpt-4o-mini) — batch translation in chunks of 40 keys, preserves placeholders and formatting
  - **DeepL** — direct API integration via the free/pro endpoint
  - **MyMemory** — free translation API, no account required (optional email for higher rate limits)
- **Manual editing** — editable translation fields with live search by key or value
- **Progress tracking** — progress bar and missing-key count update in real time during auto-translation
- **API keys stored locally** — provider credentials are saved in `localStorage`, never sent anywhere except the chosen translation API

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Install & run

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Build for production

```bash
npm run build
```

Output is placed in `dist/`.

## Usage

1. **Upload master JSON** — click "Upload Master JSON" and select your source language file.
2. **Upload translation JSON** *(optional)* — load an existing translation to continue from where you left off.
3. **Set languages** — enter the master language name (e.g. `English`) and target language (e.g. `Croatian`).
4. **Configure a translation provider** — click the gear icon, choose a provider, and enter your API key.
5. **Translate missing** — click "Translate Missing" to auto-fill all empty fields using the selected provider.
6. **Edit manually** — click any translation field to edit it directly. Use the search bar to filter keys.
7. **Download** — click "Download JSON" to export the completed translation as a properly nested JSON file.

## Tech Stack

- [React 19](https://react.dev/) + TypeScript
- [Vite](https://vitejs.dev/)
- [Tailwind CSS v4](https://tailwindcss.com/)
- [Lucide React](https://lucide.dev/) icons
