# IR//GHOST

**Offline-first incident response workspace** that runs entirely in the browser. Multi-case vault, attack canvas, timeline, accounts, IOCs, ops/containment, hypotheses, and a living report — no backend required.

Cases are stored in `localStorage` and can be exported/imported as JSON for handoff or backup.

## Quick start

1. Clone this repo (or download the ZIP).
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox).
3. Click **+ New Case** or load the **IR-2025 Demo**.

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
|------|----------------|
| **Case library** | Multiple isolated cases, search, import/export/duplicate |
| **Canvas** | Devices, notes, IOCs, edges, path highlighting, screenshot OCR |
| **Timeline** | Filtered event list + MITRE kill-chain mode |
| **Devices** | Per-host events, clipboard/OCR intake, manual add |
| **IOCs** | Registry, intel lookup (ip-api), auto-link, lifecycle status |
| **Accounts** | Users/service/cloud identities with scope + status |
| **Ops** | Scope board, decision/comms log, evidence locker, handoff, containment checklist |
| **Theories** | Hypotheses with confidence + linked evidence |
| **Report** | Living brief from case state, exports (MD/CSV/STIX/Navigator/exec brief/JSON), Sigma/YARA stubs |
| **Alert import** | Paste Sentinel / Defender / Splunk / CrowdStrike-style JSON (modal from Timeline or Devices) |

## Project layout

```
index.html          # App shell
css/app.css         # Styles
js/
  app.js            # Boot
  library.js        # Case library UI
  workspace.js      # Main workspace (canvas, timeline, report, …)
  store.js          # localStorage case model
  ir-ops.js         # Accounts, ops, exec brief helpers
  demo-case.js      # Synthetic IR demo
  mitre.js          # ATT&CK technique catalog + helpers
  screenshot.js     # Screenshot / OCR modal
  display.js        # UI scale / font prefs
  utils.js          # Shared helpers
```

## Data & privacy

- All case data stays **in your browser** (`localStorage` keys `ir_ghost_v5_*`).
- Optional network calls: Google Fonts, Tesseract.js (CDN), and **ip-api.com** when you query IOC intel.
- For air-gapped use, vendor fonts/Tesseract and avoid intel lookup.
- Do not paste real classified/sensitive evidence into a shared machine’s browser profile without a data-handling policy.

## Export formats

- Living brief (markdown)
- Full markdown report
- CSV events
- MITRE ATT&CK Navigator layer
- IOC list
- STIX 2.1 bundle
- Exec one-pager
- Full JSON backup (re-importable)

## Keyboard

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+S` | Screenshot / OCR capture |
| `Delete` / `Backspace` | Remove canvas selection (when not typing) |
| `Ctrl` + `+` / `-` | UI text scale (display panel) |

## Demo

**IR-2025 — Operation Shadow Relay** is a full synthetic case (spearphish → Quick Assist → lateral movement → DCSync → backup wipe → DNS exfil) for walking the UI without a live incident.

## Disclaimer

Built for **analyst workflow and training**. Not a substitute for a SIEM, EDR console, or formal chain-of-custody system. Validate detections and evidence handling against your org’s standards.

## License

Use and modify for your IR practice. Add a formal license file if you redistribute publicly under specific terms.
