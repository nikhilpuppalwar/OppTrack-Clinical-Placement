# Redesign Changelog — Settings Page

## What Changed
- **2-Column Restrained Layout:** Replaced the single-column stack of heavy accent-bordered cards in [Settings.jsx](file:///d:/WebSites/OppTrack_Placement/client/src/pages/Settings.jsx) with a clean 2-column `.settings-grid` (`Google Cloud & OAuth`, `Trusted Placement Senders`, `AI Extraction Engine`, and `Account & Security` on the left; `Notification Settings` and `Data & Privacy` on the right).
- **Removed Visual Noise:** Eliminated rainbow `4px` colored top borders, decorative `40px` colored icon boxes, competing header status badges, and emoji UI icons (`⚠️`, `✏️`, `✓`, `✉`).
- **Accessible Toggle Switches:** Replaced text-based toggle buttons (`Auto-Sync: ON/OFF`) and raw checkboxes with semantic `<button role="switch" aria-checked={...}>` switches styled in [theme.css](file:///d:/WebSites/OppTrack_Placement/client/src/theme.css).
- **Unified Button & Radius System:** Standardized all actions onto `.btn-primary`, `.btn-secondary`, `.btn-danger`, and `.btn-ghost` with consistent `--radius-sm` / `--radius-squircle` / `--radius-xs` tokens.
- **Confirmation Footer:** Added an inline confirmation row in `Account & Security` with **Reset** and **Save Changes** alongside the sticky header **Save Settings** CTA.

## What Was Preserved
- All existing API calls and state (`settingsAPI`, `googleAPI`, `gmailAPI`, `calendarAPI`).
- Google OAuth connect/reconnect/disconnect flow, `?google=connected` / `?google=error` query handling, and `/google-tester` link.
- Trusted sender add, PCCOE TPO preset (`srawandale@gmail.com`), and delete flows.
- Notification permission requests, test notification dispatch, lead time, channel selection, and upcoming reminders list.
- AI provider/model presets, custom provider/base URL/model inputs, and AI connection test + `MissingKeyModal`.
- CSV export, JSON backup export, and JSON merge/replace restore.
- Sign-out confirmation modal portal (`createPortal`).

## Responsive, Accessibility & Performance
- **Responsive:** `.settings-grid` stacks to 1 column at `<= 960px`; `.settings-sender-form` stacks at `<= 600px`.
- **Accessibility:** Added `role="tablist"`, `role="tab"`, `aria-selected`, `role="switch"`, `aria-checked`, `aria-describedby` on helper text, `aria-label` on icon-only buttons, `role="dialog"` / `aria-modal="true"` on the sign-out modal, and `12px` minimum helper font size.
- **Motion:** Respects `@media (prefers-reduced-motion: reduce)` for buttons and toggle switches.
