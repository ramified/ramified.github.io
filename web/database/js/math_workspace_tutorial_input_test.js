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
    this.dataset = {};
    this.attributes = new Map();
    this.animations = [];
    this.style = { setProperty() {} };
    this.classList = { contains: () => false, add() {}, remove() {}, toggle() {} };
  }
  get textContent() {
    return this.children.length ? this.children.map(node => node.textContent ?? node).join('') : this.text;
  }
  set textContent(text) {
    this.text = text;
    this.children = [];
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
  checkVisibility() { return !this.hidden && !!this.parentElement; }
  getBoundingClientRect() { return { left: 40, top: 40, right: 140, bottom: 80, width: 100, height: 40 }; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  hasAttribute(name) { return this.attributes.has(name); }
  toggleAttribute() {}
  focus() {}
  animate(keyframes) {
    this.animations.push(keyframes);
    return { playState: 'running', cancel() { this.playState = 'idle'; } };
  }
}

function fixture(search = '', { reducedMotion = true, guideHeight = 40, width = 800, height = 600 } = {}) {
  const document = Object.assign(new EventTarget(), {
    body: new Element(),
    createElement: tag => Object.assign(new Element(), { tagName: tag }),
    createElementNS: () => new Element(),
    getElementById(id) { return this.body.children.find(node => node.id === id); },
    querySelector(selector) {
      if (selector === '#workspace-assets-context-menu:not([hidden])') {
        const menu = this.getElementById('workspace-assets-context-menu');
        return menu?.hidden === false ? menu : null;
      }
      if (selector === '#workspace-create-dialog[open]') {
        const dialog = this.getElementById('workspace-create-dialog');
        return dialog?.open ? dialog : null;
      }
      return null;
    },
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
    const event = Object.defineProperty(Object.assign(new Event(type, { cancelable: true }), {
      composedPath: () => ancestors, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, ...fields
    }), 'isTrusted', { value: isTrusted });
    window.dispatchEvent(event);
    if (document.dispatchEvent(event)) return target.dispatchEvent(event);
    return false;
  }
  function click(target) {
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) input(type, target);
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), { window, document });
  const { writeTutorialText } = window.MathWorkspaceTutorialCatalog;
  Object.assign(window, {
    MathWorkspaceTutorialCatalog: {
      writeTutorialText,
      copy: { back: '‹ Back', next: 'Next', finish: 'Done', tip: 'Tip', closeTutorial: 'Close tutorial', blocked: 'Blocked', unknown: 'This tutorial or mode is unavailable.', done: action => `Press ${action}.` },
      tutorials: [{ id: 'test', resources: [], steps, refresh() {} }],
      element: (tag, text, className) => {
        const node = Object.assign(new Element(text), { className });
        if (className === 'workspace-tutorial-guide') node.getBoundingClientRect = () => {
          const dock = node.dataset.dock;
          const dy = parseFloat(node.style.translate?.split(' ')[1]) || 0;
          const left = dock ? 8 : 40, top = (dock === 'top' ? 8 : dock === 'bottom' ? height - 8 - guideHeight : 40) + dy;
          const barWidth = dock ? width - 16 : 100;
          return { left, top, right: left + barWidth, bottom: top + guideHeight, width: barWidth, height: guideHeight };
        };
        return node;
      }
    },
    MathWorkspaceTutorialAPI: {
      beginSession() { begins++; cue = opener; done = false; },
      captureWorkspace() { return { cue, done }; },
      async restoreWorkspace(saved) {
        restoreCount++;
        if (finishRestore) await new Promise(resolve => finishRestore = resolve);
        ({ cue, done } = saved);
      },
      closeContextMenu() {
        const menu = document.querySelector('#workspace-assets-context-menu:not([hidden])');
        if (!menu) return false;
        menu.hidden = true;
        return true;
      },
      closePicker() {}, revision: () => 0, snapshot: () => ({ revision: 0, assets: [] }), panels: () => []
    },
    MathWorkspaceLoader: { ensure() {} },
    MathWorkspaceObjectPanels: {},
    MathWorkspacePanelRegistry: {}
  });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorials.js'), 'utf8'), {
    window, document, URL, location: { href: 'http://localhost/' + search },
    history: { replaceState() {} }, innerWidth: width, innerHeight: height,
    console: { error: (...args) => errors.push(args) },
    getComputedStyle: () => ({ overflowX: 'visible', overflowY: 'visible' }),
    matchMedia: () => ({ matches: reducedMotion }), setTimeout, clearTimeout,
    requestAnimationFrame(draw) { frames.set(++frameId, draw); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });
  const byId = id => document.getElementById(id);
  const guide = () => byId('workspace-tutorial-guide');
  return {
    window, opener, choice, outside, input, click, frame, guide, opens: () => opens, begins: () => begins,
    step, steps, errors,
    restoreCount: () => restoreCount,
    holdRestore() { finishRestore = true; return () => { finishRestore(); finishRestore = null; }; },
    add(element) { document.body.append(element); },
    markStale() { done = false; },
    setCue: target => { cue = target; },
    ring: () => byId('workspace-tutorial-ring'),
    rings: () => document.body.children.filter(node => node.className === 'workspace-tutorial-ring' && !node.hidden),
    holes: () => document.body.children.find(node => node.attributes.get('class') === 'workspace-tutorial-dim')
      ?.children[0].children.slice(1) || [],
    skip: () => window.MathWorkspaceTutorials.skip(),
    action: label => {
      const header = guide().firstElementChild, actions = guide().lastElementChild;
      return [...header.children, ...actions.children].find(control => control.textContent === label);
    },
    note: () => byId('workspace-tutorial-note'),
    start: () => window.MathWorkspaceTutorials.start('test', 'guide')
  };
}

async function urlMode() {
  const defaultGuide = fixture('?tutorial=test');
  const explicitGuide = fixture('?tutorial=test&mode=guide');
  const unknown = fixture('?tutorial=test&mode=other');
  await settledRestore();
  assert.equal(defaultGuide.begins(), 1);
  assert.equal(defaultGuide.guide().dataset.step, explicitGuide.guide().dataset.step);
  assert.equal(defaultGuide.note(), undefined);
  assert.equal(unknown.begins(), 0);
  assert.equal(unknown.note().children[0].children[0].textContent, 'This tutorial or mode is unavailable.');
  console.log('PASS tutorial links default to Guide me and reject unknown modes');
}

async function triggeredClickHint() {
  const view = fixture();
  const assets = new Element('Assets');
  view.add(assets);
  assets.append(view.opener, view.choice);
  let selected = false;
  const hint = 'Hold Ctrl/Cmd or Shift while clicking μ.';
  view.opener.addEventListener('click', () => { selected = true; });
  view.step.placementAnchor = () => assets;
  view.step.unmasked = () => [assets];
  view.step.target = () => selected
    ? { element: view.choice, text: 'Ctrl/Cmd-click or Shift-click μ to select both factors.',
      clickHint: (event, path) => path.includes(view.choice) && !event.ctrlKey && !event.shiftKey && !event.metaKey && hint }
    : { element: view.opener, text: 'Click λ to select it.' };
  await view.start();
  const bar = view.guide();
  const position = [bar.style.left, bar.style.top];
  const status = bar.lastElementChild.children[2];
  view.click(view.opener);
  view.frame();
  assert.equal(status.textContent, '');
  assert.equal(view.input('click', view.choice), false);
  view.frame();
  assert.equal(status.textContent, hint);
  assert.match(bar.children[1].textContent, /select both factors/);
  assert.equal(view.action('Next').ariaDisabled, 'true');
  assert.deepEqual([bar.style.left, bar.style.top], position);
  assert.equal(view.input('click', view.choice, { ctrlKey: true }), true);
  view.frame();
  assert.equal(status.textContent, '');
  assert.equal(view.action('Next').ariaDisabled, null);
  assert.deepEqual([bar.style.left, bar.style.top], position);
  console.log('PASS a plain second click triggers an inline hint and preserves guide placement');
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
  assert.equal(bar.lastElementChild.children[2].textContent, 'Make the diagrams smaller.');
  view.click(back);
  await settledRestore();
  assert.equal(bar.dataset.step, '1');
  assert.deepEqual(view.errors, []);
  console.log('PASS a cued Back button, dynamic waiting hint and recovery navigation');
}

async function fullInstructionHeight() {
  const view = fixture('', { guideHeight: 180 });
  const work = new Element();
  view.add(work);
  work.getBoundingClientRect = () => ({ left: 0, top: 120, right: 800, bottom: 480, width: 800, height: 360 });
  view.step.avoid = () => [work];
  await view.start();
  assert.equal(view.guide().style.maxHeight, '', 'the guide must retain its full instruction height');
  console.log('PASS short placement retains the full instruction');
}

async function dockedGuide() {
  const view = fixture('', { width: 360, height: 640, guideHeight: 120 });
  const position = (top) => ({ left: 160, top, right: 200, bottom: top + 36, width: 40, height: 36 });
  let top = 560;
  view.opener.getBoundingClientRect = () => position(top);
  await view.start();
  const bar = view.guide();
  assert.equal(bar.dataset.dock, 'top', 'bottom target moves the dock up');
  assert.equal(bar.dataset.side, '');
  top = 300;
  view.frame();
  assert.equal(bar.dataset.dock, 'top', 'clear dock stays in place');
  top = 45;
  view.frame();
  assert.equal(bar.dataset.dock, 'bottom', 'top target moves the dock down');
  view.click(view.opener);
  view.frame();
  view.click(view.choice);
  view.frame();
  assert.equal(bar.dataset.dock, 'bottom', 'completion alone does not move the bar');
  console.log('PASS phone docking clears the target and keeps its edge through completion');
}

async function conditionalSteps() {
  const view = fixture();
  let eligible = false, checks = 0;
  view.steps.splice(1, 0, { ...view.step, when: () => { checks++; return eligible; } });
  view.steps.push({ ...view.step, tip: true, when: () => eligible });
  await view.start();
  assert.equal(view.guide().children[0].children[0].textContent, '1/2');
  eligible = true;
  view.skip();
  assert.equal(view.guide().children[0].children[0].textContent, '2/2');
  assert(view.action('Done'));
  assert.equal(checks, 1, 'conditions are evaluated once per launch');
  view.skip();
  assert.equal(view.guide(), undefined);
  await view.start();
  assert.equal(view.guide().children[0].children[0].textContent, '1/3');
  view.skip();
  assert.equal(view.guide().children[0].children[0].textContent, '2/3');
  view.skip();
  assert.equal(view.guide().children[0].children[0].textContent, '3/3');
  view.skip();
  assert.equal(view.guide().dataset.step, 'tip');
  assert(view.action('Done'));
  assert.equal(checks, 2);
  console.log('PASS conditional steps and tips are filtered before numbering');
}

async function optionalTip() {
  const view = fixture();
  const pane = new Element('Left pane'), sidebar = new Element('Sidebar');
  pane.getBoundingClientRect = () => ({ left: 200, top: 100, right: 500, bottom: 400, width: 300, height: 300 });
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
  assert(view.holes().some(hole => hole.attributes.get('x') === 200 && hole.attributes.get('width') === 300),
    'the spotlight leaves the entire drop pane unmasked');
  assert(!view.input('click', pane), 'unmasking does not allow unrelated actions in the drop pane');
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
  const view = fixture('', { reducedMotion: false });
  const background = new Element('Assets');
  const menu = new Element('Assets menu'), open = new Element('Open'), modify = new Element('Modify');
  menu.id = 'workspace-assets-context-menu';
  menu.hidden = true;
  menu.append(open, modify);
  view.add(background);
  view.add(menu);
  view.opener.dataset.assetKey = 'young:Y1';
  view.step.waitingHint = 'Choose Open first.';
  view.step.target = () => !menu.hidden
    ? { element: open, text: 'Choose Open.', allow: [open, view.opener], menu }
    : { element: view.opener, text: 'Open the diagram', highlights: [background], context: path => path.includes(background) };
  await view.start();
  assert.equal(view.holes().length, 2, 'the dim mask has both holes');
  assert(view.input('keydown', view.opener, { key: 'Enter' }), 'Enter reaches the focused tile');
  assert.equal(view.input('keydown', view.opener, { key: 'Delete' }), false);
  assert.equal(view.input('click', background), false);
  assert(view.input('contextmenu', background, { button: 2 }), 'blank Assets accepts the context path only');
  assert.equal(view.input('contextmenu', view.outside, { button: 2 }), false);
  menu.hidden = false;
  view.frame();
  assert(menu.hasAttribute('data-tutorial-menu'));
  assert(open.hasAttribute('data-tutorial-target'), 'the active action has an outline inside the raised menu');
  assert.equal(modify.hasAttribute('data-tutorial-target'), false);
  assert.equal(view.holes().length, 1, 'the cue follows the opened menu');
  assert.equal(view.guide().children[1].textContent, 'Choose Open.');
  assert.equal(view.guide().lastElementChild.children[2].textContent, '');
  view.input('click', view.action('Next'), { detail: 0 });
  assert.equal(open.animations.length, 1, 'an early Next pulses the visible action outline');
  assert(view.input('click', open), 'the permitted menu action accepts input');
  assert.equal(view.input('click', modify), false, 'the raised menu does not allow unrelated actions');
  assert.equal(view.guide().lastElementChild.children[2].textContent, 'Blocked');
  assert.equal(view.input('pointerdown', view.opener), false, 'an outside press closes the menu');
  assert.equal(menu.hidden, true);
  view.frame();
  assert.equal(view.input('click', view.opener, { detail: 1 }), false, 'the dismissal cannot activate the restored cue');
  assert.equal(view.opens(), 0);
  assert.equal(view.guide().children[1].textContent, 'Open the diagram');
  view.frame();
  assert.equal(view.holes().length, 2, 'closing the menu returns to the original targets');
  assert.equal(open.hasAttribute('data-tutorial-target'), false, 'closing the menu clears the action outline');

  const dialog = new Element('Create dialog');
  dialog.id = 'workspace-create-dialog';
  dialog.open = true;
  dialog.close = () => { dialog.open = false; };
  view.add(dialog);
  menu.hidden = false;
  view.frame();
  assert.equal(view.input('keydown', open, { key: 'Escape' }), false);
  assert.equal(menu.hidden, true);
  assert.equal(dialog.open, true, 'Escape closes the menu before the dialog');
  assert(view.guide());
  view.input('keydown', dialog, { key: 'Escape', repeat: true });
  assert.equal(dialog.open, true, 'holding Escape does not close a second layer');
  view.input('keydown', dialog, { key: 'Escape' });
  assert.equal(dialog.open, false);
  assert(view.guide(), 'the dialog Escape leaves the tutorial running');
  view.frame();
  assert.equal(menu.hasAttribute('data-tutorial-menu'), false);
  view.input('keydown', view.opener, { key: 'Escape' });
  assert.equal(view.guide(), undefined);
  assert.deepEqual(view.errors, []);
  console.log('PASS menu paths, outside dismissal without activation, and Escape layer order');
}

async function completedCreate() {
  const view = fixture('', { reducedMotion: false });
  const background = new Element('Assets');
  const menu = new Element('Assets menu'), items = ['View', 'Sort by', 'New…', 'Show default assets'].map(text => new Element(text));
  menu.id = 'workspace-assets-context-menu';
  menu.hidden = true;
  menu.append(...items);
  background.getBoundingClientRect = () => ({ left: 120, top: 100, right: 700, bottom: 580 });
  view.add(background);
  view.add(menu);
  const context = path => path.includes(background);
  const detourText = 'Sneaky! 🕵️ We locked this menu before you got here — tap outside to back out.';
  const doneText = "Nice — that's done! Press Next to continue.";
  view.step.detour = { context, menu: () => !menu.hidden && menu, text: detourText };
  view.step.doneText = doneText;
  background.addEventListener('contextmenu', event => {
    for (const item of items) item.disabled = !!event.workspaceMenuDisabled;
    menu.hidden = false;
  });
  const visuals = { outline: [background], placementAnchor: background };
  view.step.target = () => view.step.done()
    ? { ...visuals, blockedHint: 'Press Next to continue.' }
    : { ...visuals, element: view.choice, text: 'Choose Young.', context };
  await view.start();
  const bar = view.guide();
  const geometry = () => ({
    bar: [bar.style.left, bar.style.top],
    rings: view.rings().map(({ style }) => [style.left, style.top, style.width, style.height]),
    holes: view.holes().map(({ attributes }) => [...attributes])
  });
  const before = geometry();
  const instruction = () => bar.children[1].textContent;
  function rightClick() {
    view.input('pointerdown', background, { button: 2, buttons: 2 });
    view.input('pointerup', background, { button: 2 });
    const allowed = view.input('contextmenu', background, { button: 2 });
    view.frame();
    view.frame();
    return allowed;
  }
  assert.deepEqual(before.rings, [['117px', '97px', '586px', '486px']], 'Assets has its own outline');
  assert.deepEqual(view.holes().map(({ attributes }) => ['x', 'y', 'width', 'height'].map(name => attributes.get(name))),
    [[120, 100, 580, 480]], 'the entire Assets work area is clear of the mask');
  assert(rightClick());
  assert(items.every(item => !item.disabled), 'the create path is available before completion');
  view.input('keydown', background, { key: 'Escape' });
  view.click(view.choice);
  view.frame();
  assert.equal(instruction(), doneText);
  assert.deepEqual(geometry(), before, 'completion keeps the guide and the Assets spotlight in place');
  for (const control of [view.choice, view.opener]) {
    assert.equal(view.input('click', control), false, 'other create controls stay blocked');
    assert.equal(bar.lastElementChild.children[2].textContent, 'Press Next to continue.');
  }
  assert.equal(view.input('contextmenu', view.outside, { button: 2 }), false);
  assert.equal(view.input('contextmenu', background, { button: 2, workspaceTouch: true }), false);
  function openDetour() {
    assert(rightClick());
    assert.equal(menu.hidden, false);
    assert.equal(menu.attributes.get('data-tutorial-menu'), 'locked');
    assert(items.every(item => item.disabled));
    assert.equal(instruction(), detourText);
    assert.equal(view.action('Next').ariaDisabled, null);
    assert.deepEqual(geometry(), before, 'the menu does not move the bar or spotlight');
  }
  function assertRestored() {
    assert.equal(menu.hidden, true);
    view.frame();
    assert.equal(instruction(), doneText);
    assert.deepEqual(geometry(), before, 'dismissal restores the done guide in place');
  }
  openDetour();
  for (const item of items) {
    assert.equal(view.input('pointerdown', item), false);
    assert.equal(view.input('click', item), false);
    assert.equal(menu.hidden, false);
  }
  assert.equal(view.action('Next').animations.length, items.length, 'each blocked item press pulses Next');
  view.input('pointerdown', view.opener, { pointerType: 'touch' });
  assert.equal(view.input('click', view.opener, { detail: 1 }), false, 'the outside tap is consumed');
  assert.equal(view.opens(), 0);
  assertRestored();
  openDetour();
  view.input('keydown', menu, { key: 'Escape' });
  assertRestored();
  openDetour();
  view.click(view.action('Next'));
  assert.equal(menu.hidden, true);
  assert.equal(bar.dataset.step, '2');
  view.click(view.action('‹ Back'));
  await settledRestore();
  assert.equal(bar.dataset.step, '1');
  assert(rightClick(), 'Back restores the create path');
  assert(items.every(item => !item.disabled));
  view.input('keydown', background, { key: 'Escape' });
  assert.deepEqual(view.errors, []);
  console.log('PASS completed create step keeps its cue through the locked menu detour');
}

async function rebuiltTabActivation() {
  const view = fixture();
  const tab = new Element('λ');
  tab.dataset.canvasTab = 'lambda-view';
  view.add(tab);
  view.step.workArea = () => [tab];
  await view.start();
  const rebuilt = new Element('λ');
  rebuilt.dataset.canvasTab = tab.dataset.canvasTab;
  tab.remove();
  view.add(rebuilt);
  let clicks = 0;
  rebuilt.addEventListener('click', () => clicks++);
  view.click(rebuilt);
  assert.equal(clicks, 1, 'a tab rebuilt since the last guide update still receives the product click');
  assert.equal(view.input('click', view.outside), false, 'unrelated tabs and controls remain guarded');
  console.log('PASS tab activation across a workspace re-render');
}

async function pickerScrollGuard() {
  const view = fixture();
  const picker = new Element('Picker'), option = new Element('An unrelated option');
  picker.append(option);
  view.add(picker);
  view.step.target = () => ({ element: picker, allow: [], scrollArea: picker, text: 'Scroll the list to find Young.',
    areaHint: 'Scroll to find Young first.' });
  await view.start();
  const status = view.guide().lastElementChild.children[2];
  assert.equal(status.textContent, '');
  assert(view.input('wheel', option), 'wheel input can scroll the picker');
  assert(!view.input('wheel', option, { ctrlKey: true }), 'wheel zoom stays blocked');
  assert(view.input('mousedown', picker), 'the scrollbar accepts a mouse press');
  assert(view.input('pointerdown', option, { pointerType: 'touch' }), 'a swipe can begin over another row');
  assert(!view.input('click', option, { detail: 1, clientX: 60, clientY: 60 }), 'scroll permission cannot activate another row');
  assert.equal(status.textContent, 'Scroll to find Young first.');
  assert(!view.input('click', view.outside, { detail: 1, clientX: 200, clientY: 60 }));
  assert.equal(status.textContent, 'Blocked', 'the generic hint applies outside the highlighted area');
  view.step.target = () => ({ element: view.choice, highlights: [picker], allow: [view.choice], text: 'Choose Young.' });
  view.frame();
  assert(!view.input('click', option), 'a second highlighted area does not open unrelated controls');
  assert.equal(status.textContent, '', 'a multi-target cue never repeats the instruction');
  assert.deepEqual(view.errors, []);
  console.log('PASS the picker scrolls and blocked clicks use the highlighted area to choose their hint');
}

async function nonRepeatingHints() {
  const view = fixture('', { reducedMotion: false });
  const result = new Element('Cube');
  view.add(result);
  view.step.target = () => ({ element: view.choice, text: 'Choose Young.',
    areaHint: path => path.includes(result) ? 'Turn it later.' : undefined });
  view.step.waitingHint = 'Choose Young.';
  view.step.unmasked = () => [result];
  await view.start();
  const status = view.guide().lastElementChild.children[2];
  const next = view.action('Next');
  view.click(next);
  assert.equal(status.textContent, '');
  assert.equal(view.ring().animations.length, 1, 'a repeated waiting hint pulses the cue');
  assert(!view.input('pointerdown', result));
  assert.equal(status.textContent, 'Turn it later.', 'blocked press gives feedback before release');
  view.input('mouseup', view.outside);
  view.input('click', view.outside);
  assert.equal(status.textContent, 'Turn it later.', 'drag release outside preserves the press hint');
  view.click(view.choice);
  view.frame();
  assert(!view.input('pointerdown', result));
  assert.equal(status.textContent, 'Turn it later.', 'the area hint wins even after completion');
  view.input('pointerdown', view.outside);
  view.input('click', result);
  assert.equal(status.textContent, 'Turn it later.');
  view.step.target = () => ({ element: view.choice, outline: [result], allow: [], text: 'Choose Young.' });
  view.frame();
  view.input('click', result);
  assert.equal(status.textContent, '');
  assert.equal(next.animations.length, 1, 'a repeated completion hint pulses Next');
  assert.deepEqual(view.errors, []);
  console.log('PASS repeated hints pulse the cue or Next, and blocked drags report their press area');
}

function tutorialMath() {
  const document = {
    querySelector: () => null,
    createElement: tag => Object.assign(new Element(), { tagName: tag }),
    head: new Element()
  };
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), { window, document });
  const { splitTutorialMath, writeTutorialText } = window.MathWorkspaceTutorialCatalog;
  const cases = [
    ['λ ⊗ μ', '\\lambda \\otimes \\mu'],
    ['λ', '\\lambda'], ['μ', '\\mu'],
    ['λ = (3,1)', '\\lambda = (3,1)'], ['μ = (2)', '\\mu = (2)'],
    ['(3,1)', '(3,1)'], ['(3, 1)', '(3, 1)'], ['(2)', '(2)'],
    ['h^{2,1}', 'h^{2,1}'], ['h^{2,1} = 73', 'h^{2,1} = 73'], ['ℙ⁵', '\\mathbb{P}^{5}']
  ];
  for (const [plain, tex] of cases) {
    assert.deepEqual(Array.from(splitTutorialMath(`Try ${plain}.`), segment => [segment.text, segment.tex]),
      [['Try ', undefined], [plain, tex], ['.', undefined]]);
  }
  const unrelated = 'Stable (GL), 3, 3 and 1/7.';
  assert.deepEqual(Array.from(splitTutorialMath(unrelated), segment => [segment.text, segment.tex]), [[unrelated, undefined]]);
  assert.deepEqual(Array.from(splitTutorialMath('Double-click P to open it. Press Next.'), segment => [segment.text, segment.tex]),
    [['Double-click ', undefined], ['P', 'P'], [' to open it. Press Next.', undefined]]);
  const cube = window.MathWorkspaceTutorialCatalog.tutorials.find(tutorial => tutorial.id === 'cube');
  assert.equal(cube.title, 'Two ways to see a cube');
  assert.equal(cube.createKind, 'polytope');
  assert.equal(cube.steps.length, 9);
  assert.equal(cube.walkthroughSteps.length, 4);
  assert.deepEqual(Array.from(cube.steps.slice(6)), Array.from(cube.walkthroughSteps.slice(1)));
  assert(cube.steps.slice(4).every(step => step.keepFocus && step.backTo === 'done'));
  const text = 'In ℙ⁵, h^{2,1} = 73. Press Next.';
  const line = new Element();
  writeTutorialText(line, text, 'Next');
  assert.equal(line.textContent, text, 'the fallback retains the literal Hodge notation');
  assert.equal(line.children.find(node => node.tagName === 'strong').textContent, 'Next');

  const converted = [];
  const stylesheet = new Element();
  let styleUpdates = 0;
  window.MathJax = {
    tex2chtml(tex, options) {
      assert.equal(options.display, false);
      converted.push(tex);
      const math = new Element(), assistive = new Element('duplicated math');
      math.append(assistive);
      math.querySelector = selector => selector === 'mjx-assistive-mml' ? assistive : null;
      return math;
    },
    chtmlStylesheet() { styleUpdates++; return stylesheet; }
  };
  writeTutorialText(line, text, 'Next');
  assert.equal(line.textContent, text, 'typesetting preserves the exact text content');
  assert.deepEqual(converted, ['\\mathbb{P}^{5}', 'h^{2,1} = 73']);
  const unbroken = line.children.filter(node => node.className === 'workspace-tutorial-math-unbroken');
  assert.deepEqual(unbroken.map(node => node.textContent), ['ℙ⁵,', 'h^{2,1} = 73.'], 'punctuation stays on its formula line');
  const formulas = unbroken.flatMap(node => node.children).filter(node => node.className === 'workspace-tutorial-math');
  assert.equal(formulas.length, 2);
  for (const formula of formulas) {
    const [plain, math] = formula.children;
    assert.equal(plain.className, 'workspace-tutorial-math-plain');
    assert(!plain.hidden);
    assert.equal(math.attributes.get('aria-hidden'), 'true');
    assert.equal(math.children.length, 0, 'assistive MathML is removed');
  }
  assert.equal(styleUpdates, 1, 'adaptive CHTML styles are requested after conversion');
  assert(document.head.contains(stylesheet));
  writeTutorialText(line, text, 'Next');
  assert.equal(converted.length, 2, 'unchanged copy is not converted again');
  assert.equal(styleUpdates, 1);
  writeTutorialText(line, 'Select λ.', 'λ');
  assert.equal(line.textContent, 'Select λ.');
  assert.equal(line.children.find(node => node.tagName === 'strong').children[0].className, 'workspace-tutorial-math');
  assert.equal(converted.at(-1), '\\lambda');
  writeTutorialText(line, unrelated);
  assert.equal(line.textContent, unrelated);
  assert.equal(converted.length, 3, 'ordinary parenthesized text and numbers are not converted');
  window.MathJax.chtmlStylesheet = () => { throw new Error('Styles unavailable'); };
  writeTutorialText(line, 'Try h^{2,1}.');
  assert.equal(line.textContent, 'Try h^{2,1}.');
  assert(!line.children.flatMap(node => [node, ...(node.children || [])]).some(node => node.className === 'workspace-tutorial-math'), 'missing CSS leaves visible plain text');
  console.log('PASS tutorial math splitting, fallback, emphasis, accessible plain text, CHTML styles and rendering cache');
}

async function nativePopoverAndStepEntry() {
  const view = fixture('', { width: 390, height: 740, guideHeight: 115 });
  const popover = new Element('Display options');
  view.add(popover);
  popover.append(view.choice);
  popover.hidden = true;
  popover.matches = selector => selector === ':popover-open' && !popover.hidden;
  popover.hidePopover = () => { popover.hidden = true; };
  popover.getBoundingClientRect = () => ({ left: 20, right: 370, top: 550, bottom: 730, width: 350, height: 180 });
  view.choice.getBoundingClientRect = () => ({ left: 50, right: 300, top: 580, bottom: 610, width: 250, height: 30 });
  view.opener.addEventListener('click', () => { popover.hidden = false; });
  const entries = [];
  let exits = 0;
  view.step.enter = (state, restoredDone) => { entries.push(restoredDone); return () => exits++; };
  view.step.backTo = 'done';
  view.step.target = () => ({ element: popover.hidden ? view.opener : view.choice, text: 'Change Zoom.', popover });
  view.step.workArea = () => [view.opener, view.choice];
  await view.start();
  assert.deepEqual(entries, [false]);
  view.click(view.opener);
  view.frame();
  assert.equal(view.guide().dataset.dock, 'top', 'a top-layer popover reserves its own space');
  assert(view.choice.hasAttribute('data-tutorial-target'));
  view.input('keydown', view.choice, { key: 'Escape' });
  assert(popover.hidden);
  assert(view.guide(), 'Escape closes only the popover');
  view.click(view.opener);
  view.frame();
  view.click(view.choice);
  view.frame();
  assert.equal(view.action('Next').ariaDisabled, null);
  view.click(view.action('Next'));
  assert(popover.hidden, 'one Next click advances and dismisses Display options');
  assert.deepEqual(entries, [false, false]);
  assert.equal(exits, 1);
  view.click(view.action('‹ Back'));
  await settledRestore();
  assert.deepEqual(entries, [false, false, true]);
  assert.equal(view.action('Next').ariaDisabled, null);
  assert.equal(exits, 2);
  view.click(view.action('×'));
  assert.equal(exits, 3);
  assert.deepEqual(view.errors, []);
  console.log('PASS native popover reservation, Escape and Next, step entry and restored-done lifecycle');
}

async function tropicalProgress() {
  const explorer = fs.readFileSync(path.join(__dirname, 'math_workspace/sources/js/higher_dimensional_slice_explorer.js'), 'utf8');
  const compile = vm.runInNewContext(explorer.slice(0, explorer.indexOf('  window.SiteImportExportPageAdapter ='))
    + 'return compileTropicalPolynomial; })();', { document: {} });
  let touch = false, parses = 0;
  const window = { innerHeight: 720, MathWorkspaceSlicing: { math(action, { asset: { data } }) {
    assert.equal(action, 'validate');
    parses++;
    return compile(data.tropicalInput, data.tropicalConvention, data.ambientDimension);
  } } };
  const root = new Element();
  const control = () => {
    const node = new Element();
    node.closest = () => null;
    root.append(node);
    return node;
  };
  const button = control(), tile = control();
  const document = { querySelector: s => s === '[data-asset-key="T"]' ? tile : null, querySelectorAll: () => [button] };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), {
    window, document, CSS: { escape: s => s }, matchMedia: () => ({ matches: touch })
  });
  const catalog = window.MathWorkspaceTutorialCatalog.tutorials;
  const t = catalog[catalog.findIndex(item => item.id === 'cube') + 1];
  assert.equal(t.id, 'tropical');
  assert.equal(t.createKind, 'tropical');
  assert.equal(t.title, 'Regions of a tropical polynomial');
  assert.deepEqual(Array.from(t.resources), ['slice']);
  assert.equal(t.steps.length, 9);
  assert.equal(t.walkthroughSteps.length, 2);
  assert.equal(t.walkthroughSteps[0].doneText, 'On each line, three terms tie. At each dot, four do.');
  assert.equal(t.walkthroughSteps[1], t.steps[8]);
  assert(t.steps.slice(4).every(step => step.keepFocus && step.backTo === 'done'));
  const [create, dimension, notation, open, discover, add, turn, expand, move] = t.steps;
  const ids = { 'slice-viewport': control(), 'move-slice': control() };
  const canvas = ids['slice-viewport'], depth = ids['move-slice'];
  const projection = control(), slice = control();
  const shadow = { getElementById: id => ids[id], querySelector: s => ({
    '[data-layer-control="visibleProjection"]': projection, '[data-layer-control="visibleSlice"]': slice
  })[s] };
  const form = new Map(), listeners = new Map();
  const inspectorShadow = {
    querySelector: s => form.get(s),
    addEventListener: (type, f) => listeners.set(type, f),
    removeEventListener: (type, f) => { if (listeners.get(type) === f) listeners.delete(type); }
  };
  const input = { node: control(), dimension: control(), definition: { id: 'tropical-input' }, assetKey: 'T',
    activeRenderer: { editor: { inspectorShadow } } };
  const view = { node: control(), definition: { id: 'geometry-view' }, computation: { refs: { nodes: ['T'], frame: 'F' } },
    propertyRenderer: { editor: { shadow } } };
  const data = { ambientDimension: 4, tropicalConvention: 'max', tropicalInput: 'max(0,x1,x2,x3)' };
  const basis = degrees => { const a = degrees * Math.PI / 180; return [[Math.cos(a),0,-Math.sin(a)],[0,1,0],[Math.sin(a),0,Math.cos(a)]]; };
  const frame = { data: { basis: basis(0) } };
  const state = { keys: {}, seen: new Set(), assets: new Map([['F', frame]]), panels: [input], api: { selected: () => ['T'] } };
  for (touch of [false, true]) assert.equal(create.target(state).text, (touch ? 'Tap' : 'Click') + ' New object, then choose Tropical polynomial.');
  state.assets.set('T', { kind: 'tropical', data });
  t.refresh(state);
  assert(create.done(state));
  input.dimension.value = '3';
  assert(!dimension.done(state));
  data.ambientDimension = 3;
  assert(dimension.done(state));
  const rebuild = () => {
    for (const mode of ['u', 'affine', 'tropical']) form.set(`[data-tropical-notation="${mode}"]`, control());
    form.set('[data-tropical-input]', Object.assign(control(), { value: data.tropicalInput }));
    form.set('[data-tropical-apply]', control());
  };
  rebuild();
  const affine = notation.target(state).element;
  for (touch of [false, true]) {
    assert.equal(notation.target(state).text, (touch ? 'Tap' : 'Click') + ' affine to read it as a maximum.');
    assert.equal(open.target(state).text, touch ? 'Double-tap T to open it.' : 'Double-click T to open it.');
    assert.equal(open.target(state).element, tile);
  }
  for (const mode of ['affine','tropical','u','affine']) {
    data.tropicalNotationMode = mode;
    rebuild();
    assert.equal(notation.done(state), mode === 'affine');
    assert.equal(notation.workArea(state).length, 3);
    assert.notEqual(notation.doneSpotlight(state), affine);
    assert.equal(notation.target(state).element, notation.workArea(state)[1]);
  }
  state.panels.push(view);
  assert(open.done(state));
  assert.equal(open.target(state).areaHint([canvas]), "Hold on — you'll turn it in a moment.");
  slice.checked = projection.checked = true;
  const slide = n => { depth.value = String(n); depth.dispatchEvent(new Event('input')); };
  slide(0);
  let leave = discover.enter(state, false);
  assert.deepEqual(Array.from(discover.workArea(state)), [depth]);
  assert.equal(discover.target(state).text, 'Four terms, but only three colours. Drag Move slice to find x₃.');
  slide(-1);
  assert(!discover.done(state));
  assert.equal(discover.target(state).text, 'Not on this side. Try the other way.');
  slide(0.02);
  assert(discover.done(state));
  assert.match(discover.doneText(state), /There is x₃/);
  slide(0);
  assert(discover.done(state));
  assert.match(discover.doneText(state), /Slide right/);
  leave();
  leave = discover.enter(state, true);
  assert(discover.done(state));
  leave();
  const box = () => form.get('[data-tropical-input]'), apply = () => form.get('[data-tropical-apply]');
  const draft = text => {
    box().value = text;
    listeners.get('input')({ type: 'input', target: box() });
  };
  const submit = (modifier = '') => {
    if (modifier) listeners.get('keydown')({ type: 'keydown', key: 'Enter', [modifier]: true, target: box() });
    else listeners.get('click')({ type: 'click', target: apply() });
    let parsed;
    try { parsed = compile(box().value, data.tropicalConvention, 3); } catch { return; }
    data.tropicalInput = parsed.normalizedTropicalAffine;
    data.tropicalConvention = parsed.tropicalConvention;
    rebuild();
  };
  const seven = 'max{ -x3, x1, 0, x_2, -x_1, x3, -x2 }', one = seven.replace('0','1');
  leave = add.enter(state, false);
  for (touch of [true,false]) assert.equal(add.target(state).text, 'Add -x_1, -x_2, -x_3 to the list, then ' + (touch?'tap':'click') + ' apply tropical.');
  assert.deepEqual(Array.from(add.workArea(state)), [box(),apply()]);
  assert.equal(add.escapeTarget(state), box());
  draft('max{0,');
  assert(!add.done(state));
  assert(!add.target(state).text.includes("can't"));
  submit();
  assert.equal(add.target(state).text, "That can't be read yet. Check the commas and braces.");
  assert.equal(box().value, 'max{0,');
  draft('max{0,x1,x2,x3,-x1}');
  assert.match(add.target(state).text, /^Add/);
  submit('ctrlKey');
  assert.equal(add.target(state).text, 'Still missing: -x_2, -x_3.');
  draft('max{0,x1,x2,x3,-x1,-x2}');
  submit();
  assert.equal(add.target(state).text, 'Still missing: -x_3.');
  draft('max{0,x1,x2,x3,-x1,-x2 -x3}');
  submit();
  assert.equal(add.target(state).text, 'Still missing: -x_2, -x_3. Check the commas.');
  for (const wrong of [seven.replace('max','min'), seven.replace('0','2'), seven.replace('0','0, x1+x2')]) {
    draft(wrong); submit();
    assert(!add.done(state));
    assert.match(add.target(state).text, /^Add/);
  }
  draft(seven);
  assert(!add.done(state));
  assert.equal(add.target(state).element, apply());
  assert.equal(add.target(state).text, 'Now click apply tropical.');
  const count = parses;
  for (let i = 0; i < 10; i++) { add.done(state); add.target(state); }
  assert.equal(parses, count);
  submit('metaKey');
  assert(add.done(state));
  assert.equal(add.doneSpotlight(state), apply());
  assert.equal(add.doneText(state), 'Seven terms now, but no slice shows them all.');
  canvas.getBoundingClientRect = () => ({ top: -220, bottom: 100, height: 320 });
  assert.match(add.doneText(state), /Scroll up to the picture\.$/);
  touch = true;
  assert.match(add.doneText(state), /Swipe down to the picture\.$/);
  draft('max(0,x1)'); submit();
  assert(!add.done(state));
  draft(seven); submit();
  leave();
  leave = add.enter(state, true);
  assert(add.done(state));
  leave();
  assert.equal(listeners.size,0);

  for (const turnFirst of [true,false]) {
    slice.checked = true;
    frame.data.basis = basis(25);
    turn.enter(state, false);
    assert.equal(turn.target(state).element, slice);
    if (!turnFirst) slice.checked = false;
    frame.data.basis = basis(34);
    assert(!turn.done(state));
    if (!turnFirst) assert.equal(turn.target(state).text, 'Now drag to turn it.');
    frame.data.basis = basis(36);
    if (turnFirst) { assert(!turn.done(state)); slice.checked = false; }
    assert(turn.done(state));
    assert.equal(turn.doneSpotlight(state), turnFirst ? slice : canvas);
    frame.data.basis = basis(25);
    assert(turn.done(state));
    slice.checked = true;
    assert(!turn.done(state));
    slice.checked = false;
    turn.enter(state, true);
    assert(turn.done(state));
  }
  leave = expand.enter(state, false);
  assert.equal(expand.target(state).text, 'Change 0 to 1, then tap apply tropical.');
  draft(one.replace('-x2','x2')); submit();
  assert(!expand.done(state));
  assert.equal(expand.target(state).text, 'Still missing: -x_2.');
  draft(one);
  assert.equal(expand.target(state).text, 'Now tap apply tropical.');
  assert(!expand.done(state));
  submit();
  assert(expand.done(state));
  assert.match(expand.doneText(state), /Swipe down to the picture\.$/);
  draft(seven); submit();
  assert(expand.done(state));
  assert.equal(expand.doneText(state), 'See it change? Keep trying, or press Next.');
  leave();
  leave = expand.enter(state, true);
  assert(expand.done(state));
  leave();
  leave = move.enter(state, false);
  assert.equal(move.target(state).text, 'Tick 2D slice again, then drag Move slice.');
  slide(0.7);
  slice.checked = true;
  assert.equal(move.target(state).element, depth);
  slide(0.7);
  assert(!move.done(state));
  slide(0);
  assert(move.done(state));
  leave();

  const f = fixture('', { width: 360, height: 640, guideHeight: 120 });
  f.step.escapeTarget = () => f.opener;
  f.step.clearOnPhone = true;
  f.step.protect = () => [f.opener, f.outside];
  f.opener.getBoundingClientRect = () => ({ left: 10, right: 350, top: 466, bottom: 632 });
  f.outside.getBoundingClientRect = () => ({ left: 10, right: 350, top: 0, bottom: 180 });
  await f.start();
  const clear = bottom => {
    const bar = f.guide().getBoundingClientRect();
    assert(bar.top > 180 && bar.bottom < bottom, 'the bar clears the picture, editor and keyboard');
  };
  clear(466);
  f.window.visualViewport = { offsetTop: 140, height: 280 };
  f.frame();
  clear(420);
  assert.equal(f.guide().children[1].textContent, 'Swipe up to continue.');
  assert(f.input('keydown', f.opener, { key: 'Escape' }));
  assert(f.guide(), 'the editor owns Escape in its field');
  f.input('keydown', f.outside, { key: 'Escape' });
  assert(!f.guide());
  console.log('PASS tropical guide, edit feedback and caching, rotation orders, Back, phone placement and editor Escape');
}

function cubeProgress() {
  const window = {}, root = new Element(), controls = new Map();
  let touch = false;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), {
    window, document: { querySelector: selector => controls.get(selector) }, matchMedia: () => ({ matches: touch })
  });
  const tutorial = window.MathWorkspaceTutorialCatalog.tutorials.find(tutorial => tutorial.id === 'cube');
  const [, dimensionStep, openStep, singleStep, zoomStep, turnStep, projectionStep, sliceStep, moveStep] = tutorial.steps;
  const control = () => {
    const node = new Element();
    node.closest = () => null;
    root.append(node);
    return node;
  };
  const input = { dimension: control(), node: control(), assetKey: 'P', definition: { id: 'polytope-input' } };
  const canvas = control(), zoom = control(), depth = control(), summary = control(), menu = control();
  const projection = control(), slice = control();
  const split = control(), close = control();
  let alone = false;
  split.getAttribute = name => name === 'aria-pressed' ? String(!alone) : null;
  controls.set('#workspace-split-view', split);
  controls.set('[data-canvas-tab-close="assets"]', close);

  menu.hidden = true;
  menu.matches = selector => selector === ':popover-open' && !menu.hidden;
  const ids = { 'slice-viewport': canvas, 'screen-zoom': zoom, 'move-slice': depth };
  const selectors = {
    '.workspace-young-display-options > summary': summary, '.workspace-young-display-options-controls': menu,
    '[data-layer-control="visibleProjection"]': projection, '[data-layer-control="visibleSlice"]': slice
  };
  const shadow = { getElementById: id => ids[id], querySelector: selector => selectors[selector] };
  const view = { node: control(), definition: { id: 'geometry-view' }, computation: { refs: { nodes: ['P'], frame: 'F' } }, propertyRenderer: { editor: { shadow } } };
  const polytope = { kind: 'polytope', data: { ambientDimension: 4 } };
  const basis = degrees => { const a = degrees * Math.PI / 180; return [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]]; };
  const frame = { data: { basis: basis(0) } };
  const state = { keys: { cube: 'P' }, assets: new Map([['P', polytope], ['F', frame]]), panels: [input, view] };
  input.dimension.value = '3';
  assert.equal(dimensionStep.done(state), false, 'the stored dimension determines progress');
  assert.equal(dimensionStep.target(state).element, input.dimension);
  assert.equal(dimensionStep.target(state).text, 'Set Dimension to 3.');
  assert.equal(singleStep.when({api:{panelsFit:(a,b)=>a==='assets' && b==='geometry-view'}}), true);
  assert.equal(singleStep.when({api:{panelsFit:()=>false}}), false);
  assert.equal(tutorial.resultInstruction, 'Drag the cube to turn it.');
  assert.equal(tutorial.walkthroughSteps.length, 4);
  assert.equal(tutorial.walkthroughSteps[0].target(state).text, 'Drag the cube to turn it.');
  assert.equal(singleStep.done(state), false);
  assert.equal(singleStep.target(state).text, 'Click Single view, or close Assets, to give the cube more room.');
  assert.deepEqual(Array.from(singleStep.target(state).allow), [split, close]);
  assert.equal(singleStep.target(state).areaHint([canvas]), "Hold on \u2014 you'll turn it in a moment.");
  assert.equal(openStep.target(state).areaHint([canvas]), "Hold on \u2014 you'll turn it in a moment.");
  alone = true;
  assert(singleStep.done(state));
  assert.equal(singleStep.target(state).allow.length, 0);

  polytope.data.ambientDimension = 3;
  assert(dimensionStep.done(state));
  zoom.value = '1';
  zoomStep.enter(state, false);
  assert.equal(zoomStep.done(state), false);
  assert.equal(zoomStep.target(state).element, summary);
  touch = true;
  assert.equal(zoomStep.target(state).text, 'Too small? Pinch to zoom in.');
  menu.hidden = false;
  assert.equal(zoomStep.target(state).element, zoom);
  zoom.value = '1.7';
  assert(zoomStep.done(state));
  zoom.value = '1';
  assert(zoomStep.done(state), 'zooming back retains completion');
  turnStep.enter(state, false);
  frame.data.basis = basis(5);
  assert.equal(turnStep.done(state), false);
  frame.data.basis = basis(15);
  assert(turnStep.done(state));
  turnStep.enter(state, true);
  assert(turnStep.done(state), 'Back restores the completed turn');
  assert.equal(turnStep.target(state).text, 'Drag the cube to turn it.');
  projection.checked = slice.checked = true;
  assert.equal(projectionStep.done(state), false);
  slice.checked = false;
  assert(projectionStep.done(state));
  sliceStep.enter(state, false);
  assert.equal(sliceStep.target(state).text, 'Now tick 2D slice and untick Projection.');
  slice.checked = true;
  assert.equal(sliceStep.target(state).text, 'Now untick Projection.');
  projection.checked = false;
  assert(sliceStep.done(state));
  projection.checked = true;
  slice.checked = false;
  sliceStep.enter(state, false);
  projection.checked = false;
  assert.equal(sliceStep.target(state).text, 'Tick 2D slice.');
  slice.checked = true;
  assert(sliceStep.done(state));
  depth.value = '0';
  const leave = moveStep.enter(state, false);
  depth.value = '0.5';
  depth.dispatchEvent(new Event('input'));
  assert.equal(moveStep.done(state), false);
  projection.checked = true;
  assert.equal(moveStep.done(state), false, 'turning Projection on does not retroactively count');
  depth.value = '0.25';
  depth.dispatchEvent(new Event('input'));
  assert(moveStep.done(state));
  projection.checked = false;
  assert(moveStep.done(state), 'further exploration cannot undo completion');
  leave();
  console.log('PASS cube draft, pointer copy, zoom and rotation baselines, layer orders and slice movement');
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
  let newObject;
  const document = { querySelector: selector => elements.get(selector) || null, querySelectorAll: () => newObject ? [newObject] : [] };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, document, innerHeight: 600, CSS: { escape: value => value }, matchMedia: () => ({ matches: touch }) });
  const { copy, tutorials: [tutorial] } = window.MathWorkspaceTutorialCatalog;
  const [reshape, walkCompute] = tutorial.walkthroughSteps;
  const [createLambda, drawLambda, createMu, drawMu, select, addLR, guideCompute, tip] = tutorial.steps;
  assert.equal(tutorial.steps.length, 8);
  assert.equal(tutorial.steps.filter(step => step.tip).length, 1);
  assert.equal(tip.tip, true);
  assert.equal(guideCompute.doneText, 'These are the LR coefficients — how often each shape appears. Press Next.');
  const lambdaTooBig = "That's too big — keep λ to 14 boxes or fewer.";
  assert.equal(addLR.target().element, list, 'an option clipped on entry cues its scroll container');
  assert.equal(addLR.target().popover, picker, 'the cue can be drawn inside the panel picker');
  assert.match(addLR.target().text, /^Scroll the list/);
  assert.equal(addLR.target().areaHint, 'Scroll to find Littlewood–Richardson first.');
  touch = true;
  assert.match(addLR.target().text, /^Swipe the list/);
  rowTop = 140;
  assert.equal(addLR.target().element, row, 'a visible option takes over the cue');
  rowTop = 410;
  assert.equal(addLR.target().element, list, 'a fully hidden option returns to the list cue');
  elements.delete('#workspace-card-picker:not([hidden])');
  touch = false;
  const addButton = new Element();
  elements.set('#workspace-add-card', addButton);
  assert.equal(addLR.target().text, 'Click Add panel to add the LR decomposition.');
  touch = true;
  assert.equal(addLR.target().text, 'Tap Add panel to add the LR decomposition.');
  touch = false;
  const keys = { lambda: 'lambda', mu: 'mu' };
  const assetsView = new Element(), content = new Element();
  const lambdaTile = new Element(), muTile = new Element();
  lambdaTile.matches = muTile.matches = selector => selector.includes('[data-asset-key]');
  assetsView.append(content);
  content.append(lambdaTile, muTile);
  assetsView.closest = content.closest = lambdaTile.closest = muTile.closest =
    selector => selector === '.workspace-assets-view' ? assetsView : null;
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
  let selected = [];
  const state = { keys, assets, panels: [...drawPanels, lr],
    api: { selected: () => selected, youngRowsRevision: key => revisions.get(key) } };
  const plus = new Element(), firstCreateButton = new Element();
  panes.append(assetsView, plus);
  content.append(firstCreateButton);
  plus.closest = firstCreateButton.closest = () => null;
  elements.set('[data-assets-content]', content);
  elements.set('[data-workspace-add-tab]', plus);
  for (const [step, key, primary, outline] of [
    [createLambda, 'lambda', firstCreateButton, [assetsView]], [createMu, 'mu', plus, [plus, assetsView]]
  ]) {
    newObject = key === 'lambda' ? firstCreateButton : null;
    const pending = { ...state, keys: { ...keys, [key]: undefined } };
    assert.equal(step.done(pending), false);
    const start = step.target(pending);
    assert.equal(start.element, primary);
    assert(start.context([content]));
    assert.deepEqual(Array.from(start.outline), outline);
    newObject = null;
    assert.equal(step.done(state), true);
    const cue = step.target(state);
    assert.equal(cue.element, undefined);
    assert.equal(cue.allow, undefined);
    assert.equal(cue.menu, undefined);
    assert.equal(cue.context, undefined);
    assert(step.detour.context([content]));
    assert.equal(step.detour.context([muTile, content]), false);
    assert.deepEqual(Array.from(cue.outline), [assetsView], 'only Assets stays outlined on completion');
    assert.equal(cue.placementAnchor, start.placementAnchor);
    assert.equal(cue.blockedHint, 'Press Next to continue.');
    assert.deepEqual(Array.from(step.target(pending).outline), outline, 'restoring the entry state restores the create cue');
  }
  elements.delete('[data-assets-content]');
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
  assert.deepEqual(Array.from(guideCompute.unmasked(state)), [output]);
  assert.equal(select.target(state).element, assetsTab, 'selection can still recover when Assets is hidden');
  elements.set('[data-assets-content]', content);
  elements.set('[data-asset-key="lambda"]', lambdaTile);
  elements.set('[data-asset-key="mu"]', muTile);
  assert.equal(select.target(state).text, 'Click λ to select it.');
  touch = true;
  assert.equal(select.target(state).text, 'Tap λ to select it.');
  touch = false;
  selected = ['lambda'];
  const second = select.target(state);
  assert.equal(second.element, muTile);
  assert.equal(second.clickHint({}, [muTile]), 'Hold Ctrl/Cmd or Shift while clicking μ.');
  for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey']) assert(!second.clickHint({ [modifier]: true }, [muTile]));
  assert.deepEqual(Array.from(select.unmasked(state)), [assetsView]);
  muTab.dataset.shownIn = 'secondary';
  assert.equal(tip.done(state), false);
  const splitCue = tip.target(state);
  assert.equal(splitCue.text, 'Drag the λ tab onto the left pane to see both shapes beside the result.');
  assert.equal(splitCue.element, lambdaTab);
  assert.equal(splitCue.dropPane, leftPane);
  assert.deepEqual(Array.from(tip.workArea(state)), [lambdaTab, muTab], 'both operand tabs remain clickable');
  assert(splitCue.avoid.includes(output), 'the tip avoids covering the computed output');
  assert.deepEqual(Array.from(tip.unmasked(state)), [output]);
  lambdaTab.dataset.shownIn = 'primary';
  assert.equal(tip.done(state), true);
  computation.status = 'missing';
  computation.settings.fixedRank = true;
  compute.remove();
  assert.equal(walkCompute.target(state).element, stable);
  assert.equal(guideCompute.target(state, back).element, stable);
  console.log('PASS LR tutorial size boundaries, missing-equation recovery and Stable (GL) recovery');
}

run().then(urlMode).then(triggeredClickHint).then(completedStep).then(backToCompletedStep).then(backToActionStep).then(deadEnd).then(backCue).then(fullInstructionHeight).then(dockedGuide).then(conditionalSteps).then(optionalTip).then(finalTip).then(equivalentMenu).then(completedCreate).then(rebuiltTabActivation).then(pickerScrollGuard).then(nonRepeatingHints).then(lrProgress).then(tutorialMath).then(nativePopoverAndStepEntry).then(cubeProgress)
  .then(tropicalProgress)
  .catch(error => { console.error(error); process.exitCode = 1; });
