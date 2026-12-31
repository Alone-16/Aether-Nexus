# Aether Nexus Design System — Master Specification

**Aesthetic Direction:** Astronomical Instrument / Precision Observatory Deck  
**Architecture:** Three-layer CSS custom properties (`primitive` → `semantic` → `component`) aligned with `Aether Tracker/frontend/design-tokens.json` v2.2.0.  
**Source of Truth Files:**
- [src/styles/tokens.css](../src/styles/tokens.css) — primitives, semantic structural aliases, component tokens
- [src/styles/themes.css](../src/styles/themes.css) — 6 WCAG AA-verified palettes (`[data-theme="..."]`)
- [src/styles/index.css](../src/styles/index.css) — Tailwind v4 entry, observatory backdrop, helper classes, reduced motion
- [design-system/tokens.json](./tokens.json) — W3C DTCG machine-readable token definition
- [design-system/preview.html](./preview.html) — standalone interactive swatch & component preview

---

## 1. Visual Identity Principles

1. **Instrument Precision over Decoration** — Depth is established through subtle surface stepping (`--bg` → `--surface` → `--surface-elevated`) and razor-thin hairline borders (`--border`), reserving shadows exclusively for floating overlays (`--shadow-popover`, `--shadow-overlay`).
2. **Restrained Celestial Accents** — Cool celestial cyan-blue (`#38bdf8`) leads interaction in the default `obsidian` deck, with warm star-gold (`#f5b942`) reserved strictly for rare pulls (5★/6★), guarantees, and pinned items.
3. **Typography Carries Hierarchy** — `Space Grotesk` handles display headings and brand marks; `IBM Plex Sans` powers readable UI copy and tables; `JetBrains Mono` with `tabular-nums` handles telemetry, pity counts, latencies, timestamps, and shortcut keycaps (`Ctrl K`).
4. **Honest Copy & Anti-Cliché Discipline** — Sentence-case labels, plain active verbs (*Save changes*, *Refresh checks*, *Pin item*), zero ALL-CAPS eyebrow spam, zero middle-dot meta clutter, zero emojis as UI icons.
5. **Accessibility Floor** — All 6 themes mathematically pass **WCAG AA ≥ 4.5:1** contrast across every text, muted, accent, status, and app-identity color against all four surface tiers. Visible `:focus-visible` rings, `44px` minimum mobile touch targets, `prefers-reduced-motion` support, and privacy blur (`.aether-privacy-blur`).

---

## 2. Typography

Google Fonts stylesheet:
```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
```

| Role | Token | Font Family | Size Range | Notes |
|------|-------|-------------|------------|-------|
| Display / Headings | `--font-display` | `Space Grotesk` | `20px–34px` | Tight tracking `-0.025em` |
| UI Body / Controls | `--font-sans` | `IBM Plex Sans` | `12px–16px` | `16px` input floor on mobile to avoid iOS zoom |
| Telemetry / Shortcuts | `--font-mono` | `JetBrains Mono` | `11px–14px` | Always pair with `.nexus-tabular` (`tabular-nums`) |

---

## 3. Six Switchable Themes (`[data-theme="..."]`)

Derived harmoniously from the `theme-factory` palette library and tuned for observatory contrast:

| Theme ID | Name | Mode | `--bg` | `--surface` | `--accent` | `--gold` | `--text` | `--muted` |
|----------|------|------|--------|-------------|------------|----------|----------|-----------|
| `obsidian` | Obsidian | Dark (Default) | `#0b1017` | `#111824` | `#38bdf8` | `#f5b942` | `#edf2f7` | `#94a3b8` |
| `midnight-galaxy` | Midnight Galaxy | Dark | `#0f0c1a` | `#171327` | `#a892e3` | `#ecc468` | `#eeebf8` | `#a79bc4` |
| `arctic-frost` | Arctic Frost | Light | `#f4f7fb` | `#ffffff` | `#2f5d96` | `#8f5d00` | `#111c2d` | `#4e6078` |
| `ocean-depths` | Ocean Depths | Dark | `#0d1621` | `#14202e` | `#4bc1c1` | `#e9c162` | `#ebf5f0` | `#8cb0b5` |
| `golden-hour` | Golden Hour | Dark | `#15110e` | `#1f1916` | `#f2b22e` | `#f5c556` | `#f4ece2` | `#b5a18f` |
| `modern-minimalist` | Modern Minimalist | Light | `#f6f7f8` | `#ffffff` | `#2d3b47` | `#8a5a04` | `#192026` | `#52616f` |

All 6 themes achieved **0 failures (< 4.5:1)** in automated WCAG AA contrast checks across `--bg`, `--surface`, `--surface-elevated`, and `--surface-well`.

---

## 4. App Identity Semantic Tokens

Every app in the Aether ecosystem receives a dedicated semantic color token plus an automatic translucent soft tint (`color-mix(in srgb, <token> 14%, transparent)`):

| App | Token | Soft Token | Default (`obsidian`) | Purpose |
|-----|-------|------------|----------------------|---------|
| Aether Codex | `--app-codex` | `--app-codex-soft` | `#60a5fa` | Media & backlog catalog, airing schedule |
| Aether Archive | `--app-archive` | `--app-archive-soft` | `#34d399` | Knowledge base, guides, calendar reminders |
| Aether Chronicle | `--app-chronicle` | `--app-chronicle-soft` | `#a78bfa` | Playtime telemetry & session history |
| Aether Tracker | `--app-tracker` | `--app-tracker-soft` | `#fbbf24` | Gacha pulls, pity counters, guarantees |
| Satellites | `--app-satellite` | `--app-satellite-soft` | `#38bdf8` | Companion tools (`SP Map`, `Bingo`, `TPS`, custom) |

---

## 5. Layout & Shell Architecture

- **Desktop (`>= 1024px`):** Collapsible left sidebar (`--sidebar-width: 248px` / collapsed `60px`), sticky top bar (`60px`) with `Ctrl K` search trigger, Deck/Constellation toggle, privacy blur toggle, and 9-dot `AppSwitcher`.
- **Mobile (`< 768px`):** Compact top bar (`52px`), slide-over navigation drawer (`min(300px, 84vw)`), bottom navigation bar (`64px`, max 5 destinations, `44px+` touch targets), safe-area clearance (`--mobile-bottom-safe`).
- **Backdrop:** Subtle zenith radial wash + faint `48px` optical coordinate reticle masked downward so dense text below stays completely clean.

---

## 6. Helper Classes Reference (`src/styles/index.css`)

- **Surfaces:** `.nexus-surface`, `.nexus-surface-elevated`, `.nexus-surface-well`, `.nexus-surface-interactive`, `.nexus-popover`, `.nexus-modal`
- **Hairlines:** `.nexus-hairline`, `.nexus-hairline-t`, `.nexus-hairline-b`, `.nexus-hairline-r`
- **Controls:** `.nexus-btn-primary`, `.nexus-btn-secondary`, `.nexus-btn-ghost`, `.nexus-input`, `.nexus-pill`, `.nexus-kbd`
- **Utilities:** `.nexus-focus`, `.nexus-tabular`, `.nexus-touch-target`, `.nexus-backdrop-grid`, `.nexus-skeleton`, `.nexus-skip-link`
- **Privacy Blur:** `.aether-privacy-blur` or ancestor `.aether-privacy-active` + `[data-privacy="blur"]` (reveals cleanly on hover/focus-within)
- **Motion:** `.nexus-animate-in`, `.nexus-animate-pulse-subtle` (suppressed under `prefers-reduced-motion: reduce`)
