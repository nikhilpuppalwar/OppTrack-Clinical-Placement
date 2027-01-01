# OppTrack Design System

Single source of truth: [theme.css](file:///d:/WebSites/OppTrack_Placement/client/src/theme.css).

## 1. Colors
- **Base Surfaces:** `--bg` (`#F8FAFC` light / `#0B1120` dark), `--surface` (`#FFFFFF` / `#131E32`), `--card-subtle` (`#F1F5F9` / `#1E293B`), `--border` (`#E2E8F0` / `#22334F`).
- **Text:** `--text-primary`, `--text-secondary`, `--text-muted`.
- **Brand:** `--primary-brand` (`#0D9488` light / `#14B8A6` dark), `--primary-brand-hover`, `--primary-brand-light`.
- **Semantic:** `--success`, `--warning`, `--danger`, `--info` (used strictly for state communication, never decorative rainbow accents).

## 2. Typography
- **Font family:** `Manrope, sans-serif` (with `ui-monospace, monospace` for API key/password inputs).
- **Scale:**
  - Page title (`h1`): `1.45rem`, `700`, `-0.02em`
  - Card title (`h2`): `15px`, `700`, `-0.01em`
  - Row/control label: `13px–13.5px`, `600`
  - Body / description: `12.5px–13px`, `400`, `line-height: 1.45`
  - Helper / caption minimum: `12px`

## 3. Spacing & Layout
- **Spacing scale:** `4, 6, 8, 10, 12, 14, 16, 20, 24, 48` (px).
- **Settings shell:** `max-width: 1180px`, `.settings-grid` uses a 2-column grid (`1.1fr` / `0.9fr`) above `960px` and collapses to 1 column below `960px`.
- **Alignment:** Strong left alignment for forms, settings rows, and section headers.

## 4. Radius & Shadows
- **Radii:** `--radius-xs` (`6px` badges), `--radius-sm` (`10px` inputs, buttons, inset boxes), `--radius-squircle` (`14px` cards), `--radius` (`18px` modals), `--radius-pill` (`9999px` switches/pills).
- **Shadows:** `--shadow-sm` for cards; `--shadow-lg` for modals. No decorative glows or glassmorphism.

## 5. Components
- **Buttons (`.btn`):** 4 semantic variants (`.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-ghost`) plus `.btn-sm` and `:focus-visible` outlines.
- **Switches (`.toggle-switch`):** Accessible `<button role="switch" aria-checked={...}>` controls with `--primary-brand` active state.
- **Inputs & Selects:** `TextInput` and `SelectInput` using `--input-bg`, `--input-border`, and `--radius-sm`.

## 6. Icons & Motion
- **Icons:** Lucide React (`lucide-react`) exclusively; no emoji UI icons.
- **Motion:** Transitions use `--motion-fast` (`180ms`) and `--ease-standard`, disabled automatically under `@media (prefers-reduced-motion: reduce)`.
