# World Radio

A modern, Windows 11-styled **Global Radio Streamer** with a warm pastel-and-slate interface. Runs as a standalone portable Windows `.exe` (no installation required, with system-tray support), an offline-ready web app / PWA, and also includes earlier **Linux AppImage** releases on GitHub.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Desktop-Windows%2011%20Portable-5A6571.svg)](electron-builder.json)
[![Live Demo](https://img.shields.io/badge/demo-live-FDC234.svg)](https://vojislav77.github.io/world-radio/)

## Screenshots

### Light Mode (Default)

![World Radio Light Mode](docs/screenshot-light.png)

### Dark Mode

![World Radio Dark Mode](docs/screenshot-dark.png)

## Features

- **Windows 11 Fluent Desktop Experience** – Clean Fluent surfaces, subtle depth, custom Windows 11 pill scrollbars, modernized radio tower app icon, and instant **Light / Dark** mode toggle while preserving World Radio's signature warm cream, sand, slate, and gold palette.
- **Global Radio Browser Directory** – Dynamically resolves the closest active server across the open-source Radio Browser API network.
- **Geographic & Genre Filtering** – Filter stations by continent (ISO-3166-1 mapping), searchable country list, full-text station search, or one-click genre pills (`Blues`, `Alternative`, `Rock`, `Chill`, `Lounge`).
- **Paged "Load More" Browsing** – Paginates country (80/page) and genre (60/page) results with de-duplicated accumulation.
- **Favorites, Recent History & Exclude List** – Persistent `localStorage` support for Favorites, a 30-item Recent History log (with per-station remove and Clear All), and an Exclude filter.
- **Stream Recovery & Audio Controls** – One-click stream recovery (`_nocache` reconnect), 9-bar golden wave visualizer, clickable mute/unmute, volume slider, and live status pill.
- **System Tray Integration (Desktop)** – Closing the window minimizes to the Windows system tray so audio keeps playing; right-click the tray icon to Show or Quit.
- **Offline-Ready PWA** – Includes bundled Lucide icons, `manifest.json`, and Service Worker (`sw.js`) for standalone browser installation.

## Running on Desktop

### Windows 11 (Portable — No Installation Required)

1. Download **`World-Radio-Portable.exe`** from [GitHub Releases](https://github.com/Vojislav77/world-radio/releases), or double-click **`Start World Radio.bat`** in this folder (automatically launches `release/World-Radio-Portable.exe` if built, or starts Electron locally).
2. Or run from source:
   ```bash
   npm start
   ```

### Linux (AppImage)

Earlier Linux AppImage builds (`v0.3.0` and prior) remain available on the [GitHub Releases](https://github.com/Vojislav77/world-radio/releases) page with system-tray integration and Wayland desktop support.

## Building the Standalone Portable `.exe`

To package the app into a single standalone Windows executable (`release/World-Radio-Portable.exe`) with the embedded modernized icon:

```bash
npm install
npm run build:portable
```

The resulting `release/World-Radio-Portable.exe` can be copied anywhere or uploaded to GitHub Releases — no installer needed.

## Running as a Web App / PWA

Open `index.html` directly in a modern browser, or serve locally:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## External Libraries & API Attribution

- **Directory Data**: Powered by the free [Radio Browser API](https://www.radio-browser.info/) community project.
- **Icons**: [Lucide Icons](https://lucide.dev/) (bundled locally in `lucide.min.js`).

## License

This project is licensed under the [MIT License](LICENSE).
