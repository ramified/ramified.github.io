'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Element extends EventTarget {
  constructor(text = '') {
    super();
    this.textContent = text;
    this.children = [];
    this.dataset = {};
    this.style = { setProperty() {} };
    this.classList = { contains: () => false, remove() {}, toggle() {} };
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
  replaceChildren(...children) {
    this.children = [];
    this.append(...children);
  }
  checkVisibility() { return !!this.parentElement; }
  getBoundingClientRect() { return { left: 40, top: 40, right: 140, bottom: 80, width: 100, height: 40 }; }
  setAttribute() {}
  removeAttribute() {}
  toggleAttribute() {}
  focus() {}
}

function fixture() {
  const document = Object.assign(new EventTarget(), {
    body: new Element(),
    getElementById(id) { return this.body.children.find(node => node.id === id); },
    querySelector: () => null,
    readyState: 'complete'
  });
  const window = new EventTarget();
  const opener = new Element('New object');
  const choice = new Element('Young');
  const outside = new Element('Outside');
  document.body.append(opener, choice, outside);
  let cue = opener, opens = 0, done = false, begins = 0, completeRestore;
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
  let frameId = 0, time = 0;
  const frames = new Map();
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
      copy: { step: n => String(n), back: 'Back', next: 'Next', skip: 'Skip step', exit: 'Exit', blocked: 'Blocked', done: 'Press Next.' },
      tutorials: [{ id: 'test', resources: [], steps: [step, step], refresh() {}, guidePanels: () => [] }],
      element: (tag, text) => new Element(text)
    },
    MathWorkspaceTutorialAPI: {
      ready: Promise.resolve(), beginSession() { begins++; cue = opener; done = false; },
      endSession: () => new Promise(resolve => { completeRestore = resolve; }),
      focusPanels() {}, revision: () => 0, snapshot: () => ({ revision: 0, assets: [] }), panels: () => []
    },
    MathWorkspaceLoader: { ensure() {} },
    MathWorkspaceObjectPanels: {},
    MathWorkspacePanelRegistry: {}
  });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorials.js'), 'utf8'), {
    window, document, URL, location: { href: 'http://localhost/' }, innerWidth: 800, innerHeight: 600,
    getComputedStyle: () => ({ overflowX: 'visible', overflowY: 'visible' }),
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame(draw) { frames.set(++frameId, draw); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });
  const byId = id => document.getElementById(id);
  const guide = () => byId('workspace-tutorial-guide');
  return {
    opener, choice, outside, input, click, frame, guide, opens: () => opens, begins: () => begins,
    setCue: target => { cue = target; },
    ring: () => byId('workspace-tutorial-ring'),
    action: label => guide().children.at(-1).children.find(control => control.textContent === label),
    restore: () => completeRestore(),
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

  view.click(view.action('Skip step'));
  assert.equal(view.guide().dataset.step, '2', 'Skip can activate a newly revealed control');
  view.click(view.action('Exit'));
  assert.equal(view.guide(), undefined);
  assert.equal(view.ring(), undefined);
  view.frame();
  assert.equal(view.guide(), undefined);

  const restarted = view.start();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(view.begins(), 1, 'a new guide waits for the previous restore');
  view.restore();
  await restarted;
  assert.equal(view.begins(), 2);
  view.click(opener);
  assert.equal(view.opens(), 2, 'the reopened guide accepts its first press');
  console.log('PASS tutorial press, release fallback, Skip, Exit and relaunch');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
