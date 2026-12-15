# Interactive Fiction Experiment 1

Light pages for interactive-fiction authors who want drafting to feel like play.

## Pages

- `index.html` — author-as-player writing loop + tiny draft beat
- `sheet.html` — IF Sheet: scenes as columns, variables as rows, Excel-style formulas

## Open locally

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

- Writing loop: `http://127.0.0.1:8080/`
- IF Sheet: `http://127.0.0.1:8080/sheet.html`

## IF Sheet (quick)

- Edit scene names (column headers) and variable names (row labels)
- Enter values or formulas such as `=A2+1` or `=IF(A2>=2,"yes","no")`
- Standing-in-scene highlight follows the column you’re editing
