# GHOST//IR

**Offline-first incident response workspace** that runs entirely in the browser. Multi-case vault, interactive attack canvas, timeline & kill chain, devices, IOCs, accounts, ops/containment, hypotheses, and a living report — no backend or build step required.

Cases are stored locally in `localStorage` (+ `IndexedDB` for screenshot blobs) and export/import cleanly as JSON for handoff or backup.

## Quick start

1. Clone this repo (or download the ZIP).
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox).
3. Click **New Case** or load the **IR-2025 Demo**.

No build step, no server. For a local static server (optional):

```bash
# Python
python -m http.server 8080

# Node
npx serve .
```

Then browse to `http://localhost:8080`.

## Features

| Area | What you get |
|------|--------------|
| **Case library** | Multiple isolated cases, search + status filter pills, import/export/duplicate |
| **Canvas** | HiDPI interactive attack graph, glass host cards, smooth Bezier edges, HTML IOC blast-radius drawer, slide-over inspector, freehand draw, drag/paste screenshot auto-OCR |
| **Timeline** | Chronological rail with quick-log bar, inline editing, severity/host/MITRE filters + ATT&CK Kill Chain view |
| **Devices** | Per-host timelines, scope badges, clipboard/OCR/manual intake |
| **IOCs** | Indicator registry, defanged copy, clipboard scanner, auto-link events, lifecycle status, offline pivot links (VT/AbuseIPDB/Shodan/GreyNoise/OTX/urlscan/crt.sh) |
| **Accounts** | User, service, admin, and cloud identities with scope, privilege, and remediation status |
| **Ops** | Blast-radius scope board, shift handoff, decision/comms log, chain-of-custody evidence locker, per-host containment checklist |
| **Theories** | Working hypotheses with confidence levels + linked timeline evidence |
| **Report** | Living incident brief, 7 export formats (Exec One-Pager, MD, CSV, MITRE Navigator, IOCs, STIX 2.1, JSON backup), Sigma & YARA stubs |
| **Alert import** | Paste Sentinel / Defender / Splunk / CrowdStrike JSON, syslog, or CEF |

## Project layout

```
index.html            # App shell (Case Library + Left-Rail Workspace)
css/app.css           # ghostinthe.sh-aligned design system
js/
  icons.js            # Offline inline SVG icon set + ghost emblem
  utils.js            # Escaping, parsing, IOC extraction, defang/refang
  mitre.js            # ATT&CK technique catalog + keyword auto-tagger
  store.js            # localStorage multi-case vault
  shots.js            # IndexedDB screenshot blob store + queued OCR
  demo-case.js        # Synthetic IR-2025 demo case
  display.js          # UI scale + font profile preferences
  modals.js           # Case, event, entity, tag, and alert-intake modals
  screenshot.js       # Screenshot OCR intake modal (Ctrl+Shift+S)
  library.js          # Case library screen
  canvas.js           # HiDPI canvas renderer, IOC drawer & inspector
  views-timeline.js   # Timeline list + Kill Chain view
  views-entities.js   # Devices, IOCs & Accounts views
  views-ops.js        # Case Ops, Containment Tracker & Theories views
  views-report.js     # Living Brief, Exports & Sigma/YARA generators
  workspace.js        # Workspace shell, navigation & global hotkeys
  app.js              # Boot
```

## Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| `E` | Quick-log event from anywhere |
| `Ctrl+Shift+S` | Screenshot OCR intake modal |
| `Ctrl+V` | Pin & auto-OCR screenshot image onto canvas (or create note from text) |
| `V` / `C` / `D` / `N` | Canvas Select / Connect / Draw / Add Note |
| `Space + Drag` | Pan canvas |
| `Delete` / `Backspace` | Remove selected canvas item |
| `Ctrl` + `+` / `-` | UI scale |

## Data & privacy

- All case data stays **in your browser** (`localStorage` keys `ir_ghost_v5_*` and IndexedDB `ir_ghost_images`).
- Never sends IOCs or case data to third-party APIs; optional external resources are Google Fonts and Tesseract.js (CDN) when running OCR.
- Built for **analyst workflow and training** — not a substitute for a SIEM, EDR console, or formal chain-of-custody system.

## License

Released under the [MIT License](LICENSE).
