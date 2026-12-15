# Interactive Fiction Experiment 1

Light pages for interactive-fiction authors who want drafting to feel like play.

## Pages

- `index.html` — author-as-player writing loop + tiny draft beat
- `sheet.html` — IF Sheet: before / scene / after columns, variables as rows, Excel-style formulas

## Open locally

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

- Writing loop: `http://127.0.0.1:8080/`
- IF Sheet: `http://127.0.0.1:8080/sheet.html`

## IF Sheet (quick)

- Fixed columns: **A Before** (world state), **B Scene** (prose), **C After** (world state)
- Edit the scene name under column B; write scene text in `B1` (row `scene`)
- Variable rows use Before/After cells — values or formulas such as `=A3+1` or `=IF(C3>=2,"yes","no")`
