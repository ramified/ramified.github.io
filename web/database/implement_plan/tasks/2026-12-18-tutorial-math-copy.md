# Tutorial copy: rigorous wording and real math typesetting

Requested by the user on 2026-12-18. The working tree already holds the uncommitted narrow-screen work
(`2026-12-18-narrow-screen-layout.md`). Build on it; do not revert any of it.

Out of scope: the order or position of the Hodge and Input cards. The user said not to change it.

Read first: `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`. Never touch `archive/`.

## 1. Wording (`js/math_workspace_tutorial_catalog.js`, hodge-ci)

| Where | New text |
|---|---|
| `resultTitle` | `A smooth intersection of two cubics in ℙ⁵ has h^{2,1} = 73. ✨` |
| Equations step `doneText` | `Smooth intersection of two quadrics: h^{2,1} = 2. Press Next.` |
| Degrees step `doneText` at 3, 3 | `Smooth intersection of two cubics: h^{2,1} = 73 ✨ Keep dragging, or press Done.` |
| `blurb` | `Intersect two cubic hypersurfaces in projective 5-space and watch the Hodge numbers change as you drag the degrees.` |

No other wording changes.

## 2. Math typesetting

- Copy stays plain text in the catalog. One shared helper, exported by the catalog script, writes text into a node
  and typesets the known math in it: `λ ⊗ μ`; `λ` and `μ`, with an optional ` = (3,1)`; a partition on its own such
  as `(3,1)`; `h^{2,1}`, with an optional ` = <number>`; `ℙ⁵`. Text such as `(GL)`, `3, 3` and `1/7` is left alone.
- Use `MathJax.tex2chtml`, following `inlineAssetMath` in `js/math_workspace.js`. Check that the glyph CSS for
  newly used characters really is added (MathJax CHTML adds it adaptively), so nothing renders blank.
- Each formula keeps its plain text in the DOM for screen readers, visually hidden (not `hidden`), and the
  typeset copy is `aria-hidden` without assistive MathML. The node's `textContent` must equal the plain text, so
  existing tests that match the copy keep working unchanged.
- Without MathJax, show the plain text. That includes `h^{2,1}`, exactly as written.
- Use the helper for every tutorial text surface: note title, instruction line (including the emphasised word), the
  hidden size-reserving lines (`detourSize`, `dockSize`), triggered hints, and titles and blurbs on
  `math_workspace_tutorials.html`.
- Do not typeset again on each refresh: only when the text changes.
- The catalog page has no MathJax yet. Load the same version from the same CDN as the workspace, deferred, and
  typeset once it is ready. The page must work if the CDN is unavailable.
- Formulas take the size and colour of the surrounding text, do not wrap inside, and do not change line height: a
  one-line instruction is as tall as before. The bar must not move or resize because of typesetting.

## 3. Cache

Bump the cache queries of the changed scripts and CSS in `math_workspace.html` and `math_workspace_tutorials.html`.

## Tests

- `js/math_workspace_tutorial_input_test.js`: the helper's splitting (each case above, and the text it leaves
  alone), `textContent` equal to the plain text, and the fallback without MathJax.
- `js/math_workspace_tutorial_hodge_ci_ui_test.js`: the result note shows the new text and contains typeset math
  with a non-zero size; the same for both `doneText`s.

```
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_tutorial_hodge_ci_ui_test.js
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_narrow_layout_ui_test.js
node js/math_workspace_tutorial_monkey_ui_test.js
node js/math_workspace_tutorial_monkey_ui_test.js --tutorial hodge-ci
```
The sandbox cannot run Edge: leave the browser tests to the main session and say so. Do not weaken assertions.

Do not commit. Keep the diff small. Write the report to
`implement_plan/tasks/2026-12-18-tutorial-math-copy.md.report.md`.
