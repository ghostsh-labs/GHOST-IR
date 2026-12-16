# GHOST//IR

**Offline-first incident response workspace** with browser-local case storage and an optional Windows launcher for offline OCR and VirusTotal reports. Multi-case vault, interactive attack canvas, timeline & kill chain, devices, IOCs, accounts, ops/containment, hypotheses, and a living report — no backend or build step required.

Cases are stored locally in `localStorage` (+ `IndexedDB` for screenshot blobs) and export/import cleanly as JSON for handoff or backup.

## Quick start

For **offline screenshot recognition on Windows**, run `python ghost.py` from the GHOST-IR folder. Python 3.10+ and a Windows OCR language pack are required. The launcher opens http://127.0.0.1:8765 and uses Windows OCR on the same machine. Keep the terminal open while working.

For a static portfolio demo, open `index.html` directly. The standalone version loads Tesseract.js on demand and requires internet access for its initial OCR resources. Each browser origin has its own case library. Export and import case JSON to move cases between the standalone and launcher versions.

Open **IR-2025 Demo** or create a case. Paste or drop an image on **Live Map**. Auto-add creates timestamped events when a single labeled host is detected. Turn it off to review every screenshot. Use **Review screenshots** for ambiguous captures. **Freeform** shares the same devices, evidence and links while keeping manual positions.

Select a host or indicator on **Live Map** to inspect connections and recent events. Use **Trace to** for the shortest connection path. Host links follow their arrow direction. Shared indicators can be traversed in either direction and show the associated events. Press **Esc** to clear the selection.

Paste text on the map to prefill an event for review. Select a host or enter a new one, then press **Ctrl+Enter** to save. Pasting text in **Freeform** creates a note.

## Optional VirusTotal reports

Set the `VT_API_KEY` environment variable before starting the launcher. In **IOCs**, toggle **VirusTotal** to enable automatic reports for newly added domains, full URLs, public IP addresses and hashes during this case session. Queries are spaced 16 seconds apart. Results appear in IOC details. Existing indicators and imported cases are excluded from automatic queries when opened. The API key stays in the launcher environment.

[VirusTotal's API documentation](https://docs.virustotal.com/reference/domain-info) explains that queried values may enter its community dataset. Keep automatic reports off for sensitive indicators. The launcher skips local IP addresses and common internal suffixes, but custom internal names and URL parameters may still be sent.

## Features

| Area | What you get |
|------|--------------|
| **Case library** | Multiple isolated cases, search + status filter pills, import/export/duplicate |
| **Live Map** | Searchable, collapsible infrastructure and indicator groups, AD domain membership, hover tracing and Defender screenshot intake |
| **Freeform** | HiDPI interactive attack graph, glass host cards, smooth Bezier edges, HTML IOC blast-radius drawer, slide-over inspector, freehand draw, drag/paste screenshot auto-OCR |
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
  map.js              # Live groups and relationships
  reputation.js       # Case-session VirusTotal queue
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
- The Windows launcher runs offline by default. Optional VirusTotal lookups share indicator values. Standalone mode uses Google Fonts and Tesseract.js resources from CDNs.
- Built for **analyst workflow and training** — not a substitute for a SIEM, EDR console, or formal chain-of-custody system.

## License

Released under the [MIT License](LICENSE).
