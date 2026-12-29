Implemented **part A only**. Created two files, with no existing files modified.

| File | Lines |
|---|---:|
| [js/meromorphic_functions.js](js/meromorphic_functions.js) | 488 |
| [js/meromorphic_functions_test.js](js/meromorphic_functions_test.js) | 323 |

### Exported API

- `parse(text)` → `{tree, names}` with reference kinds, names and source offsets.
- `analyze(tree, environment)` → `{points, moreLeft, zerosComplete, lines, symmetric}`.
- `character(q, n)` → `{q, n, conductor, order, even, real, primitive, primitiveLabel}`.
- `signature(coefficients)` → `{r1, r2}`, with coefficients in ascending degree.

### Full example

`analyze(parse("1/s").tree, {})` returns

```json
{
  "points": [{
    "key": "0",
    "x": 0,
    "position": {"tex": "0", "text": "0"},
    "kind": "pole",
    "order": {"tex": "-1", "text": "−1"},
    "residue": {"tex": "1", "text": "1"},
    "dependsOn": [],
    "condition": null,
    "expansion": {
      "tex": "\\frac{1}{s}+O(s)",
      "text": "1/s+O(s)"
    },
    "where": []
  }],
  "moreLeft": false,
  "zerosComplete": true,
  "lines": [],
  "symmetric": true
}
```

### Tests

`node js/meromorphic_functions_test.js` **passed** in 0.83 seconds wall time.

- All 17 A5 rows covered.
- 136 expansions and 1,638 independent numerical substitutions.
- All 2,658 primitive characters through modulus 120 verified.
- Slowest A5 analysis took 7.56 ms.
- Additional parser, signature, cancellation, reference and browser-global tests passed.

### Open points

- The implementation exceeds the approximate 300-line target.
- The elliptic-curve cubic pole is conditional on \(r\ne0\), consistent with A3. Rank-zero substitutions also passed.
- Identically zero functions produce an explicit error. The derivative search has a 64-term safeguard.

No builds, commits, branch changes, or B/C implementation.