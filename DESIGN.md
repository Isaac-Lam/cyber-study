# Design System: Cyber智学 // GZ-STUDY（实体纸质练习册 · 日系文具美学）
**Project ID:** `11685529435653948347`
**Design System Asset:** `assets/9477450561255277697`
**Reference Screens:**
- Desktop (1440×900 Widescreen Exercise Binder): `d312eed54072442faf525b539de8f2d1`
- Mobile (390×844 Single-Column Stationery Sheet): `e42c79aef6dd4c43b03f32f9e0804657`

---

## 1. Visual Theme & Aesthetic Philosophy

**Physical Exercise Book + Japanese Stationery Editorial Aesthetic（实体纸质练习册 + 日系文具美学）** — inspired by tactile Kokuyo Campus loose-leaf binders, Muji minimalist paper stationery, and classic elementary school ruled exercise sheets.

- **Strict Anti-SaaS Discipline:**
  - **Zero** tech-blue (`#2563EB`), purple-blue gradients, glassmorphism (`backdrop-blur`), neon glow, or diffuse drop shadows.
  - **Zero** bloated 24px nested cards-inside-cards or emoji icons used as primary visuals.
  - **100%** crisp `1px` ink-and-paper borders, fine horizontal notebook ruling lines, generous whitespace, and uniform `1.5px` stroke minimalist linear icons.
- **Tactile Print Metaphor:**
  - Navigation behaves like **loose-leaf binder index tabs** joining the sheet below.
  - Sections are divided by fine horizontal rules (`#E5DFD3`) rather than stacked floating widgets.
  - Grading and errors mirror a **teacher's vermilion red pen** (`#C84B31`) and **green verification stamp** (`#2E7D5B`), while active selections evoke a **pale yellow highlighter marker** (`#F7E396`).

---

## 2. Color Palette & Semantic Roles

### Daytime Paper Mode (Default Physical Paper)
- **Warm Ivory Exercise Paper (`#F6F2E9`):** Global canvas background overlaid with an ultra-subtle `1px` exercise-book dot/grid texture (`opacity: 0.04`).
- **Crisp Pure Paper (`#FFFFFF`):** Primary paper sheet surface for workbook panels, question cards, and modals.
- **Linen Paper Wash (`#EFEAE0`):** Subtle secondary surface for inactive controls, table headers, and index tracks.
- **Ink Hairline Border (`#DFD9CE`):** Crisp `1px` outer border defining sheet edges in place of blur shadows.
- **Notebook Horizontal Rule (`#E5DFD3`):** Fine `1px` horizontal dividers separating ruled unit rows and sections.
- **Deep Charcoal Ink (`#1E2220`):** Primary ink for serif headings, question stems, and main body text.
- **Warm Graphite Gray (`#6B6A65`):** Secondary ink for textbook PDF indices, page ranges, and metadata.

### Evening Ink-Paper Dark Mode (Low-Glare Night Reading)
- **Sumi-Charcoal Canvas (`#171B19`):** Low-glare warm dark slate-green paper canvas with faint `1px` dot texture.
- **Matte Night Paper (`#1F2522`):** Primary dark sheet surface framed by a crisp `1px` border (`#333C38`).
- **Recessed Night Linen (`#262E2A`):** Secondary surface for inactive tabs and muted containers.
- **Warm Parchment Ink (`#EDE9E0`):** High-comfort primary text ink in dark mode.
- **Muted Stone Gray (`#9C998F`):** Secondary metadata ink in dark mode.

### Stationery Functional Inks
- **Blackboard Pine Green (`#2A5C45`, Deep `#1E4433`, Dark `#4E9B77`, Wash `#EAF2ED` / Dark `#1C3328`):** Primary brand emphasis — active workbook tabs, selected subject frames, and primary keycap action buttons.
- **Seal Teal-Green (`#2E7D5B`, Wash `#E6F2EC` / Dark `#1A3629`):** Verification stamps, correct answers, and mastery indicators.
- **Teacher Vermilion Red (`#C84B31`, Deep `#9F3721`, Wash `#FCECE8` / Dark `#3D211B`):** Hand-graded score stamps, mistake badges, weak-knowledge attribution tags, and error-retry buttons.
- **Highlighter Pale Yellow (`#F7E396`, Soft Wash `#FBF3CE` / Dark `#3D351A`):** Selected grade tabs, active quiz options, and key-point highlight accents.

---

## 3. Typography Rules

- **Editorial Serif Headings (`Noto Serif SC`, `Songti SC`, `STSong`, serif):** Brand title (`Cyber智学`), workbook headers, subject names (`语文`, `数学`, `英语`), and modal titles — evoking printed textbook cover typography.
- **High-Legibility Sans Body (`Noto Sans SC`, `PingFang SC`, `Microsoft YaHei`, sans-serif):** Question stems (`17px–20px`, relaxed `1.75` line-height), answer options (`15px–16px`), and three-step kid-friendly explanations.
- **Monospace Tabular Numerals (`JetBrains Mono`, `tabular-nums`):** All timers (`02:18`), question counters (`15 / 20`), accuracy percentages (`92.4%`), PDF page ranges (`p.2-8`), and exam slip codes.
- **Teacher Red-Pen Score Treatment:** Scores displayed in top-right stamp frames using Vermilion Red (`#C84B31`), bold serif/tabular numerals, and classic red double-underline detailing.

---

## 4. Component Geometry & Tactile Stylings

- **Restrained Corner Radii:**
  - Paper Sheets & Modals: **`8px`** (`rounded-lg`) — crisp, book-like, zero inflation.
  - Buttons, Tags, Inputs & Checkboxes: **`6px`** (`rounded-md`) — neat stationery keycaps and index labels.
  - Loose-Leaf Binder Index Tabs: **`6px` top corners, `0px` bottom corners** (`rounded-t-md border-b-0`) flush with the horizontal rule below.
- **Tactile Stationery Keycaps & Option Tiles:**
  - `1.5px` solid border paired with a crisp **`2px 2px 0 0` hard offset shadow** (zero blur radius).
  - On press (`active:`), translates `2px` down-right and drops the offset shadow to `none` — delivering crisp mechanical button feedback.
  - Selected quiz options and active filters shift to **Highlighter Pale Yellow (`#FBF3CE` / `#F7E396`)** with a **Blackboard Pine Green (`#2A5C45`)** border.
- **Minimalist Linear Icons (`1.5px` stroke):**
  - Every icon uses Lucide linear iconography at uniform `strokeWidth={1.5}`.
  - User avatars replace emojis with square **Chinese Surname Hanko Stamps** (e.g., `林`, `陈`) in crisp red-pen or pine-green seal borders.

---

## 5. Layout Subtraction & Spacing Principles

- **Desktop / iPad Widescreen (`>= 768px`, Reference 1440×900):**
  - Solid paper sticky binder header (`68px` height) with flush bottom index tabs and `1px` hairline border.
  - Editorial workbook header strip separated solely by `1px` bottom rule (no nested greeting card).
  - Two-column `8:4` open-book spread (`24px` gutter) on the Generator view: single flat ruled textbook catalog sheet on left, sticky `组卷清单` memo slip on right.
- **Mobile Viewport (`< 768px`, Reference 390×844):**
  - Compact solid paper top bar (`56px`) with seal emblem, serif brand mark, and `1.5px` line utility icons.
  - Single-column vertical paper sheets with `16px` horizontal padding and flat ruled unit rows.
  - Fixed flat 4-tab bottom index bar (`62px` + safe area) with crisp `1px` top border and a `2px` Pine Green active top bar indicator.
- **A4 Print Readiness (`@media print`):**
  - Automatically hides navigation chrome, switches canvas to pure white paper without dot background, and preserves crisp `1px` ink borders for direct browser A4 worksheet printing.
