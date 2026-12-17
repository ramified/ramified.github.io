'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const settledRestore = () => new Promise(resolve => setImmediate(resolve));

class Element extends EventTarget {
  constructor(text = '') {
    super();
    this.textContent = text;
    this.children = [];
    this.dataset = {};
    this.attributes = new Map();
    this.style = { setProperty() {} };
    this.classList = { contains: () => false, add() {}, remove() {}, toggle() {} };
  }
  append(...children) {
    for (const child of children) {
      child.remove?.();
      if (child instanceof Element) child.parentElement = this;
      this.children.push(child);
    }
  }
  remove() {
    if (!this.parentElement) return;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }
  contains(child) {
    for (let node = child; node; node = node.parentElement) if (node === this) return true;
    return false;
  }
  get firstElementChild() { return this.children[0]; }
  get lastElementChild() { return this.children.at(-1); }
  get offsetHeight() { return this.getBoundingClientRect().height; }
  replaceChildren(...children) {
    this.children = [];
    this.append(...children);
  }
  checkVisibility() { return !!this.parentElement; }
  getBoundingClientRect() { return { left: 40, top: 40, right: 140, bottom: 80, width: 100, height: 40 }; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  hasAttribute(name) { return this.attributes.has(name); }
  toggleAttribute() {}
  focus() {}
}

function fixture() {
  const document = Object.assign(new EventTarget(), {
    body: new Element(),
    createElementNS: () => new Element(),
    getElementById(id) { return this.body.children.find(node => node.id === id); },
    querySelector: () => null,
    readyState: 'complete'
  });
  const window = new EventTarget();
  const opener = new Element('New object');
  const choice = new Element('Young');
  const outside = new Element('Outside');
  document.body.append(opener, choice, outside);
  let cue = opener, opens = 0, done = false, begins = 0, restoreCount = 0, finishRestore;
  opener.addEventListener('click', () => { opens++; cue = choice; });
  choice.addEventListener('click', () => { done = true; });
  const step = {
    done: () => done,
    target: () => ({ element: cue, text: cue.textContent }),
    perform() {
      cue = choice;
      input('click', choice, { isTrusted: false, pointerId: -1 });
    }
  };
  const steps = [step, step];
  let frameId = 0, time = 0;
  const frames = new Map();
  const errors = [];
  function frame() {
    time += 100;
    for (const [id, draw] of [...frames]) {
      if (frames.delete(id)) draw(time);
    }
  }
  function input(type, target, overrides) {
    const ancestors = [];
    for (let node = target; node; node = node.parentElement) ancestors.push(node);
    const { isTrusted = true, ...fields } = overrides || {};
    const event = () => Object.defineProperty(Object.assign(new Event(type, { cancelable: true }), {
      composedPath: () => ancestors, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, ...fields
    }), 'isTrusted', { value: isTrusted });
    window.dispatchEvent(event());
    if (document.dispatchEvent(event())) return target.dispatchEvent(event());
    return false;
  }
  function click(target) {
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) input(type, target);
  }
  Object.assign(window, {
    MathWorkspaceTutorialCatalog: {
      copy: { back: '‹ Back', next: 'Next', finish: 'Done', tip: 'Tip', closeTutorial: 'Close tutorial', blocked: 'Blocked', done: action => `Press ${action}.` },
      tutorials: [{ id: 'test', resources: [], steps, refresh() {} }],
      element: (tag, text) => new Element(text)
    },
    MathWorkspaceTutorialAPI: {
      beginSession() { begins++; cue = opener; done = false; },
      captureWorkspace() { return { cue, done }; },
      async restoreWorkspace(saved) {
        restoreCount++;
        if (finishRestore) await new Promise(resolve => finishRestore = resolve);
        ({ cue, done } = saved);
      },
      closePicker() {}, revision: () => 0, snapshot: () => ({ revision: 0, assets: [] }), panels: () => []
    },
    MathWorkspaceLoader: { ensure() {} },
    MathWorkspaceObjectPanels: {},
    MathWorkspacePanelRegistry: {}
  });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorials.js'), 'utf8'), {
    window, document, URL, location: { href: 'http://localhost/' }, innerWidth: 800, innerHeight: 600,
    console: { error: (...args) => errors.push(args) },
    getComputedStyle: () => ({ overflowX: 'visible', overflowY: 'visible' }),
    matchMedia: () => ({ matches: true }), setTimeout, clearTimeout,
    requestAnimationFrame(draw) { frames.set(++frameId, draw); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });
  const byId = id => document.getElementById(id);
  const guide = () => byId('workspace-tutorial-guide');
  return {
    opener, choice, outside, input, click, frame, guide, opens: () => opens, begins: () => begins,
    step, steps, errors,
    restoreCount: () => restoreCount,
    holdRestore() { finishRestore = true; return () => { finishRestore(); finishRestore = null; }; },
    add(element) { document.body.append(element); },
    markStale() { done = false; },
    setCue: target => { cue = target; },
    ring: () => byId('workspace-tutorial-ring'),
    holes: () => document.body.children.find(node => node.attributes.get('class') === 'workspace-tutorial-dim')
      ?.children[0].children.slice(1) || [],
    skip: () => window.MathWorkspaceTutorials.skip(),
    action: label => {
      const [header, , actions] = guide().children;
      return [...header.children, ...actions.children].find(control => control.textContent === label);
    },
    note: () => byId('workspace-tutorial-note'),
    start: () => window.MathWorkspaceTutorials.start('test', 'guide')
  };
}

async function run() {
  const view = fixture();
  await view.start();
  const { opener, choice, outside } = view;
  assert.equal(view.input('click', outside), false);
  view.input('pointerdown', opener);
  view.setCue(choice);
  assert.equal(view.input('mousedown', opener), true, 'the guard uses the displayed cue through the press');
  view.input('pointerup', opener);
  view.frame();
  assert.equal(view.guide().children[1].textContent, 'New object', 'pointerup leaves placement frozen through activation');
  view.input('mouseup', opener);
  assert.equal(view.input('click', opener), true);
  assert.equal(view.opens(), 1);
  view.frame();
  assert.equal(view.guide().children[1].textContent, 'Young');

  view.input('pointerdown', choice);
  view.setCue(opener);
  view.input('mouseup', choice);
  view.frame();
  view.frame();
  assert.equal(view.guide().children[1].textContent, 'New object', 'mouseup alone releases a press with no click');

  view.skip();
  assert.equal(view.guide().dataset.step, '2', 'Skip can activate a newly revealed control');
  view.click(view.action('×'));
  assert.equal(view.guide(), undefined);
  assert.equal(view.ring(), undefined);
  view.frame();
  assert.equal(view.guide(), undefined);

  assert.equal(view.begins(), 1, 'Close leaves the session in place');
  await view.start();
  assert.equal(view.begins(), 2);
  view.click(opener);
  assert.equal(view.opens(), 2, 'the reopened guide accepts its first press');
  view.frame();
  view.click(choice);
  view.frame();
  view.click(view.action('Next'));
  assert.equal(view.guide().children[0].children[0].textContent, '2/2');
  view.click(view.action('Done'));
  view.frame();
  assert.equal(view.guide(), undefined);
  assert.equal(view.ring(), undefined);
  assert.equal(view.note(), undefined);
  assert.equal(view.begins(), 2, 'Done leaves the session in place');
  assert.deepEqual(view.errors, []);
  console.log('PASS tutorial press, release fallback, Skip, Close, relaunch and quiet Done');
}

async function completedStep() {
  const view = fixture();
  const output = new Element('Result');
  const diagrams = new Element('Diagrams');
  const cell = new Element('Cell');
  const compute = new Element('Compute');
  output.getBoundingClientRect = () => ({ left: 0, right: 800, top: 0, bottom: 400 });
  let diagramsTop = 500;
  diagrams.getBoundingClientRect = () => ({ left: 0, right: 800, top: diagramsTop, bottom: 600 });
  diagrams.append(cell);
  view.add(output);
  view.add(diagrams);
  view.add(compute);
  view.step.workArea = () => [diagrams, compute];
  view.step.avoid = () => [output, diagrams];
  cell.addEventListener('click', view.markStale);

  await view.start();
  const bar = view.guide();
  const top = () => parseFloat(bar.style.top);
  const entryTop = top();
  assert(entryTop >= 400 && entryTop + 40 <= 500, 'the bar uses the gap from step entry');
  assert(view.input('click', compute), 'trusted input reaches the work area on entry');
  assert(view.input('click', compute, { isTrusted: false }), 'synthetic input reaches the same work area on entry');
  view.click(view.opener);
  view.frame();
  view.click(view.choice);
  assert(view.input('click', cell, { isTrusted: false }), 'synthetic input still reaches the work area after completion');
  view.frame();
  assert.equal(view.guide().children[1].textContent, 'Young');

  view.click(view.choice);
  view.frame();
  assert.equal(top(), entryTop, 'completion leaves the bar in place');
  assert.equal(bar.dataset.side, '');
  assert.equal(parseFloat(view.ring().style.top), diagramsTop - 3, 'the completed spotlight is on the work area');
  assert(view.input('click', compute), 'the completed step allows an additional target');

  diagramsTop = 480;
  view.choice.getBoundingClientRect = () => ({ left: 40, top: 50, right: 140, bottom: 90 });
  view.frame();
  assert(top() >= 400 && top() + 40 <= diagramsTop, 'the bar still clears the work area and result after scrolling');
  assert.equal(view.input('click', view.outside), false);
  assert.equal(view.input('click', view.outside, { isTrusted: false }), false);
  view.click(cell);
  view.frame();
  assert.equal(bar.children[1].textContent, 'Young', 'an edit restores the unfinished cue');
  console.log('PASS completed tutorial step placement, result priority and repeat edits');
}

async function backToCompletedStep() {
  const view = fixture();
  view.step.backTo = 'done';
  view.step.workArea = () => [view.choice];
  view.outside.getBoundingClientRect = () => ({ left: 640, top: 400, right: 740, bottom: 440 });
  view.steps[1] = { done: () => false, target: () => ({ element: view.outside, text: 'Compute' }) };
  await view.start();
  view.click(view.opener);
  view.frame();
  const bar = view.guide(), ring = view.ring();
  const position = () => [bar.style.left, bar.style.top, bar.dataset.side, ring.style.left, ring.style.top];
  const before = position();
  view.click(view.choice);
  view.frame();
  assert.deepEqual(position(), before, 'a kept target and its bar stay in place after completion');
  view.click(view.action('Next'));
  assert.notDeepEqual(position(), before, 'Next places the bar beside the entered step');
  view.markStale();
  const finish = view.holdRestore();
  view.click(view.action('‹ Back'));
  view.click(view.action('‹ Back'));
  assert.equal(view.restoreCount(), 1, 'a second press cannot start a second restore');
  assert.equal(bar.dataset.step, '2', 'navigation waits for the restore');
  assert.equal(view.input('click', view.choice), false, 'workspace input is blocked during restore');
  finish();
  await settledRestore();
  assert.deepEqual(position(), before, 'Back places the bar and ring beside the completed target');
  assert.equal(view.action('Next').ariaDisabled, null);
  console.log('PASS tutorial spotlight and placement when returning to a completed step');
}

async function backToActionStep() {
  const view = fixture();
  await view.start();
  for (let attempt = 0; attempt < 2; attempt++) {
    view.skip();
    assert.equal(view.guide().dataset.step, '2');
    view.click(view.action('‹ Back'));
    await settledRestore();
    assert.equal(view.guide().dataset.step, '1');
    assert.equal(view.action('Next').ariaDisabled, 'true', 'the action can be performed again');
    assert.equal(view.guide().children[1].textContent, 'New object');
  }
  assert.equal(view.restoreCount(), 2);
}

async function deadEnd() {
  const view = fixture();
  await view.start();
  view.setCue(new Element('Unavailable'));
  view.frame();
  view.frame();
  assert.deepEqual(view.errors, [['tutorial dead end', view.step]]);
  view.setCue(view.opener);
  view.frame();
  assert(view.input('click', view.opener), 'a recovered cue remains clickable');
  console.log('PASS missing tutorial cue is reported once');
}

async function backCue() {
  const view = fixture();
  let recover = false;
  view.steps[1] = {
    done: () => false,
    waitingHint: () => recover ? 'Make the diagrams smaller.' : 'Compute first.',
    target: (state, back) => ({ element: recover ? back : view.outside, text: recover ? 'Go back.' : 'Compute.' })
  };
  await view.start();
  view.click(view.opener);
  view.frame();
  view.click(view.choice);
  view.frame();
  view.click(view.action('Next'));
  const bar = view.guide(), back = view.action('‹ Back');
  bar.getBoundingClientRect = () => {
    const left = parseFloat(bar.style.left), top = parseFloat(bar.style.top);
    return { left, top, right: left + 100, bottom: top + 40, width: 100, height: 40 };
  };
  back.getBoundingClientRect = () => ({ left: 80, top: 100, right: 140, bottom: 140 });
  const position = [bar.style.left, bar.style.top];
  recover = true;
  view.frame();
  assert.equal(bar.children[1].textContent, 'Go back.');
  assert.deepEqual([bar.style.left, bar.style.top], position, 'the bar stays in place when its Back button is cued');
  assert.equal(view.ring().style.left, '77px');
  assert.equal(view.ring().style.top, '97px');
  view.click(view.action('Done'));
  assert.equal(bar.children[2].children[2].textContent, 'Make the diagrams smaller.');
  view.click(back);
  await settledRestore();
  assert.equal(bar.dataset.step, '1');
  assert.deepEqual(view.errors, []);
  console.log('PASS a cued Back button, dynamic waiting hint and recovery navigation');
}

async function optionalTip() {
  const view = fixture();
  const pane = new Element('Left pane'), sidebar = new Element('Sidebar');
  view.add(pane);
  view.add(sidebar);
  let dropped = false;
  view.steps.splice(1, 0, {
    tip: true, done: () => dropped, doneText: 'Nice — both at once!',
    target: () => ({ element: view.opener, text: 'Drag the tab left.', dropPane: pane })
  });
  await view.start();
  view.skip();
  assert.equal(view.guide().dataset.step, 'tip');
  assert.equal(view.guide().children[0].children[0].textContent, 'Tip');
  assert.equal(view.action('Next').ariaDisabled, null);
  assert.equal(view.input('workspace-tab-drop', view.opener, { detail: sidebar }), false);
  assert.equal(view.input('workspace-tab-drop', view.outside, { detail: pane }), false);
  assert.equal(view.input('workspace-tab-drop', view.opener, { detail: pane }), true);
  dropped = true;
  view.frame();
  assert.equal(view.guide().children[1].textContent, 'Nice — both at once!');
  view.click(view.action('Next'));
  assert.equal(view.guide().children[0].children[0].textContent, '2/2');
  dropped = false;
  view.click(view.action('‹ Back'));
  await settledRestore();
  assert.equal(view.guide().dataset.step, 'tip');
  view.click(view.action('Next'));
  assert.equal(view.guide().dataset.step, '2', 'the user can skip the optional drag by clicking Next');
  view.click(view.action('‹ Back'));
  await settledRestore();
  view.skip();
  assert.equal(view.guide().dataset.step, '2', 'the debug shortcut also advances past an optional tip');
  assert.deepEqual(view.errors, []);
  console.log('PASS optional tip numbering, allowed drop destination, completion copy and ungated Next');
}

async function finalTip() {
  const view = fixture();
  let dropped = false;
  view.steps.push({
    tip: true, done: () => dropped, doneText: 'Nice — both at once!',
    target: () => ({ element: view.opener, text: 'Drag the tab left.' })
  });
  for (const useTip of [true, false]) {
    await view.start();
    view.skip();
    assert.equal(view.guide().children[0].children[0].textContent, '2/2');
    assert(view.action('Next'), 'the last numbered step still uses Next');
    view.skip();
    assert.equal(view.guide().dataset.step, 'tip');
    assert.equal(view.guide().children[0].children[0].textContent, 'Tip');
    assert.equal(view.action('Done').ariaDisabled, null, 'the final tip is ungated before the drag');
    assert.equal(view.guide().children[1].textContent, 'Drag the tab left.');
    if (useTip) {
      dropped = true;
      view.frame();
      assert.equal(view.guide().children[1].textContent, 'Nice — both at once!');
      assert.equal(view.action('Done').ariaDisabled, null);
    }
    view.click(view.action('Done'));
    view.frame();
    assert.equal(view.guide(), undefined);
    assert.equal(view.ring(), undefined);
    assert.equal(view.note(), undefined);
    dropped = false;
  }
  assert.deepEqual(view.errors, []);
  console.log('PASS final tip shows ungated Done and ends quietly with or without the drag');
}

async function equivalentMenu() {
  const view = fixture();
  const background = new Element('Assets');
  const menu = new Element('Assets menu'), open = new Element('Open'), modify = new Element('Modify');
  menu.append(open, modify);
  view.add(background);
  view.add(menu);
  view.opener.dataset.assetKey = 'young:Y1';
  let menuOpen = false;
  view.step.target = () => menuOpen
    ? { element: open, text: 'Choose Open.', allow: [open, view.opener], menu }
    : { element: view.opener, text: 'Open the diagram', highlights: [background], context: path => path.includes(background) };
  await view.start();
  assert.equal(view.holes().length, 2, 'the dim mask has both holes');
  assert(view.input('keydown', view.opener, { key: 'Enter' }), 'Enter reaches the focused tile');
  assert.equal(view.input('keydown', view.opener, { key: 'Delete' }), false);
  assert.equal(view.input('click', background), false);
  assert(view.input('contextmenu', background, { button: 2 }), 'blank Assets accepts the context path only');
  assert.equal(view.input('contextmenu', view.outside, { button: 2 }), false);
  menuOpen = true;
  view.frame();
  assert(menu.hasAttribute('data-tutorial-menu'));
  assert.equal(view.holes().length, 1, 'the cue follows the opened menu');
  assert.equal(view.guide().children[1].textContent, 'Choose Open.');
  assert.equal(view.guide().children[2].children[2].textContent, '');
  assert(view.input('click', open), 'the permitted menu action accepts input');
  assert.equal(view.input('click', modify), false, 'the raised menu does not allow unrelated actions');
  assert.equal(view.guide().children[2].children[2].textContent, 'Blocked');
  menuOpen = false;
  view.frame();
  assert.equal(view.holes().length, 2, 'closing the menu returns to the original targets');
  view.click(view.action('×'));
  assert.equal(menu.hasAttribute('data-tutorial-menu'), false);
  assert.deepEqual(view.errors, []);
  console.log('PASS equivalent menu and keyboard paths keep unrelated input blocked');
}

async function pickerScrollGuard() {
  const view = fixture();
  const picker = new Element('Picker'), option = new Element('An unrelated option');
  picker.append(option);
  view.add(picker);
  view.step.target = () => ({ element: picker, allow: [], scrollArea: picker, text: 'Scroll the list.' });
  await view.start();
  assert(view.input('wheel', option), 'wheel input can scroll the picker');
  assert(!view.input('wheel', option, { ctrlKey: true }), 'wheel zoom stays blocked');
  assert(view.input('mousedown', picker), 'the scrollbar accepts a mouse press');
  assert(view.input('pointerdown', option, { pointerType: 'touch' }), 'a swipe can begin over another row');
  assert(!view.input('click', option), 'scroll permission cannot activate another row');
  assert.deepEqual(view.errors, []);
  console.log('PASS the picker scrolls while unrelated rows stay blocked');
}

function lrProgress() {
  const panes = new Element();
  const leftPane = new Element(), assetsTab = new Element();
  const lambdaTab = new Element(), muTab = new Element();
  const elements = new Map([
    ['#workspace-canvas-panes', panes], ['#workspace-canvas-pane-primary', leftPane],
    ['[data-canvas-tab="assets"]', assetsTab], ['[data-canvas-tab="lambda"]', lambdaTab],
    ['[data-canvas-tab="mu"]', muTab]
  ]);
  const picker = new Element(), list = new Element(), row = new Element();
  const choice = new Element();
  picker.querySelector = () => list;
  choice.closest = () => row;
  list.getBoundingClientRect = () => ({ top: 120, bottom: 400 });
  let rowTop = 90, touch = false;
  row.getBoundingClientRect = () => ({ top: rowTop, bottom: rowTop + 40 });
  elements.set('#workspace-card-picker:not([hidden])', picker);
  elements.set('#workspace-card-options > label input[data-panel-type="lr"]', choice);
  const window = {};
  const document = { querySelector: selector => elements.get(selector) || null };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, document, innerHeight: 600, CSS: { escape: value => value }, matchMedia: () => ({ matches: touch }) });
  const { copy, tutorials: [tutorial] } = window.MathWorkspaceTutorialCatalog;
  const [reshape, walkCompute] = tutorial.walkthroughSteps;
  const [, drawLambda, , drawMu, select, addLR, guideCompute, tip] = tutorial.steps;
  assert.equal(tutorial.steps.length, 8);
  assert.equal(tutorial.steps.filter(step => step.tip).length, 1);
  assert.equal(tip.tip, true);
  assert.equal(guideCompute.doneText, 'These are the LR coefficients — how often each shape appears. Press Next.');
  const lambdaTooBig = "That's too big — keep λ to 14 boxes or fewer.";
  assert.equal(addLR.target().element, list, 'an option clipped on entry cues its scroll container');
  assert.match(addLR.target().text, /^Scroll the list/);
  touch = true;
  assert.match(addLR.target().text, /^Swipe the list/);
  rowTop = 140;
  assert.equal(addLR.target().element, row, 'a visible option takes over the cue');
  rowTop = 410;
  assert.equal(addLR.target().element, list, 'a fully hidden option returns to the list cue');
  elements.delete('#workspace-card-picker:not([hidden])');
  touch = false;
  const keys = { lambda: 'lambda', mu: 'mu' };
  const assets = new Map(Object.values(keys).map(key => [key, { type: 'partition', data: { rows: [] } }]));
  const drawPanels = Object.values(keys).map(key => {
    const node = new Element(), canvas = new Element();
    panes.append(node);
    node.append(canvas);
    node.closest = canvas.closest = () => null;
    return {
      id: key, node, renderArea: node, definition: { id: 'young-view' }, computation: { refs: { lambda: key } },
      propertyRenderer: { editor: { shadow: { getElementById: () => canvas } } }
    };
  });
  const compute = new Element(), stable = new Element(), back = new Element(), lrNode = new Element();
  panes.append(lrNode);
  lrNode.closest = compute.closest = () => null;
  lrNode.append(compute);
  let formula = null;
  const output = { querySelector: selector => selector === '.decomp-formula' ? formula : null };
  const computation = { refs: keys, status: 'stale', settings: { fixedRank: false } };
  const lr = {
    node: lrNode, definition: { id: 'lr' }, computation, lrModeButtons: [[stable, false]],
    propertyRenderer: { editor: { inspectorShadow: { getElementById: id => id === 'schur-out' ? output : compute } } }
  };
  const revisions = new Map(Object.values(keys).map(key => [key, 0]));
  const state = { keys, assets, panels: [...drawPanels, lr],
    api: { selected: () => [], youngRowsRevision: key => revisions.get(key) } };
  function draw(lambda, mu) {
    for (const [key, rows] of [[keys.lambda, lambda], [keys.mu, mu]]) {
      if (assets.get(key).data.rows.join() !== rows.join()) revisions.set(key, revisions.get(key) + 1);
      assets.get(key).data.rows = rows;
    }
  }

  draw([3, 1], [2]);
  assert.equal(tutorial.prepareWalkthrough({ ...state, panels: [lr] }), copy.missingPanels);
  assert.equal(tutorial.prepareWalkthrough({ ...state, panels: drawPanels }), copy.missingPanels);
  assert.equal(tutorial.prepareWalkthrough(state), undefined, 'the walkthrough uses the existing display and LR panel');
  draw([3, 1], [2]);
  assert.equal(reshape.done(state), false, 'a no-op does not count as an edit');
  draw([4, 1], [2]);
  draw([3, 1], [2]);
  assert.equal(reshape.done(state), true, 'a real edit counts even after returning to the starting rows');
  draw([5, 5, 5], []);
  assert.equal(drawLambda.done(state), false, 'λ must leave room for a μ box');
  assert.equal(drawLambda.target(state).text, lambdaTooBig);
  assert.equal(drawLambda.waitingHint(state), lambdaTooBig);
  assert.equal(drawMu.target(state, back).element, back, 'at 15 λ boxes, μ needs room before it can be drawn');
  assert.equal(reshape.done(state), false, 'both operands must be non-empty');
  draw([5, 5, 5, 1], [1]);
  assert.equal(drawLambda.done(state), false);
  assert.equal(drawLambda.waitingHint(state), lambdaTooBig);
  draw([5, 5, 4], []);
  assert.equal(drawLambda.done(state), true, 'λ can use up to 14 boxes before μ exists');
  draw([5, 5, 4], [2]);
  assert.equal(drawMu.done(state), false);
  assert.equal(reshape.done(state), false);
  assert.equal(reshape.target(state).text, reshape.waitingHint(state));
  assert.equal(walkCompute.target(state).element, panes, 'oversize input cues recovery before Compute');
  assert.equal(guideCompute.target(state, back).element, back);
  draw([5, 5, 4], [1]);
  assert.equal(drawMu.done(state), true, 'the combined limit is inclusive');
  assert.equal(reshape.done(state), true);
  assert.equal(walkCompute.target(state).element, compute);

  computation.status = 'current';
  assert.equal(walkCompute.done(state), false, 'current status alone does not count as a result');
  assert.equal(walkCompute.target(state).element, panes);
  assert.equal(guideCompute.target(state, back).element, back);
  formula = new Element();
  assert.equal(guideCompute.done(state), true);
  assert.equal(select.target(state).element, assetsTab, 'selection can still recover when Assets is hidden');
  muTab.dataset.shownIn = 'secondary';
  assert.equal(tip.done(state), false);
  const splitCue = tip.target(state);
  assert.equal(splitCue.text, 'Drag the λ tab onto the left pane to see both shapes beside the result.');
  assert.equal(splitCue.element, lambdaTab);
  assert.equal(splitCue.dropPane, leftPane);
  assert(splitCue.avoid.includes(output), 'the tip avoids covering the computed output');
  lambdaTab.dataset.shownIn = 'primary';
  assert.equal(tip.done(state), true);
  computation.status = 'missing';
  computation.settings.fixedRank = true;
  compute.remove();
  assert.equal(walkCompute.target(state).element, stable);
  assert.equal(guideCompute.target(state, back).element, stable);
  console.log('PASS LR tutorial size boundaries, missing-equation recovery and Stable (GL) recovery');
}

run().then(completedStep).then(backToCompletedStep).then(backToActionStep).then(deadEnd).then(backCue).then(optionalTip).then(finalTip).then(equivalentMenu).then(pickerScrollGuard).then(lrProgress)
  .catch(error => { console.error(error); process.exitCode = 1; });
