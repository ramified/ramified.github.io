# Mosaic Space: one board, not two

Status: discussion. Nothing here is approved for implementation yet.

## The user's remarks (2026-12-31)
1. "Show me the result" of the lesson Closed surfaces should end with this layout: main area split, Assets on the left, S · Modify on the right;
   Background Statistics in the side column, above Import / Export. Reason: the picture looks better in the middle than at the edge.
2. In S · Modify, the text "Changes to this background affect every diagram that references it. Diagram decorations are preserved." should go.
3. In S · Modify, the controls "background" (a badge), "lattice", "boundary" stand above the board and spoil the picture. Perhaps move them below it.
4. The board appears both in the Open panel (Mosaic Canvas, read-only) and in the Modify panel. That feels like a duplicate.
   See how other assets handle Open and Modify.
5. Lesson, gluing steps (4-9): light the whole panel with the board, including the Chain row. The steps change the chain length, and the dimmed row hides it.
6. Step 4: setting Chain length to 5 and clicking one side has the same effect as clicking five sides. The lesson must allow it.
7. Later gluing (the hole): perhaps recommend turning Multi-edges off.

## Findings
- Of nine kinds compared (open-modify-overview.png), only Mosaic Space shows its picture in both Open and Modify. Elsewhere the picture is in Open only.
- Checked in the product: Chain length 5, one click on the right (top side), Begin second, one click on the left (bottom side), Finish gives the annulus.
  A start in the middle of a side runs around the corner; the lesson must then point back to the right start.
- Checked: with Multi-edges off, the hole needs four clicks (two per pair, no Begin second / Finish) and gives genus 2, one cusp.
  Turning Multi-edges off also hides the Chain row.

## Options (waiting for the user's choice)
A. Board only in Open (Mosaic Canvas), edited there, Click action etc. below it. Modify: Name, Lattice, Boundary, Size. Recommended by the main session.
B. Board only in Modify; Open leads to the same panel in the main area. Recommended by Astra: smaller change (its estimate 60-110 lines against 150-250, tests extra).

## More remarks by the user (2026-12-31)
8. "Show me the result" should show a simpler surface: nobody can see at a glance that the present picture is a closed surface of genus 2.
9. "Show me how" 1/2, "Click a glued side.": the user does not know that the click reverses the arrows.

Proposal, not approved: the result is the torus (5 × 5, no hole). Step 1: the user sets Click action to Reverse arrows, then "Click a side to reverse
its arrows."; done text "S is a Klein bottle: χ = 0, not orientable." Step 2: "Click the same side again." -> "S is a torus again."
showResult must not preset Click action. The postscripts need genus 2 (Geodesics: a cusp; Universal cover: χ < 0), so they need their own example.
The Guide me lesson still ends with genus 2.
