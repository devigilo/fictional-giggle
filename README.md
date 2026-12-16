# Interactive Fiction Experiment 1

Light pages for interactive-fiction authors who want drafting to feel like play.

## Pages

- `index.html` — author-as-player writing loop + tiny draft beat
- `sheet.html` — IF Sheet: before / scene / after columns, variables as rows, Excel-style formulas
- `choice-first.html` — choice-first cards: two descriptive forks shown, eliciting scenario withheld for the author to invent

## Open locally

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

- Writing loop: `http://127.0.0.1:8080/`
- IF Sheet: `http://127.0.0.1:8080/sheet.html`
- Choice-first: `http://127.0.0.1:8080/choice-first.html`

## IF Sheet (quick)

- Fixed columns: **A Before** (world state), **B Scene** (prose + seam), **C After** (world state)
- Edit the scene name under column B; write scene text in `B1` (row `scene`)
- On variable rows, **B** is the before/after seam — answer **what changed?**
- Before/after cells highlight when their evaluated values differ
- **Value** rows: Before/After cells with values or formulas (`=A3+1`, `=IF(...)`)
- **Constrained** rows: author-defined options; Before/After are dropdowns (seam stays text); picks feed formulas
- **Freeform** rows: any text as author notes — never computed
