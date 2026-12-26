# The weight lattice Λ as an asset that a character brings along, and Point size

Status: APPROVED by the user on 2026-12-25 ("做，带点大小滑块 / Λ 变成 χ 自动带的 asset，可显示或隐藏，再加 Point size"). Start only after `2026-12-25-irreducible-first.md` is accepted.
Uncommitted work of earlier rounds is in the tree: keep it, never reset, stash or commit.
Pictures: `implement_plan/ui_review_screens/2026-12-25-irreducible-first/lattice_asset.png` (A, B, C: Λ shown, with small dots, hidden; D: the "Objects" row as it exists today).

## Behaviour
1. **χ → Λ → g.** A character refers to a weight lattice (`data.lattice`), the lattice refers to the Lie type. `data.lie` of a character goes away: the Lie type is stored once. Character is not committed yet, so there are no saved files to convert.
   - Creating χ makes Λ as a default asset (`ensureDefaultDependency`: `basisMode:'dynkin'`, `dynkinLatticeKind:'weight'`), named Λ. Like the lattice of a Voronoi diagram it is hidden in Assets, shared by characters of the same g and removed when unused. All of this exists.
   - Modify of χ still shows only "Lie type" and no lattice field. Choosing another Lie type switches χ to the Λ of that type. Changing g itself (A2 → B2, A2 → A3) still reaches χ, now through Λ.
   - A lattice that is not a weight lattice is reported as an issue of χ, never a crash.
   - Every supported Lie type and rank that works today keeps working, rank 1 included (χ of rank 1 is shown in the plane; so must its Λ be).
2. **The picture.** Opening χ puts χ and Λ into it. Λ draws the dots and ω₁, ω₂, …; χ draws only its numbers and marks. χ's own dots and its own basis arrows are removed from the code.
   - "Objects: χ, Λ" in Display options (exists) shows and hides each. With Λ hidden only a weight that carries a number can be clicked; with Λ shown every dot, as now.
   - Point bound acts on both, as one slider, and stays visible while χ or a lattice is visible. Λ starts with the same bound as χ (4).
   - High rank must not get slower: E8 with its adjoint character opens and redraws as fast as before this change (measure before and after). Reuse the character's pruned enumeration for root and weight lattices if the lattice's own is slower; do not keep two for the same job.
3. **Point size.** A slider "Point size" right after "Point bound", visible when a lattice is visible. It sets `style.pointSize` of the lattices in this picture and is stored with the picture, not with the asset. The starting size stays as it is today.
4. **Tutorial `verma`.** The steps stay. In steps 6 and 7 and the phone's Zoom step the new slider and the Objects row work like everything else in the menu.
   - Hiding Λ blocks nothing, because Point bound stays and the numbers stay; hiding χ leads to "Tick χ to bring it back." After Clear: "Click Collect to bring χ back." as now.
   - The ring around a dot (`weightRing`) must work whether Λ is shown or not.

5. **Two leftovers of the previous round.**
   - Zoomed out on a phone the names ω₁, ω₂ lie on top of the numbers (`.../2026-12-25-irreducible-first/tutorial_phone.png`, 8/10 and 10/10). One condition: a basis vector whose arrow is shorter on the screen than the diameter of a number's circle is left out, arrow and name.
   - The placeholder of the λ field has a special case for rank 2 (`n===2?'1, 2':…`). Use one rule for every rank: 1, 2, 3, … up to the rank, shortened as today for large ranks.

## Constraints
- Smallest solution: net product code at most +40 lines; removing χ's own dots, arrows and `lie` handling should pay for part of it. Report net lines per file.
- Do not add Φ or W to the Objects row and do not build anything about Weyl chambers or the dotted action (later round).
- Sources, build, versions as in `2026-12-25-irreducible-first.md` ("Constraints"); version string `20261225-lattice-1`. Do not touch `assets/`, `archive`, or the standalone pages.

## Acceptance
Extend existing tests, no new files: `math_workspace_character_ui_test` (Λ default, hidden, shared by two characters, removed when unused; Lie type change; g changed A2 → A3; Objects row; click with Λ hidden; Point size changes the picture and survives reload; rank 1; export and import of χ brings Λ and g), `math_workspace_objects_test` or `math_workspace_slicing_test` for the data, `math_workspace_tutorial_input_test`, `math_workspace_tutorial_verma_ui_test`.
Screenshots of the picture with Λ shown, small dots and Λ hidden, and of the menu, to `implement_plan/ui_review_screens/2026-12-25-weight-lattice-asset/`.
Run the command list of `2026-12-25-irreducible-first.md`, plus `node js/math_workspace_objects_ui_test.js`, `node js/math_workspace_io_ui_test.js`, `node js/math_workspace_narrow_layout_ui_test.js` and `node js/math_workspace_creation_test.js` (known to fail at line 18 before this change: it must not get worse).
At most four browsers at once.

## Review of the approved change

- The controls follow GeoGebra’s object visibility and point size controls. The guide keeps the existing Driver.js-style spotlight and one action per step.
- Outside the guide, χ and Λ can be hidden separately. With Λ hidden, a numbered weight still accepts a click. An empty weight and an empty term ring do nothing. Point bound still changes both layers. The same gestures work during the guide.
- A screenshot-only playtest completed all ten desktop steps. The tester tried Next early, picked a different corner, corrected it, then tried the marked weight before ticking the corresponding term. The guide explained each recovery. The tester used the Objects row and changed Point bound and Range.
- **A – fixed.** Hiding χ now points to its checkbox, while Clear points to Collect. The ring still locates the weight with Λ hidden. At phone zoom, the arrow cutoff includes the circle outline so ω labels clear the numbers.
- **B – decisions.** None pending.
- **C – observations.** The playtester found the square highlight and the final hexagon less obvious than the copy suggests. Kept the approved sequence and wording. Reproduced the reported slider drag issue outside the guide with the test mouse button released during motion. Holding the button throughout the drag worked in both places. On touch, Edge ignored a 12 px drag both inside and outside the guide. The test now moves at least 25 px between sizes 2 and 4.
- Reviewed the six specified viewport sizes, the short-window list and 4× crops. Browser tests used locally installed Source Sans 3, STIX Two Text and MathJax for the external dependencies. Without them the download warning and fallback fonts changed wrapping and scrolling.
- For the E8 adjoint character, the median opening time in five fresh Edge processes fell from 385 to 151 ms. Median synchronous zoom redraw at bound 1.5 fell from 1.5 to 1.1 ms across 45 changes. Rebuilding at bound 4 from 1.5 fell from about 301 to 38 ms.

### Removal pass

- The picture keeps Projection, 2D slice, “Click a weight”, V(λ), M(λ), Replace, +, −, Display options and Reset view. Removed the duplicate dots, arrows and names from χ.
- Display options keeps Zoom, Range, Point bound, axes, Frame, Basis vectors, Frame labels, Object labels, Objects, Clear and Collect. The Objects row contains χ and Λ when χ opens. Point size follows Point bound and disappears without a visible lattice. Object labels disappears when nothing can use it.
- Modify keeps Name, Lie type, +, Edit, Terms, the term checkboxes and coefficients, λ, + V(λ) and + M(λ). No extra lattice picker or explanatory text.
- The guide keeps ×, Back and Next or Done. Its one-line prompts cover creating and opening χ, Single view, selecting a weight, isolating the first term, increasing Point bound and Range, phone zoom, then subtracting two terms, adding two and subtracting one. Only hiding χ triggers “Tick χ to bring it back.” Clear retains the Collect cue. The result card keeps ×, Show me how, the hexagon summary, the untick prompt and the weight and sign formulas.

### Screenshots

[Λ shown](../ui_review_screens/2026-12-25-weight-lattice-asset/A2-V12.png) · [Small dots](../ui_review_screens/2026-12-25-weight-lattice-asset/small-dots.png) · [Λ hidden](../ui_review_screens/2026-12-25-weight-lattice-asset/hidden.png) · [Display options](../ui_review_screens/2026-12-25-weight-lattice-asset/menu.png)

| View | Before | After |
| --- | --- | --- |
| First weight 1440x1000 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-4-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-4-after.png) |
| Point bound 1440x1000 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-6-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-6-after.png) |
| Range 1440x1000 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-7-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-7-after.png) |
| Subtract 1440x1000 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-8-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-8-after.png) |
| Finish 1440x1000 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-10-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-10-after.png) |
| Result 1440x1000 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-result.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-result.png) |
| First weight 1280x720 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-4-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1280x720-step-4-after.png) |
| Point bound 1280x720 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-6-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1280x720-step-6-after.png) |
| Range 1280x720 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-7-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1280x720-step-7-after.png) |
| Subtract 1280x720 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-8-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1280x720-step-8-after.png) |
| Finish 1280x720 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-10-after.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1280x720-step-10-after.png) |
| Result 1280x720 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-result.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1280x720-result.png) |
| Scrolled terms 1140x480 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/1140x480-step-10-list.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/1140x480-step-10-list.png) |
| Final step 390x740 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/390x740-step-10-scrolled.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/390x740-step-10-scrolled.png) |
| Result 390x740 | [Before](../ui_review_screens/2026-12-25-irreducible-first/after/390x740-result.png) | [After](../ui_review_screens/2026-12-25-weight-lattice-asset/390x740-result.png) |

[Menu before completion](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-6-before.png) · [After completion](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-6-after.png) · [Λ hidden](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-6-hidden.png) · [χ hidden](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-6-tick.png) · [After Clear](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-step-6-clear.png) · [Basis at 4×](../ui_review_screens/2026-12-25-weight-lattice-asset/1440x1000-basis-4x.png)

## Acceptance (main session)

- The "2D slice" box counts and changes only objects that have a slice (`__layerObjects`). It was mixed as soon as
  χ and Λ were both in the picture. For a lattice alone it is disabled.
- The random walkthrough follows the "Scroll up" hint after a random click on the page's scrollbar (seed 623).
