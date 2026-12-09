# Study notes

Each Markdown file under this folder is one study topic in the app's Study page.
To add a topic, create a file. Nothing else needs to change.

## Conventions

- **Folder = area, file = topic**: `study/<area>/<topic>.md`, e.g. `ml/clustering.md`.
  Areas show up as sidebar groups; a new folder is a new group.
- **Title**: the file name (`time-series-forecasting.md` → "Time Series Forecasting"),
  unless front matter sets one.
- **Optional front matter** (simple `key: value` lines, only `title` and `summary` are used;
  the summary is shown as a tooltip in the sidebar):

  ```markdown
  ---
  title: A/B Testing & Experimentation
  summary: Design, power, CUPED, pitfalls.
  ---
  ```

- **Markdown**: GitHub-flavoured (tables, task lists), code blocks with a language tag
  (` ```python `, `sql`, `bash` are highlighted), math with KaTeX: `$inline$`, and display
  math with `$$` on its own line before and after the formula (a one-line `$$x$$` renders inline).
  Inside table cells write `\lvert x \rvert` instead of `|x|`. Avoid bare dollar signs in prose.
- **Links between notes**: relative links like `[heaps](../data-structures-algorithms/heaps.md)`
  open in the app.
- Start with a `# Title` heading; `##` / `###` headings make up the table of contents.
- Style: dense cheat sheet for quick review: key ideas, formulas, trade-offs, when to use,
  pitfalls, typical interview questions. Roughly 100-250 lines per note.
- This README is not shown in the app.
