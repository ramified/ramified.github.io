Implemented the standalone tutorial map prototype and its Playwright test.

**Files changed**

- [math_workspace_tutorials_map_prototype.html](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/math_workspace_tutorials_map_prototype.html)
- [math_workspace_tutorials_map_prototype_test.js](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/js/math_workspace_tutorials_map_prototype_test.js)

**Tests**

- `node js/math_workspace_tutorials_map_prototype_test.js` passed in Edge for all 27 tutorials at 1400×900 and 390×844, including live resizing, card links, and focus restoration.
- Connector clearance, the fallback for unplaced tutorials, and MathJax rerendering with a stub also passed.

**Open issues**

Live CDN loading was outside the browser test.