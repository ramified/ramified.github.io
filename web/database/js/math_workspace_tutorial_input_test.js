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

function fixture(search = '', { reducedMotion = true } = {}) {
  const document = Object.assign(new EventTarget(), {
    body: new Element(),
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
  Object.assign(window, {
    MathWorkspaceTutorialCatalog: {
      copy: { back: '‹ Back', next: 'Next', finish: 'Done', tip: 'Tip', closeTutorial: 'Close tutorial', blocked: 'Blocked', unknown: 'This tutorial or mode is unavailable.', done: action => `Press ${action}.` },
      tutorials: [{ id: 'test', resources: [], steps, refresh() {} }],
      element: (tag, text, className) => Object.assign(new Element(text), { className })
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
    history: { replaceState() {} }, innerWidth: 800, innerHeight: 600,
    console: { error: (...args) => errors.push(args) },
    getComputedStyle: () => ({ overflowX: 'visible', overflowY: 'visible' }),
    matchMedia: () => ({ matches: reducedMotion }), setTimeout, clearTimeout,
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
  assert.equal(status.textContent, 'Choose Young.', 'a multi-target cue names the action');
  assert.deepEqual(view.errors, []);
  console.log('PASS the picker scrolls and blocked clicks use the highlighted area to choose their hint');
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

run().then(urlMode).then(triggeredClickHint).then(completedStep).then(backToCompletedStep).then(backToActionStep).then(deadEnd).then(backCue).then(optionalTip).then(finalTip).then(equivalentMenu).then(completedCreate).then(rebuiltTabActivation).then(pickerScrollGuard).then(lrProgress)
  .catch(error => { console.error(error); process.exitCode = 1; });
