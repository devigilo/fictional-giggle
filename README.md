# Interactive Fiction Experiment 1

Light pages for interactive-fiction authors who want drafting to feel like play.
Story beats in the writing loop are **LLM-generated** (not static), with swappable providers.

## Pages

- `/` — author-as-player writing loop + LLM draft beat
- `/sheet.html` — IF Sheet: scenes as columns, variables as rows, Excel-style formulas
- `/bomb-thrust.html` — preserved Bomb Thrust sketch

## LLM providers

| Provider | Env secret | Notes |
| --- | --- | --- |
| **OpenAI** (default) | `OPENAI_API_KEY` | Default when configured |
| Anthropic | `ANTHROPIC_API_KEY` | Optional |
| Google Gemini | `GEMINI_API_KEY` | Optional |
| Mock (offline) | — | Always available; used automatically when a key is unset |

Bind secrets in [Apps → App Secrets](https://cursor.com/dashboard/apps/security/secrets). Local/dev runs without keys use Mock sample text.

## Open locally

```bash
npm install
npm run dev
```

- Writing loop: `http://127.0.0.1:3000/`
- IF Sheet: `http://127.0.0.1:3000/sheet.html`

## IF Sheet (quick)

- Edit scene names (column headers) and variable names (row labels)
- Enter values or formulas such as `=A2+1` or `=IF(A2>=2,"yes","no")`
- Standing-in-scene highlight follows the column you’re editing
