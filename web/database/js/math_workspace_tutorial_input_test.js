'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { joinBrightAreas } = require('./math_workspace_tutorials.js');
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
    createElementNS: (_, localName) => Object.assign(new Element(), { localName }),
    getElementById(id) { return this.body.children.find(node => node.id === id); },
    querySelector(selector) {
      if (selector === '#workspace-canvas-resizer') return this.getElementById('workspace-canvas-resizer');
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
  document.querySelectorAll = () => [opener];
  opener.closest = () => null;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), { window, document, Event, matchMedia: () => ({ matches: false }) });
  const { writeTutorialText, findTutorial } = window.MathWorkspaceTutorialCatalog;
  Object.assign(window, {
    MathWorkspaceTutorialCatalog: {
      writeTutorialText, tutorials: [],
      copy: { back: '‹ Back', next: 'Next', finish: 'Done', tip: 'Tip', closeTutorial: 'Close tutorial', blocked: 'Blocked', unknown: 'This tutorial or mode is unavailable.', done: action => `Press ${action}.` },
      findTutorial: id => id === 'test' ? { id, resources: [], steps, refresh() {} } : findTutorial(id),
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

function brightRectangles() {
  const panel = { left: 0, top: 0, right: 200, bottom: 200 };
  const box = (left, top, right, bottom, owner = panel) => Object.freeze({ left, top, right, bottom, panel: owner });
  const a = box(10, 10, 80, 30), b = box(20, 40, 90, 60), c = box(20, 100, 80, 120);
  assert.deepEqual(joinBrightAreas([a, b]), [box(10, 10, 90, 60)], '10 px between rows');
  assert.deepEqual(joinBrightAreas([a, c, b]), [box(10, 10, 90, 120)], 'a chain in any order');
  assert.deepEqual(joinBrightAreas([a, box(90, 10, 120, 25)]), [box(10, 10, 120, 30)], 'side by side');
  for (const gap of [44, 60]) {
    const far = box(10, 30 + gap, 80, 120);
    assert.deepEqual(joinBrightAreas([a, far]), [a, far]);
  }
  const other = box(20, 40, 90, 60, { ...panel });
  assert.deepEqual(joinBrightAreas([a, other]), [a, other], 'distinct panels with the same bounds');
  assert.deepEqual(joinBrightAreas([a], [box(65, 2, 96, 25)]), [box(7, 0, 99, 33)], 'hold the ring and clip its margin');
  assert.deepEqual(joinBrightAreas([box(20, 15, 50, 25), a]), [a], 'drop a contained piece');
  assert.deepEqual(joinBrightAreas([a, c], [box(60, 25, 94, 58)]), [box(7, 7, 97, 123)], 'a frame can bring the next row within reach');
  assert.deepEqual(joinBrightAreas([], [a]), [a], 'a standalone frame retains its hole');
  assert.deepEqual(joinBrightAreas([]), []);
}

async function brightControls() {
  brightRectangles();
  const view = fixture(), panel = new Element(), first = new Element(), second = new Element();
  panel.matches = selector => selector.includes('.workspace-canvas-pane');
  view.add(panel);
  panel.append(first, second, view.opener);
  first.append(view.choice);
  const place = (node, top, bottom) => { node.getBoundingClientRect = () => ({ left: 40, right: 140, top, bottom }); };
  place(panel, 80, 220);
  place(first, 100, 130);
  place(view.choice, 100, 130);
  place(second, 140, 170);
  place(view.opener, 130, 140);
  let hideRing = false;
  view.step.target = () => ({ element: view.choice, text: 'Choose Young.', outline: hideRing ? [] : undefined });
  view.step.unmasked = () => [first, second];
  view.step.doneSpotlight = () => second;
  await view.start();
  const holes = () => view.holes().map(({ attributes }) => [...attributes]);
  const before = holes();
  assert.equal(before.length, 1, 'one mask hole including the frame');
  const point = { clientX: 75, clientY: 135, detail: 1 };
  assert(view.input('pointerdown', view.opener, { ...point, pointerType: 'touch', detail: 0 }));
  assert(view.input('click', view.opener, point));
  assert.equal(view.opens(), 1);
  view.frame();
  assert.equal(view.action('Next').ariaDisabled, 'true', 'the gap is usable without completing the step');
  assert(!view.input('click', view.outside, point), 'another panel cannot use the gap');
  assert(!view.input('click', second, { ...point, clientY: 155 }), 'a read-only result keeps its guard');
  view.click(view.choice);
  view.frame();
  assert.equal(view.action('Next').ariaDisabled, null);
  assert.deepEqual(holes(), before, 'moving the ring between the same two rows keeps the bright rectangle still');
  hideRing = true;
  view.frame();
  view.frame();
  assert.deepEqual(holes(), before, 'removing the ring on completion also keeps the rectangle still');
  place(panel, 100, 170);
  view.frame();
  assert.equal(view.holes()[0].attributes.get('height'), 70, 'a resized panel still clips the hole');
  assert(view.input('keydown', view.opener, { key: 'Enter' }));
  assert(view.input('click', view.opener, { detail: 0 }));
  const panes = new Element(), resizer = new Element();
  panes.id = 'workspace-canvas-panes';
  resizer.id = 'workspace-canvas-resizer';
  view.add(panes);
  view.add(resizer);
  panes.append(panel);
  place(panes, 100, 170);
  resizer.getBoundingClientRect = () => ({ left: 40, right: 240, top: 170, bottom: 180 });
  view.frame();
  assert.equal(view.holes().length, 1, 'one rectangle for the canvas and its resize bar');
  assert.equal(view.holes()[0].attributes.get('height'), 80);
  assert(view.input('pointerdown', resizer, { clientX: 75, clientY: 175 }));
  view.input('pointerup', resizer);
  view.input('click', resizer);
  assert(!view.input('pointerdown', resizer, { clientX: 160, clientY: 175 }), 'the bar stays dim below the other pane');
  view.step.unmasked = () => [view.outside];
  view.frame();
  assert(!view.input('pointerdown', resizer, { clientX: 75, clientY: 175 }), 'a dim canvas cannot be resized');
  assert.deepEqual(view.holes().map(h => h.attributes.get('height')), [40]);
  assert.deepEqual(view.errors, []);
  console.log('PASS tutorial bright rectangles, panel boundaries, input in gaps and stillness on completion');
}

const walkthroughStarts = new Set();
function assertWalkthroughStart(lesson, state) {
  const first = lesson.walkthroughSteps.find(step => !step.when || step.when(state));
  const leave = first.enter?.(state, false);
  assert(!first.done(state), lesson.id + ' must start Show me how with an action');
  leave?.();
  walkthroughStarts.add(lesson.id);
}

function closedSurfaceProgress() {
  const window = {}, board = require('./math_workspace/sources/js/mosaic_calculator.js').__test;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, Event, performance, CSS:{escape:key=>key}, matchMedia: () => ({ matches: false }),
      document:{querySelector:sel => sel.includes('data-canvas-tab') ? tab : sel.includes('data-asset-key') ? tile : null} });
  const { findTutorial } = window.MathWorkspaceTutorialCatalog;
  const main = findTutorial('closed-surfaces');
  assert.equal(main.steps.length,9);
  for (const [suffix,n] of [['geodesics',5],['billiards',4],['cover',8]]) {
    const lesson = findTutorial(main.id+'-'+suffix);
    assert.equal(lesson.parent,main.id);
    assert.equal(lesson.example,main);
    assert.equal(lesson.steps.length,n);
  }
  const action = new Element(), button = new Element(), multi = new Element(), canvas = new Element();
  const tab = new Element(), shell = new Element(), length = new Element(), reversed = new Element();
  const root = new Element(), form = new Element(), lattice = new Element(), tile = new Element();
  tile.closest = () => null;
  root.append(shell,tab,form,tile);
  form.append(lattice);
  form.querySelector = sel => sel === '[data-mosaic-field="lattice"]' ? lattice : null;
  shell.append(action,button,multi,canvas,length,reversed);
  canvas.closest = sel => sel === '.workspace-native-surface' ? shell : null;
  canvas.getBoundingClientRect = () => ({left:40,top:40,width:100,height:100});
  multi.checked = true;
  action.value = 'tile';
  action.querySelector = sel => new Element(({'glue-boundary':'Glue boundary','reverse-glue':'Reverse arrows',
    tile:'Add / remove tiles',billiard:'Place the ball'})[sel.split('"')[1]]);
  const fields = { 'background-action':action, 'background-begin-second-chain':button,
    'background-multi-edges':multi, 'mosaic-canvas':canvas, 'background-chain-length':length, 'background-chain-reversed':reversed };
  const editor = { environment:{document:{getElementById:name => fields[name]}}, objectIO(key) {
    const f = board.state;
    if (key === 'mosaic-small-cusp') return board.computeDisplayedBackgroundCuspVertices().some(v => v.angleRadians < 2*Math.PI - 1e-6);
    if (key === 'mosaic-geometry') return { radius:.1, cells:Array.from({length:25},(_,i) => [(i%5+.5)/5,(Math.floor(i/5)+.5)/5]) };
    return { ...board.analyzeBackgroundSpace(), pairs:f.gluedEdges, removed:[...f.removedTiles], cuts:[],
      lattice:f.lattice,rows:5,cols:5,pending:f.pendingGlueEdge,chains:f.pendingGlueChains,backgroundChainReversed:f.backgroundChainReversed };
  } };
  const panels = [], layout = [], s = { keys:{}, panels, assets:new Map(), api:{
    assetKey:a => a.kind, panels:() => panels, selected:() => [s.keys.S],
    moveToMain(p) { assert.equal(p.location,'hidden'); p.location = 'main'; layout.push('Assets',p.definition.id); },
    focusPanels(keep) { assert.deepEqual([...keep],panels); },
    promoteSidePanel(p) { assert.equal(p.location,'side'); layout.push(p.definition.id,'Import / Export'); },
    update(a,{data}) { a.data = data; board.setTestBoard(data); },
    create(kind, name, data) {
      const a = {kind,data};
      s.assets.set(kind,a);
      this.update(a,{data});
      return a;
    },
    openPanel(id,key,location) {
      const node = new Element();
      node.closest = () => null;
      root.append(node);
      const p = {id,node,definition:{id},location,assetKey:key,computation:{refs:{asset:key}}};
      if (id === 'mosaic-view') p.propertyRenderer={editor};
      if (id === 'mosaic-space-input') p.controls=form;
      panels.push(p);
      return p;
    }
  } };
  main.result(s);
  main.showResult(s);
  assert.equal(main.prepareWalkthrough(s),undefined);
  assertWalkthroughStart(main,s);
  const [, square, , annulus, torus, flip, again, puncture, finish] = main.steps;
  assert.deepEqual(layout,['Assets','mosaic-view','mosaic-statistics','Import / Export']);
  assert.equal(main.resultTitle,'A torus.');
  assert.equal(main.readResult(s).output,canvas);
  assert(torus.done(s) && !finish.done(s));
  assert.equal(s.surface.pairs.length,10);
  assert.equal(s.surface.removed.length,0);
  assert.equal(action.value,'tile','result does not choose Reverse arrows for the learner');
  assert.equal(flip.target(s).text,'Set Click action to Reverse arrows.');
  action.value = 'reverse-glue';
  assert.equal(flip.target(s).text,'Click a side to reverse its arrows.');
  board.reverseGluedBoundaryGroupAt({index:14,dir:0});
  main.refresh(s);
  assert(flip.done(s));
  assert.match(flip.doneText(s),/Klein bottle/);
  assert.equal(again.target(s).text,'Click the same side again.');
  board.reverseGluedBoundaryGroupAt({index:14,dir:0});
  main.refresh(s);
  assert(again.done(s));
  panels[0].node.hidden = true;
  assert.equal(again.target(s).element,tab);
  assert(!again.done(s));
  panels[0].closed = true;
  main.refresh(s);
  assert.equal(again.target(s).element,tile);
  assert.match(again.target(s).text,/Double-click S.*Open/);
  assert(!again.done(s));
  panels[0].closed = false;
  panels[0].node.hidden = false;
  const post = findTutorial('closed-surfaces-geodesics');
  post.prepare(s);
  main.refresh(s);
  assert(finish.done(s),'a postscript repairs the torus');
  board.reverseGluedBoundaryGroupAt({index:14,dir:0});
  post.prepare(s);
  main.refresh(s);
  assert.equal(s.surface.orientable,false,'a postscript keeps a learner’s reversed seam');
  const mosaic = require('./math_workspace_mosaic.js');
  const sphere = mosaic.spacePreset('sphere'), two = mosaic.spacePreset('genus2');
  sphere.gluedEdges.push(...two.gluedEdges.slice(-2));
  sphere.removedTiles = two.removedTiles;
  s.api.update(s.assets.get(s.keys.S),{data:sphere});
  main.refresh(s);
  assert(s.surface.closedSurface && editor.objectIO('mosaic-small-cusp') && s.surface.removed.includes(12));
  post.prepare(s);
  main.refresh(s);
  assert(finish.done(s) && !editor.objectIO('mosaic-small-cusp'),'a cusp below 2π needs the nonpositively curved example');
  panels.splice(0);
  s.assets.clear();
  s.keys={};
  post.prepare(s);
  main.refresh(s);
  assert.deepEqual(panels.map(p => [p.definition.id,p.location]),[['mosaic-view','main']]);
  assert.equal(s.surface.genus,2);
  s.api.openPanel('mosaic-space-input',s.keys.S,'side');
  s.api.openPanel('mosaic-statistics',s.keys.S,'side');
  assert.equal(square.target(s).element,lattice);
  assert(annulus.workArea(s).some(e=>e.contains(length)&&e.contains(reversed)&&e.contains(canvas)));
  const grid = {rows:5,cols:5,lattice:'square',backgroundAction:'glue-boundary'};
  const click = (index,dir) => (multi.checked ? board.toggleGlueBoundaryMulti : board.toggleGlueBoundary)({index,dir});
  const perimeter = Array.from({length:5},(_,i)=>[[20-5*i,2],[4+5*i,0],[i,3],[24-i,1]]).flat();
  const coordinate = (index,dir) => {
    const [dx,dy] = [[1,0],[0,1],[-1,0],[0,-1]][dir];
    return [50+index%5*20+dx*10,50+Math.floor(index/5)*20+dy*10];
  };
  function suggested(step) {
    main.refresh(s);
    const target = step.target(s);
    assert.equal(target.element,canvas,target.text);
    const r = target.outline[0].getBoundingClientRect();
    return [Math.round((r.left+r.right)/2),Math.round((r.top+r.bottom)/2)];
  }
  function expectEdge(step,index,dir) {
    assert.deepEqual(suggested(step),coordinate(index,dir));
    click(index,dir);
  }
  function press(step) {
    main.refresh(s);
    assert.equal(step.target(s).element,button);
    board.beginSecondGlueBoundaryChain();
  }
  action.value = grid.backgroundAction;
  for (const reverse of [false,true]) for (const start of perimeter) {
    board.setTestBoard(grid);
    Object.assign(board.state,{backgroundChainLength:5,backgroundChainReversed:reverse});
    main.refresh(s);
    assert.match(annulus.target(s).text,/set length to 5/);
    click(...start);
    main.refresh(s);
    const followRing = () => {
      const xy = suggested(annulus);
      const next = perimeter.find(e=>coordinate(...e).every((n,i)=>n===xy[i]));
      assert(next,'cue names a boundary edge');
      click(...next);
    };
    if (annulus.target(s).element !== button) followRing();
    press(annulus);
    followRing();
    press(annulus);
    main.refresh(s);
    assert(annulus.done(s),'length 5 from '+start+' reversed='+reverse);
    assert.equal(new Set(s.surface.pairs.map(p=>p.first.dir)).size,1,'no corner');
  }
  board.setTestBoard(grid);
  Object.assign(board.state,{backgroundChainLength:1,backgroundChainReversed:false});
  for(const i of [20,15,10,5,0]) expectEdge(annulus,i,2);
  press(annulus); expectEdge(annulus,4,0); press(annulus);
  main.refresh(s);
  assert(annulus.done(s));
  expectEdge(torus,0,3); press(torus); expectEdge(torus,24,1); press(torus);
  main.refresh(s);
  assert(torus.done(s) && again.done(s) && !flip.done(s));
  const gluedEdges = board.state.gluedEdges;
  for (const i of [0,1,6,7,8,11,12,13,16,17,18]) {
    const usual = [[i-5,1,i+5,3],[i-1,0,i+1,2]];
    const other = [[i+1,2,i-1,0],[i+5,3,i-5,1]];
    for (const order of i<5 ? [usual] : [usual,other]) for (const useChains of [true,false]) {
      multi.checked = board.state.backgroundMultiEdges = true;
      board.setTestBoard({...grid,gluedEdges});
      board.toggleBackgroundTile(i);
      main.refresh(s);
      assert.equal(puncture.done(s),i>5);
      if (i<5) continue;
      assert.equal(finish.target(s).element,multi);
      multi.checked = board.state.backgroundMultiEdges = useChains;
      for (const [a,d,b,e] of order) {
        if (!useChains && order === usual) expectEdge(finish,a,d);
        else click(a,d);
        if (useChains) press(finish);
        else {
          main.refresh(s);
          assert.deepEqual(s.surface.pending,{index:a,dir:d});
          assert.equal(finish.target(s).text,'Click the opposite side.');
        }
        expectEdge(finish,b,e);
        if (useChains) press(finish);
      }
      main.refresh(s);
      assert(finish.done(s),'genus two with hole at '+i);
    }
  }
  const [first,relax,compute,around,drag] = post.steps;
  const inset = new Element(), restart = new Element(), play = new Element(), follow = new Element(), dots = new Element();
  const drawButton = new Element(), relaxButton = new Element(), computeButton = new Element(), groupText = new Element();
  root.append(inset,restart,play,follow,drawButton,relaxButton,computeButton,groupText,dots);
  Object.assign(fields,{'show-cusps':dots,'homology-disc':inset,'cover-restart':restart,
    'draw-homology-loop':drawButton,'relax-homology-cords':relaxButton,'compute-homology':computeButton,'homology-group':groupText,
    'cover-motion':new Element(),'cover-canvas':canvas,'cover-follow':follow,'cover-picture':new Element(),
    'cover-play':play,'cover-place':new Element()});
  const examples = [];
  const view = { ...editor, objectIO(name,value) {
    if (name === 'mosaic-example-loop') return examples.push(value);
    return name === 'mosaic-loops' ? s.loops : s.ball;
  } };
  for (const id of ['mosaic-homology','mosaic-poincare'])
    s.api.openPanel(id,s.keys.S,'side').propertyRenderer={editor:view};
  action.value = 'loops';
  s.loops = {drawn:false,strokes:0,relaxed:false,settled:true};
  assert.equal(first.target(s).text,'Press Draw a loop, then draw a closed curve across the board.');
  assert(!first.done(s) && !first.workArea(s).includes(computeButton));
  assert.equal(first.backTo,'done');
  assert.equal(around.backTo,'done');
  const seam = s.surface.pairs.find(p => p.first.dir === 2);
  seam.reversed = true;
  const [[start,endPoint]] = first.target(s).outline.at(-1).points();
  assert.equal(start[0],endPoint[0],'close the stroke vertically when a horizontal stroke returns on a different row');
  first.perform(s);
  assert(examples.pop().vertical);
  seam.reversed = false;
  s.loops.drawing = true;
  assert.equal(first.target(s).element,canvas);
  s.loops.resume = true;
  assert.equal(first.target(s).text,'Go on from the white dot.');
  Object.assign(s.loops,{drawn:true,strokes:1,drawing:false,resume:false});
  assert(first.done(s) && !relax.done(s),'a closed stroke counts before H₁');
  assert.equal(first.doneText,'Your loop stays as you drew it.');
  assert.equal(relax.target(s).element,relaxButton);
  assert.equal(relax.target(s).text,'Press Relax.');
  assert(!relax.workArea(s).includes(computeButton));
  s.loops.relaxed = true;
  assert(!first.done(s) && first.target(s).element === relaxButton,'dragging early has a Reset path');
  assert(!relax.done(s),'an empty basis cannot make the drawing settled');
  s.loops.vanished = true;
  assert(!relax.done(s));
  assert.match(relax.target(s).text,/shrinks to a point.*leaves the board/);
  assert.equal(relax.target(s).element,drawButton);
  s.loops.vanished = false;
  relax.enter(s);
  relax.perform(s);
  assert.equal(examples.length,0,'Skip keeps the learner’s loop while it relaxes');
  s.loops.vanished = true;
  assert(!relax.done(s));
  assert.equal(examples.pop().around,false,'Skip replaces a loop only if it disappears');
  relax.enter(s);
  assert(!relax.done(s) && !examples.length,'no automatic replacement after Back');
  Object.assign(s.loops,{strokes:2,vanished:false,still:true});
  assert(relax.done(s) && !compute.done(s));
  assert.match(relax.doneText,/not trivial in π₁/);
  assert.equal(compute.target(s).text,'Press Compute H₁.');
  s.loops.group = 'H₁ = ℤ⁴';
  assert(!compute.done(s));
  s.loops.classText = '−a₂';
  assert(compute.done(s));
  assert.equal(compute.doneText(s),'H₁(S) = ℤ⁴, and your loop has the class −a₂.');
  assert.equal(compute.target(s).element,groupText,'Compute has been replaced by the group');
  Object.assign(s.loops,{group:'H₁ = ℤ ⊕ ℤ/2',classText:'0'});
  assert.equal(compute.doneText(s),'H₁(S) = ℤ ⊕ ℤ/2, and your loop has the class 0.');
  around.enter(s);
  assert(!around.done(s),'a previous separating curve does not count as a new drawing');
  assert.equal(around.target(s).text,'Press Draw a loop, then draw around the hole.');
  s.loops.drawing = true;
  assert.equal(around.target(s).element,canvas);
  s.loops.drawing = false;
  assert(!around.done(s),'cancelling the pen preserves the previous curve');
  Object.assign(s.loops,{strokes:3,classText:'a₁'});
  assert(!around.done(s) && around.target(s).element === drawButton);
  Object.assign(s.loops,{strokes:4,classText:'0',still:false});
  assert(!around.done(s));
  s.loops.vanished = true;
  assert.match(around.target(s).text,/shrank to a point/);
  Object.assign(s.loops,{strokes:5,vanished:false,still:true});
  assert(around.done(s));
  s.loops.strokes = 0;
  around.enter(s,true);
  assert(around.done(s));
  assert.match(around.doneText,/π₁.*class is 0/);
  Object.assign(s.loops,{held:-1,lengths:[5,5.3],settled:true});
  inset.getBoundingClientRect = () => ({left:0,top:0,width:300,height:300});
  assert.equal(drag.target(s).text,'Tick Show cusps.');
  dots.checked = true;
  assert.equal(drag.target(s).text,'Click the cusp.');
  s.loops.cusp = true;
  const gesture = (type,x,y) => inset.dispatchEvent(Object.assign(new Event(type),{pointerId:1,clientX:x,clientY:y}));
  const leave = drag.enter(s);
  gesture('pointerdown',30,150);
  gesture('pointerup',270,150);
  assert(!drag.done(s),'dragging empty space does not count');
  assert.match(drag.target(s).clickHint(null,[inset]),/Start on a curve/);
  s.loops.held = 1;
  gesture('pointerdown',30,150);
  gesture('pointerup',120,150);
  assert(!drag.done(s));
  assert.equal(drag.target(s).clickHint(null,[inset]),'Not across yet. Drag past the centre.');
  for (const offset of [12,25,40,60]) {
    s.crossing = null;
    gesture('pointerdown',30,150+offset);
    gesture('pointermove',270,150+offset);
    assert(!drag.done(s),'release is required');
    gesture('pointerup',270,150+offset);
    assert(drag.done(s),'pass '+offset+' px beside the centre');
  }
  assert.match(drag.doneText(s),/shrinks back/);
  s.loops.lengths[1] = 4;
  assert.match(drag.doneText(s),/another geodesic/);
  leave();
  assert.equal(post.walkthroughSteps[0].target({...s,crossing:null}).text,'Drag a loop on the board.');
  const game = findTutorial('closed-surfaces-billiards').steps;
  const cross = game[3];
  s.surface.pairs[0].reversed = true;
  const group = s.surface.pairs[0].group;
  for (const motion of ['board','cover']) {
    const stop = cross.enter(s);
    s.ball = {playing:true,placed:true,aimed:true,ready:true,motion};
    action.value = 'reverse-glue';
    assert.equal(cross.target(s).text,'Set Click action to Place the ball.');
    action.value = 'billiard';
    assert.equal(cross.target(s).text,'Watch the ball cross the reversed side.');
    s.started = performance.now()-10001;
    assert.equal(cross.target(s).element,restart);
    s.ball.playing = false;
    s.ball.hitCusp = true;
    assert.equal(cross.target(s).text,'The ball hit a cusp. Choose another direction.');
    s.ball.lastReversedGroup = group+1;
    assert(!cross.done(s));
    s.ball.lastReversedGroup = group;
    assert(cross.done(s));
    s.ball.motion = motion === 'board' ? 'cover' : 'board';
    assert(cross.done(s),'changing Motion keeps the completed crossing');
    stop();
  }
  const cover = findTutorial('closed-surfaces-cover').steps;
  s.surface.orientable = false;
  action.value = 'reverse-glue';
  s.ball = {ready:true,space:'disc',follow:true};
  assert(cover[0].done(s),'a non-orientable surface also has a cover');
  assert.equal(cover[1].target(s).element,action);
  action.value='billiard';
  assert.equal(cover[1].target(s).element,canvas);
  assert(!cover[1].done(s));
  s.ball.placed = true;
  assert(cover[1].done(s));
  assert.equal(cover[3].target(s).text,'Set Motion to Straight in the cover.');
  assert(!cover[3].done(s));
  s.ball.motion='cover';
  assert(cover[3].done(s));
  const end = cover[4].enter(s);
  s.ball = {pan:{x:0,y:0}};
  canvas.dispatchEvent(new Event('pointerdown'));
  canvas.dispatchEvent(new Event('pointermove'));
  assert(!cover[4].done(s));
  s.ball.pan = {x:.2,y:.1};
  canvas.dispatchEvent(new Event('pointermove'));
  assert(cover[4].done(s));
  end();
  assert.equal(cover[5].target(s).text,'Set Click action to Add / remove tiles.');
  action.value='tile';
  assert.equal(cover[5].target(s).text,'Click a tile to remove it.');
  board.toggleBackgroundTile(6);
  s.ball = {ready:true,picture:'geodesic',space:'region'};
  main.refresh(s);
  s.ball.ready = false;
  assert(!cover[5].done(s),'wait for the new metric before playing');
  s.ball.ready = true;
  assert(cover[5].done(s));
  assert.match(cover[5].doneText,/metric in which it is a geodesic/);
  const [bounce,compare] = cover.slice(6);
  bounce.enter(s);
  s.ball.motion='board';
  for(const step of [bounce,compare]){
    assert.equal(step.target(s).text,'Set Motion to Straight in the cover.');
    assert(!step.done(s));
  }
  s.ball.motion='cover';
  assert.equal(bounce.target(s).text,'Press Play.');
  assert(!bounce.done(s));
  s.ball.picture='conformal';
  assert.equal(bounce.target(s).text,'Set Picture to Geodesic boundary.');
  Object.assign(s.ball,{picture:'geodesic',playing:true,placed:true,aimed:true,waitSeconds:7.99});
  assert.equal(bounce.target(s).text,'Wait until the ball reaches the boundary.');
  assert(!bounce.workArea(s).includes(canvas),'the board still removes tiles');
  s.ball.waitSeconds=8;
  assert.equal(bounce.target(s).element,fields['cover-place']);
  action.value='billiard';
  s.ball.placing=true;
  assert.equal(bounce.target(s).element,canvas);
  Object.assign(s.ball,{placing:false,playing:false,aimed:false,waitSeconds:0});
  assert.match(bounce.target(s).text,/towards the hole/);
  s.ball.aimed=true;
  assert.equal(bounce.target(s).element,play);
  s.ball.playing=true;
  assert(!bounce.done(s));
  s.ball.reflected=true;
  assert(bounce.done(s));
  assert.equal(compare.target(s).text,'Set Picture to Conformal.');
  assert(!compare.done(s));
  s.ball.picture='conformal';
  assert(compare.done(s));
  assert(!bounce.done(s));
  s.ball.playing=false;
  assert(compare.done(s),'a paused comparison also counts');
  assert.match(compare.doneText,/curvature −1.*same angles.*infinitely far/);
  fields['cover-picture'].addEventListener('change',e=>s.ball.picture=e.target.value);
  play.click=()=>{s.ball.playing=true;};
  s.ball.reflected=false;
  bounce.perform(s);
  assert(bounce.done(s) && s.ball.playing);
  compare.perform(s);
  assert(compare.done(s) && s.ball.playing);
  bounce.enter(s);
  s.ball.picture='geodesic';
  assert(!bounce.done(s),'Back clears Skip');
  const open = s.api.openPanel;
  for (const [suffix,type,instruction] of [['geodesics','mosaic-homology','Drag a loop.'],
    ['billiards','mosaic-poincare','Press Play.'],['cover','mosaic-poincare','Press Play.']]) {
    const lesson = findTutorial(main.id+'-'+suffix);
    layout.length = panels.length = 0;
    s.assets.clear();
    s.keys = {};
    const calls = [], motion = {ready:true,placed:true,aimed:true,playing:false};
    const loops = {};
    relaxButton.click = () => { calls.push('Relax'); loops.relaxed = true; };
    computeButton.click = () => { calls.push('Compute'); loops.group = 'H₁ = ℤ⁴'; };
    s.api.openPanel = (id,...args) => {
      const p = open(id,...args);
      if (id === type) p.propertyRenderer = {editor:{...editor,objectIO(name,value) {
        if (name === 'mosaic-loops') return loops;
        if (name === 'mosaic-ball') return motion;
        if (name === 'mosaic-example-loop') {
          assert(value.around && value.hole === 12);
          loops.drawn = true;
          calls.push('Loop');
        } else if (name === 'mosaic-example-ball') calls.push(value);
      }}};
      return p;
    };
    lesson.result(s);
    lesson.showResult(s);
    assert.deepEqual(layout,['Assets','mosaic-view',type,'Import / Export']);
    assert.deepEqual(calls,suffix === 'geodesics' ? ['Loop','Relax','Compute'] : [suffix === 'cover' ? 'cover' : 'board']);
    assert.equal(lesson.prepareWalkthrough(s),undefined);
    assert.equal(lesson.readResult(s).output,canvas);
    assert.equal(lesson.resultInstruction,instruction);
    assert.doesNotMatch(lesson.resultTitle,/Drag|Press|Click/);
    assert.equal(s.surface.genus,2);
    assertWalkthroughStart(lesson,s);
  }
  console.log('PASS closed surfaces, torus and three postscript results, 20 starts, nine holes, five geodesic steps, reversed trail and cover pictures');
}

function checkWalkthroughStarts() {
  closedSurfaceProgress();
  const window = { MeromorphicFunctions: require('./meromorphic_functions.js') };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), { window });
  const { tutorials, findTutorial } = window.MathWorkspaceTutorialCatalog;
  // These two lessons only need a revision baseline and their result panels.
  for (const id of ['hodge-ci', 'zeros-and-poles']) {
    const lesson = findTutorial(id), panels = [], assets = new Map(), cards = new Set();
    const create = asset => { assets.set(asset.kind, asset); return asset; };
    const state = { keys: {}, seen: new Set(), panels, assets, api: {
      assetKey: a => a.kind, createVariety: (type, data) => create({ kind: 'variety', type, data }),
      create: kind => create({ kind, definition: 'ζ(s)' }),
      openPanel(id, assetKey) { panels.push({ definition: { id }, assetKey, pointRevision: 0 }); },
      openAssetProperty: type => cards.add(type), assetProperty: type => cards.has(type),
      closePicker() {}, moveToMain() {}, panelsFit: () => false, varietyRevision: () => 1
    } };
    lesson.result(state);
    lesson.showResult(state);
    assert.equal(lesson.prepareWalkthrough(state), undefined);
    assertWalkthroughStart(lesson, state);
  }
  assert.deepEqual(walkthroughStarts, new Set(tutorials.filter(t => t.result).map(t => t.id)));
  console.log('PASS Show me how starts unfinished in all', walkthroughStarts.size, 'lesson fixtures');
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

async function tallBlocks() {
  for (const width of [360,800]) {
    const view = fixture('', { width, height: 640, guideHeight: 120 });
    const row = (top,bottom) => ({ left: 0, right: width, top, bottom, width, height: bottom-top });
    view.outside.getBoundingClientRect = () => row(-100,900);
    view.opener.getBoundingClientRect = () => row(0,200);
    view.choice.getBoundingClientRect = () => row(380,640);
    Object.assign(view.step, {
      clearOnPhone: true, protect: () => [view.outside], unmasked: () => [view.outside],
      priority: () => [view.opener,view.choice]
    });
    await view.start();
    const bar = view.guide();
    const top = width <= 620 ? bar.getBoundingClientRect().top : parseFloat(bar.style.top);
    assert(top>200 && top+120<380, 'the bar uses the gap between the target and result in a tall block');
    assert.deepEqual(view.errors, []);
  }
  console.log('PASS tall bright blocks keep the target and result clear on phones and desktops');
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

async function stateBranches() {
  const view = fixture(), counter = () => view.guide().firstElementChild.firstElementChild.textContent;
  let branch = [];
  const step = { ...view.step, done: () => true };
  const branchStep = { ...step, branch: () => branch };
  view.steps.splice(0, 2, step, branchStep);
  for (const backTo of [undefined, 'done']) {
    branchStep.backTo = backTo;
    branch = [];
    await view.start();
    assert.equal(counter(), '1', 'no total before the branch');
    view.click(view.action('Next'));
    assert.equal(counter(), '2');
    assert(view.action('Done'));
    branch = [step, { ...step, when: () => false }, step];
    view.frame();
    assert(view.action('Next'));
    // The branch is chosen at activation, even if the last refresh showed a different path.
    branch = [step];
    view.click(view.action('Next'));
    assert.equal(counter(), '3/3');
    assert(view.action('Done'));
    view.click(view.action('‹ Back'));
    await settledRestore();
    assert.equal(counter(), '2');
    branch = [step, step];
    view.frame();
    view.click(view.action('Next'));
    assert.equal(counter(), '3/4', 'Back replaces the old branch');
    view.skip();
    assert.equal(counter(), '4/4');
    view.click(view.action('Done'));
    assert(!view.guide());
    branch = [{ ...step, when: () => false }];
    await view.start();
    view.skip();
    assert(view.action('Done'));
    view.click(view.action('Done'));
    assert(!view.guide());
  }
  assert.deepEqual(view.errors, []);
  console.log('PASS state branches, current choice, counter, filtering, Back, Skip and Done');
}

async function optionalWhy() {
  const view = fixture(), counter = () => view.guide().firstElementChild.firstElementChild.textContent;
  const branch = 'Count a dimension';
  let counted;
  view.outside.addEventListener('click', () => { counted = true; });
  const why = { why: true, enter() { counted = false; }, done: () => counted, waitingHint: 'Click a dot first.',
    target: () => ({ element: view.outside, text: 'Click a dot.' }) };
  function complete(label) {
    const action = view.action(label);
    assert.equal(counter(), branch);
    assert.equal(action.ariaDisabled, 'true');
    view.click(action);
    assert.equal(counter(), branch);
    assert.equal(view.guide().lastElementChild.children[2].textContent, why.waitingHint);
    const before = [view.guide().style.left, view.guide().style.top, action.getBoundingClientRect()];
    view.click(view.outside);
    view.frame();
    assert.notEqual(action.ariaDisabled, 'true');
    assert.deepEqual([view.guide().style.left, view.guide().style.top, action.getBoundingClientRect()], before);
  }
  view.steps.splice(1, 0, why);
  view.steps.push({ ...why, when: () => false });
  await view.start();
  const button = view.action(branch), next = view.action('Next');
  assert.equal(counter(), '1/2');
  assert(!button.hidden);
  assert.equal(button.style.visibility, 'hidden');
  view.click(view.opener);
  view.frame();
  const position = () => [view.guide().style.left, view.guide().style.top, next.getBoundingClientRect()];
  const before = position();
  view.click(view.choice);
  view.frame();
  assert.equal(button.style.visibility, 'visible');
  assert.deepEqual(position(), before);
  view.click(button);
  assert(button.hidden);
  complete('Next');
  view.markStale();
  view.click(view.action('‹ Back'));
  await settledRestore();
  assert.equal(counter(), '1/2');
  assert.equal(button.style.visibility, 'visible');
  view.click(button);
  complete('Next');
  view.click(next);
  assert.equal(counter(), '2/2');
  assert(button.hidden && view.action('Done'));
  view.click(view.action('‹ Back'));
  await settledRestore();
  assert.equal(counter(), '1/2');
  assert.equal(button.style.visibility, 'visible');
  view.click(next);
  assert.equal(counter(), '2/2');
  view.steps.splice(2);
  for (const explain of [true, false]) {
    await view.start();
    assert.equal(counter(), '1/1');
    assert(view.action('Done'));
    if (explain) {
      view.click(view.opener);
      view.frame();
      view.click(view.choice);
      view.frame();
      view.click(view.action(branch));
      complete('Done');
      view.click(view.action('Done'));
    } else view.skip();
    assert(!view.guide());
  }
  assert.deepEqual(view.errors, []);
  console.log('PASS Count a dimension gating, visibility, stillness, count, Back, Next, Done, Skip and filtering');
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
  assert.equal(view.input('workspace-tab-drop', view.opener, { detail: pane }), true, 'dropping the highlighted tab opens it, like a click');
  assert.equal(view.input('workspace-tab-drop', view.opener, { detail: null }), false, 'not into the sidebar');
  assert.equal(view.input('workspace-tab-drop', view.outside, { detail: pane }), false);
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

async function panelScrollCues() {
  for (const touch of [false, true]) {
    const f = fixture('', { reducedMotion: touch });
    const cards = Object.assign(new Element(), { id: 'workspace-cards' });
    f.add(cards);
    function panel(shadow = false) {
      const node = new Element(), head = new Element(), close = new Element('×'), up = new Element('↑'), handle = new Element('⋮⋮');
      cards.append(node);
      node.append(head);
      head.append(close, up, handle);
      head.closest = () => null;
      head.querySelector = sel => sel === '.drag-handle' ? handle : sel.includes('move-up') ? up : close;
      if (shadow) node.shadowRoot = { host: node, querySelectorAll: () => [head] };
      else node.querySelector = () => head;
      return {node, close, up, handle};
    }
    const pinned = panel(), first = panel(true), second = panel(), own = panel(true);
    pinned.node.classList.contains = name => name === 'is-pinned';
    const target = new Element('Edit');
    own.node.append(target);
    target.getRootNode = () => own.node.shadowRoot;
    target.getBoundingClientRect = () => ({ top: 620, bottom: 660, left: 20, right: 80 });
    const cue = { element: target, text: 'Edit.' };
    f.step.target = () => cue;
    f.steps[1] = { ...f.step, done: () => false };
    f.step.perform = () => { f.step.done = () => true; };
    const line = () => f.guide().children[1].textContent;
    const close = touch ? 'Close this panel to make room, or swipe up.' : 'Close this panel to make room, or scroll down.';
    const scroll = touch ? 'Swipe up to continue.' : 'Scroll down to continue.';
    await f.start();
    assert.equal(line(), close);
    assert.equal(f.rings().length, 1);
    cue.scrollArea = own.node;
    f.frame();
    assert.equal(line(), 'Edit.', 'a list owns its scroll cues');
    delete cue.scrollArea;
    cue.menu = own.node;
    f.frame();
    assert.equal(line(), scroll, 'a menu keeps the existing page cue');
    delete cue.menu;
    f.frame();
    assert(!f.input('click', pinned.close) && f.input('click', first.close) && !f.input('click', second.close));
    first.close.getRootNode = () => first.node.shadowRoot;
    f.step.unmasked = () => [first.close];
    f.frame();
    assert.equal(line(), close);
    assert(f.input('click', second.close));
    f.step.workArea = () => [second.node];
    f.frame();
    assert.equal(line(), 'Drag this panel to the top, or press ↑.');
    assert.equal(f.rings().length, 2);
    assert(f.input('click', own.up) && f.input('mousedown', own.handle));
    own.up.disabled = true;
    f.frame();
    assert.equal(line(), scroll);
    own.up.disabled = false;
    f.step.unmasked = () => [cards];
    f.frame();
    assert.equal(line(), 'Drag this panel to the top, or press ↑.', 'a parent protects all cards');
    f.window.dispatchEvent(new Event('scroll'));
    f.frame();
    assert.equal(line(), scroll);
    f.step.unmasked = () => [];
    f.frame();
    assert.equal(line(), scroll, 'no more panel hints until the next step');
    f.skip();
    assert.equal(line(), close);
    f.steps[1].done = () => true;
    f.steps[1].doneSpotlight = () => target;
    f.frame();
    assert.equal(line(), scroll, 'never suggest closing a panel after completion');
    assert.deepEqual(f.errors, []);
  }
  console.log('PASS side panel close, move and scroll cues, including shadow roots, touch and step reset');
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
    createElement: tag => Object.assign(new Element(), { tagName: tag, querySelector: () => null }),
    head: new Element()
  };
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), { window, document });
  const { splitTutorialMath, writeTutorialText } = window.MathWorkspaceTutorialCatalog;
  const cases = [
    ['𝓜̄₀,₅', '\\overline{\\mathcal{M}}_{0,5}'], ['g = 0', 'g = 0'], ['n = 5', 'n = 5'],
    ['45 | 123', '45 \\mid 123'], ['10 · 3 / 2 = 15', '10 \\cdot  3 / 2 = 15'],
    ['Δ', '\\Delta'], ['D₄', 'D_4'], ['τ', '\\tau'], ['P(i)', 'P(i)'],
    ['dim Hom(P(3), M)', '\\dim\\operatorname{Hom}(P(3), M)'],
    ['s₁s₂s₁', 's_1s_2s_1'], ['v⁵ + v³', 'v^5 + v^3'], ['x', 'x'],
    ['ℓ(w)', '\\ell (w)'], ['v^{ℓ(x)−ℓ(w)}', 'v^{\\ell (x)-\\ell (w)}'],
    ['λ ⊗ μ', '\\lambda \\otimes \\mu'],
    ['λ', '\\lambda'], ['μ', '\\mu'],
    ['χ', '\\chi'], ['M(λ)', 'M(\\lambda)'], ['V(λ)', 'V(\\lambda)'], ['M(-3, 4)', 'M(-3, 4)'], ['V(1, 2)', 'V(1, 2)'],
    ['λ = (3,1)', '\\lambda = (3,1)'], ['μ = (2)', '\\mu = (2)'],
    ['(3,1)', '(3,1)'], ['(3, 1)', '(3, 1)'], ['(2)', '(2)'],
    ['h^{2,1}', 'h^{2,1}'], ['h^{2,1} = 73', 'h^{2,1} = 73'], ['ℙ⁵', '\\mathbb{P}^{5}'],
    ['X₄', 'X_4'], ['f₂', 'f_2'],
    ['[p]', '[p]'], ['[C]²', '[C]^2'], ['24[p]', '24[p]'], ['c₁', 'c_1'], ['c₂', 'c_2'],
    ['ℙ³', '\\mathbb{P}^{3}'], ['C² = 2g − 2', 'C^2 = 2g - 2']
  ];
  for (const [plain, tex] of cases) {
    assert.deepEqual(Array.from(splitTutorialMath(`Try ${plain}.`), segment => [segment.text, segment.tex]),
      [['Try ', undefined], [plain, tex], ['.', undefined]]);
  }
  assert.deepEqual(Array.from(splitTutorialMath('Try □(2, 1).'), ({ text, rows }) => [text, rows && Array.from(rows).join()]),
    [['Try ', undefined], ['(2, 1)', '2,1'], ['.', undefined]]);
  const unrelated = 'Stable (GL), q₃, 3, 3 and 1/7.';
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
  writeTutorialText(line, 'Try □(2, 1).');
  assert.equal(line.textContent, 'Try (2, 1).');
  const shape = line.children.find(node => node.className === 'workspace-tutorial-math-unbroken').children[0].children[1];
  assert.deepEqual(shape.children.map(row => row.children.length), [2, 1], 'a Young diagram is drawn row by row');
  writeTutorialText(line, unrelated);
  assert.equal(line.textContent, unrelated);
  assert.equal(converted.length, 3, 'ordinary parenthesized text and numbers are not converted');
  window.MathJax.chtmlStylesheet = () => { throw new Error('Styles unavailable'); };
  writeTutorialText(line, 'Try h^{2,1}.');
  assert.equal(line.textContent, 'Try h^{2,1}.');
  assert(!line.children.flatMap(node => [node, ...(node.children || [])]).some(node => node.className === 'workspace-tutorial-math'), 'missing CSS leaves visible plain text');
  console.log('PASS tutorial math splitting, fallback, emphasis, accessible plain text, CHTML styles and rendering cache');
}

async function inlineOptionsAndStepEntry() {
  const view = fixture('', { width: 390, height: 740, guideHeight: 115 });
  const optionsPanel = new Element('Display options');
  view.add(optionsPanel);
  optionsPanel.append(view.choice);
  optionsPanel.hidden = true;
  view.choice.getBoundingClientRect = () => ({ left: 50, right: 300, top: 650, bottom: 680, width: 250, height: 30 });
  view.opener.addEventListener('click', () => { optionsPanel.hidden = false; });
  const entries = [];
  let exits = 0;
  view.step.enter = (state, restoredDone) => { entries.push(restoredDone); return () => exits++; };
  view.step.backTo = 'done';
  view.step.target = () => ({ element: optionsPanel.hidden ? view.opener : view.choice, text: 'Change Zoom.' });
  view.step.workArea = () => [view.opener, view.choice];
  await view.start();
  assert.deepEqual(entries, [false]);
  view.click(view.opener);
  view.frame();
  assert.equal(view.guide().dataset.dock, 'top', 'the bar clears the slider');
  view.click(view.choice);
  view.frame();
  assert.equal(view.action('Next').ariaDisabled, null);
  view.click(view.action('Next'));
  assert(!optionsPanel.hidden, 'Next leaves Display options open');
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
  console.log('PASS inline options, Next, step entry and restored-done lifecycle');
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
    '[data-scene-asset="T"][data-layer-control="visibleProjection"]': projection, '[data-scene-asset="T"][data-layer-control="visibleSlice"]': slice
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
    assertWalkthroughStart(t, state);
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
  assert.equal(move.target(state).text, 'Tick Slice again, then drag Move slice.');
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

function tabClickLoop(step, state, touch, show) {
  const warning = touch ? "Don't tap it: drag" : "Don't click it: drag";
  const tease = touch ? 'Tap, tap, tap… 🙃 Drag' : 'Click, click, click… 🙃 Drag';
  function check(i, prefix) {
    const [tab, other, pane, goal, purpose = ''] = show(i % 2);
    assert(!step.done(state));
    const drag = step.target(state);
    const text = prefix + ' the ' + goal + (prefix === 'Drag' ? purpose : '') + '.';
    assert.equal(drag.element, tab);
    assert.equal(drag.dropPane, pane);
    assert.equal(drag.text, text);
    assert.equal(drag.clickHint({}, [other]), undefined);
    assert.equal(step.target(state).text, text, 'another tab does not count');
    return drag;
  }
  step.enter(state, false);
  for (const [i, prefix] of ['Drag', 'Drag', warning, warning, tease, tease].entries()) {
    const drag = check(i, prefix);
    const rebuilt = { dataset: { canvasTab: drag.element.dataset.canvasTab } };
    assert.equal(drag.clickHint({ pointerType: touch ? 'touch' : 'mouse' }, [rebuilt]), undefined, 'allow the tab switch');
  }
  step.enter(state, false);
  check(0, 'Drag');
}

function arQuiverProgress() {
  let touch = false;
  const resizer = new Element();
  resizer.setAttribute('aria-valuenow','600');
  resizer.setAttribute('aria-valuemax','1600');
  resizer.getAttribute = key => resizer.attributes.get(key);
  const add = new Element(), window = {}, document = {
    querySelector: sel => sel === '#workspace-add-card' ? add : sel === '#workspace-canvas-resizer' ? resizer : null,
    addEventListener(type, fn) { this[type] = fn; }, removeEventListener() {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, document, Event, innerHeight: 900, matchMedia: () => ({ matches: touch }) });
  const lesson = window.MathWorkspaceTutorialCatalog.findTutorial('ar-quiver');
  const [make, open, tip, resize, read, one, together, reverse] = lesson.steps;
  assert(tip.tip && resize.tip && lesson.steps.filter(step => !step.tip).length === 6);
  assert.deepEqual([...lesson.walkthroughSteps], [one, together, reverse]);
  const data = { lie: 'lie:1', vertices: [2], quiver: { '0-1': 1, '1-2': 1 } }, lie = { family: 'A', rank: 3 };
  const panel = id => ({ definition: { id }, node: new Element(), assetKey: id === 'lie-input' ? data.lie : 'dynkin:1' });
  const type = { ...panel('lie-input'), rank: { valueAsNumber: 3 }, family: {} };
  const state = { keys: { dynkin: 'dynkin:1' }, panels: [panel('dynkin-input'), type],
    assets: new Map([['dynkin:1', { data }], [data.lie, { data: lie }]]) };
  const leave = make.enter(state);
  assert.deepEqual([...make.unmasked(state)], [type.node]);
  assert(make.workArea(state).includes(type.node));
  assert(!make.done(state), 'opening Edit alone does not choose the default');
  assert.equal(make.target(state).text, 'Choose a type, such as E₆.');
  assert(resize.when());
  touch = true;
  assert.equal(make.target(state).text, 'Choose a type, such as D₄.');
  assert(!resize.when());
  touch = false;
  document.input({ target: type.family });
  for (const family of ['B', 'C', 'F4', 'G2']) {
    lie.family = family;
    assert(!make.done(state));
    assert.equal(make.target(state).text, 'Choose A, D or E.');
  }
  for (const [family, rank, ok] of [['A',1,false],['D',2,false],['D',4,true],['E6',6,true],['E8',8,true],['A',9,false],['A',3,true]]) {
    lie.family = family;
    type.rank.valueAsNumber = lie.rank = rank;
    assert.equal(make.done(state), ok);
  }
  assert.equal(make.doneText(state), 'Δ has type A₃.');
  leave();
  state.api = { assetKey: a => a.data === lie ? data.lie : 'dynkin:1', snapshot: () => ({ assets: [state.assets.get(data.lie)] }),
    update: (_, patch) => Object.assign(lie, patch.data) };
  lesson.result(state);
  assert.deepEqual(lie, { family:'E6', rank:6 });
  touch = true;
  make.perform(state);
  assert.deepEqual(lie, { family:'D', rank:4 });
  touch = false;
  const summary = new Element(), details = { open: false, querySelector: () => summary };
  function control(value) {
    const label = new Element();
    return Object.assign(new Element(), { value, closest: sel => sel === 'details' ? details : label });
  }
  const ar = control(), header = control(), mode = control('all'), direction = control('horizontal');
  header.checked = true;
  let bottom = 100, dashed = false;
  const vertices = [1,2,3,4].map(i => {
    const button = new Element(String(i));
    button.classList.contains = name => name === 'is-selected' && data.vertices.includes(i);
    return button;
  });
  const wrap = { clientTop: 1, clientHeight: 300, getBoundingClientRect: () => ({top: 10, bottom: 328}) };
  const chart = {
    querySelectorAll: () => vertices,
    querySelector: sel => sel === '.ar-chart-wrap' ? wrap : sel.includes('is-dashed') ? dashed
      : sel.includes('data-ar-vertex') ? { getBoundingClientRect: () => ({ bottom }) } : null
  };
  const boxes = { 'starting-ar-mode': ar, 'starting-header': header, 'ar-coordinates': mode, 'starting-direction': direction, 'starting-function': chart };
  const editor = { inspectorShadow: { getElementById: id => boxes[id.slice(7)] }, collectAssets: () => ({ data: structuredClone(data) }) };
  state.panels.push({ ...panel('dynkin-starting'), node: { closest() {} }, computation: { refs: { dynkin: 'dynkin:1' } }, propertyRenderer: { editor } });
  assert(!open.done(state));
  assert.equal(open.target(state).element, summary);
  assert.equal(open.waitingHint(state), 'Open Display options.');
  assert.equal(lesson.prepareWalkthrough(state), 'Open Display options.');
  details.open = true;
  assert.equal(lesson.prepareWalkthrough(state), 'Tick AR quiver.');
  assert.equal(open.target(state).element, ar.closest('label'));
  ar.checked = true;
  assert(open.done(state));
  assert.equal(open.doneSpotlight(state), ar.closest('label'));
  assert(!open.doneText(state).includes('Dashed'));
  dashed = true;
  assert.equal(open.doneText(state), 'Each vector is an indecomposable representation. Dashed arrows are the Auslander–Reiten translation τ.');
  details.open = false;
  assert(open.done(state) && open.doneSpotlight(state) === summary);
  assert(resize.skip(state));
  state.panels.at(-1).location = 'main';
  assert(!resize.skip(state));
  resize.enter(state);
  assert.equal(resize.target(state).element, summary);
  details.open = true;
  assert.equal(resize.target(state).text, 'Set Direction to Vertical.');
  assert.equal(resize.target(state).element, direction.closest('label'));
  direction.value = 'vertical';
  details.open = false;
  assert(!resize.done(state));
  assert.equal(resize.target(state).element, resizer);
  assert.equal(resize.target(state).text, 'Drag the line below the picture down.');
  resizer.setAttribute('aria-valuenow','650');
  assert(resize.done(state));
  direction.value = 'horizontal';
  assert(!resize.done(state));
  resize.enter(state);
  direction.value = 'vertical';
  resizer.setAttribute('aria-valuenow','1600');
  resize.enter(state);
  assert(resize.done(state), 'at maximum height, Vertical suffices');
  direction.value = 'horizontal';
  const view = { ...panel('dynkin-view'), computation: { refs: { dynkin: 'dynkin:2' } } };
  state.panels.push(view);
  assert(read.when(state) && !read.done(state));
  assert.equal(read.target(state).element, add, 'Add panel works without Assets');
  assert.equal(read.target(state).text, 'Press Add panel and choose Marked Dynkin diagram.');
  view.computation.refs.dynkin = 'dynkin:1';
  assert(read.done(state) && !read.when(state) && read.skip(state));
  assert.equal(read.doneText, 'Each number stands where its vertex stands in Δ.');
  for (const step of [read, one, together, reverse]) {
    assert(step.unmasked(state).includes(view.node) && step.workArea(state).includes(view.node));
    assert(step.workArea(state).includes(details));
  }
  one.enter(state);
  assert.equal(one.target(state).element, summary);
  assert.equal(one.target(state).text, 'Open Display options.');
  details.open = true;
  assert.equal(one.target(state).text, 'Set Coordinates to One vertex.');
  mode.value = 'one';
  assert(!one.done(state), 'the focused vertex is only the first function');
  assert.equal(one.target(state).text, 'Click another vertex.');
  assert.deepEqual([...one.target(state).outline], [vertices[0],vertices[2],vertices[3]]);
  data.vertices = [3];
  assert(one.done(state));
  assert.equal(one.target(state).outline.length, 0);
  assert.equal(one.doneText(state), 'Coordinate 3 is dim Hom(P(3), M), the starting function of P(3), the first vector in row 3.');
  data.vertices = [2];
  assert(one.done(state), 'returning to the first vertex still counts');
  bottom = 312; // Inside the frame, just below the scrollable picture.
  assert.equal(one.doneText(state), 'Scroll down to see P(2).');
  touch = true;
  assert.equal(one.doneText(state), 'Swipe up to see P(2).');
  bottom = 311;
  direction.value = 'vertical';
  assert.match(one.doneText(state), /first vector in column 2\.$/);
  one.enter(state);
  assert(!one.done(state), 'Back forgets the switch');
  assert.equal(one.target(state).text, 'Tap another vertex.');
  assert.equal(together.target(state).text, 'Set Coordinates to Several vertices.');
  mode.value = 'several';
  assert(!one.done(state));
  assert.equal(together.target(state).text, 'Mark two more vertices.');
  touch = false;
  for (const [marked, missing, text] of [
    [[2,3], [1,4], 'Mark one more vertex.'],
    [[3], [1,2,4], 'Mark two more vertices.']
  ]) {
    data.vertices = marked;
    assert(!together.done(state));
    const target = together.target(state);
    assert.equal(target.text, text);
    assert.deepEqual([...target.outline], missing.map(i => vertices[i-1]));
    assert(!target.frame, 'separate frames exclude the vertices between the missing ones');
  }
  lie.family = 'A';
  lie.rank = 2;
  data.vertices = [1];
  assert.equal(together.target(state).text,'Mark one more vertex.');
  data.vertices = [1,2];
  assert(together.done(state));
  lie.rank = 4;
  assert(!together.done(state));
  data.vertices = [1,2,3];
  assert(together.done(state));
  assert.equal(together.target(state).outline.length, 0);
  data.vertices = [1,2,3,4];
  assert(together.done(state));
  assert.equal(together.target(state).outline.length, 0);
  reverse.enter(state);
  assert(!reverse.done(state));
  ar.checked = details.open = false;
  assert.equal(reverse.target(state).text,'Open Display options.');
  details.open = true;
  assert.equal(reverse.target(state).text,'Tick AR quiver.');
  ar.checked = true;
  header.checked = details.open = false;
  assert.equal(reverse.target(state).element, summary);
  details.open = true;
  assert.equal(reverse.target(state).text, 'Tick Dynkin diagram.');
  header.checked = true;
  assert(reverse.target(state).frame);
  assert.deepEqual([...reverse.target(state).outline], vertices);
  data.quiver = { ...data.quiver, '1-2': -1 };
  assert(reverse.done(state));
  data.quiver = { ...data.quiver, '1-2': 1 };
  assert(reverse.done(state), 'turning the same arrow back still counts');
  assert(reverse.target(state).frame);
  assert.deepEqual([...reverse.target(state).outline], vertices);
  reverse.enter(state);
  assert(!reverse.done(state), 'replay uses a fresh orientation');
  state.api = { update: (_, patch) => Object.assign(data, patch.data) };
  one.enter(state);
  one.perform(state);
  assert(one.done(state));
  together.perform(state);
  assert(together.done(state));
  assert.deepEqual([...data.vertices], [1,2,3]);
  view.closed = true;
  ar.checked = false;
  ar.click = () => { ar.checked = !ar.checked; };
  mode.value = 'all';
  Object.assign(state.api, {
    panels: () => state.panels, closePicker() {},
    openPanel(id, key, location) {
      assert.deepEqual([id, key, location], ['dynkin-view', 'dynkin:1', 'side']);
      view.closed = false;
      return view;
    }
  });
  lesson.showResult(state);
  assertWalkthroughStart(lesson, state);
  assert(read.done(state) && together.done(state));
  assert.deepEqual([...data.vertices], [1,2,3]);
  assert.equal(data.quiver['0-1'], -1);
  console.log('PASS AR quiver type, diagram, vertex cues, coordinates and reversal history');
}

function stableCurveProgress() {
  const topology = require('./math_workspace_topology');
  let touch = false;
  class PointerEvent extends Event {
    constructor(type, init) { super(type); Object.assign(this, init); }
  }
  const window = { MathWorkspaceTopology: topology }, document = {
    querySelector: () => null, addEventListener(type, fn) { this[type] = fn; }, removeEventListener(type) { delete this[type]; }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, document, Event, PointerEvent, matchMedia: () => ({ matches: touch }) });
  const { findTutorial } = window.MathWorkspaceTutorialCatalog;
  const main = findTutorial('stable-curves'), marked = findTutorial('marked-points');
  assert.equal(marked.parent, main.id);
  assert(marked.startBlank && main.steps.length === 7 && marked.steps.length === 4);
  const [make, two] = main.steps, [five, ten, divisor, point] = marked.steps;
  const layout = main.steps.at(-1);
  assert(layout.tip);
  assert.deepEqual([...main.walkthroughSteps], [main.steps[5], layout]);
  assert.deepEqual([...marked.walkthroughSteps], [point]);
  assert.equal(main.resultInstruction, 'Double-click G or G₂ to compare.');
  touch = true;
  assert.equal(main.resultInstruction, 'Double-tap G or G₂ to compare.');
  touch = false;
  const refs = {}, fields = [{ value: '2' }, { value: '0' }];
  const buttons = ['dual','rs','algebraic'].map(mode => Object.assign(new Element(), {
    mode, checkVisibility: () => true, closest: () => null, click() { this.pressed = !this.pressed; },
    getAttribute() { return String(!!this.pressed); }
  }));
  const wrap = new Element(), canvas = new Element(), compute = new Element('Compute layout'), summary = new Element();
  wrap.checkVisibility = () => true;
  wrap.closest = canvas.closest = () => null;
  wrap.append(...buttons, canvas);
  const details = { open: false, querySelector: () => summary };
  compute.closest = () => details;
  compute.click = () => {
    compute.textContent = compute.textContent === 'Stop' ? 'Compute layout' : 'Stop';
    compute.dispatchEvent(new Event('click'));
  };
  const controls = { 'dual-graph-canvas-wrap': wrap, 'dual-graph-canvas': canvas, 'compute-layout': compute,
    'dual-graph-layout-method': { value: 'force' } };
  const shadow = { querySelectorAll: () => buttons, querySelector: sel => buttons[sel.includes('rs') ? 1 : 0],
    getElementById: id => controls[id] };
  const geometry = { vertices: [[.5,.5],[.8,.5]] };
  const drawing = { shadow, objectIO: id => { assert.equal(id,'graph-geometry'); return geometry; } };
  canvas.addEventListener('pointerdown', e => { canvas.style.cursor = e.clientX === 90 ? 'grabbing' : 'default'; });
  canvas.addEventListener('pointermove', e => {
    if (canvas.style.cursor === 'grabbing') geometry.vertices[0][0] = (e.clientX-40)/100;
  });
  canvas.addEventListener('pointerup', () => { canvas.style.cursor = 'default'; });
  const action = { click() { assert(!this.disabled); visit(this.choice); } };
  const menu = new Map(), grid = { querySelectorAll: () => (menu.get(refs.asset) || []).map(([k, textContent = '']) =>
    ({ textContent, click() {
      action.choice = k;
      action.disabled = false;
      action.textContent = s.assets.has(k) ? 'Open ' + s.assets.get(k).plainName : 'Add as ' + k;
    } })) };
  const editor = { inspectorShadow: { getElementById: () => grid, querySelector: () => action } };
  const s = { keys: {}, seen: new Set(), assets: new Map(), api: {
    panels: () => s.panels, closePicker() {},
    openPanel(id, key, location) {
      if (id === 'dual-graph-divisors') return s.panels[2];
      assert.deepEqual([id, key, location], ['dual-graph-view', 'G', 'hidden']);
      return s.panels[1];
    },
    moveToMain(p) { p.closed = false; p.location = 'main'; },
    focusPanels(keep) { for (const p of s.panels) p.closed = !keep.includes(p); }
  }, panels: [
    { definition: { id: 'dual-graph-input' }, assetKey: 'G', controls: { querySelectorAll: () => fields } },
    { definition: { id: 'dual-graph-view' }, computation: { refs: { asset: 'G' } }, propertyRenderer: { editor: drawing } },
    { definition: { id: 'dual-graph-divisors' }, computation: { refs }, propertyRenderer: { editor } }
  ] };
  s.panels.push({ definition: { id: 'dual-graph-view' }, computation: { refs: { asset: 'dumbbell' } }, propertyRenderer: { editor: drawing } });
  function visit(k) {
    refs.asset = k;
    action.disabled = true;
    if (!s.assets.has(k)) s.assets.set(k, { kind: 'dual-graph', data: graphs[k], plainName: k });
    main.refresh(s);
  }
  const graph = (genera, legs, edges) => ({ genera, legs, edges });
  const graphs = {
    G: topology.moduliPreset(2, 0), loop: graph([1], [[1,2]], [[1,2]]), edge: graph([1,1], [[1],[2]], [[1,2]]),
    twice: graph([0], [[1,2,3,4]], [[1,2],[3,4]]), tail: graph([1,0], [[1],[2,3,4]], [[1,2],[3,4]]),
    theta: graph([0,0], [[1,3,5],[2,4,6]], [[1,2],[3,4],[5,6]]),
    dumbbell: graph([0,0], [[1,2,5],[3,4,6]], [[1,2],[3,4],[5,6]])
  };
  menu.set('G', [['loop'],['edge']]); menu.set('loop', [['twice','×2'],['tail']]); menu.set('edge', [['tail']]);
  menu.set('twice', [['dumbbell'],['theta','×3']]); menu.set('tail', [['dumbbell','×2']]);
  visit('G');
  for (const step of [...main.steps.slice(0, -1), ...marked.steps])
    for (const node of [...buttons, canvas]) assert(step.workArea(s).some(area => area?.contains?.(node)));
  assert(make.done(s));
  fields[0].value = '0';
  assert(!make.done(s), 'an unstable choice leaves the model alone but reopens the step');
  for (const path of [['loop','twice','theta'],['edge','tail','dumbbell']]) {
    s.assets.clear(); visit('G');
    for (const [i, to] of path.entries()) {
      const step = main.steps[3+i], from = refs.asset;
      const leave = step.enter(s);
      assert(!step.done(s));
      assert.equal(step.target(s).text, 'Click a graph.');
      assert.equal(step.target(s).element, grid);
      if (i === 2) s.assets.set(to, { kind: 'dual-graph', plainName: 'H₇', data: graphs[to] });
      grid.querySelectorAll()[menu.get(from).findIndex(([k]) => k === to)].click();
      assert.equal(step.target(s).element, action);
      assert.equal(step.waitingHint(s), i === 2 ? 'Press Open H₇.' : 'Press Add as ' + to + '.');
      assert(!step.done(s));
      step.perform(s);
      assert(step.done(s) && refs.asset === to);
      assert.equal(step.doneText(s), (i === 2 ? 'H₇' : to) + ' is a degeneration of ' + from +
        '. Its moduli space is a divisor in that of ' + from + ': dimension ' + (3-i) + ' → ' + (2-i) + '.');
      assert.equal(step.target(s).outline.length, 0);
      if (i === 1) assert(!main.prepareWalkthrough(s));
      leave();
    }
    assert.match(main.prepareWalkthrough(s), /Reset/);
  }
  const gesture = (x, dx) => {
    for (const type of ['pointerdown', 'pointermove', 'pointerup'])
      canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x + (type === 'pointerdown' ? 0 : dx), clientY: 60 }));
  };
  const leave = layout.enter(s);
  assert(layout.workArea(s).includes(details) && layout.workArea(s).includes(wrap));
  canvas.hidden = true;
  assert.equal(layout.target(s).element, buttons[0]);
  assert.equal(layout.target(s).text, 'Press Graph.');
  canvas.hidden = false;
  assert.equal(layout.target(s).element, summary);
  details.open = true;
  assert.equal(layout.target(s).element, compute);
  assert.equal(layout.target(s).text, 'Press Compute layout.');
  gesture(90, 8);
  compute.click();
  assert(!layout.done(s), 'an earlier drag and the layout alone do not count');
  assert.equal(layout.target(s).text, 'Drag a vertex.');
  assert.equal(layout.target(s).outline.length, 2);
  gesture(50, 20);
  gesture(90, 0);
  assert(!layout.done(s), 'background motion and a vertex click are not drags');
  gesture(90, 5);
  assert(layout.done(s));
  assert.equal(layout.doneText(s), 'The other views follow. H₇ is still the same graph.');
  leave();
  compute.click();
  s.assets.clear(); visit('G');
  s.panels[1].closed = true;
  main.showResult(s);
  assert.equal(s.panels[1].location,'main');
  assert(s.panels[0].closed && !s.panels[2].closed && buttons.every(b => b.pressed));
  assert.equal(refs.asset, 'twice');
  assertWalkthroughStart(main, s);
  s.panels[0].closed = false;
  fields[1].value = '5';
  const smooth = topology.moduliPreset(0,5), marks = smooth.legs[0];
  const pairs = marks.flatMap(i => marks.filter(j => i < j).map(j => [i,j]));
  const complement = pair => marks.filter(i => !pair.includes(i));
  graphs.G = smooth;
  menu.set('G', [['B'],['A']]); menu.set('A', [['P']]);
  const split = p => ({ ...smooth, genera: [0,0], legs: [[...p,6],[...complement(p),7]], edges: [[6,7]] });
  for (const pair of pairs) for (const second of pairs.filter(p => p.every(i => !pair.includes(i)))) {
    s.assets.clear(); visit('G');
    assert(five.done(s));
    graphs.A = split(pair); graphs.B = split(second);
    graphs.P = { ...smooth, genera: [0,0,0], legs: [[...second,9],[7,8,...complement([...pair,...second])],[6,...pair]],
      edges: [[6,7],[8,9]] };
    const leave = ten.enter(s);
    grid.querySelectorAll()[1].click();
    assert(ten.done(s) && refs.asset === 'G', 'a choice before Next keeps the ten divisors');
    leave();
    const exit = divisor.enter(s);
    assert.equal(divisor.target(s).text, 'Press Add as A.');
    assert(!divisor.done(s));
    divisor.perform(s);
    assert(divisor.done(s));
    assert.equal(divisor.doneText(s), 'A is a divisor: the points split into 2 + 3.');
    assert(!marked.prepareWalkthrough(s));
    exit();
    const finish = point.enter(s);
    assert.equal(point.target(s).text, 'This divisor has 3 boundary points. Click one.');
    point.perform(s);
    assert(point.done(s) && refs.asset === 'P');
    assert.match(point.doneText, /lies on 2 of the 10 divisors/);
    finish();
  }
  s.assets.clear(); visit('G');
  graphs.A = split([1,2]); graphs.B = split([2,3]);
  editor.objectIO = () => JSON.stringify({ decorations: smooth.decorations,
    divisors: [graphs.B, graphs.A].map(d => ({ graph: 'Graph : [0, 0] ' + JSON.stringify(d.legs) + ' [(6, 7)]' })) });
  buttons[1].pressed = false;
  marked.showResult(s);
  assert(s.panels[0].closed && !s.panels[2].closed && buttons.every(b => b.pressed));
  assert.equal(refs.asset, 'A', 'the example finds 12 | 345 even when it is not first');
  assertWalkthroughStart(marked, s);
  assert(two.done(s));
  console.log('PASS stable curves, one edge per step, both results and all 30 ordered paths through marked divisors');
}

function vermaProgress() {
  const window = { innerWidth: 620, innerHeight: 640 };
  const root = new Element(), controls = new Map(), tiles = new Map();
  let touch = false, scale = 1, canvasLeft = 0;
  const control = (selector, map = controls) => {
    const node = new Element();
    node.closest = () => null;
    root.append(node);
    map.set(selector, node);
    return node;
  };
  const document = { querySelector: s => tiles.get(s), querySelectorAll: () => [create] };
  const create = control('create', tiles);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), {
    window, document, Event, matchMedia: () => ({ matches: touch }), CSS: { escape: s => s }
  });
  const catalog = window.MathWorkspaceTutorialCatalog, t = catalog.findTutorial('verma');
  assert.equal(t.id, 'verma');
  assert.equal(t.createKind, 'character');
  assert.equal(t.title, 'Verma modules');
  const main = catalog.findTutorial('irreducible'), chambers = catalog.findTutorial('mirrors');
  assert.equal(chambers.title, 'Weyl group symmetry');
  const weyl = catalog.findTutorial('weyl-chambers'), kl = catalog.findTutorial('kl-polynomials');
  const products = catalog.findTutorial('tensor-products'), plethysm = catalog.findTutorial('plethysm');
  assert.deepEqual(Array.from(catalog.tutorials.slice(catalog.tutorials.indexOf(main), catalog.tutorials.indexOf(kl) + 1)), [main, chambers, t, products, plethysm, weyl, kl]);
  assert.equal(catalog.findTutorial('zeros-and-poles').steps.length, 6);
  for (const lesson of catalog.tutorials) {
    assert.equal(typeof (lesson.result || lesson.example?.result), 'function', lesson.id + ' needs a result');
    if (!lesson.result) continue;
    for (const key of ['showResult', 'readResult', 'prepareWalkthrough']) assert.equal(typeof lesson[key], 'function', lesson.id + ' ' + key);
    assert(lesson.walkthroughSteps.length && lesson.steps.length);
    if (classIds.slice(1).includes(lesson.id)) continue; // Checked by classProgress.
    const parent = [chambers, t, products, plethysm].includes(lesson) ? main.id : lesson === kl ? weyl.id
      : ['dual-cones','affine-charts','gluing-charts'].includes(lesson.id) ? 'toric'
      : lesson.id.startsWith('closed-surfaces-') ? 'closed-surfaces'
      : lesson.id.startsWith('matrix-') ? 'matrix' : { 'knot-pd': 'knots', 'marked-points': 'stable-curves' }[lesson.id];
    assert.equal(lesson.parent, parent);
  }
  assert.equal(main.steps.length, 5);
  assert.equal(chambers.steps.length, 3);
  assert.deepEqual(Array.from(chambers.walkthroughSteps), Array.from(chambers.steps.slice(1)));
  assert.equal(main.walkthroughSteps.length, 2);
  assert.equal(main.blurb, 'The irreducible representation V(1, 2) of type A2, with highest weight ω₁ + 2ω₂: its weights and their dimensions.');
  assert.equal(t.steps.length, 9); // Includes the optional phone Zoom.
  const [make, open, single, pick, points] = main.steps;
  const [write, first, bound, range, zoom, pair, add, last, walls] = t.steps;
  assert.deepEqual(Array.from(t.walkthroughSteps), [first, pair, add, last]);
  const summary = control('.workspace-young-display-options > summary'), menu = control('.workspace-young-display-options-controls');
  const radius = control('[aria-label="Point bound"]'), extent = control('#box-radius-slider');
  const tickCharacter = control('[data-scene-asset="X"]'), size = control('[aria-label="Point size"]');
  const canvas = control('slice-viewport'), zoomSlider = control('screen-zoom');
  const collect = control('[data-scene-action="collect"]'), surface = control('.workspace-native-surface');
  const chamber = control('[data-scene-asset^="weyl:"][data-helper-lie="G"]');
  Object.assign(radius, { value: 4, max: 12 });
  Object.assign(extent, { value: 4, max: 12 });
  const split = control('#workspace-split-view', tiles);
  split.getAttribute = () => 'true';
  tickCharacter.checked = true;
  canvas.width = canvas.height = 300;
  canvas.getBoundingClientRect = () => ({ left: canvasLeft, top: 0, right: canvasLeft + 300, bottom: 300, width: 300, height: 300 });
  const shadow = { querySelector: s => controls.get(s), getElementById: s => controls.get(s) };
  const editor = { shadow, objectIO: () => ({ p: [0, 0], frame: [[1, 0], [0, 1]], viewport: { zoom: scale } }) };
  const data = { expression: '', lattice: 'L' };
  let computed = [];
  window.MathWorkspaceSlicing = { characterTerms: asset => {
    assert.equal(asset.data, data);
    return { terms: computed };
  } };
  const view = { node: control('view'), controls: shadow, definition: { id: 'geometry-view' }, computation: { refs: { nodes: ['X', 'L'] } },
    propertyRenderer: { editor } };
  const input = { definition: { id: 'character-input' }, assetKey: 'X', controls: Object.assign(control('modify'), shadow) };
  const state = { keys: { verma: 'X' }, assets: new Map(), panels: [], revision: 1, api: { selected: () => [] } };
  const text = step => step.target(state).text;
  control('[data-asset-key="X"]', tiles);
  for (touch of [true, false]) {
    const click = touch ? 'Tap' : 'Click';
    assert.equal(text(make), click + ' New object, then choose Formal character.');
    assert.equal(text(open), 'Double-' + click.toLowerCase() + ' χ to open it.');
    assert.equal(text(single), click + ' Single view, or close Assets, to give the picture more room.');
    state.panels = [input, view];
    assert.equal(text(pick), click + ' the dashed circle, (1, 2) = ω₁ + 2ω₂.');
    assert.deepEqual(Array.from(pick.workArea(state)), [canvas]);
    state.panels = [];
  }
  state.panels = [input, view];
  state.assets.set('X', { kind: 'character', data });
  state.assets.set('L', { data: { lie: 'G' } });
  state.assets.set('G', { data: { family: 'A', rank: 2 } });
  const term = (weight, coefficient = 1, on = true) => ({ module: 'M', weight, coefficient, on });
  const six = [term([1, 2]), term([-3, 4], -1), term([4, -4], -1), term([-6, 1]), term([2, -6]), term([-4, -3], -1)];
  assert(open.done(state));
  assert.equal(open.doneText, 'Each dot is a weight (a, b) = aω₁ + bω₂. Press Next.');
  assert(!pick.done(state));
  const ring = pick.target(state).outline[0];
  const before = ring.getBoundingClientRect();
  canvasLeft = 40;
  assert(Math.abs(ring.getBoundingClientRect().left - before.left - 40) < 1e-9);
  const m = control('button[aria-label="Write in Verma modules M"]');
  const v = { ...term([1, 2]), module: 'V' };
  computed = [v];
  assert(pick.done(state));
  assert.equal(t.prepareWalkthrough(state), undefined);
  const [mirrors, another, type] = chambers.steps;
  assert(!mirrors.done(state));
  chamber.checked = true;
  assert(mirrors.done(state), 'Weyl chambers needs neither large bounds nor a particular zoom');
  another.enter(state);
  assert(!another.done(state));
  computed = [{ ...v, weight: [0, 3] }];
  assert(another.done(state));
  assert.equal(main.walkthroughSteps[0].doneText, 'V(a, b) has highest weight aω₁ + bω₂, for any a, b ≥ 0. Press Next.');
  computed = [v];
  assert(another.done(state));
  assert.equal(another.target(state).outline.length, 0);
  another.enter(state, true);
  assert(another.done(state));
  assert(!write.done(state));
  assert.equal(write.target(state).element, m);
  assert.equal(text(write), 'How is it built? Press M.');
  assert(!ring.checkVisibility());
  assert.equal(text(pair), 'Press M to see the Verma modules.');
  assert.equal(pair.target(state).element, m);
  computed = [{ ...v, weight: [4, 1] }];
  const retry = 'That was V(4, 1). Click the dashed circle, (1, 2) = ω₁ + 2ω₂.';
  assert.equal(text(pick), retry);
  assert.equal(pair.target(state).element, canvas);
  assert.equal(pick.waitingHint(state), 'Click the dashed circle first.');
  computed = [term([4, 1]), ...six.slice(1)];
  assert.equal(text(pick), retry);
  assert(!pick.done(state));
  computed.push(term([0, 0], -1));
  assert.equal(text(pick), 'Click the dashed circle, (1, 2) = ω₁ + 2ω₂.');
  assert.equal(t.prepareWalkthrough(state), undefined);
  computed = [...six].reverse();
  assert(pick.done(state) && write.done(state));
  assert.equal(write.doneText(state), 'The same χ, written in six Verma modules. Press Next.');
  const refs = view.computation.refs;
  const clear = step => {
    refs.nodes = ['X'];
    size.value = 2;
    assert(step.done(state));
    assert(Number.isFinite(ring.getBoundingClientRect().left));
    tickCharacter.checked = false;
    assert(!step.done(state), 'unticking keeps the reference but hides the picture');
    tickCharacter.checked = true;
    refs.nodes = ['L'];
    tickCharacter.checked = false;
    assert(!step.done(state));
    assert.equal(step.target(state).element, tickCharacter);
    assert.equal(text(step), 'Tick χ to bring it back.');
    refs.nodes = [];
    refs.asset = 'X';
    assert.equal(text(step), 'Tick χ to bring it back.', 'both unticked, without Clear');
    refs.asset = '';
    assert(!step.done(state));
    assert.equal(step.target(state).element, collect);
    assert.equal(text(step), 'Press Collect to bring χ back.');
    refs.nodes = ['X'];
    tickCharacter.checked = true;
    assert(step.done(state));
  };
  menu.hidden = true;
  bound.enter(state, false);
  assert.equal(bound.target(state).element, summary);
  assert.equal(text(bound), 'Open Display options.');
  menu.hidden = false;
  assert.equal(bound.target(state).element, radius);
  assert.deepEqual(Array.from(bound.workArea(state)), [surface]);
  extent.value = 12;
  radius.value = 4.75;
  assert(!bound.done(state));
  radius.value = 5;
  assert(bound.done(state));
  clear(bound);
  range.enter(state, false);
  assert(range.done(state), 'Range moved early');
  clear(range);
  assert(zoom.when(state));
  window.innerWidth++;
  assert(!zoom.when(state));
  assert(!range.done(state));
  assert.equal(text(range), 'Now drag Zoom left.');
  scale = 0.8;
  assert(range.done(state));
  assert.equal(range.doneSpotlight(state), zoomSlider);
  extent.value = 5;
  range.enter(state, false);
  assert(!range.done(state));
  assert.equal(range.target(state).element, extent);
  extent.value = 12;
  assert(range.done(state));
  radius.value = 4;
  assert(!range.done(state));
  assert.equal(range.target(state).element, radius);
  radius.value = 5;
  extent.value = 4;
  assert(!range.done(state));
  extent.value = 5;
  assert(range.done(state));
  window.innerWidth--;
  touch = true;
  scale = 1;
  menu.hidden = true;
  zoom.enter(state, false);
  assert.equal(text(zoom), 'Pinch in to see more on the left.');
  assert.deepEqual(Array.from(zoom.workArea(state)), [surface]);
  assert(!zoom.done(state));
  menu.hidden = false;
  scale = 0.55;
  assert(zoom.done(state));
  clear(zoom);
  const boxes = ['Terms', ...six.map(t => 'M(' + t.weight.join(', ') + ')')].map(label => control('input[aria-label="' + label + '"]'));
  const header = control('header'), list = control('.workspace-card-options');
  boxes[0].closest = s => s === 'label' ? header : null;
  for (const [i, box] of boxes.slice(1).entries()) box.nextElementSibling = control('coefficient' + i);
  const area = [header, list, m];
  control('.workspace-character-terms').querySelectorAll = () => area;
  const check = (i, on) => { boxes[i + 1].checked = six[i].on = on; };
  assert.equal(pick.doneText, 'V(1, 2) has highest weight ω₁ + 2ω₂. Numbers are dimensions. Press Next.');
  const dots = control('[data-choice="weightMode"][value="dots"]');
  size.value = '4';
  points.enter(state, false);
  assert(!points.done(state));
  assert.equal(points.target(state).element, dots);
  menu.hidden = true;
  assert.equal(text(points), 'Now see it without numbers. Open Display options.');
  menu.hidden = false;
  dots.ariaPressed = 'true';
  assert(!points.done(state));
  assert.equal(points.target(state).element, size);
  assert.equal(text(points), 'Lattice points look like weights. Drag Size left.');
  size.value = '2';
  assert(points.done(state));
  size.value = '5';
  assert(points.done(state));
  dots.ariaPressed = 'false';
  assert(!points.done(state));
  dots.ariaPressed = 'true';
  assert(points.done(state));
  clear(points);
  points.enter(state, false);
  size.type = 'range';
  size.value = '6';
  points.perform(state);
  assert.equal(size.value, '2');
  assert(points.done(state));
  points.enter(state, false);
  dots.ariaPressed = 'false';
  assert(!points.done(state));
  size.value = '5';
  dots.ariaPressed = 'true';
  assert(points.done(state), 'Size can be adjusted before Dots');
  const numbers = control('[data-choice="weightMode"][value="numbers"]'), readDimensions = main.walkthroughSteps[1];
  for (const closed of [true, false]) {
    menu.hidden = closed;
    numbers.ariaPressed = 'false';
    readDimensions.enter(state, false);
    assert(!readDimensions.done(state));
    assert.equal(text(readDimensions), closed ? 'To read the dimensions, open Display options.' : 'Press Numbers.');
    menu.hidden = false;
    assert.equal(readDimensions.target(state).element, numbers);
    assert.equal(text(readDimensions), 'Press Numbers.');
    numbers.ariaPressed = 'true';
    assert.equal(readDimensions.doneText(state), 'Each number is the dimension of that weight space. ✨');
    clear(readDimensions);
  }
  for (const step of [points, readDimensions, mirrors, bound, range, zoom, walls]) {
    assert.deepEqual(Array.from(step.workArea(state)), [surface]);
    assert.deepEqual(Array.from(step.unmasked(state)), [surface]);
  }
  const family = control('family'), rank = control('rank');
  state.panels.push({ definition: { id: 'lie-input' }, assetKey: 'G', family, rank });
  assert.equal(type.target(state).element, family);
  const lie = state.assets.get('G').data;
  Object.assign(lie, { family: 'B', rank: 6 });
  assert(!type.done(state));
  assert.equal(type.target(state).element, rank);
  assert(!type.workArea(state).includes(canvas));
  lie.rank = 2;
  assert(type.done(state));
  const corner = control('#tropical-projection-note');
  input.closed = true;
  assert(type.workArea(state).includes(canvas) && type.workArea(state).includes(corner));
  assert(!type.unmasked(state).includes(controls.get('.workspace-character-terms')));
  state.panels.pop();
  input.closed = false;
  assert(type.done(state) && type.workArea(state).includes(controls.get('.workspace-character-terms')));
  assert(type.unmasked(state).includes(controls.get('.workspace-character-terms')));
  lie.family = 'A';
  function recover(step, index, enabled, name) {
    assert(step.done(state));
    check(index, !enabled);
    six[0].shown = -2;
    assert(!step.done(state));
    assert.equal(text(step), 'Set M(1, 2) back to 1.');
    assert.equal(step.target(state).element, boxes[1].nextElementSibling);
    assert.equal(step.waitingHint(state), 'Set M(1, 2) back to 1 first.');
    delete six[0].shown;
    assert(!step.done(state));
    assert.equal(text(step), (enabled ? 'Now tick ' : 'Untick ') + name + '.');
    assert.equal(step.waitingHint(state), (enabled ? 'Tick ' : 'Untick ') + name + ' first.');
    const pending = step.target(state);
    assert.equal(pending.element, boxes[index + 1]);
    assert.equal(pending.outline[0], pending.element);
    assert.equal(pending.outline[1].parentElement, canvas);
    check(index, enabled);
    assert(step.done(state));
    assert.equal(step.target(state).outline, pending.outline);
    six[5].shown = 0;
    assert(!step.done(state), 'also check coefficients of unticked terms');
    assert.equal(text(step), 'Set M(-4, -3) back to -1.');
    delete six[5].shown;
    assert(step.done(state));
  }
  six.forEach((_, i) => check(i, true));
  assert.deepEqual(Array.from(pick.workArea(state)), [canvas, ...area]);
  recover(pick, 2, true, 'M(4, -4)');
  first.enter(state);
  assert.equal(text(first), 'Untick Terms, then tick M(1, 2).');
  assert.equal(first.target(state).element, boxes[0]);
  assert.deepEqual(Array.from(first.workArea(state)), area);
  six.forEach((_, i) => check(i, false));
  assert.equal(text(first), 'Now tick M(1, 2).');
  assert(!pick.done(state));
  assert.equal(t.prepareWalkthrough(state), undefined, 'unticked terms can be explored');
  check(0, true);
  recover(first, 2, false, 'M(4, -4)');
  for (const [step, i] of [[pair, 1], [add, 3], [last, 5]]) {
    step.enter(state);
    assert(!step.done(state));
    assert.deepEqual(Array.from(step.workArea(state)), area);
    if (i < 5) check(i + 1, true);
    assert.equal(step.target(state).element, boxes[i + 1]);
    check(i, true);
    assert(step.done(state));
    recover(step, 0, true, 'M(1, 2)');
    check(i, false);
    assert(!step.done(state));
    assert.equal(step.target(state).element, boxes[i + 1]);
    check(i, true);
    if (i < 5) {
      check(i + 1, false);
      assert.equal(text(step), i === 1 ? 'Now tick M(4, -4).' : 'Now tick M(2, -6).');
      check(i + 1, true);
    }
  }
  assert.equal(last.doneText(state), 'Only the hexagon is left: V(1, 2). Press Next.');
  canvas.getBoundingClientRect = () => ({ top: -300, bottom: 0, height: 300 });
  assert(last.doneText(state).endsWith('Swipe down to the picture.'));
  console.log('PASS Verma mouse and touch copy, weight recovery, sliders, pinch and reversible checkboxes');
  const slicing = window.MathWorkspaceSlicing = require('./math_workspace_slicing.js');
  const source = fs.readFileSync(path.join(__dirname, 'math_workspace/sources/js/higher_dimensional_slice_explorer.js'), 'utf8');
  const math = vm.runInNewContext(source.slice(0, source.indexOf('  window.SiteImportExportPageAdapter =')) +
    'return characterMath; })();', { performance, document: { getElementById: () => ({ hasAttribute: () => true }) } });
  slicing.setKernel((action, args) => structuredClone(math(args)));
  const field = control('input[aria-label="Formula"]'), block = controls.get('.workspace-character-terms');
  const select = control('[aria-label="Diagram"]');
  input.selectors = [{ spec: {kind: 'young'}, row: select }];
  const [tensor, schur] = ['⊗', 'S_λ'].map(op => control('button[aria-label="' + op + '"]'));
  const powers = ['⊗ⁿ', 'Sⁿ', 'Λⁿ'].map(op => control('button[aria-label="' + op + '"]'));
  block.querySelector = s => controls.get(s);
  let asked, wide = true;
  editor.objectIO = (action, value) => {
    assert.equal(action, 'asked');
    assert.equal(value.id, 'X');
    return asked;
  };
  const assets = [{ kind: 'lattice', id: 'w', data: { lie: 'lie:g' } }, { kind: 'lie', id: 'g', data: lie }];
  const young = { kind: 'young', id: 'n', name: 'ν', type: 'partition', data: { rows: [] } };
  const key = slicing.keyOf(young), yd = control('yd-canvas');
  const panel = { id: 'Y', node: control('diagram'), definition: { id: 'young-view' },
    computation: { refs: { lambda: key } }, propertyRenderer: { editor: { shadow } } };
  view.id = 'C';
  const pictureTab = control('[data-canvas-tab="C"]', tiles);
  const diagramTab = control('[data-canvas-tab="Y"]', tiles);
  const pane = control('#workspace-canvas-pane-primary', tiles);
  const rightPane = control('#workspace-canvas-pane-secondary', tiles);
  pictureTab.dataset.canvasTab = view.id;
  diagramTab.dataset.canvasTab = panel.id;
  const tile = control('[data-asset-key="' + key + '"]', tiles);
  const plus = control('[data-workspace-add-tab]', tiles);
  const assetsTab = control('[data-canvas-tab="assets"]', tiles);
  diagramTab.dataset.shownIn = 'secondary';
  for (const asset of assets) state.assets.set(slicing.keyOf(asset), asset);
  Object.assign(state.api, {
    assetKey: slicing.keyOf, panelsFit: () => wide, focusPanels() {}, promoteSidePanel() {}, revealPanel() {},
    update(asset, patch) {
      Object.assign(asset.data, patch.data);
      field.value = slicing.characterText(data, assets);
    },
    openPanel(type, id) {
      assert.equal(type, 'young-view');
      assert.equal(id, key);
      panel.closed = yd.hidden = false;
      canvas.hidden = true;
      return panel;
    },
    showSplit(left, right) {
      assert.equal(left, view);
      assert.equal(right, panel);
      canvas.hidden = false;
    }
  });
  const start = step => step.enter(state, false);
  function writeFormula(value, selected) {
    const tree = slicing.parseCharacter(value, lie, assets);
    assert.equal(typeof tree, 'object');
    field.value = value;
    Object.assign(data, { expression: tree.expression, lattice:'lattice:w', diagrams:tree.diagrams, basis:'V', shown:{} });
    document.activeElement = selected === undefined ? null : field;
    if (selected !== undefined) {
      field.selectionStart = tree.args[selected].start;
      field.selectionEnd = tree.args[selected].end;
    }
  }
  const [multiply, changeSide, paths, resume, square, symmetric, exterior] = products.steps;
  const [right, left, , stop] = products.walkthroughSteps;
  const [makeYoung, apply, openYoung, boxesStep, three, fillings, letters, order, off] = plethysm.steps;
  const count = control('[data-layer-control="count"]');
  assert.deepEqual(Array.from(products.walkthroughSteps), [right, left, paths, stop]);
  assert.deepEqual(Array.from(plethysm.walkthroughSteps), [boxesStep, three, fillings, letters, order, off]);
  assert.deepEqual(Array.from(products.steps, step => !!step.why), [false, false, true, true, false, false, false]);
  assert.deepEqual(Array.from(products.walkthroughSteps, step => !!step.why), [false, false, true, true]);
  assert.equal(resume.doneText, 'Clicks change χ again. Press Next.');
  assert.equal(stop.doneText, 'Clicks change χ again. ✨');
  assert.equal(plethysm.steps.length, 9);
  plethysm.steps.forEach((step, i) => assert.equal(!!step.why, i >= 5));
  const zeroPair = 'V(0, 0) ⊗ V(0, 0)', onePair = 'V(1, 0) ⊗ V(1, 0)';
  for (touch of [false, true]) {
    const click = touch ? 'Tap' : 'Click';
    for (const lesson of [main, chambers, t, products, plethysm]) {
      for (const expression of ['V(0,4)', 'V(1,0) + V(0,1)']) {
        writeFormula(expression);
        assert.equal(lesson.prepareWalkthrough(state), undefined);
        const first = lesson.walkthroughSteps[0];
        assertWalkthroughStart(lesson, state);
        if (lesson === products) assert.equal(text(first), 'Write ' + zeroPair + ' in the highlighted box.');
        else if (lesson !== plethysm) {
          if (expression.includes('+')) assert.equal(text(first), 'Leave only one V( ) in the highlighted box.');
          else assert(first.target(state).outline[0].circle);
        }
      }
      input.closed = true;
      assert.equal(lesson.prepareWalkthrough(state), 'This lesson needs the original example.');
      input.closed = false;
      canvas.hidden = true;
      assert.equal(lesson.prepareWalkthrough(state), 'This lesson needs the original example.');
      canvas.hidden = false;
      lie.family = 'B';
      assert.equal(lesson.prepareWalkthrough(state), 'This lesson needs the original example.');
      lie.family = 'A';
    }
    start(multiply);
    writeFormula('V(1,2)');
    assert(multiply.workArea(state).includes(block) && multiply.unmasked(state).includes(canvas));
    tensor.hidden = true;
    assert.equal(text(multiply), click + ' the highlighted box to edit χ.');
    tensor.hidden = false;
    assert.equal(text(multiply), 'Press ⊗.');
    const any = 'Now ' + click.toLowerCase() + ' any weight.';
    const example = 'Write V(1, 0) ⊗ V(0, 1) in the highlighted box.';
    for (field.value of ['V(1,2) ⊗ ', 'V(0,4)*', '', '0']) {
      assert.equal(text(multiply), any);
      assert.equal(multiply.target(state).element, canvas);
      assert(!multiply.target(state).outline);
    }
    for (field.value of ['V(', 'V(1,2) + V(0,1)', 'V(1,2)*M(0,1)', 'V(1,2)²']) assert.equal(text(multiply), example);
    writeFormula('V(0,4)*V(2,1)*V(1,0)');
    assert(multiply.done(state));
    assert.equal(multiply.doneText, 'Terms lists the irreducible pieces of the product. Press Next.');
    start(changeSide);
    const sideText = click + ' either side of ⊗ in the highlighted box.';
    assert.equal(text(changeSide), sideText);
    for (const side of [0, 1, 2]) {
      writeFormula('V(0, 4) ⊗ V(2, 1) ⊗ V(1, 0)', side);
      assert(!changeSide.done(state), 'formatting alone does not change a side');
      assert.equal(text(changeSide), 'Now ' + click.toLowerCase() + ' any other weight.');
      field.selectionEnd++;
      assert.equal(text(changeSide), sideText);
    }
    writeFormula('V(0,4)*V(2,2)*V(1,0)');
    assert(changeSide.done(state));
    assert.equal(changeSide.doneText, 'Change either side, and χ follows. Press Next.');
    writeFormula('V(0,4)*V(2,1)*V(1,0)');
    assert(changeSide.done(state));
    for (field.value of ['', 'V(', 'V(2,1)', 'V(0,4) ⊗ ', 'V(1,2) + V(0,1)']) {
      assert(!changeSide.done(state), 'Count still needs a product');
      assert.equal(text(changeSide), example);
    }
    writeFormula('V(1, 1) ⊗ V(1, 0)');
    start(changeSide);
    assert(!changeSide.done(state));
    changeSide.perform(state);
    assert(changeSide.done(state), 'Skip works even when the example is already on screen');
    for (const [i, step] of [square, symmetric, exterior].entries()) {
      start(step);
      for (field.value of [onePair, 'V(1,2) + V(0,1)', 'V(', 'M(1,2)', 'S²(V(1,2) + V(1,0))']) {
        assert(!step.done(state));
        assert.equal(text(step), 'Empty the highlighted box to start again.');
      }
      for (field.value of ['', '0']) assert.equal(text(step), any);
      writeFormula('V(3,1)');
      powers[i].hidden = true;
      assert.equal(text(step), click + ' the highlighted box to edit χ.');
      powers[i].hidden = false;
      assert.equal(step.target(state).element, powers[i]);
      const expressions = ['V(3,1)²', 'S²(V(3,1))', 'Λ²(V(3,1))'];
      for (const other of expressions.filter((_, j) => i !== j)) {
        writeFormula(other);
        assert.equal(text(step), 'Press ' + ['⊗ⁿ', 'Sⁿ', 'Λⁿ'][i] + '.');
      }
      writeFormula(expressions[i]);
      assert(step.done(state));
      assert.equal(step.doneText(state), ['V(3, 1)² means V(3, 1) ⊗ V(3, 1). Press Next.',
        'χ is the symmetric square of V(3, 1). Press Next.',
        'χ is the exterior square of V(3, 1). Together, S² and Λ² make V ⊗ V. ✨'][i]);
      field.value = 'V(';
      assert(step.done(state));
      start(step);
      writeFormula(expressions[i].replace('²', '^3').replace('3,1', '1,2'));
      assert(step.done(state));
      assert.equal(step.doneText(state), ['V(1, 2)³ is a tensor power of V(1, 2). Press Next.',
        'χ is a symmetric power of V(1, 2). Press Next.', 'χ is an exterior power of V(1, 2). ✨'][i]);
    }
    writeFormula(zeroPair);
    start(right);
    assert.equal(text(right), click + ' either V(0, 0) in the highlighted box.');
    for (const side of [0, 1]) {
      writeFormula(zeroPair, side);
      assert.equal(text(right), 'Now ' + click.toLowerCase() + ' any other weight.');
    }
    writeFormula('V(1,0)*V(0,4)');
    assert(right.done(state));
    writeFormula(zeroPair);
    assert(right.done(state));
    writeFormula('V(1,0)');
    assert(!right.done(state));
    writeFormula('V(0,0)*V(1,0)');
    start(left);
    assert.equal(text(left), click + ' the other V(0, 0) in the highlighted box.');
    writeFormula('V(0,0)*V(1,0)', 0);
    assert.equal(text(left), 'Now ' + click.toLowerCase() + ' any other weight.');
    writeFormula(onePair);
    assert(left.done(state));
    for (const [step, end, weight] of [[paths, resume, [-1,0]], [paths, stop, [-1,0]], [fillings, off, [2,2]]]) {
      start(step);
      asked = undefined;
      count.checked = false;
      count.hidden = menu.hidden = true;
      assert(!step.done(state));
      assert.equal(text(step), 'Where do dimensions come from? Open Display options.');
      count.hidden = menu.hidden = false;
      assert.equal(text(step), 'Tick Count.');
      count.checked = true;
      assert.equal(text(step), 'Now ' + click.toLowerCase() + ' a dot.');
      asked = weight;
      assert(step.done(state));
      start(end);
      assert(!end.done(state));
      assert.equal(text(end), 'Untick Count. Then clicks change χ again.');
      count.checked = false;
      assert(end.done(state));
    }
    writeFormula('V(1,2)');
    create.hidden = true;
    assert(makeYoung.when(state));
    assert.equal(makeYoung.target(state).element, plus);
    assets.push(young);
    state.assets.set(key, young);
    assert(makeYoung.done(state) && !makeYoung.when(state));
    start(apply);
    assert.equal(text(apply), click + ' the dashed circle, (2, 0).');
    writeFormula('V(2,0)');
    assert.equal(apply.target(state).element, schur);
    writeFormula('S_ν(V(2,0))');
    assert(apply.done(state));
    assert.equal(apply.doneText(state), 'An empty ν gives one dot. Press Next.');
    const alternative = { ...young, id: 'm', name: 'μ', data: { rows: [1] } };
    assets.push(alternative);
    state.assets.set(slicing.keyOf(alternative), alternative);
    writeFormula('S_μ(V(2,0))');
    assert(apply.done(state));
    assert.equal(apply.doneText(state), 'Now χ follows μ. Press Next.');
    writeFormula('S_ν(V(2,0))');
    state.assets.delete(slicing.keyOf(alternative));
    assets.pop();
    start(openYoung);
    tile.hidden = true;
    assert.equal(openYoung.target(state).element, assetsTab);
    tile.hidden = false;
    assert.match(text(openYoung), touch ? /Double-tap ν/ : /Double-click ν/);
    state.panels.push(panel);
    for (const step of [openYoung, boxesStep, three, fillings]) {
      start(step);
      for (const [picture, diagram, tab, name, drop] of [
        ['secondary', '', diagramTab, 'ν', pane], ['primary', '', diagramTab, 'ν', rightPane],
        ['', 'secondary', pictureTab, 'χ', pane], ['', 'primary', pictureTab, 'χ', rightPane],
        ['', '', diagramTab, 'ν', pane]
      ]) {
        pictureTab.dataset.shownIn = picture;
        diagramTab.dataset.shownIn = diagram;
        canvas.hidden = !picture;
        panel.node.hidden = yd.hidden = !diagram;
        const drag = step.target(state);
        assert.equal(drag.element, tab);
        assert.equal(drag.dropPane, drop);
        assert.equal(drag.text, 'Drag the ' + name + ' tab onto the ' + (drop === pane ? 'left' : 'right') + ' pane.');
      }
      tabClickLoop(step, state, touch, diagram => {
        pictureTab.dataset.shownIn = diagram ? '' : 'secondary';
        diagramTab.dataset.shownIn = diagram ? 'secondary' : '';
        canvas.hidden = !!diagram;
        panel.node.hidden = yd.hidden = !diagram;
        return diagram ? [pictureTab, diagramTab, pane, 'χ tab onto the left pane']
          : [diagramTab, pictureTab, pane, 'ν tab onto the left pane'];
      });
    }
    split.getAttribute = () => 'false';
    assert.equal(text(openYoung), 'Press Split view.');
    split.getAttribute = () => 'true';
    wide = false;
    assert.equal(text(openYoung), 'Select the ν tab to continue.');
    wide = true;
    panel.node.hidden = canvas.hidden = false;
    panel.node.classList.contains = name => name === 'collapsed';
    assert.equal(text(openYoung), 'Expand ν to continue.');
    canvas.hidden = true;
    assert.equal(text(openYoung), 'Expand ν to continue.');
    panel.node.classList.contains = () => false;
    diagramTab.dataset.shownIn = 'secondary';
    pictureTab.dataset.shownIn = '';
    yd.hidden = false;
    assert.equal(openYoung.target(state).element, pictureTab);
    assert.equal(openYoung.target(state).dropPane, pane);
    writeFormula('V(0,4)');
    assert.equal(text(openYoung), 'Drag the χ tab onto the left pane.', 'recovery also preserves the visible diagram');
    writeFormula('S_ν(V(2,0))');
    wide = false;
    assert(openYoung.done(state));
    assert.equal(fillings.target(state).element, pictureTab);
    assert.equal(text(fillings), 'Select the χ tab to continue.');
    assert.equal(plethysm.prepareWalkthrough(state), undefined);
    assert.equal(openYoung.doneText(state), 'ν is open. Terms below show χ. Press Next.');
    wide = true;
    assert(!openYoung.done(state));
    canvas.hidden = false;
    pictureTab.dataset.shownIn = 'primary';
    assert(openYoung.done(state));
    for (const step of [openYoung, boxesStep, three]) {
      start(step);
      assert(step.workArea(state).includes(yd) && step.unmasked(state).includes(block));
      for (const item of [yd, canvas]) assert(step.protect(state).includes(item));
      panel.closed = true;
      assert.equal(step.target(state).element, tile);
      panel.closed = false;
      writeFormula('V(0,4)');
      assert.equal(step.target(state).element, canvas);
      writeFormula('S_ν(V(2,0))');
    }
    start(boxesStep);
    young.data.rows = [];
    assert.equal(text(boxesStep), click + ' boxes until ν looks like □(2).');
    young.data.rows = [1,1];
    assert.equal(text(boxesStep), 'ν = (1, 1): χ is the exterior square. ' + click + ' boxes until ν looks like □(2).');
    assert(!boxesStep.done(state));
    young.data.rows = [3];
    assert.equal(text(boxesStep), click + ' boxes until ν looks like □(2).');
    young.data.rows = [1];
    assert.equal(text(boxesStep), 'ν = (1): χ is V(2, 0) itself. ' + click + ' boxes until ν looks like □(2).');
    young.data.rows = [2];
    assert.equal(text(boxesStep), 'ν = (2): χ is the symmetric square. ' + click + ' boxes until ν looks like □(1, 1).');
    young.data.rows = [1];
    assert.equal(text(boxesStep), 'ν = (1): χ is V(2, 0) itself. ' + click + ' boxes until ν looks like □(1, 1).');
    young.data.rows = [1,1];
    assert(boxesStep.done(state));
    assert.equal(boxesStep.doneText, 'λ = (1, 1): χ is the exterior square. Press Next.');
    young.data.rows = [];
    assert(boxesStep.done(state));
    start(three);
    young.data.rows = [1,1];
    assert.equal(text(three), 'Now give ν three or more boxes, in any shape.');
    young.data.rows = [2,1];
    assert(three.done(state));
    assert.equal(three.doneText, 'Every shape of λ gives its own χ. ✨');
    young.data.rows = [1];
    assert(three.done(state));
    for (const [step, expression] of [[multiply, 'V(1, 2) ⊗ V(1, 0)'], [changeSide, 'V(1, 1) ⊗ V(1, 0)'],
      [square, 'V(1, 0)²'], [symmetric, 'S²(V(1, 0))'], [exterior, 'Λ²(V(1, 0))']]) {
      start(step);
      step.perform(state);
      assert.equal(field.value, expression);
      assert(step.done(state));
    }
    for (const step of [right, left, apply, openYoung, boxesStep, three]) {
      start(step);
      step.perform(state);
      assert(step.done(state), 'Skip completes each step');
    }
    dots.click = size.dispatchEvent = () => {};
    for (const lesson of [products, plethysm]) {
      for (wide of [false, true]) {
        canvas.hidden = false;
        young.data.rows = [1];
        writeFormula('V(1,2)');
        asked = undefined;
        lesson.showResult(state);
        assert.equal(data.expression, lesson === products ? zeroPair : 'S_{0}(V(2, 0))');
        assert.equal(asked, undefined);
        if (lesson === plethysm) {
          assert.deepEqual(Array.from(data.diagrams), [key]);
          assert.equal(canvas.hidden, !wide);
        }
        assert.equal(lesson.prepareWalkthrough(state), undefined);
        start(lesson.walkthroughSteps[0]);
        assert(!lesson.walkthroughSteps[0].done(state));
      }
    }
    assets.pop();
    state.assets.delete(key);
    state.panels.pop();
    young.data.rows = [];
  }
  console.log('PASS product guide and walkthrough cues, equivalent inputs, mouse, touch, recovery, Skip and selection');
}

async function knotProgress() {
  const root = new Element(), controls = new Map(), topology = require('./math_workspace_topology.js');
  const mosaic = require('./math_workspace_mosaic.js'), ops = require('./math_workspace_knot_operations.js');
  const topologyUI = require('./math_workspace_topology_ui.js');
  require('./mosaic_knot_data.js');
  require('./mosaic_link_data.js');
  function control(id) {
    const node = new Element();
    node.closest = () => null;
    node.querySelector = s => controls.get(s);
    controls.set(id, node);
    root.append(node);
    return node;
  }
  const create = control('new');
  const document = { createElement: tag => Object.assign(new Element(), { tagName: tag }),
    querySelector: s => controls.get(s), querySelectorAll: () => [create] };
  const window = Object.assign(new EventTarget(), { MathWorkspaceTopology: topology, MathWorkspaceKnotOperations: ops,
    MathWorkspaceTropical: require('./math_workspace_tropical.js'), MathWorkspacePlaces: require('./math_workspace_places.js') });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, document, URLSearchParams, Event, CSS: { escape: s => s }, matchMedia: () => ({ matches: false }) });
  const { tutorials, copy, tutorialURL, writeTutorialText } = window.MathWorkspaceTutorialCatalog;
  const [main, pd] = ['knots', 'knot-pd'].map(id => tutorials.find(t => t.id === id));
  const [start, choice, generate, reorder, reconnect, tip] = main.steps;
  const [name, change] = pd.steps.slice(3), [play] = main.walkthroughSteps;
  const [stroke, tiles, preset] = choice.choices;
  const [tiling, crossings, bends] = tiles.steps, [draw] = stroke.steps, [pick] = preset.steps;
  assert.equal(main.id, 'knots');
  assert.equal(main.blurb, 'Draw a knot on a board. The workspace names it, and you can switch its crossings.');
  assert.equal(main.resultTitle, 'Borromean rings: no two of them are linked. ✨');
  assert.equal(main.resultInstruction, 'Click a crossing and watch the properties change.');
  assert.equal(main.finishedTitle, 'Now you can enter a knot. ✨');
  assert.equal(main.restartTitle, 'Draw another way');
  assert.equal(main.walkthroughSteps.length, 1);
  assert.equal(play.primaryLabel,'Done');
  assert.equal(reconnect.primaryLabel,'Next');
  assert.equal(choice.text, 'How do you want to draw the knot?');
  const titles = ['Draw one stroke', 'Drag tiles', 'Choose a preset'];
  assert.deepEqual(Array.from(choice.choices, c => c.title), titles);
  assert.deepEqual(Array.from(choice.choices, c => c.steps.length), [1,3,1]);
  assert.equal(pd.id, 'knot-pd');
  assert.equal(pd.parent, main.id);
  assert(pd.result && pd.startBlank && pd.walkthroughSteps.length === 1);
  assert.deepEqual(Array.from(pd.steps.slice(3)), [name, change, tip]);
  for (const [i, lesson] of [main, pd].entries()) {
    assert.equal(lesson.title, i ? 'Enter a knot as text' : 'Knots and links');
    const modes = [...(lesson.result ? ['result'] : []), ...(lesson.steps ? ['guide'] : [])];
    assert.deepEqual(modes.map(mode => copy[mode]), ['Show me the result', 'Guide me']);
    assert.equal(tutorialURL(lesson.id, 'guide'), 'math_workspace.html?tutorial=' + lesson.id + '&mode=guide');
    assert.equal(tutorialURL(lesson.id, 'result'), 'math_workspace.html?tutorial=' + lesson.id + '&mode=result');
    const f = fixture();
    await f.window.MathWorkspaceTutorials.start(lesson.id);
    assert.deepEqual(f.errors, []);
    assert.equal(f.begins(), 1);
    assert.equal(f.guide().dataset.step, '1');
    assert.equal(f.action('Next').ariaDisabled, 'true');
  }
  const space = { id: 'S', kind: 'mosaic-space', data: mosaic.normalize('mosaic-space') };
  const d = { id: 'D', kind: 'mosaic-diagram', data: mosaic.normalize('mosaic-diagram', {space:'mosaic-space:S'}) };
  const k = { id: 'K', kind: 'knot', data: topology.normalize('knot') };
  const s = { keys: {}, panels: [], assets: new Map(), api: {
    update(a, { data }) { s.assets.set(a.id, {...a, data}); }
  }};
  const text = step => step.target(s).text;
  assert.equal(text(start), 'Click New object, then choose Mosaic Diagram.');
  assert.equal(text(pd.steps[0]), 'Click New object, then choose Knot / Link.');
  assert.equal(start.doneText, 'M is an empty board. Press Next.');
  assert.equal(pd.steps[0].doneText, 'K is a plain circle. Press Next.');
  const panel = (id, assetKey) => {
    const p = {id, assetKey, definition:{id,input:id.endsWith('-input')}, node:control(id), controls:control(id+'-controls'),
      renderArea:control(id+'-render'), computation:{refs:{asset:assetKey},status:'current',result:{}}};
    s.panels.push(p);
    return p;
  };
  panel('mosaic-diagram-input','D');
  const view = panel('mosaic-view','D');
  const editor = {environment:{document:{getElementById:id=>controls.get(id),querySelector:s=>controls.get(s)}},
    objectIO: () => ({cols:5,radius:.1,cells:Array.from({length:25},(_,i)=>[i%5/5,Math.floor(i/5)/5])})};
  view.propertyRenderer = {editor};
  const canvas = control('mosaic-canvas'), mode = control('input-mode'), status = control('status-line');
  const summary = control('.workspace-young-display-options > summary'), select = control('[data-mosaic-preset]');
  const palette = control('tile-palette'), action = control('draw-action'), edit = control('edit-mode');
  mode.value = 'draw'; action.value = 'reorder'; edit.value = 'rotate';
  mode.hidden = palette.hidden = true;
  summary.click = () => { mode.hidden = palette.hidden = !mode.hidden; };
  control('clear-board');
  const button = control('[data-mosaic-generate="knot"]');
  controls.delete('[data-mosaic-generate="knot"]');
  editor.environment.document.querySelector = selector => selector === '[data-mosaic-generate="knot"]' ? button : controls.get(selector);
  const cross = control('[title="E-SW / SE-W"]'), bend = control('[title="E-SE"]');
  let selected;
  for (const tile of [cross,bend]) tile.classList.contains = name => name === 'active' && selected === tile;
  palette.append(cross,bend);
  view.renderArea.append(canvas,summary,mode,status,button,palette,action,edit,controls.get('clear-board'));
  const set = data => { s.assets.set('D',{...d,data:{...d.data,...data}}); main.refresh(s); };
  s.assets.set('mosaic-space:S',space);
  set({});
  assert.equal(start.doneSpotlight(s),view.renderArea);
  for (const step of [start,draw,tiling,crossings,bends,pick,generate,reorder,reconnect,play]) {
    assert(step.workArea(s).includes(view.renderArea));
    if (step !== start) assert.deepEqual(Array.from(step.unmasked(s)).filter(Boolean),[view.renderArea]);
    assert(!step.protect(s).includes(view.renderArea) && step.protect(s).includes(button));
  }
  assert.equal(text(pick),'Choose a knot in Preset.');
  assert.equal(pick.target(s).element,select);
  assert(!pick.done(s));
  pick.perform(s);
  assert.equal(select.value,'trefoil');
  assert(pick.workArea(s).includes(select) && pick.protect(s).includes(canvas));
  assert.equal(pick.doneText,'The board shows it. Press Next.');
  assert.equal(text(draw),'Follow the line, or draw any closed curve that crosses itself.');
  const route = [5,6,12,16,11,6,7,12,11,5], ring = draw.target(s).outline[0];
  const [curve] = ring.points();
  assert.equal(ring.points().length,1);
  assert.equal(ring.band(),2.7);
  assert.deepEqual(curve[0],curve.at(-1));
  const centers = editor.objectIO().cells.map(([x,y])=>[40+100*x,40+40*y]);
  for (let i=1;i<route.length;i++) {
    const mid = centers[route[i]].map((x,j)=>(x+centers[route[i-1]][j])/2);
    assert(curve.some(([x,y])=>Math.hypot(x-mid[0],y-mid[1]) < 1e-6),'line passes through '+mid);
  }
  status.textContent = '2 open ends';
  assert.equal(text(draw),'2 open ends. Connect them, or press Clear.');
  status.textContent = '';
  set({tiles:[{row:2,col:1,tile:[[0,1]]},{row:2,col:2,tile:[[2,3]]},{row:3,col:2,tile:[[4,5]]}]});
  assert.equal(text(draw),'This curve never crosses itself. Press Clear.');
  assert(!draw.done(s) && !pick.done(s));
  set({});
  assert.equal(text(tiling),'Open Drawing tools.');
  assert.equal(tiling.target(s).element,summary);
  summary.click();
  assert.equal(text(tiling),'Set Mode to Tiling.');
  summary.click();
  tiling.perform(s);
  assert(tiling.done(s));
  assert.equal(tiling.doneText,'Each tile is a piece of a knot. Press Next.');
  assert.equal(text(draw),'Set Mode to Draw.');
  assert.equal(draw.target(s).element,mode);
  assert.equal(text(crossings),'Drag the highlighted tile onto the highlighted hexagon.');
  assert.equal(crossings.target(s).outline[0],cross);
  assert.equal(crossings.target(s).outline[1].points().length,6);
  assert(crossings.protect(s).includes(palette));
  const repeat = 'Click the highlighted hexagon to place the same tile.';
  const remove = 'Drag this tile off the board to delete it.';
  function onlyHex(step, instruction, index) {
    const cue = step.target(s);
    assert.equal(cue.text,instruction);
    assert.equal(cue.element,canvas);
    assert.equal(cue.outline.length,1);
    const points = cue.outline[0].points();
    assert.equal(points.length,6);
    centers[index].forEach((value,i)=>assert(Math.abs(points[0][i]+points[3][i]-2*value)<1e-6));
    assert(!step.done(s));
  }
  selected = cross;
  onlyHex(crossings,repeat,6);
  const extra = {row:1,col:1,tile:[[0,2],[1,3]]}, early = {row:2,col:1,tile:[[0,1]]};
  const wrongKind = {row:2,col:2,tile:[[0,1]]}, first = {row:2,col:2,tile:extra.tile};
  set({tiles:[early,extra,wrongKind]});
  onlyHex(crossings,remove,0);
  set({tiles:[early,wrongKind]});
  onlyHex(crossings,remove,6);
  set({tiles:[early,first]});
  onlyHex(crossings,repeat,12);
  set({tiles:[first,extra]});
  onlyHex(crossings,remove,0);
  set({tiles:[first]});
  onlyHex(crossings,repeat,12);
  mode.value = 'draw';
  assert.equal(text(crossings),'Set Mode to Tiling.');
  mode.value = 'tiling';
  summary.click();
  assert.equal(text(crossings),'Open Drawing tools.');
  assert(!crossings.done(s));
  summary.click();
  set({tiles:[{row:2,col:2,tile:[[1,3],[2,4]]}]});
  edit.value = 'reorder';
  assert.equal(text(crossings),'Set Click action to Rotate tile.');
  assert.equal(crossings.target(s).element,edit);
  edit.value = 'rotate';
  assert.equal(text(crossings),'Click the tile until it fits the highlighted line.');
  const [hex, arcs] = crossings.target(s).outline;
  assert.equal(hex.points().length,6);
  assert.equal(arcs.points().length,2);
  assert.deepEqual(Array.from(arcs.points()), [curve.slice(9,18),curve.slice(45,54)]);
  assert.equal(arcs.band(),ring.band());
  crossings.perform(s); main.refresh(s);
  assert(crossings.done(s) && !bends.done(s));
  assert.equal(crossings.doneSpotlight(s),canvas,'completion stays on the board even when Mode is offscreen');
  assert.equal(crossings.doneText(s),'Three crossings. Now they need connections. Press Next.');
  const three = s.assets.get('D').data.tiles;
  set({tiles:[...three,extra]});
  onlyHex(crossings,remove,0);
  set({tiles:[...three,early]});
  assert(crossings.done(s),'an early bend does not block Next');
  set({tiles:[...three,{...early,tile:[[1,2]]}]});
  assert(crossings.done(s),'an early bend can still be rotated later');
  set({tiles:three});
  assert.equal(bends.target(s).outline[0],bend);
  selected = bend;
  onlyHex(bends,repeat,5);
  set({tiles:[...three,{...early,tile:[[0,2]]}]});
  onlyHex(bends,remove,5);
  set({tiles:[...three,{...early,tile:[[1,2]]}]});
  assert.equal(text(bends),'Click the tile until it fits the highlighted line.');
  assert.deepEqual(Array.from(bends.target(s).outline[1].points()),[curve.slice(0,9)]);
  bends.perform(s); main.refresh(s);
  const six = s.assets.get('D').data.tiles;
  assert.equal(bends.doneText(s),'Six tiles, one closed curve. Press Next.');
  assert(pick.done(s));
  mode.value = 'draw';
  selected = null;
  summary.click();
  await knotChoices(root, s.panels, space, d, six, titles, topology);
  tiling.perform(s);
  set({tiles:[...six,{row:5,col:1,tile:[[0,1]]}]});
  onlyHex(bends,remove,20);
  set({tiles:six});
  assert(bends.done(s));
  assert.equal(text(generate),'Click Generate Knot / Link.');
  assert.equal(generate.target(s).element,button);
  assert(generate.protect(s).includes(button) && generate.unmasked(s).includes(view.renderArea));
  assert.equal(text(name),'Click Add panel to see its name.');
  const info = panel('knot-info','K'), result = info.computation.result;
  const label = control('.stat-row:nth-child(3)');
  const identify = data => {
    s.assets.set('K',{...k,data}); main.refresh(s);
    result.identification = topologyUI.identify(data).name;
  };
  const sync = () => identify({...topology.fromMosaic('knot',s.assets.get('D'),[space]),source:'D'});
  const replace = tiles => { set({tiles}); sync(); };
  // Two small lobes meeting at a single crossing, unrelated to the trace.
  replace([[2,1,[[0,1]]],[2,2,[[3,1],[0,2]]],[2,3,[[3,2]]],[3,3,[[5,4]]],[3,2,[[5,4]]]]
    .map(([row,col,tile])=>({row,col,tile})));
  assert(draw.done(s) && crossings.done(s) && bends.done(s) && s.crossings === 1);
  assert.equal(bends.doneText(s),'Closed, with 1 crossing. Press Next.');
  assert.deepEqual(Array.from(bends.target(s).outline),[canvas],'a closed curve takes priority over misplaced tiles');
  assert(generate.done(s),'an earlier Generate already satisfies the step');
  for (const step of [generate,reorder,reconnect,play]) assert.deepEqual(Array.from(step.unmasked(s)),[view.renderArea,info.renderArea]);
  assert.equal(generate.doneSpotlight(s),label);
  info.computation.status = 'stale';
  assert(!generate.done(s));
  info.computation.status = 'current';
  info.renderArea.hidden = true;
  assert(!generate.done(s));
  info.renderArea.hidden = false;
  identify({...s.assets.get('K').data,source:''});
  assert(!generate.done(s));
  for (const step of [bends,draw]) {
    step.perform(s); main.refresh(s);
    assert(draw.done(s));
    if (step === bends) assert(bends.done(s) && crossings.done(s));
    assert.equal(draw.doneText(s),'Closed, with 3 crossings. Press Next.');
    if (step === draw) assert.equal(bends.doneText(s),draw.doneText(s));
    sync();
    const data = s.assets.get('K').data;
    assert(generate.done(s) && name.done(s));
    assert.equal(generate.doneText(s),step === draw ? 'This is the unknot. Press Next.' : 'This is the trefoil knot. Press Next.');
    reorder.enter(s);
    mode.value = 'tiling';
    if (!mode.hidden) summary.click();
    assert.equal(text(reorder),'Open Drawing tools.');
    summary.click();
    assert.equal(text(reorder),'Set Click action to Reorder strands.');
    assert.equal(reorder.target(s).element,edit);
    assert(reorder.protect(s).includes(edit) && reorder.workArea(s).some(area=>area.contains(edit)));
    edit.value = 'reorder';
    assert.equal(text(reorder),'Click a crossing on the board.');
    edit.value = 'rotate';
    mode.value = 'pick';
    assert.equal(text(reorder),'Set Mode to Draw.');
    mode.value = 'draw';
    summary.click();
    assert.equal(text(reorder),'Click a crossing on the board.');
    const cue = reorder.target(s), [x,y] = centers[12];
    const outline = cue.outline[0].points();
    assert.equal(outline.length,6);
    assert(Math.abs(outline[0][0]+outline[3][0]-2*x)<1e-6 && Math.abs(outline[0][1]+outline[3][1]-2*y)<1e-6,'last crossing is (3,3)');
    assert.equal(cue.clickHint({clientX:x,clientY:y},[canvas]),undefined);
    assert.equal(cue.clickHint({clientX:centers[5][0],clientY:centers[5][1]},[canvas]),'Click a crossing.');
    assert(!reorder.done(s));
    const initial = s.assets.get('D').data.tiles;
    const flip = i => initial.map((t,j)=>i===j ? {...t,tile:[...t.tile].reverse()} : t);
    replace(flip(0));
    assert(reorder.done(s));
    if (step === draw) assert.equal(reorder.doneText(s),'Still the unknot. Try another crossing. ✨');
    replace(initial);
    assert(!reorder.done(s));
    reorder.perform(s); sync();
    assert(reorder.done(s));
    assert.equal(reorder.doneText(s),step === draw ? 'Now it is the trefoil knot. Press Next.' : 'Now it is the unknot. Press Next.');
    status.textContent = '2 open ends';
    set({tiles:initial.slice(0,-1)});
    assert(!reorder.done(s));
    assert.equal(text(reorder),'2 open ends. Press Back to undo.');
    assert(reorder.target(s).retry);
    status.textContent = '';
    replace(flip(1));
    reconnect.enter(s);
    assert.equal(text(reconnect),'Open Drawing tools.');
    summary.click();
    assert.equal(text(reconnect),'Set Click action to Reconnect strands.');
    assert(reconnect.protect(s).includes(action) && reconnect.workArea(s).some(area=>area.contains(action)));
    mode.value = 'decoration';
    assert.equal(text(reconnect),'Set Mode to Draw.');
    mode.value = 'draw';
    action.value = 'randomize';
    assert.equal(text(reconnect),'Click a crossing.');
    replace(initial.map(t=>({...t,tile:t.tile.map(([a,b])=>[b,a])})).reverse());
    assert(!reconnect.done(s),'layer, cell and endpoint order do not change connections');
    reconnect.perform(s); sync();
    assert(reconnect.done(s));
    assert.equal(reconnect.doneText(s),'Now it is the Hopf link. Keep clicking, or press Next. ✨');
    assert(tip.skip(s));
    replace(initial.map(t=>t.row===3 && t.col===3 ? {...t,tile:[[2,3],[4,5]]} : t));
    assert(reconnect.done(s));
    assert.equal(reconnect.doneText(s),'Now it is the unknot. Keep clicking, or press Next. ✨');
    assert(!tip.skip(s));
    assert(!tip.done(s),'a missing K view is not a simplified preview');
    assert.equal(text(tip),'Open + to bring Assets back.');
    result.identification = '2 component link';
    assert.equal(reconnect.doneText(s),'Not in the table. Keep clicking, or press Next.');
    action.value = 'reorder';
    summary.click();
    identify(data);
    change.enter(s);
    assert(!change.done(s));
    for (let i=0;i<3;i++) {
      identify(ops.flip({...data,source:''},i));
      assert(change.done(s));
      assert.equal(change.doneText(s),step === bends ? 'Now it is the unknot. Press Next.' : i === 2
        ? 'Now it is the trefoil knot. ✨' : 'Still the unknot. Try another crossing. ✨');
      assert.equal(tip.skip(s),step === draw && i === 2);
    }
    identify(data);
    assert(!change.done(s));
  }
  const opened = [];
  Object.assign(s.api, {
    assetKey: a => a.id,
    create(kind, name, data) {
      if (kind === d.kind) { set(data); return d; }
      if (!data.source) { identify(topology.normalize('knot', data)); return k; }
      assert.equal(data.source,'D'); sync(); return k;
    },
    openPanel(type, key, location) {
      opened.push([type,key,location]);
      return type === 'mosaic-view' ? view : info;
    },
    focusPanels(list) { assert.deepEqual(Array.from(list),[view,info]); },
    revealPanel(p) { assert.equal(p,view); }, promoteSidePanel(p) { assert.equal(p,info); }
  });
  pd.result(s); pd.showResult(s);
  assertWalkthroughStart(pd, { ...s, panels: s.panels.filter(p => opened.some(([id]) => id === p.definition.id)) });
  assert.deepEqual(opened.splice(0), [['knot-input','K','side'],['knot-view','K','main']]);
  assert.match(result.identification, /trefoil knot/);
  assert.equal(pd.walkthroughSteps[0].doneText(s), 'This is the trefoil knot.');
  main.result(s); main.showResult(s);
  assert.deepEqual(opened,[['mosaic-view','D','main'],['knot-info','K','side']]);
  assert.equal(action.value,'randomize');
  assert.equal(main.readResult(s).output,canvas);
  assert.equal(result.identification,'Borromean rings (L6a4)');
  assert.equal(main.prepareWalkthrough(s),undefined);
  assertWalkthroughStart(main, s);
  const rings = s.assets.get('D').data.tiles;
  assert.equal(rings.length,12);
  assert.equal(s.crossings,6);
  assert.equal(topology.knotInfo(s.assets.get('K').data).componentCount,3);
  view.closed = true; assert(main.prepareWalkthrough(s)); view.closed = false;
  info.closed = true; assert(main.prepareWalkthrough(s)); info.closed = false;
  set({}); assert(main.prepareWalkthrough(s));
  replace(rings);
  play.enter(s);
  assert(!play.done(s));
  action.value = 'reorder';
  assert.equal(text(play),'Open Drawing tools.');
  summary.click();
  assert.equal(text(play),'Set Click action to Reconnect strands.');
  action.value = 'randomize';
  for (const t of rings.filter(t=>t.tile.length===2)) {
    const [[a,b],[c,d]] = t.tile;
    for (const tile of [[[a,c],[b,d]],[[a,d],[b,c]]]) {
      replace(rings.map(u=>u===t ? {...t,tile} : u));
      assert(play.done(s));
      assert.equal(play.doneText(s),'Now it is the Whitehead link. Keep clicking. ✨');
    }
  }
  play.perform(s); sync();
  assert(play.done(s));
  assert.notEqual(play.doneText(s),'Now it is the Whitehead link. Keep clicking. ✨');
  replace(rings);
  assert(play.done(s),'a later reconnection can return to the starting link');
  assert.equal(play.doneText(s),'Now these are the Borromean rings. Keep clicking. ✨');
  play.enter(s);
  assert(!play.done(s),'starting a new step requires a new action');
  panel('knot-view','K');
  const drawing = control('[data-knot-drawing]');
  drawing.querySelectorAll = () => [];
  control('[data-knot-simplify]');
  replace(six.map((t,i)=>i===1 ? {...t,tile:[...t.tile].reverse()} : t));
  assert(!tip.done(s));
  assert.equal(text(tip),'Press Try simplifying to remove crossings.');
  const discard = control('[data-knot-discard-preview]');
  assert(tip.done(s));
  assert.equal(tip.doneText(s),'3 → 0 crossings, the same knot. ✨');
  // A removable curl on a trefoil leaves three crossings in the preview.
  identify({pd:[[1,4,2,5],[3,6,4,1],[5,7,6,3],[7,8,8,2]],circles:0});
  assert(!tip.skip(s));
  drawing.querySelectorAll = () => [1,2,3];
  assert(tip.done(s));
  assert.equal(tip.doneText(s),'4 → 3 crossings, the same knot. ✨');
  assert.equal(text(change),'Press Discard to leave this preview.');
  assert.equal(change.waitingHint(s),text(change));
  assert.deepEqual(Array.from(change.workArea(s)),[discard],'a preview has nothing to switch in K');
  controls.delete('[data-knot-discard-preview]');
  assert.equal(text(change),'Click a crossing to switch it.');
  result.identification = 'Hopf link (L2a1)';
  assert.equal(name.doneText(s),'This is the Hopf link. Press Next.');
  result.identification = 'Not identified';
  assert.equal(name.doneText(s),'This one is not in the table. Press Next.');
  assert.equal(generate.doneText(s),'This one is not in the table. Press Next.');
  assert.equal(change.doneText(s),'Switched. This one is not in the table. ✨');
  const modify = panel('knot-input','K'), type = pd.steps[2];
  modify.topologyInput = {edited:false}; modify.message = control('feedback'); modify.body = control('body');
  const line = control('line');
  control('[data-topology-definition]'); control('[data-topology-apply]');
  s.assets.set('K',k);
  const code = 'PD[X[1,5,2,4], X[3,1,4,6], X[5,3,6,2]]';
  const field = control('[data-topology-definition]'), replaceText = 'Replace the Definition with this planar diagram (PD) code from KnotInfo: '+code;
  field.value = '{"pd":[],"circles":1}';
  assert.equal(text(type),replaceText);
  writeTutorialText(line,text(type),type.target(s).emphasis);
  assert.equal(line.children.find(el=>el.tagName==='code').textContent,code);
  modify.topologyInput.edited = true;
  field.value = code.slice(0,-9);
  modify.message.textContent = 'Invalid';
  assert.equal(text(type),replaceText,'the code to type stays visible');
  assert.equal(type.waitingHint(s),replaceText);
  assert(type.unmasked(s).includes(modify.body)&&type.workArea(s).includes(modify.body));
  for (const same of [code,'[[1,5,2,4],[3,1,4,6],[5,3,6,2]]']) {
    field.value = same;
    assert.equal(text(type),'Press Apply definition.');
  }
  identify(topology.presets.knot[1].data);
  assert(!type.done(s));
  modify.topologyInput.edited = false;
  assert(type.done(s));
  assert.equal(type.doneText,'Each X lists the four arcs at one crossing. Press Next.');
  console.log('PASS knot card, blank starts, drawing tools, curve and tile bands, recovery, names and crossing changes');

  {
    const lesson = tutorials[tutorials.findIndex(t => t.id === 'tropical') + 1];
    assert.equal(lesson.id, 'tropical-jacobian');
    assert.equal(lesson.title, 'Tropical Jacobian');
    assert.equal(lesson.steps.length, 9);
    const [begin, loop, junctions, edge, graph, curve, length, pair, drag] = lesson.steps;
    assert.deepEqual(Array.from(lesson.walkthroughSteps), [drag]);
    const diagram = control('[data-mosaic-diagram-type]');
    const graphButton = control('[data-mosaic-generate="dual-graph"]');
    const back = control('back');
    let wide = true;
    Object.assign(s.api, {
      assetKey:a=>a.id, panelsFit: (a,b) => { assert.equal(a,'dual-graph-view'); assert.equal(b,'geometry-view'); return wide; },
      snapshot: () => ({assets:[...s.assets.values()]}), selected: () => []
    });
    window.MathWorkspaceTutorialAPI = s.api;
    set({});
    assert.equal(text(begin), 'Set Diagram to Graph.');
    assert.equal(begin.target(s).element, diagram);
    assert(!begin.done(s));
    set({diagramType:'dual'});
    assert(begin.done(s));
    mode.value = 'draw'; action.value = 'edge'; mode.hidden = true;
    status.textContent = 'empty canvas';
    assert.equal(text(loop),'Draw the highlighted loop in one stroke.');
    const band = loop.target(s).outline[0].points()[0];
    assert.deepEqual(band[0],band.at(-1));
    assert.equal(band.length,54);
    loop.perform(s);
    status.textContent = '2 open ends';
    assert(!loop.done(s));
    assert.match(text(loop),/Press Clear|press Clear/);
    status.textContent = '2 components, 2 cycles';
    assert(!loop.done(s));
    status.textContent = '1 component, 1 cycle';
    assert(loop.done(s));
    assert.equal(text(junctions),'Open Drawing tools.');
    mode.hidden = false;
    assert.equal(text(junctions),'Set Click action to Add junctions.');
    action.value = 'vertex';
    assert.equal(text(junctions),'Click both dashed circles.');
    const markers = junctions.target(s).outline;
    assert.equal(markers.length,2);
    assert(markers.every(r => r.circle && !r.points));
    junctions.perform(s);
    assert(!loop.done(s) && junctions.done(s));
    assert.equal(text(edge),'Set Click action to Draw edge.');
    status.textContent = '2 components, 1 cycle';
    assert.equal(text(edge),'Set Click action to Draw edge.');
    action.value = 'edge';
    assert.equal(edge.target(s,back).element,back);
    status.textContent = '1 open end';
    assert(junctions.target(s,back).retry);
    assert.equal(edge.target(s,back).text,'1 open end. Press Back to undo.');
    status.textContent = '1 component, 1 cycle';
    assert.equal(text(edge),'Draw the highlighted edge between them.');
    const segment = edge.target(s).outline[0].points()[0];
    assert.notDeepEqual(segment[0],segment.at(-1));
    assert(segment.every(p => Math.abs(p[1] - segment[0][1]) < 1e-8));
    edge.perform(s);
    const data = topology.fromMosaic('dual-graph',s.assets.get('D'),[space]);
    assert.equal(data.edges.length,3);
    assert.equal(topology.graphInfo(data).betti,2);
    for (const n of [1,9,8,3,2]) {
      status.textContent = '1 component, '+n+' cycles';
      assert.equal(edge.done(s),n>=2 && n<=8);
      assert.equal(edge.doneText(s),'Now there are '+n+' independent loops. Press Next.');
    }
    assert.equal(graph.target(s).element,graphButton);
    const put = (id,kind,data) => { s.assets.set(id,{id,kind,data}); lesson.refresh(s); };
    put('wrong','dual-graph',{source:'other'});
    assert(!graph.done(s));
    put('G','dual-graph',{...data,source:'D'});
    assert(graph.done(s));
    const input=panel('dual-graph-input','G'), picture=panel('dual-graph-view','G');
    picture.propertyRenderer={editor};input.controls.querySelectorAll=()=>[];
    const drawing=control('dual-graph-canvas'), coefficients=control('graph-points');
    const graphType = control('select[aria-label="Type"]');
    assert.equal(text(curve),'Set Type to Metric graph.');
    assert.equal(curve.target(s).element,graphType);
    assert(!curve.done(s));
    const setGraph=patch=>put('G','dual-graph',{...s.assets.get('G').data,...patch});
    graphType.addEventListener('change',()=>setGraph({metric:graphType.value==='metric'}));
    curve.perform(s);
    assert.equal(graphType.value,'metric');
    assert(curve.done(s));
    assert(curve.workArea(s).includes(drawing));
    control('[data-asset-key="G"]');
    input.closed=true;
    assert.equal(text(length),'Right-click G and choose Modify.');
    input.closed=false;
    const boxes = [1,2,3].map(i=>control('box'+i));
    input.controls.querySelectorAll = () => boxes;
    assert.equal(text(length),'Set a length to 2, or try your own.');
    for (const box of boxes) box.value = '1';
    assert(!length.done(s));
    s.assets.get('G').data.lengths[2] = .25;
    boxes[2].value = '0.25';
    assert(length.done(s));
    for (const draft of ['', '0', '-1', '2e']) {
      boxes[0].value = draft;
      assert(!length.done(s),'an unfinished or invalid draft blocks Next');
    }
    boxes[0].value = '1';
    drawing.hidden = true;
    const left = control('[data-canvas-tab="dual-graph-view"]');
    assert(!length.done(s));
    assert.equal(length.target(s).element,left);
    drawing.hidden = false;
    assert(length.done(s));
    control('[aria-label="Create Jacobian"]');
    assert.equal(text(pair),'Press Create Jacobian.');
    put('other','lattice',{basisMode:'graph-cycles',graph:'bad'});
    assert(!pair.done(s));
    put('J','lattice',{basisMode:'graph-cycles',graph:'G',ambientDimension:3});
    control('[data-asset-key="J"]');
    assert.equal(text(pair),'Double-click J to open it.');
    assert.match(pair.doneText(s),/3-dimensional space/);
    const scene = panel('geometry-view','J'), plane = control('slice-viewport');
    scene.computation.refs.nodes = ['J'];
    scene.propertyRenderer = {editor:{shadow:{getElementById:()=>plane}}};
    const right = control('[data-canvas-tab="geometry-view"]');
    left.dataset.shownIn = 'secondary'; right.dataset.shownIn = 'primary';
    assert(pair.done(s));
    assert.equal(lesson.resultInstruction,'Drag p₁ along G.');
    const at = (edge,at) => setGraph({points:[{edge,at,coefficient:1}]});
    let leave = drag.enter(s);
    assert.equal(text(drag),'Click an edge of G to add a point.');
    assert.equal(drag.target(s).element,drawing);
    at(0,.3);
    assert.equal(text(drag),'Drag a point to another edge. Watch J.');
    const gesture = (edge,x) => {
      drawing.dispatchEvent(new Event('pointerdown'));
      at(edge,x);
      drawing.dispatchEvent(new Event('pointerup'));
    };
    setGraph({points:[{edge:1,at:.2,coefficient:1},{edge:0,at:.3,coefficient:1}]});
    gesture(0,.3);
    assert(!drag.done(s),'removing the first point only shifts the other point in the list');
    gesture(0,.7);
    assert(!drag.done(s));
    assert.equal(text(drag),'Drag it past a vertex, onto another edge.');
    gesture(1,.4);
    assert(drag.done(s));
    assert([drawing,coefficients,...boxes].every(el=>drag.workArea(s).includes(el)));
    const says = (...coefficients) => {
      setGraph({points:coefficients.map(coefficient => ({edge:0,at:.5,coefficient}))});
      return drag.doneText(s);
    };
    const message = says(1);
    assert.equal(message, 'D follows p₁ along G in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨');
    assert.deepEqual(Array.from(window.MathWorkspaceTutorialCatalog.splitTutorialMath(message), part => part.tex).filter(Boolean),
      ['D', 'p_1', 'G', 'J', 'p \\mapsto p - p_0']);
    for (const [coefficients,sum] of [[[2],'2p₁ − 2p₀'],[[-1],'−p₁ + p₀'],[[1,-1],'p₁ − p₂'],[[1,1,2,1],'p₁ + p₂ + 2p₃ + p₄ − 5p₀']]) {
      const said = says(...coefficients);
      assert.equal(said,'Points of J are divisor classes of degree 0. D marks ' + sum + '.');
      assert(Array.from(window.MathWorkspaceTutorialCatalog.splitTutorialMath(said)).some(part => part.tex && part.text === sum),'one formula: ' + sum);
    }
    at(1,.4);
    leave();
    wide = false;
    assert.equal(lesson.resultInstruction,'Drag p₁ along G, then open J.');
    plane.hidden = true;
    leave = drag.enter(s);
    assert(!pair.done(s));
    assert.equal(text(drag),'Drag a point to another edge. Watch J.');
    gesture(0,.4);
    assert.equal(text(drag),'Open J to see it.');
    assert(!drag.done(s));
    plane.hidden = false;
    assert(drag.done(s));
    leave();
    const result = { keys:{}, assets:new Map(), panels:s.panels, api:{ ...s.api, assetKey:a=>a.id,
      create(kind,name,data) {
        const id = {'dual-graph':'G',lattice:'J'}[kind];
        result.assets.set(id,{id,kind,data}); return result.assets.get(id);
      }
    }};
    lesson.result(result);
    assert.equal(result.assets.size,2);
    assert(result.assets.get('G').data.metric&&!result.assets.get('G').data.dual);
    assert.deepEqual({...result.assets.get('G').data.points[0]},{edge:1,at:.5,coefficient:1});
    assert.equal(result.assets.get('J').data.graph,'G');
    wide = true;
    assert(!lesson.prepareWalkthrough(result));
    assertWalkthroughStart(lesson, result);
    assert.equal(drag.target(result).text,'Drag a point to another edge. Watch J.');
    console.log('PASS Tropical Jacobian guide, trace geometry, references, length drafts, crossed edges and narrow walkthrough');
  }
}

async function knotChoices(root, panels, space, blank, tiles, titles, topology) {
  const f = fixture(), api = f.window.MathWorkspaceTutorialAPI;
  f.add(root);
  f.window.MathWorkspaceTopology = topology;
  const tools = panels.find(p=>p.definition.id==='mosaic-view').propertyRenderer.editor.environment.document;
  const mode = tools.getElementById('input-mode'), status = tools.getElementById('status-line');
  let board, knot, revision = 0;
  Object.assign(api, {
    assetKey: a => a.id, panels: () => board ? panels : [], revision: () => revision,
    snapshot: () => ({revision, assets: [space,board,knot].filter(Boolean)}),
    captureWorkspace: () => ({board,knot,mode:mode.value}),
    async restoreWorkspace(saved) { ({board,knot} = saved); mode.value = saved.mode; revision++; }
  });
  const count = () => f.guide().firstElementChild.firstElementChild.textContent;
  const buttons = () => f.guide().lastElementChild.lastElementChild.children;
  await f.window.MathWorkspaceTutorials.start('knots');
  assert.equal(count(),'1');
  board = blank; revision++; f.frame();
  f.click(f.action('Next'));
  assert.equal(count(),'2');
  assert(f.action('Next').hidden);
  assert.equal(f.guide().children[1].textContent,'How do you want to draw the knot?');
  assert.deepEqual(buttons().map(b=>b.textContent),titles);
  assert.deepEqual(f.holes(),[]);
  assert.deepEqual(f.rings(),[]);
  f.click(f.outside);
  assert(buttons().every(b=>b.animations.length && b.className === 'btn btn-ghost'));
  f.click(buttons()[2]);
  assert.equal(count(),'3/6');
  board = {...blank,data:{...blank.data,tiles}}; revision++; f.frame();
  assert.equal(f.guide().children[1].textContent,'The board shows it. Press Next.');
  f.click(f.action('‹ Back'));
  await settledRestore();
  assert.equal(board,blank);
  assert.equal(count(),'2');
  f.click(buttons()[1]);
  assert.equal(count(),'3/8');
  assert.equal(f.guide().children[1].textContent,'Open Drawing tools.');
  f.skip();
  assert.equal(count(),'4/8');
  board = {...blank,data:{...blank.data,tiles:[{row:2,col:2,tile:[[1,3],[2,4]]}]}};
  revision++; f.frame();
  const [hex, band] = f.rings().map(r => r.firstElementChild);
  assert.equal(hex.firstElementChild.localName,'polygon');
  assert.deepEqual(band.children.map(n=>n.localName),['polyline','polyline']);
  f.click(f.action('Next'));
  assert.equal(hex.animations[0][0].strokeWidth,'6px');
  assert.equal(band.animations[0][0].strokeWidth,'5.7px');
  f.click(f.action('‹ Back'));
  await settledRestore();
  f.click(f.action('‹ Back'));
  await settledRestore();
  f.skip();
  assert.equal(count(),'3/6');
  assert.equal(f.guide().children[1].textContent,'Follow the line, or draw any closed curve that crosses itself.');
  const ring = f.ring(), svg = ring.firstElementChild;
  assert.equal(svg.firstElementChild.localName,'polyline');
  f.click(f.action('Next'));
  assert.equal(ring.animations.length,0);
  assert.equal(svg.animations[0][0].strokeWidth,'5.7px');
  const closed = {...blank,data:{...blank.data,tiles}};
  board = closed; revision++; f.frame();
  const generate = tools.querySelector('[data-mosaic-generate="knot"]');
  assert(f.input('click',generate),'Generate is usable before its step');
  f.click(f.action('Next'));
  assert.equal(count(),'4/6');
  async function undoDamage(step,clear = false) {
    status.textContent = clear ? '' : '2 open ends';
    board = clear ? blank : {...closed,data:{...closed.data,tiles:tiles.slice(1)}};
    revision++; f.frame();
    assert.equal(f.guide().children[1].textContent,(clear ? '' : '2 open ends. ')+'Press Back to undo.');
    assert.equal(f.action('Next').ariaDisabled,'true');
    f.click(f.action('‹ Back'));
    status.textContent = '';
    await settledRestore();
    assert.equal(board,closed);
    assert.equal(count(),step);
  }
  await undoDamage('4/6');
  assert.equal(f.guide().children[1].textContent,'Click Generate Knot / Link.');
  const renderArea = new Element();
  renderArea.closest = () => null;
  renderArea.querySelector = () => null;
  root.append(renderArea);
  const info = {definition:{id:'knot-info'},renderArea,computation:{refs:{asset:'K'},status:'current',result:{identification:'trefoil knot (3_1)'}}};
  panels.push(info);
  const generated = {id:'K',kind:'knot',data:{...topology.fromMosaic('knot',board,[space]),source:'D'}};
  knot = generated;
  revision++; f.frame();
  assert.equal(f.guide().children[1].textContent,'This is the trefoil knot. Press Next.');
  assert(f.input('click',tools.getElementById('clear-board')),'Clear remains usable after Generate');
  await undoDamage('4/6',true);
  assert(!knot,'retry returns to the start of Generate');
  knot = generated;
  revision++; f.frame();
  assert.equal(f.guide().children[1].textContent,'This is the trefoil knot. Press Next.');
  f.click(f.action('Next'));
  assert.equal(count(),'5/6');
  await undoDamage('5/6');
  assert.equal(f.guide().children[1].textContent,'Click a crossing on the board.');
  f.click(f.action('‹ Back'));
  await settledRestore();
  assert.equal(count(),'4/6');
  assert(!knot,'a normal Back still undoes Generate');
  f.click(f.action('‹ Back'));
  await settledRestore();
  assert.equal(count(),'3/6');
  knot = generated; revision++; f.frame();
  f.click(f.action('Next'));
  assert.equal(count(),'4/6');
  assert.equal(f.guide().children[1].textContent,'This is the trefoil knot. Press Next.');
  assert.equal(f.action('Next').ariaDisabled,null,'early Generate counts immediately on entry');
  panels.pop();
  renderArea.remove();
  assert.deepEqual(f.errors,[]);
  console.log('PASS knot choices, blocked clicks, counters, branch replacement, Skip, band pulse and broken-board Back');
}

function toricProgress() {
  const window = {}, root = new Element(), controls = new Map();
  const control = key => {
    const node = new Element();
    node.closest = () => null;
    root.append(node);
    controls.set(key, node);
    return node;
  };
  const button = control('new'), document = { querySelector: s => controls.get(s), querySelectorAll: () => [button] };
  let touch = false, picked;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), {
    window, document, Event, CSS: { escape: s => s }, matchMedia: () => ({ matches: touch })
  });
  const { tutorials, findTutorial, splitTutorialMath } = window.MathWorkspaceTutorialCatalog;
  const t = findTutorial('toric'), [create, dimension, open, make, pair, explore, closure, chart, weighted] = t.steps;
  assert.equal(tutorials[tutorials.indexOf(findTutorial('tropical-jacobian')) + 1], t);
  assert.equal(t.title, 'Toric varieties');
  assert.equal(t.blurb, 'Click the cones of a fan and see the orbits and charts of the projective plane.');
  assert.equal(t.resultTitle, 'P² has 7 orbits, one for each cone. ✨');
  assert.equal(t.resultInstruction, 'Click any cone: a region, a ray or the origin.');
  assert.equal(t.finishedTitle, 'Now you can read a fan. ✨');
  assert.equal(t.steps.length, 9);
  assert.deepEqual(Array.from(t.walkthroughSteps, step => step.done), [explore.done, closure.done, chart.done, weighted.done]);
  const shadow = { querySelector: s => controls.get(s), getElementById: s => controls.get(s) };
  let mode = 'orbit';
  const editor = { shadow, inspectorShadow: shadow, objectIO(action, value) {
    if (action === 'toric-apply') return applied;
    if (action === 'toric-mode') { assert.equal(value.id, 'F'); return mode = value.mode || mode; }
    assert.equal(action, 'toric-pick'); return picked;
  } };
  const input = { definition: { id: 'fan-input' }, assetKey: 'F', controls: shadow, node: control('modify'), dimension: control('dimension'),
    head: control('header'), activeRenderer: { editor } };
  const scene = id => ({ id, definition: { id: 'geometry-view' }, node: control('view' + id),
    computation: { refs: { nodes: [id] } }, propertyRenderer: { editor } });
  const view = scene('F'), right = scene('P');
  const fanTab = control('[data-canvas-tab="F"]'), polyTab = control('[data-canvas-tab="P"]');
  const tile = control('[data-asset-key="P"]'), makeButton = control('[aria-label="Create polytope"]');
  const visible = control('[data-scene-asset="F"][data-layer-control="visible"]'), labels = control('[data-layer-control="labels"]');
  visible.closest = s => s === '.workspace-scene-choice-row' ? shadow : null;
  visible.dataset.layerControl = 'visible';
  labels.dataset.layerControl = 'labels';
  visible.checked = labels.checked = true;
  control('slice-viewport'); control('[data-asset-key="F"]'); control('#toric-fan-preset');
  const data = { ambientDimension: 4, preset: 'projective-space' };
  const state = { api: { selected: () => [] }, assets: new Map(), keys: {}, seen: new Set(), panels: [] };
  const text = step => step.target(state).text;
  assert.equal(text(create), 'Click New object, then choose Fan.');
  state.assets.set('F', { kind: 'fan', data });
  state.panels.push(input);
  t.refresh(state);
  assert(create.done(state));
  assert.equal(create.doneText(state), 'Σ is a fan. Press Next.');
  assert.equal(text(dimension), 'Set Dimension to 2.');
  assert(!dimension.done(state));
  input.dimension.addEventListener('input', () => data.ambientDimension = Number(input.dimension.value));
  dimension.perform(state);
  assert(dimension.done(state));
  assert.equal(dimension.doneText, 'This is the fan of the projective plane P². Press Next.');
  state.api.panelsFit = () => !touch;
  assert.equal(text(open), 'Double-click Σ to open it.');
  state.panels.push(view);
  assert(open.done(state));
  assert.equal(open.doneText, 'Seven cones that fit together: 3 regions, 3 rays and the origin. Press Next.');
  assert(make.unmasked(state).includes(controls.get('slice-viewport')));
  assert(make.protect(state).includes(controls.get('slice-viewport')));
  assert.equal(text(make), 'Press Create polytope.');
  assert.equal(make.target(state).element, makeButton);
  assert(!make.done(state));
  state.assets.set('P', { kind: 'polytope', type: 'fan-polytope', data: { fan: 'F' }, plainName: 'P₂' });
  t.refresh(state);
  assert(make.done(state));
  assert.equal(make.doneText(state), 'P₂ is the polytope of Σ. Press Next.');
  assert.equal(make.target(state).allow.length, 0);
  pair.enter(state);
  assert.equal(text(pair), 'Double-click P₂ to open it.');
  assert.equal(pair.target(state).element, tile);
  state.panels.push(right);
  const split = control('#workspace-split-view'), tabs = [fanTab, polyTab];
  const panes = ['primary','secondary'].map(side => control('#workspace-canvas-pane-' + side));
  // Reproduce selectCanvasTab: a click uses the focused pane, a drop chooses
  // its destination. Showing a tab already in the other pane swaps them.
  for (const a of [-1,0,1]) for (const b of [-1,0,1]) for (const single of [false,true]) {
    for (const focus of [0,1]) for (const click of [-1,0,1]) {
      const slots = [null,null];
      let wide = !single;
      split.getAttribute = () => String(wide);
      function show(tab, side) {
        if (slots[1-side] === tab) slots[1-side] = slots[side];
        slots[side] = tab;
      }
      // When both are sent to the same pane only the last one remains.
      if (a >= 0) show(fanTab, a);
      if (b >= 0) show(polyTab, b);
      if (click >= 0) show(tabs[click], focus);
      pair.enter(state);
      let drags = 0;
      for (;;) {
        for (const tab of tabs) tab.dataset.shownIn = wide && ['primary','secondary'][slots.indexOf(tab)] || '';
        const drag = pair.target(state);
        assert.equal(pair.done(state), wide && tabs.every(tab => slots.includes(tab)));
        if (!wide) {
          assert.equal(drag.element, split);
          assert.equal(drag.text, 'Press Split view.');
          wide = true;
        } else if (pair.done(state)) {
          assert(!drag.dropPane);
          break;
        } else {
          assert(++drags <= 2);
          assert.equal(drag.element, tabs.find(tab => !slots.includes(tab)), 'only drag a missing tab');
          const side = slots[0] ? 1 : 0;
          assert.equal(drag.dropPane, panes[side], 'preserve the other picture');
          show(drag.element, side);
        }
      }
    }
  }
  console.log('PASS pair cues for single and split views, both focused panes, tab clicks, swaps and drops');
  fanTab.dataset.shownIn = '';
  polyTab.dataset.shownIn = 'secondary';
  assert(!pair.done(state));
  assert.equal(text(pair), 'Drag the Σ tab onto the left pane.');
  fanTab.dataset.shownIn = 'primary';
  assert(pair.done(state));
  assert.equal(pair.doneText(state), 'Σ and P₂, side by side. Press Next.');
  touch = true;
  view.node.hidden = true;
  delete fanTab.dataset.shownIn;
  assert(pair.done(state));
  assert.equal(pair.doneText(state), 'P₂ is open in its own tab. Press Next.');
  assertWalkthroughStart(t, state);
  assert.equal(text(explore), 'Select the Σ tab to continue.');
  assert(explore.workArea(state).includes(polyTab));
  picked = { face:{key:'0',dimension:0}, mode };
  assert(!explore.done(state));
  assert.equal(text(explore), 'The inside of P has dimension 2: the orbit is (ℂ*)². Now tap another cone.');
  explore.enter(state);
  view.node.hidden = false;
  assert.equal(text(explore), 'Tap any cone of Σ: a region, a ray or the origin.');
  touch = false;
  const math = require('./math_workspace/sources/js/toric_cone_math.js');
  const faces = () => math.analyzeFan({ ambientDimension: 2, cones: math.presetFan(data.preset, 2) }).faces;
  const plane = faces(), choose = face => { picked = { objectId: 'F', face, mode }; };
  const tex = text => Array.from(splitTutorialMath(text)).filter(s => s.tex).map(s => s.tex);
  assert.deepEqual(tex(dimension.doneText), ['\\mathbb{P}^{2}']);
  assert.deepEqual(tex(make.doneText(state)), ['P_2', '\\Sigma']);
  const summary=control('.workspace-young-display-options > summary');
  const prompt='Click any cone of Σ: a region, a ray or the origin.';
  for (const [step,value] of [[explore,'orbit'],[closure,'closure'],[chart,'chart']]) {
    const start=mode, segment=control('[data-choice="toricMode"][value="'+value+'"]');
    segment.textContent=value[0].toUpperCase()+value.slice(1);
    step.enter(state);
    if (value!==start) {
      segment.hidden=true;
      assert.equal(step.target(state).element,summary);
      segment.hidden=false;
      assert.equal(text(step),'Set Click shows to '+segment.textContent+'.');
      choose(plane[1]); mode=value;
      assert(!step.done(state),'picks made before changing modes are ignored');
    }
    for (const order of [[4,5],[1,0],[0,6],[3,2],[5,1]]) {
      step.enter(state);
      assert.equal(mode,start,'Back restores entry mode');
      mode=value;
      assert(!step.done(state));
      assert.equal(text(step),prompt+(step===explore?' Watch P.':''));
      for (const i of [order[0],order[0]]) {
        choose(plane[i]); assert(!step.done(state));
        assert.match(text(step),/Now click another cone\.$/);
      }
      choose(plane[order[1]]); assert(step.done(state));
      assert.match(step.doneText(state),/\n.* Press Next\.$/);
      choose(plane[0]); assert(step.done(state));
      assert(step.doneText(state).startsWith(['The inside of P has dimension 2: the orbit is (ℂ*)².',
        'The closure is all of P².','The inside of P has the chart (ℂ*)².'][[explore,closure,chart].indexOf(step)]));
      for(const [box,label] of [[visible,'Σ'],[labels,'Labels']]) {
        box.checked=false;assert(!step.done(state));assert.equal(text(step),'Tick '+label+'.');box.checked=true;
      }
    }
    if (start!==value) {mode=start;assert(!step.done(state));mode=value;assert(!step.done(state));}
  }
  assert.deepEqual(tex('ℂ × ℂ*, (ℂ*)ᵏ, P¹'),['\\mathbb{C} \\times \\mathbb{C}^{*}','(\\mathbb{C}^{*})^{k}','\\mathbb{P}^{1}']);
  weighted.enter(state);
  assert.equal(text(weighted), 'Set fan preset to weighted P(1,1,2).');
  data.preset = 'weighted-projective-space';
  assert.equal(text(weighted), 'One corner chart is not ℂ² now. Find its region in Σ.');
  for (mode of ['chart','closure','orbit']) {
    choose(faces().find(f => f.dimension === 2 && f.smooth));
    assert(!weighted.done(state));
    assert.equal(text(weighted), 'This chart is ℂ². Try another region.');
    choose(faces().find(f => !f.smooth));
    assert(weighted.done(state));
  }
  assert.equal(weighted.doneText, 'The first lattice points on its two rays span a parallelogram of area 2, not 1: a singular corner. ✨');
  data.preset = 'projective-space';
  assert(!weighted.done(state));
  console.log('PASS nine-step toric guide, paired views, distinct cones, touch, mode changes, Back and singularity');
  const dual=findTutorial('dual-cones'), affine=findTutorial('affine-charts'), glue=findTutorial('gluing-charts');
  assert.equal(tutorials.length,34);
  assert.deepEqual(Array.from(tutorials.slice(tutorials.indexOf(t)+1,tutorials.indexOf(t)+4)),[dual,affine,glue]);
  assert.equal(dual.startBlank,true);
  assert.equal(dual.createKind,'cone');
  assert(!affine.startBlank && affine.example);
  assert.equal(glue.startBlank,undefined);
  for (const lesson of [dual,affine]) {
    assert.equal(lesson.steps.length,lesson===dual?7:5);
    assert.deepEqual(Array.from(lesson.walkthroughSteps),Array.from(lesson.steps.slice(-2)));
  }
  assert.equal(glue.steps.length,4);
  assert.deepEqual(Array.from(glue.walkthroughSteps),Array.from(glue.steps.slice(1)));
  assert.deepEqual(tex('σ₂∨, z₁z₃ = z₂⁴, x₁²/x₂ ≠ 0'),['\\sigma_2^\\vee','z_1z_3 = z_2^{4}','x_1^{2}/x_2 \\ne 0']);
  const [setup,atCorner,side,last]=glue.steps;
  const layer=control('[data-scene-asset="P"][data-layer-control="visible"]');
  layer.checked=true; layer.closest=visible.closest;
  const coordinates=control('[data-layer-control="coordinates"]');
  coordinates.hidden=true;
  const pickPoly=i=>{
    const poly=math.fanPolytope(math.analyzeFan({ambientDimension:2,cones:math.presetFan(data.preset,2)}));
    choose(poly.faces[i]); picked.coordinates=math.coordinates(poly,picked.face);
  };
  for (touch of [false,true]) {
    const verb=touch?'Tap':'Click';
    mode='orbit';coordinates.checked=false; data.preset='projective-space';
    setup.enter(state);right.node.hidden=touch;
    if(touch) assert.equal(text(setup),'Select the P₂ tab to continue.');
    right.node.hidden=false;
    assert.equal(text(setup),'Set Click shows to Chart.');
    mode='chart'; coordinates.hidden=true;
    assert.equal(text(setup),'Open Display options.');
    coordinates.hidden=false; assert.equal(text(setup),'Tick Coordinates.');
    coordinates.checked=true; assert(setup.done(state));
    for (const [step,i,kind] of [[atCorner,4,'corner'],[side,1,'side']]) {
      step.enter(state);
      assert.equal(text(step),verb+' a '+kind+' of P.');
      pickPoly(i===4?1:4);assert(!step.done(state));assert.match(text(step),/^That is a /);
      pickPoly(i);assert(!step.done(state));
      pickPoly(i);assert(!step.done(state));
      assert(text(step).includes(i===4?'x₂/x₁ and 1/x₁':'x₂ ≠ 0'));
      pickPoly(i+1);assert(step.done(state));
      assert(step.doneText(state).includes(i===4?'1/x₂ and x₁/x₂':'x₁ ≠ 0'));
      step.enter(state);assert(!step.done(state));
    }
    last.enter(state);
    assert.equal(text(last),'Set fan preset to weighted P(1,1,2).');
    data.preset='weighted-projective-space';
    pickPoly(6);assert(!last.done(state));assert.equal(text(last),'This chart is still ℂ[x₁, x₂]. Try another one.');
    for(const i of [1,2,3,4,5]) {pickPoly(i);assert(last.done(state));}
    coordinates.checked=false;assert(!last.done(state));assert.equal(text(last),'Tick Coordinates.');
  }
  for (touch of [false,true]) {
    let active, chosen;
    const result={...state,sceneViews:{},panels:[input,view],api:{
      panelsFit:()=>!touch, openPanel:(type,key)=>{assert.equal(key,'P');return right;},
      panels:()=>[input,view,right], focusPanels(){},showSplit(){},promoteSidePanel(){},revealPanel:p=>active=p
    }};
    coordinates.checked=false;
    coordinates.click=()=>coordinates.checked=true;
    right.propertyRenderer={editor:{shadow,inspectorShadow:shadow,objectIO:(action,value)=>{
      assert.equal(action,'toric-face');chosen=value;
    }}};
    glue.showResult(result);
    if(touch) assert.equal(active,right);
    assert(coordinates.checked);
    assert.equal(chosen.id,'P'); assert.equal(chosen.dimension,1);
    right.propertyRenderer={editor};
    assertWalkthroughStart(glue, result);
  }
  const [newCone,setupRays,openCone,makeDual,openDual,ray,angle]=dual.steps;
  const [tick,firstPoint,changePreset,relation,cubic]=affine.steps;
  assert.deepEqual(tex(setupRays.doneText),['\\sigma','v_1','v_2']);
  assert(tex(tick.doneText).includes('N^{*} = \\mathbb{Z}e_1^{*} \\oplus \\mathbb{Z}e_2^{*}'));
  assert.deepEqual(tex(changePreset.doneText),['x_1^{2}/x_2','x_1','x_2']);
  assert(tex(relation.doneText).includes('z_2^{2} = z_1z_3'));
  assert.deepEqual(tex('u or m, small m, h^{2,1} = 73'),['h^{2,1} = 73']);
  const presetBox=control('#toric-cone-preset'), apply=control('#toric-cone-apply-preset');
  const dualButton=control('[aria-label="Create dual cone"]'), manual=control('#toric-cone-apply-manual');
  const fields=[0,1,2,3].map(i=>control('coord'+i)), grid=control('#toric-cone-generators');
  grid.querySelectorAll=selector=>{assert.equal(selector,'[data-toric-coordinate]');return fields;};
  const source={kind:'cone',data:{ambientDimension:4,generators:[]}};
  const points=control('[data-layer-control="functions"]'), row=control('preset-row');
  points.click=()=>{points.checked=!points.checked;};
  presetBox.closest=s=>s==='.slice-row'?row:null;
  let applied=0;
  const setRays = rays => {
    source.data.generators=rays.map(coordinates=>({coordinates:coordinates.map(String)}));
    fields.forEach((field,i)=>field.value=String(rays[i%2][Math.floor(i/2)]));
  };
  const gen=preset=>setRays(math.presetGenerators(preset,2).map(g=>g.coordinates));
  const c={...state,keys:{},seen:new Set(),assets:new Map(),panels:[]};
  const left=scene('C'), picture=scene('D'), canvas=controls.get('slice-viewport');
  canvas.width=canvas.height=400;
  const pick={objectId:'D',vertexKey:'function:2,0',x:300,y:200};
  let selection;
  picture.propertyRenderer={editor:{shadow,inspectorShadow:shadow,objectIO:(action,value)=>{
    if(action==='toric-element') return math.basisElement(value);
    if(action==='toric-chart') return math.dualCone(source.data).dual.chart;
    return action==='toric-pick'?picked:{selection,picks:[pick]};
  }}};
  const point=key=>{picked=undefined;selection={objectId:'D',vertexKey:'function:'+key};};
  const instruction=step=>step.target(c).text;
  control('[data-asset-key="C"]'); control('[data-asset-key="D"]');
  control('[data-scene-asset="D"][data-layer-control="visible"]').closest=visible.closest;
  const caption=control('#tropical-projection-note');
  const firstTab=control('[data-canvas-tab="C"]'), secondTab=control('[data-canvas-tab="D"]');
  c.assets.set('C',source);
  c.panels.push({...input,assetKey:'C',definition:{id:'cone-input'}});
  dual.refresh(c);
  assert(newCone.done(c)); assert(!setupRays.done(c));
  assert.equal(instruction(setupRays),'Set Dimension to 2.');
  source.data.ambientDimension=2; assert(!setupRays.done(c));
  assert.equal(instruction(setupRays),'Set preset to singular simplicial.');
  presetBox.value='singular-simplicial';
  assert.equal(setupRays.target(c).element,apply);
  gen(presetBox.value); assert(setupRays.done(c));
  assert.equal(instruction(openCone),'Double-tap σ to open it.');
  c.panels.push(left);
  assert(openCone.done(c));
  assert.equal(openCone.doneText,'σ is everything between v₁ and v₂. Press Next.');
  assert(makeDual.unmasked(c).includes(canvas));
  assert.equal(makeDual.target(c).element,dualButton);
  c.assets.set('D',{kind:'cone',plainName:'σ∨',data:{constructionMode:'dual',cone:'C'}});
  dual.refresh(c);
  assert(makeDual.done(c));
  assert.equal(makeDual.target(c).allow.length,0);
  openDual.enter(c);
  assert.equal(instruction(openDual),'Double-tap σ∨ to open it.');
  c.panels.push(picture);
  picture.node.hidden=true;
  assert(!openDual.done(c));
  assert.equal(openDual.target(c).element,secondTab);
  picture.node.hidden=false;
  assert(openDual.done(c));
  touch=false;
  assert.equal(instruction(openDual),'Drag the σ tab onto the left pane.');
  firstTab.dataset.shownIn='primary';
  assert.equal(instruction(openDual),'Drag the σ∨ tab onto the right pane.');
  secondTab.dataset.shownIn='secondary';
  assert(openDual.done(c));
  for (touch of [false,true]) {
    const verb=touch?'Tap':'Click', prompt=touch?'Tap a side of σ∨.':'Click a ray of σ.';
    assert.equal(dual.resultInstruction,prompt);
    for (const example of [dual,affine,affine.example,t]) {
      const orthant=example===affine.example || example===t;
      let shownPair, promoted;
      points.checked=false;
      labels.checked=true;
      labels.click=()=>{labels.checked=!labels.checked;};
      const prepared={keys:example===t?{fan:'F'}:{},assets:new Map(),seen:new Set(),api:{
        create(kind,name,data) {
          const key=data.constructionMode==='dual'?'D':'C';
          prepared.assets.set(key,{kind,data});
          return key;
        },
        assetKey:key=>key, panelsFit:()=>!touch, panels:()=>c.panels,
        openPanel:(type,key)=>type==='cone-input'?c.panels[0]:key==='C'?left:picture,
        focusPanels:panels=>assert.deepEqual(Array.from(panels),[left,picture,c.panels[0]]),
        promoteSidePanel:p=>promoted=p, revealPanel:p=>shownPair=[p], showSplit:(a,b)=>shownPair=[a,b]
      }};
      if (example===t) affine.prepareWalkthrough(prepared);
      else { example.result(prepared); example.showResult(prepared); }
      assert.equal(prepared.assets.get('D').data.cone,'C');
      assert.equal(prepared.assets.get('C').data.generators.map(g=>g.coordinates).join('|'),orthant?'1,0|0,1':'1,0|1,2');
      assert.deepEqual(shownPair,touch?[picture]:[left,picture]);
      assert.equal(promoted,c.panels[0]);
      assert(labels.checked); assert.equal(points.checked,example===affine);
      if (!orthant) {
        assert.equal(example.prepareWalkthrough(prepared),undefined);
        assertWalkthroughStart(example, prepared);
      }
    }
    gen('singular-simplicial');
    selection=undefined; choose({dimension:1}); ray.enter(c);
    assert.equal(instruction(ray),prompt);
    assert(!ray.done(c));
    const pickRay=i=>choose({dimension:1,key:String(i),rayLabels:['v'+i]});
    for (const d of [0,2]) {
      choose({dimension:d,rayLabels:[]});assert(!ray.done(c));
      assert.equal(instruction(ray),'The dual of '+(d?'all of σ is σ∨.':'the origin is the whole plane.')+' Now '+verb.toLowerCase()+(touch?' a side.':' a ray.'));
    }
    for (const first of ['₁','₂']) {
      ray.enter(c);
      pickRay(first);assert(!ray.done(c));pickRay(first);assert(!ray.done(c));
      assert(instruction(ray).includes('half-plane ⟨u, v'+first+'⟩ ≥ 0, edge included.'));
      choose({dimension:0,rayLabels:[]});assert(!ray.done(c));assert.match(instruction(ray),touch?/the other side\./:/the other ray\./);
      pickRay(first==='₁'?'₂':'₁');assert(ray.done(c));
      assert.deepEqual(tex(ray.doneText),['\\sigma^\\vee = \\{ u \\in \\mathbb{R}^{2} \\mid','\\langle u, v\\rangle \\ge 0','v \\in \\sigma \\}']);
    }
    gen('positive-orthant');points.hidden=true; assert.equal(instruction(tick),'Open Display options.');
    points.hidden=false;assert.equal(instruction(tick),'Tick Lattice points.');
    assert(!tick.done(c));points.click();assert(tick.done(c));
    point('1,1'); firstPoint.enter(c);assert(!firstPoint.done(c));
    assert.equal(instruction(firstPoint),verb+' a lattice point of σ∨.');
    point('0,0');assert(!firstPoint.done(c));point('0,0');assert(!firstPoint.done(c));
    assert(instruction(firstPoint).startsWith('The point 0 represents the basis element 1.'));
    point('3,2');assert(firstPoint.done(c));assert(firstPoint.doneText(c).startsWith('The point 3e₁* + 2e₂* represents the basis element x₁³x₂².\n'));
    point('1,0');assert(firstPoint.done(c));assert(firstPoint.doneText(c).includes('The point e₁*'));
    assert.deepEqual(Array.from(changePreset.workArea(c)),[row]);
    presetBox.value='positive-orthant';assert.equal(instruction(changePreset),'Set preset to singular simplicial.');
    presetBox.value='singular-simplicial';assert.equal(instruction(changePreset),'Press apply.');
    assert(!changePreset.done(c));gen(presetBox.value);assert(changePreset.done(c));
    point('2,0');relation.enter(c);assert(!relation.done(c));
    assert.equal(instruction(relation),verb+' the dashed circle.');assert(relation.target(c).outline[0].circle);
    point('2,-1');assert(!relation.done(c));point('2,0');assert(relation.done(c));
    for (const step of [angle,cubic]) {
      gen('singular-simplicial');step.enter(c);assert(!step.done(c));
      assert(step.workArea(c).includes(fields[0])&&!step.workArea(c).includes(presetBox));
      assert(step.unmasked(c).includes(caption));
      assert.equal(instruction(step),'Set the 2 in v₂ to '+(step===angle?'1':'3')+', or try your own numbers.');
      fields[0].value='2';assert.equal(instruction(step),'Press apply manual.');
      applied++;gen('singular-simplicial');assert(!step.done(c));assert.match(instruction(step),/same ray/);
      setRays([[1,0],[-1,0]]);assert(!step.done(c));assert.match(instruction(step),/not on one line/);
      for(const [v,angleText,ringText] of [
        [[1,4],'A wider σ gives a narrower σ∨. ✨','Now z₁z₃ = z₂⁴: each cone has its own ring. ✨'],
        [[2,3],'A narrower σ gives a wider σ∨. ✨','Now 4 generators and 3 relations: each cone has its own ring. ✨'],
        [[0,1],'A wider σ gives a narrower σ∨. ✨','Now no relation is left: the chart is ℂ². ✨']
      ]) {
        setRays([[1,0],v]);assert(step.done(c));assert.equal(step.doneText(c),step===angle?angleText:ringText);
      }
      gen('singular-simplicial');assert(step.done(c));assert.match(step.doneText(c),/same ray/);
      setRays([[1,0],[1,0]]);assert(step.done(c));assert.match(step.doneText(c),/not on one line/);
    }
  }
  console.log('PASS dual cones, affine and gluing postscripts, both input modes, wrong picks, rays, rings, matrix edits and replay');
}

function weylProgress() {
  const window = { innerHeight: 740 }, root = new Element(), controls = new Map();
  const control = key => {
    const node = new Element();
    node.closest = () => null;
    root.append(node);
    controls.set(key, node);
    return node;
  };
  const button = control('new'), document = { querySelector: s => controls.get(s), querySelectorAll: () => [button] };
  let touch = false;
  class MouseEvent extends Event {
    constructor(type, {clientX, clientY}) { super(type); Object.assign(this, {clientX, clientY}); }
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'), {
    window, document, Event, MouseEvent, matchMedia: () => ({ matches: touch }), CSS: { escape: s => s }
  });
  const { findTutorial } = window.MathWorkspaceTutorialCatalog;
  const weyl = findTutorial('weyl-chambers'), kl = findTutorial('kl-polynomials');
  assert.equal(weyl.title, 'Weyl chambers');
  assert.equal(kl.title, 'Kazhdan–Lusztig polynomials');
  assert.equal(weyl.steps.length, 5);
  assert.equal(kl.steps.length, 5);
  const [make, open, pick, all, perm] = weyl.steps, [length, x, other, special, space] = kl.steps;
  assert.deepEqual(Array.from(weyl.walkthroughSteps), [pick, all, perm]);
  assert.deepEqual(Array.from(kl.walkthroughSteps), [other, special, space]);
  const surface = control('.workspace-native-surface'), menu = control('.workspace-young-display-options-controls');
  const summary = control('.workspace-young-display-options > summary'), collect = control('[data-scene-action="collect"]');
  const tick = control('[data-scene-asset="W"]:not([data-layer-control="visibleProjection"])');
  const labels = control('select'), edit = control('[aria-label="Edit Lie type"]'), canvas = control('slice-viewport');
  const depth = control('move-slice');
  const shadow = { querySelector: s => controls.get(s), getElementById: s => controls.get(s) };
  depth.value = '0';
  depth.closest = () => null;
  tick.closest = s => s === '.workspace-scene-choice-row' ? shadow : null;
  const choices = ['active', 'all'].map(v => control('[data-choice="weylLabelDensity"][value="' + v + '"]'));
  const [active, every] = choices;
  for (const choice of choices) choice.click = () => choices.forEach(c => { c.ariaPressed = String(c === choice); });
  const input = { definition: { id: 'weyl-input' }, assetKey: 'W', node: shadow, controls: control('modify') };
  const panel = { definition: { id: 'lie-input' }, assetKey: 'G', controls: control('lie'), rank: control('rank'), family: control('family') };
  const refs = { nodes: ['W'] }, geometry = { chamber: null, chambers: [] };
  const editor = { shadow, objectIO(action) { assert.equal(action, 'geometry'); return geometry; } };
  const view = { definition: { id: 'geometry-view' }, node: control('view'), computation: { refs }, propertyRenderer: { editor } };
  const lie = { family: 'A', rank: 2 }, asset = { kind: 'weyl', data: { lie: 'G' } };
  const api = { selected: () => [], focusPanels() {}, promoteSidePanel() {}, revealPanel() {} };
  const state = { api, assets: new Map([['G', { data: lie }]]), keys: {}, seen: new Set(), panels: [] };
  const text = step => step.target(state).text;
  const chamber = word => ({ objectId: 'W', chamberKey: String(word), word, length: word.length });
  const specialWord = [1,2,3,2,1];
  canvas.width = 200; canvas.height = 80;
  geometry.chambers.push({ ...chamber(specialWord), polygon: [[40,20],[80,20],[60,50]] },
    { ...chamber([1,2,1]), polygon: [[100,30],[160,30],[130,60]] });
  let position;
  canvas.addEventListener('click', e => {
    position = [e.clientX, e.clientY];
    geometry.chamber = chamber([1,2,1]);
  });
  assert.equal(make.waitingHint, 'Create Weyl chambers first.');
  assert(!make.done(state));
  assert.equal(text(make), 'Click New object, then choose Weyl chambers.');
  state.assets.set('W', asset);
  weyl.refresh(state);
  assert(make.done(state) && !open.done(state));
  assert.equal(make.doneText, 'W holds the Weyl chambers of type A2. Press Next.');
  assert.equal(text(open), 'Double-click W to open it.');
  state.panels.push(view, input);
  assert(open.done(state));
  assert.equal(open.doneText, 'Three mirrors cut the plane into six chambers. Press Next.');
  tick.checked = true;
  for (const step of [pick, all, perm, length, x, other, special, space]) {
    step.enter(state);
    assert.equal(step.backTo, [all, perm, length].includes(step) ? 'done' : 'start');
    assert(step.workArea(state).includes(surface) && step.unmasked(state).includes(surface));
    tick.checked = false;
    assert(!step.done(state));
    assert.equal(text(step), 'Tick W to bring it back.');
    refs.nodes = [];
    assert(!step.done(state));
    assert.equal(step.target(state).element, collect);
    assert.equal(text(step), 'Press Collect to bring W back.');
    refs.nodes = ['W'];
    tick.checked = true;
  }
  for (touch of [false, true]) {
    const click = touch ? 'Tap' : 'Click';
    geometry.chamber = chamber([1, 2]);
    weyl.showResult(state);
    assert.equal(labels.value, 'word');
    assert.equal(every.ariaPressed, 'true');
    assert.equal(weyl.prepareWalkthrough(state), undefined);
    assertWalkthroughStart(weyl, state);
    menu.hidden = true;
    assert.equal(pick.target(state).element, summary);
    assert.equal(text(pick), 'Open Display options.');
    menu.hidden = false;
    assert.equal(text(pick), 'Press On click.');
    active.click();
    assert(!pick.done(state), 'the result card click predates the step');
    labels.value = 'kl-v1';
    assert.equal(text(pick), 'Set Labels to word.');
    labels.value = 'word';
    assert.equal(text(pick), click + ' a chamber.');
    geometry.chamber = chamber([1, 2]);
    assert(pick.done(state), 'a second click on the same word counts');
    assert.equal(pick.doneText(state), 'This chamber is s₁s₂, an element of the Weyl group. Press Next.');
    geometry.chamber = chamber([]);
    assert.equal(pick.doneText(state), 'This chamber is e, the identity of the Weyl group. Press Next.');
    all.enter(state);
    labels.value = 'permutation';
    assert.equal(text(all), 'Set Labels to word.');
    labels.value = 'word';
    assert.equal(text(all), 'Press All.');
    every.click();
    assert(all.done(state));
    perm.enter(state);
    assert.equal(text(perm), 'Set Labels to permutation.');
    labels.value = 'permutation';
    assert(perm.done(state));
    active.click();
    assert(!perm.done(state));
    assert.equal(text(perm), 'Press All.');
    length.enter(state);
    assert.equal(text(length), 'Set Labels to length.');
    labels.value = 'length';
    assert.equal(text(length), 'Press All.');
    every.click();
    assert(length.done(state));
    x.enter(state);
    assert.equal(text(x), 'Set Labels to KL (Kazhdan–Lusztig).');
    labels.value = 'kl';
    assert(!x.done(state));
    assert.equal(text(x), click + ' a chamber.');
    geometry.chamber = chamber([1, 2]);
    assert(x.done(state));
    other.enter(state);
    geometry.chamber = chamber([1, 2]);
    assert(!other.done(state));
    assert.equal(text(other), click + ' another chamber.');
    geometry.chamber = chamber([]);
    assert(other.done(state));
    special.enter(state);
    assert.equal(special.target(state).element, edit);
    assert.equal(text(special), 'Press Edit in the Lie type row.');
    state.panels.push(panel);
    for (const area of [surface, input.controls, panel.controls]) assert(special.workArea(state).includes(area));
    assert.equal(text(special), 'Set Rank to 3.');
    lie.family = 'B';
    assert.equal(text(special), 'Choose type A.');
    Object.assign(lie, { family: 'A', rank: 3 });
    geometry.chamber = null;
    assert.equal(text(special), click + ' the highlighted chamber.');
    geometry.chamber = chamber([1, 2, 1]);
    assert(!special.done(state));
    const ring = special.target(state).outline[0];
    assert(ring.circle && ring.checkVisibility());
    assert.equal(String(ring.points()), '60,50,80,50,70,65', 'the chamber is outlined along its own border');
    assert.deepEqual({ ...ring.getBoundingClientRect() }, { left: 60, top: 50, right: 80, bottom: 65 });
    geometry.chamber = chamber(specialWord);
    assert(special.done(state));
    assert.equal(special.doneText(state), 'Two terms: v⁵ + v³. That never happens in A2. Press Next.');
    window.visualViewport = { offsetTop: 120, height: 600 };
    assert.equal(special.doneText(state), touch ? 'Swipe down to the picture.' : 'Scroll up to the picture.');
    delete window.visualViewport;
    labels.value = 'kl-v1';
    assert(!special.done(state));
    assert.equal(text(special), 'Set Labels to KL (Kazhdan–Lusztig).');
    labels.value = 'kl';
    space.enter(state);
    assert.equal(space.target(state).element, depth);
    assert.equal(text(space), 'Each chamber of A3 is a cone in space. Drag Move slice to see more chambers.');
    depth.value = '0.2';
    assert(!space.done(state), 'the new chambers are still too small to read');
    depth.value = '-0.6';
    assert(space.done(state));
    depth.value = '0';
    assert(space.done(state), 'the user may drag back');
    assert.equal(space.doneText(state), 'A3 has 24 chambers. Each slice shows only some of them. ✨');
    const hint = 'This lesson needs the original example.';
    assert.equal(kl.prepareWalkthrough(state), hint);
    state.panels.pop();
    lie.rank = 2;
    for (const node of [input.controls, canvas]) {
      node.hidden = true;
      assert.equal(kl.prepareWalkthrough(state), hint);
      node.hidden = false;
    }
    assert.equal(kl.prepareWalkthrough(state), undefined);
    kl.showResult(state);
    assertWalkthroughStart(kl, state);
    assert.equal(labels.value, 'kl');
    assert.deepEqual(position, [105, 60]);
    assert.deepEqual(geometry.chamber.word, [1, 2, 1]);
  }
  console.log('PASS Weyl chambers and KL labels, clicks, recovery, A3 target, cards and touch');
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

  const ids = { 'slice-viewport': canvas, 'screen-zoom': zoom, 'move-slice': depth };
  const selectors = {
    '.workspace-young-display-options > summary': summary, '.workspace-young-display-options-controls': menu,
    '[data-scene-asset="P"][data-layer-control="visibleProjection"]': projection, '[data-scene-asset="P"][data-layer-control="visibleSlice"]': slice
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
  assertWalkthroughStart(tutorial, state);
  projection.checked = slice.checked = true;
  zoom.value = '1';
  zoom.hidden = true;
  zoomStep.enter(state, false);
  assert.equal(zoomStep.done(state), false);
  assert.equal(zoomStep.target(state).element, summary);
  touch = true;
  assert.equal(zoomStep.target(state).text, 'Too small? Pinch to zoom in.');
  menu.hidden = zoom.hidden = false;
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
  slice.hidden = true;
  assert.equal(projectionStep.target(state).element, summary);
  assert.equal(projectionStep.target(state).text, 'Open Display options.');
  slice.hidden = false;
  assert.equal(projectionStep.done(state), false);
  slice.checked = false;
  assert(projectionStep.done(state));
  sliceStep.enter(state, false);
  assert.equal(sliceStep.target(state).text, 'Now tick Slice and untick Proj.');
  slice.checked = true;
  assert.equal(sliceStep.target(state).text, 'Now untick Proj.');
  projection.checked = false;
  assert(sliceStep.done(state));
  projection.checked = true;
  slice.checked = false;
  sliceStep.enter(state, false);
  projection.checked = false;
  assert.equal(sliceStep.target(state).text, 'Tick Slice.');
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
  assert(!moveStep.done(state));
  assert.equal(moveStep.target(state).element, projection);
  projection.checked = true;
  assert(moveStep.done(state), 'restoring the layer retains the completed move');
  leave();
  console.log('PASS cube draft, pointer copy, zoom and rotation baselines, layer orders and slice movement');
}

const classIds = ['sheaf-classes', 'ideal-sheaf-classes', 'class-extra-information', 'new-sheaves'];
async function arrowCrossing() {
  const { overviewArrowPresentation } = await import('./math_workspace/build/editors/overview_arrows.mjs');
  const native = fs.readFileSync(path.join(__dirname, 'math_workspace/sources/js/sheaf_complex_calculator.js'), 'utf8');
  const functions = ['cubicBezierPoint', 'cubicBezierTangent', 'pointOnBezierPathByArcRatio', 'closestBezierPathRatio', 'clamp'];
  const source = functions.map(name => {
    const start = native.indexOf('  function ' + name + '(');
    return native.slice(start, native.indexOf('\n  }', start) + 4);
  }).join('\n');
  const map = { id: 'g', domainKind: 'variety', domainId: 'C', curve: 'straight' };
  const label = { dataset: { objectId: 'f', workspaceAssetKey: 'map:f' }, offsetLeft: 50, offsetTop: 0, offsetWidth: 18, offsetHeight: 16 };
  const curve = y => ({ segments: [{ start:{x:0,y:0}, c1:{x:25,y}, c2:{x:75,y}, end:{x:100,y:0} }] });
  const test = vm.runInNewContext(source + '\n' + overviewArrowPresentation + '\n__workspaceArrowCrossing', {
    __workspaceSceneCanonical: { width: 100, height: 100 }, MAP_CURVE_SAMPLE_COUNT: 48,
    canvasObjectLabels: () => [], visibleCanvasMaps: () => [map], mapEndpointLabels: () => ({}),
    objectByKind: (kind,id) => ({ __workspaceAssetKey: kind + ':' + id }),
    refs: { canvasLabels: { querySelectorAll: () => [label] } },
    isStraightMapCurve: curve => curve === 'straight', clippedStraightPathFallback: () => curve(0), mapCurveGeometry: () => curve(40)
  });
  assert.deepEqual({...test()}, { domain: 'variety:C', map: 'map:f' });
  map.curve = 'bent';
  assert(!test(), 'the chord is not the arrow');
  label.offsetTop = 30;
  assert.equal(test().map, 'map:f');
  label.dataset.objectId = map.id;
  assert(!test(), 'ignore the arrow’s own label');
  console.log('PASS straight and curved Overview arrow crossings');
}

async function classProgress() {
  const elements = new Map(), doc = new Element();
  const control = (key, parent = doc) => {
    const node = Object.assign(new Element(), { closest: () => null, getAttribute: () => null, querySelector: id => elements.get(id) });
    elements.set(key, node);
    parent.append(node);
    return node;
  };
  let touch = false;
  const window = { MathWorkspaceSheafModel: require('./math_workspace_sheaf_model.js') };
  const document = { querySelector: id => elements.get(id), querySelectorAll: () => [] };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, document, Event, innerWidth: 1400, innerHeight: 900, CSS: { escape: s => s }, matchMedia: () => ({ matches: touch }) });
  const { tutorials, findTutorial } = window.MathWorkspaceTutorialCatalog;
  const start = tutorials.indexOf(findTutorial('hodge-ci')) + 1;
  const group = Array.from(tutorials.slice(start, start + 4));
  assert.deepEqual(group.map(t => t.id), classIds);
  assert.deepEqual(group.map(t => t.title), ['Characteristic classes of a sheaf', 'The ideal sheaf of a point',
    'The ideal sheaf of a curve', 'New sheaves from old ones']);
  assert.deepEqual(group.map(t => t.parent), [undefined, ...Array(3).fill(classIds[0])]);
  assert.deepEqual(group.map(t => t.steps.filter(step => !step.tip).length), [4, 4, 2, 2]);
  assert.deepEqual(group.map(t => t.steps.filter(step => step.tip).length), [0, 2, 0, 1]);
  const [main, point, extra, build] = group;
  for (const lesson of group.slice(1)) {
    assert.equal(lesson.walkthroughSteps.length, 1);
    for (const key of ['prepare', 'result', 'showResult', 'readResult', 'prepareWalkthrough']) assert.equal(typeof lesson[key], 'function');
  }
  const split = window.MathWorkspaceTutorialCatalog.splitTutorialMath;
  const visible = text => split(text).map(part => part.text).join('');
  const slots = new Map(), s = { keys: {}, seen: new Set(), assets: new Map(), panels: [], api: {
    selected: () => [], assetProperty: (type, key) => slots.get(type + key)
  } };
  function add(role, kind, plainName, type, data = {}) {
    const key = kind + ':' + role;
    const asset = { id: role, kind, name: plainName, plainName, type, data };
    s.assets.set(key, asset);
    s.keys[role] = key;
    control(`[data-asset-key="${key}"]`);
    return asset;
  }
  const X = add('variety', 'variety', 'X₄', 'complete-intersection', { dimension: '2', ambientDimension: '3', degrees: '4' });
  X.name = 'X_{4}';
  const e = add('tangent', 'sheaf', 'T_X₄', 'tangent', { base: s.keys.variety });
  e.name = '\\mathcal{T}_{X_{4}}';
  assert.equal(visible(main.resultTitle(s)), 'c(T_X₄) = 1 + 24[p]. ✨');
  assert.equal(split(main.resultTitle(s))[0].tex, 'c(\\mathcal{T}_{X_{4}})');
  e.name = e.plainName = 'T';
  X.name = X.plainName = 'S';
  assert.equal(visible(main.steps[1].doneText(s)), 'T is the tangent sheaf of S.');
  const [createPoint, createMap, tip, createIdeal, history, more] = point.steps;
  assert.equal(point.walkthroughSteps[0], history);
  const [curveClasses, number] = extra.steps;
  const [fields, classes, both] = build.steps;
  const select = control('select'), body = control('body');
  let picking = null, crossing, placed;
  const editor = { shadow: body, objectIO: (action, data) =>
    action === 'layout' ? placed = data[0] : action === 'arrow-crossing' ? crossing : picking };
  const picturePanel = { definition: { id: 'sheaf-view' }, id: 'diagram', node: body, body, references: body,
    propertyRenderer: {editor} };
  const label = role => control(`[data-workspace-asset-key="${s.keys[role]}"]`, body);
  label('variety');
  body.querySelectorAll = () => body.children;
  const assetKey = a => a.kind + ':' + a.id;
  function mockWorkspace(state) {
    const create = (kind, _, data) => ({ kind, id: state.assets.size, type: kind === 'map' ? 'ordinary' : 'abstract', data });
    Object.assign(state.api, { assetKey, create, panels: () => [picturePanel],
      createVariety: (type, data) => ({ ...create('variety', '', data), type }),
      update: (a, patch) => Object.assign(a, patch) });
    window.MathWorkspaceObjectPanels = { openOverview(type, key) {
      assert.equal(type, 'sheaf-view');
      assert.equal(key, state.keys.variety);
      return picturePanel;
    } };
    editor.captureAssetLayout = () => [{ key: state.keys.variety, point: { x: .5, y: .45 } },
      ...state.keys.point ? [{ key: state.keys.point, point: { x: .6, y: .5 } }] : []];
  }
  for (const [lesson, count] of [[point, 2], [extra, 5], [build, 4]]) {
    const start = { api: {}, assets: new Map(), keys: {}, seen: new Set() };
    mockWorkspace(start);
    lesson.prepare(start);
    assert.equal(start.assets.size, count);
    assert.equal(start.assets.get(start.keys.variety).data.degrees, '4');
    assert.equal(start.assets.get(start.keys.tangent).data.base, start.keys.variety);
    assert.deepEqual([...start.seen], [...start.assets.keys()]);
    assert(!start.keys.point && !start.keys.pointIdeal);
    if (lesson !== point) assert.equal(start.assets.get(start.keys.curveMap).data.domain, start.keys.curve);
  }
  mockWorkspace(s);
  s.keys = {};
  point.prepare(s);
  assert.deepEqual([...s.assets.values()], [X,e], 'keep the renamed surface and its tangent sheaf');
  assert.equal(createPoint.target(s).text, 'Set Add object to New variety.');
  const diagramTab = control('[data-canvas-tab="diagram"]');
  select.hidden = body.hidden = true;
  assert.equal(createPoint.target(s).element, diagramTab);
  picturePanel.closed = true;
  for (const step of [createPoint, fields]) assert.match(visible(step.target(s).text), /Double-click S/);
  picturePanel.closed = select.hidden = body.hidden = false;
  add('point', 'variety', 'p', 'point');
  assert.equal(visible(createMap.target(s).text), 'Set Add object to p.');
  const pointLabel = label('point');
  pointLabel.getBoundingClientRect = () => ({left:180,right:200,top:40,bottom:80});
  assert(tip.tip && tip.skip(s), 'a point on the right with clear labels needs no drag');
  const obstacle = label('tangent');
  obstacle.getBoundingClientRect = pointLabel.getBoundingClientRect;
  assert(!tip.skip(s), 'an overlapping label offers the drag tip');
  obstacle.remove();
  crossing = { domain: s.keys.point, map: 'map:other' };
  assert(!tip.skip(s) && !tip.done(s));
  assert.equal(visible(tip.target(s).text), 'Drag p until the labels are clear.');
  crossing = undefined;
  assert(tip.done(s));
  assert(!createMap.workArea(s).includes(diagramTab));
  assert.equal(createMap.target(s).text, 'Set Add object to New map.');
  picking = { kind: 'map' };
  assert.equal(createMap.target(s).element, pointLabel);
  assert.equal(visible(createMap.target(s).text), 'Click p as the domain.');
  picking.domain = s.keys.point;
  assert.equal(visible(createMap.target(s).text), 'Click S as the codomain.');
  picking = null;
  assert.equal(createMap.target(s).element, select);
  assert(createMap.workArea(s).includes(body));
  assert.equal(fields.target(s).element, select);
  add('pointMap', 'map', 'f', 'ordinary', { domain: s.keys.point, codomain: s.keys.variety });
  assert.equal(createIdeal.target(s).text, 'Set Add object to New sheaf.');
  picking = {kind:'sheaf'};
  assert.equal(visible(createIdeal.target(s).text), 'Click S.');
  picking = null;
  add('pointIdeal', 'sheaf', 'Iₚ', 'ideal-sheaf', { map: s.keys.pointMap, confirmed: true, base: s.keys.variety }).name = 'I_{p}';
  const idealLabel = label('pointIdeal');
  assert.equal(history.target(s).element, idealLabel);
  assert(history.workArea(s).includes(idealLabel));
  assert.equal(visible(history.target(s).text), 'Click Iₚ in the picture to select it.');
  assert.equal(split(point.resultTitle(s))[0].tex, '\\operatorname{ch}(I_{p})');
  assert.equal(visible(point.resultTitle(s)), 'ch(Iₚ) = 1 − [p].');
  build.prepare(s);
  assert.equal(placed.id, s.keys.curve);
  assert(placed.y > .5, 'the curve is below both the point and the surface');
  const curve = s.keys.curve, mapKey = s.keys.curveMap;
  placed = undefined;
  extra.prepare(s);
  point.prepare(s);
  assert(!placed && curve === s.keys.curve && mapKey === s.keys.curveMap, 'reuse the same curve and its placement');
  assert.equal(s.assets.size, 8);
  assert.equal(s.assets.get(s.keys.curveIdeal).data.map, mapKey);
  for (const [role, plainName] of [['curve','C'],['curveMap','f₂'],['curveIdeal','I_C']]) {
    Object.assign(s.assets.get(s.keys[role]), { plainName, name: role === 'curveMap' ? 'f_{2}' : plainName });
    control(`[data-asset-key="${s.keys[role]}"]`);
  }
  const f2 = label('curveMap'), ic = label('curveIdeal'), assetTile = role => elements.get(`[data-asset-key="${s.keys[role]}"]`);
  assert.equal(visible(extra.resultTitle(s)), 'With [C]² = 2[p]: c(I_C) = 1 − [C].');
  assert.equal(visible(curveClasses.doneText(s)), 'c(I_C) still contains [C]².');
  assert.equal(curveClasses.target(s).element, ic);
  assert.equal(visible(curveClasses.target(s).text), 'Click I_C in the picture to select it.');
  assert(curveClasses.target(s).highlights.includes(assetTile('curveIdeal')) && curveClasses.target(s).allow.includes(assetTile('curveIdeal')));
  touch = true;
  assert.equal(visible(curveClasses.target(s).text), 'Tap I_C in the picture to select it.');
  touch = false;
  s.panels.pop();
  build.refresh(s);
  const leave = fields.enter(s);
  s.assets.set('sheaf:new', { kind: 'sheaf', id: 'new', name:'\\mathcal{E}', plainName: 'E', type: 'abstract', data: { base: s.keys.variety } });
  build.refresh(s);
  assert.equal(s.keys.new, 'sheaf:new');
  control('[data-asset-key="sheaf:new"]');
  leave();
  const a = s.assets.get(s.keys.new), draft = structuredClone(a), form = control('form');
  const instance = { draft, form, validation: {}, dirty: true };
  const formBody = control('sheaf-input-body');
  formBody.append(form);
  s.panels.push({ definition: { id: 'sheaf-object-input' }, assetKey: s.keys.new, node: doc, body: formBody, assetInput: instance });
  control('[data-assets-subtype]', form);
  const map = control('[data-assets-reference="map"]', form);
  control('[data-assets-reference="parent"]', form);
  control('[data-assets-reference="first"]', form);
  control('[data-assets-reference="second"]', form);
  const short = text => { assert(text && !/[\n\r]/.test(text) && visible(text).length <= 60, text); return visible(text); };
  const instruction = step => short(step.target(s).text);
  const surface = main.steps[0], ci = control('quartic input'), dimension = control('[data-assets-field="dimension"]', ci);
  const count = control('[data-assets-ci-count]', ci), degree = control('degree', ci);
  ci.querySelectorAll = () => [degree];
  const edit = { draft: structuredClone(X), form: ci, validation: {} };
  const ciBody = control('variety-input-body');
  ciBody.append(ci);
  s.panels.push({ definition: { id: 'variety-input' }, assetKey: s.keys.variety, node: ci, body: ciBody, assetInput: edit });
  edit.draft.type = 'abstract';
  assert.equal(instruction(surface), 'Set Type to Complete intersection.');
  edit.draft.type = X.type;
  dimension.value = '3';
  assert.equal(instruction(surface), 'Set Dimension to 2.');
  dimension.value = '2';
  count.value = '0';
  assert.equal(instruction(surface), 'Set Equations to 1.');
  count.value = '1';
  degree.value = '2';
  assert.equal(instruction(surface), 'Set Degree 1 to 4.');
  degree.value = '4';
  assert(surface.done(s) && surface.workArea(s).includes(ciBody));
  dimension.value = '';
  assert(!surface.done(s) && surface.target(s).element === dimension);
  dimension.value = '2';
  const arrow = s.assets.get(s.keys.pointMap);
  arrow.data.domain = s.keys.variety;
  assert(!createMap.done(s));
  assert.match(instruction(createMap), /Right-click f and choose Modify/);
  arrow.data.domain = s.keys.point;
  assert(createMap.done(s));
  const ideal = s.assets.get(s.keys.pointIdeal);
  ideal.data.confirmed = false;
  assert(!createIdeal.done(s));
  ideal.data.confirmed = true;
  assert(createIdeal.done(s));
  assert(!fields.done(s));
  assert.match(instruction(fields), /Short exact sequence/);
  draft.type = 'map-operation';
  assert(!fields.done(s));
  const operation = control('[data-assets-field="operation"]', form);
  assert.equal(instruction(fields), 'Choose Pullback or Pushforward and the map f₂.');
  assert(fields.target(s).highlights.includes(operation));
  const picker = control('.workspace-reference-picker');
  map.getAttribute = () => 'true';
  const option = control(`.workspace-reference-option[data-asset-key="${s.keys.curveMap}"]`, picker);
  assert.equal(instruction(fields), 'Choose f₂.');
  s.panels.push(picturePanel);
  assert.equal(instruction(fields), 'Click f₂ in the picture.');
  touch = true;
  assert.equal(instruction(fields), 'Tap f₂ in the picture.');
  touch = false;
  for (const target of [f2,assetTile('curveMap')]) assert(fields.target(s).highlights.includes(target) && fields.target(s).allow.includes(target));
  f2.getBoundingClientRect = () => ({left:0,right:10,top:901,bottom:925});
  assert.equal(instruction(fields), 'Choose f₂.');
  assert.deepEqual(Array.from(fields.target(s).highlights), [assetTile('curveMap')]);
  s.panels.pop();
  assert.equal(fields.target(s).element, option);
  assert(fields.workArea(s).includes(picker) && fields.workArea(s).includes(formBody));
  elements.delete('.workspace-reference-picker');
  draft.data.map = s.keys.curveMap;
  assert.equal(instruction(fields), 'Choose a sheaf on S.');
  draft.data.parent = s.keys.tangent;
  assert(!fields.done(s), 'a valid-looking but unsaved draft is not enough');
  function accept() {
    instance.dirty = false;
    Object.assign(a, structuredClone(draft));
    a.data.base = window.MathWorkspaceSheafModel.base(a, [...s.assets.values()]);
    assert(fields.done(s));
  }
  Object.assign(draft,{name:'\\mathbf{L}f_{2}^{*}T',plainName:'Lf₂^*T'});
  accept();
  assert.equal(visible(fields.doneText(s)), 'Lf₂^*T is on C.');
  assert.equal(split(fields.doneText(s))[0].tex,draft.name);
  s.panels.push(picturePanel);
  assert.match(short(classes.doneText(s)), /pullback/);
  assert.equal(visible(build.resultTitle(s)), 'c(Lf₂^*T) = 1, ch(Lf₂^*T) = 2.');
  draft.data.operation = 'pushforward';
  assert(!fields.done(s) && !classes.done(s));
  assert.match(instruction(classes), /on C or press \+ New sheaf/);
  add('source', 'sheaf', 'E', 'abstract', { base: s.keys.curve });
  draft.data.parent = s.keys.source;
  accept();
  assert.match(short(classes.doneText(s)), /GRR/);
  draft.data.map = s.keys.pointMap;
  assert.match(instruction(fields), /on p /);
  draft.type = 'ses-term';
  assert.match(instruction(fields), /two sheaves on S/);
  Object.assign(draft.data, { first: s.keys.tangent, second: s.keys.tangent });
  Object.assign(draft,{name:'\\mathcal{E}_{2}',plainName:'E₂'});
  accept();
  assert.match(short(classes.doneText(s)), /exact sequence/);
  const addCard = (type, key) => {
    const card = control(type);
    control('.card-body', card);
    slots.set(type + key, { editor: { inspectorShadow: { getElementById: () => card } } });
    return card;
  };
  const display = main.steps.at(-1), panel = addCard('characteristic-classes', s.keys.tangent);
  const details = control('details', panel), terms = control('select[aria-label="Terms"]', details);
  const box = control('[data-class-family-toggle="mukai"]', details);
  const change = target => panel.dispatchEvent(Object.defineProperty(new Event('change'), 'target', {value:target}));
  box.checked = true;
  for (const first of [true,false]) {
    const leave = display.enter(s, false);
    details.open = false;
    assert.match(instruction(display), /Open Display options/);
    details.open = true;
    assert.equal(instruction(display), 'Change Terms.');
    box.dataset.classFamilyToggle = first ? 'mukai' : 'segre';
    change(first ? terms : box);
    assert(!display.done(s));
    assert.equal(instruction(display), first ? 'Tick another class.' : 'Change Terms.');
    change(first ? box : terms);
    change(terms);
    assert(display.done(s) && display.workArea(s).includes(panel));
    assert.equal(display.doneText(s), first ? 'v is the Mukai vector.' : 's is the Segre class.');
    leave();
  }
  const result = addCard('characteristic-classes', s.keys.curveIdeal);
  assert(!classes.done(s));
  assert.equal(instruction(classes), 'Click E₂ to select it.');
  addCard('characteristic-classes', s.keys.new);
  assert(classes.done(s));
  slots.delete('characteristic-classes' + s.keys.new);
  assert(!classes.done(s), 'a retargeted panel needs adding again');
  const input = control('#workspace-products input[data-top-product="[C_2]^2"]');
  const other = control('#workspace-products input[data-top-product="[C]^2"]');
  other.value = '2';
  input.getRootNode = () => doc;
  addCard('homology-variety', s.keys.variety);
  input.value = '3';
  assert(!number.done(s) && !number.target(s).element, 'never use a different square');
  const mapId = s.assets.get(mapKey).id;
  control(`[data-homology-assign-monomial$="_ideal_workspace_asset_map_${mapId}_image:1"]`).title = '[C_2]';
  Object.assign(s.assets.get(curve), { name: 'C_{2}', plainName: 'C₂' });
  assert.equal(number.target(s).element, input);
  assert.equal(instruction(number), 'Type 2 next to [C₂]².');
  assert(!number.done(s) && number.unmasked(s).includes(result));
  doc.activeElement = input;
  input.value = '2';
  assert(!number.done(s) && instruction(number).includes('Enter'));
  doc.activeElement = null;
  assert(number.done(s));
  assert.equal(visible(number.doneText(s)), 'c(I_C) = 1 − [C₂], ch(I_C) = 1 − [C₂] + [p].');
  assertWalkthroughStart(main, s);
  const addPanel = control('#workspace-add-card');
  for (const [lesson, role] of [[point, 'pointIdeal'], [extra, 'curveIdeal'], [build, 'new']]) {
    let selected, output;
    const state = { ...s, api: { ...s.api, closePicker() {},
      focusPanels(keep) { assert.deepEqual([...keep], [picturePanel]); },
      select(key) { selected = key; }, selected: () => [selected],
      openAssetProperty(type, key) {
        assert.equal(type, 'characteristic-classes');
        assert.equal(key, s.keys[role]);
        output = addCard(type, key);
      }
    } };
    lesson.showResult(state);
    assert.equal(selected, s.keys[role]);
    assert.equal(lesson.readResult(state).output, output);
    assert.equal(lesson.prepareWalkthrough(state), undefined);
    assertWalkthroughStart(lesson, state);
    const cue = lesson.walkthroughSteps[0].target(state);
    assert.equal(cue.element, addPanel);
    assert.equal(cue.text, 'Click Add panel, then tick Step by Step.');
  }
  slots.delete('characteristic-classes' + s.keys.pointIdeal);
  const steps = addCard('characteristic-steps', s.keys.pointIdeal), rows = [{}];
  steps.querySelectorAll = () => rows;
  const family = control('#workspace-step-family', steps), next = control('#workspace-step-next', steps);
  history.enter(s);
  family.value = 'chern';
  assert.equal(instruction(history), 'Set Class to ch.');
  family.value = 'character';
  assert.equal(instruction(history), 'Press Next step until it stops.');
  next.disabled = true;
  assert(!history.done(s));
  rows.push({});
  assert(history.done(s));
  assert.equal(visible(history.doneText(s)), 'ch(Iₚ) = ch(𝒪_{S}) − ch(Rf_*𝒪_p).');
  assert.deepEqual(Array.from(split(history.doneText(s)).filter(p => p.tex), p => p.tex),
    ['\\operatorname{ch}(I_{p})', '\\operatorname{ch}(\\mathcal{O}_{S})', '\\operatorname{ch}(R{f}_*\\mathcal{O}_{p})']);
  assert.equal(point.readResult(s).output, steps, 'guided finish with no class card');
  next.disabled = false;
  family.value = 'chern';
  rows.pop();
  assert(history.done(s), 'Back and a different class are still available');
  const [curveHistory] = extra.walkthroughSteps;
  slots.set('characteristic-steps' + s.keys.curveIdeal, slots.get('characteristic-steps' + s.keys.pointIdeal));
  const chooseClass = 'Choose c or ch, then press Next step until it stops.';
  curveHistory.enter(s);
  rows.push({});
  next.disabled = true;
  for (family.value of ['todd', 'segre', 'sqrtTodd', 'mukai', 'kappa']) {
    assert(!curveHistory.done(s));
    assert.equal(instruction(curveHistory), 'Choose c or ch.');
    assert.equal(curveHistory.waitingHint(s), 'Choose c or ch.');
  }
  let last;
  for (family.value of ['character', 'chern', 'character']) {
    next.disabled = false;
    assert.equal(curveHistory.done(s), !!last);
    if (last) assert.equal(short(curveHistory.doneText(s)), last);
    else assert.equal(instruction(curveHistory), chooseClass);
    next.disabled = true;
    assert(curveHistory.done(s));
    last = family.value === 'chern' ? '½[C₂]² = [p] and ½f₂_*c₁(C₂) = −[p] cancel.' : '−½f₂_*c₁(C₂) = [p], because C₂ has genus 2.';
    assert.equal(short(curveHistory.doneText(s)), last);
  }
  family.value = 'todd';
  assert.equal(curveHistory.doneText(s), 'Choose c or ch.');
  family.value = 'character';
  next.disabled = false;
  assert(curveHistory.done(s));
  assert.equal(short(curveHistory.doneText(s)), last);
  curveHistory.enter(s);
  next.click = () => { next.disabled = true; };
  curveHistory.perform(s);
  assert.equal(family.value, 'chern', 'Skip shows c');
  assert(curveHistory.done(s));
  history.enter(s);
  family.value = 'character';
  assert(history.done(s));
  for (const lesson of group) for (const step of lesson.steps) {
    for (const text of [step.doneText, step.waitingHint]) short(typeof text === 'function' ? text(s) : text);
    if (!step.tip) assert.equal(typeof step.perform, 'function');
  }

  const side = control('.workspace-inspector'), panes = control('#workspace-canvas-panes');
  const slot = '#workspace-cards [data-asset-card-slot="characteristic-steps"]';
  const host = control(slot, side);
  host.shadowRoot = steps;
  const move = control('#class-step-card [data-workspace-card-action="move-area"]', steps);
  const session = slots.get('characteristic-steps' + s.keys.pointIdeal);
  session.inspectorHost = host;
  assert(!more.when(s) && !both.when(s), 'stacked Panels have no layout tips');
  side.getBoundingClientRect = () => ({ left: panes.getBoundingClientRect().right + 10, right: 350, top: 10, bottom: 500 });
  assert(more.when(s) && both.when(s));
  assert.equal(instruction(more), 'Press ↗ to give long formulas more room.');
  assert.equal(more.target(s).element, move);
  assert(history.workArea(s).includes(steps) && !number.workArea(s).includes(steps), 'the whole bright card is usable');
  const tab = control('[data-canvas-tab="dock:steps"]');
  host.dataset.dockedPanel = 'dock:steps';
  elements.delete(slot);
  assert(more.done(s) && more.skip(s), 'an earlier move skips the first tip');
  assert.equal(more.doneText, 'More room for long formulas.');
  steps.hidden = elements.get('.card-body').hidden = true;
  assert(!history.done(s) && history.target(s).element === tab && history.unmasked(s).includes(tab));
  steps.hidden = elements.get('.card-body').hidden = false;
  assert(history.done(s) && history.workArea(s).includes(steps));
  addCard('characteristic-classes', s.keys.new);
  picturePanel.location = 'main';
  assert(both.done(s) && both.skip(s), 'no tip when both panels are visible');
  body.hidden = true;
  assert.equal(instruction(both), 'Drag the Overview tab to Panels to see both.');
  assert.equal(both.target(s).element, diagramTab);
  assert.equal(both.target(s).dropPane, side);
  assert(!both.skip(s) && !both.done(s) && both.workArea(s).includes(formBody));
  draft.data.second = '';
  assert.match(instruction(both), /two sheaves/);
  draft.data.second = s.keys.tangent;
  picturePanel.location = 'side';
  body.hidden = false;
  assert(both.done(s) && both.skip(s));

  const view = fixture(), tile = new Element();
  tile.dataset.assetKey = 'variety:curve';
  view.opener.append(tile);
  await view.start();
  assert(!view.input('dragstart', tile));
  view.step.target = () => ({ element: view.choice, dragFrom: view.opener, text: 'Choose a variety.' });
  view.frame();
  assert(view.input('pointerdown', tile, { button: 0 }) && view.input('dragstart', tile));
  assert(view.input('drop', view.choice) && !view.input('drop', view.outside));
  assert(!view.input('keydown', tile, { key: 'Delete' }));
  view.input('pointerup', tile);
  view.input('click', tile);
  view.add(side);
  view.step.target = () => ({ element: view.opener, dropPane: side, text: 'Drag the Overview tab to Panels to see both.' });
  view.frame();
  assert.deepEqual(view.errors, []);
  assert(!view.input('workspace-tab-drop', view.opener, { detail: null }), 'reordering is not a side drop');
  control('.workspace-card-drop-placeholder:not([hidden])', side);
  assert(!view.input('workspace-tab-drop', view.outside, { detail: null }));
  assert(!view.input('workspace-tab-drop', view.opener, { detail: panes }));
  assert(view.input('workspace-tab-drop', view.opener, { detail: null }), 'only the indicated tab can move to Panels');
  // Exercise the real finish buttons with one action per lesson and a fresh engine.
  const flow = fixture(), catalog = flow.window.MathWorkspaceTutorialCatalog, calls = [];
  const lessons = classIds.map(id => catalog.findTutorial(id));
  catalog.tutorials.push(...lessons);
  for (const lesson of lessons) {
    Object.assign(lesson, { steps: [flow.step], refresh() {}, readResult: () => ({output: flow.opener}), resultTitle: lesson.title });
    if (lesson.parent) lesson.prepare = state => { calls.push([lesson.id, state]); };
  }
  await flow.window.MathWorkspaceTutorials.start(classIds[0], 'guide');
  for (const i of [3, 2, 1]) {
    flow.skip();
    const buttons = flow.note().children[1].children.slice(1);
    assert.equal(buttons.length, i);
    flow.click(buttons.find(b => b.textContent === lessons[i].title));
    assert.equal(flow.guide().attributes.get('aria-label'), lessons[i].title);
  }
  flow.skip();
  assert(!flow.note() && !flow.guide());
  assert.deepEqual(calls.map(([id]) => id), classIds.slice(1).reverse());
  assert(calls.every(([,state]) => state === calls[0][1]) && flow.begins() === 1);
  await flow.window.MathWorkspaceTutorials.start(classIds[2], 'guide');
  assert.equal(calls.at(-1)[0], classIds[2]);
  assert.notEqual(calls.at(-1)[1], calls[0][1]);
  assert.deepEqual(flow.errors, []);
  console.log('PASS characteristic class catalogue, drafts, picker and drops, panel targets, coefficient, history, branches and layout tips');
}

async function matrixProgress() {
  const controls = new Map(), body = new Element();
  const control = id => {
    const node = Object.assign(new Element(), { id, closest: () => null, value: '' });
    controls.set(id, node);
    body.append(node);
    return node;
  };
  const document = { querySelector: id => controls.get(id), createElement: tagName => Object.assign(new Element(), { tagName }) };
  const window = { MathWorkspaceIO: require('./math_workspace_io.js'), MathWorkspaceObjects: require('./math_workspace_objects.js'),
    MathWorkspaceRings: require('./math_workspace_rings.js') };
  const math = Object.create(Math);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'math_workspace_tutorial_catalog.js'), 'utf8'),
    { window, document, Event, Math: math, queueMicrotask, CSS: { escape: s => s }, matchMedia: () => ({ matches: false }) });
  const { tutorials, writeTutorialText } = window.MathWorkspaceTutorialCatalog;
  const [main, operations, lattice, send] = tutorials.slice(1, 5);
  assert.deepEqual([main.id, operations.id, lattice.id, send.id], ['matrix', 'matrix-operations', 'matrix-lattice', 'matrix-export']);
  assert.deepEqual([main, operations, lattice, send].map(t => t.steps.length), [9, 1, 6, 2]);
  assert.deepEqual(Array.from(main.walkthroughSteps), Array.from(main.steps.slice(2)));
  assert.deepEqual(Array.from(lattice.resources), ['matrix', 'slice']);
  for (const t of [operations, lattice, send]) {
    assert.equal(t.parent, 'matrix');
    assert(t.result && t.walkthroughSteps.length === 1);
    assert.equal(typeof t.prepareWalkthrough, 'function');
  }
  const a = { kind: 'matrix', name: 'A', data: { field: 'R' } }, r = { kind: 'field', data: { dataType: 'complex' } };
  let result;
  const editor = { inspectorShadow: { getElementById: id => controls.get(id), querySelector: document.querySelector },
    objectIO(action, arg) {
      if (action === 'number') return { text: arg.value };
      assert.equal(action, 'blocks');
      return result;
    } };
  const grid = control('matrix-grid'), pos = control('entry'), zero = control('[data-preset="zero"]');
  const dice = control('[data-preset="random"]'), compute = control('compute-operation');
  grid.querySelector = selector => { pos.selector = selector; return pos; };
  const panel = id => ({ node: control(id), body: control(id+'-body'), selectors: [], definition: { id }, assetKey: 'A', propertyRenderer: { editor }, activeRenderer: { editor } });
  const view = panel('matrix-view'), input = panel('matrix-input'), op = panel('matrix-computation');
  view.computation = { refs: { matrix: 'A' }, status: 'current' };
  const presets = control('.matrix-preset-buttons'), cyclic = control('[data-preset="cyclic"]');
  presets.append(zero, dice, cyclic);
  control('.canvas-size-inline');
  const select = control('operation-select'), computationBody = control('operation-body');
  select.closest = selector => selector === '.card-body' ? computationBody : null;
  const s = { keys: {}, assets: new Map([['A',a], ['R',r]]), panels: [view,input,op], api: {
    update(asset, patch) { Object.assign(asset,patch); }, openPanel() {}, panelsFit: () => true, selected: () => ['A']
  } };
  const set = text => { a.data.entries = text.split('; ').map(row => row.split(' ')); };
  main.refresh(s);
  assert.equal(s.keys.A, 'A');
  const [create, open, paste, sym, skew, seed, cyc, ring, random] = main.steps;
  assert(create.done(s) && open.done(s));
  const tile = control('[data-asset-key="A"]'), tab = control('[data-canvas-tab="view"]');
  input.closed = true;
  assert.equal(sym.target(s).element, tile);
  assert(sym.target(s).context([tile]));
  input.closed = false;
  view.id = 'view';
  grid.hidden = view.node.hidden = true;
  assert.equal(paste.target(s).element, tab);
  assert.equal(sym.target(s).element, tab);
  grid.hidden = view.node.hidden = false;
  const line = new Element();
  function code(step) {
    const { text, emphasis } = step.target(s);
    writeTutorialText(line, text, emphasis);
    return line.children.find(n => n.tagName === 'code').textContent;
  }
  const magic = code(paste);
  assert.equal(magic, '16 3 2 13; 5 10 11 8; 9 6 7 12; 4 15 14 1');
  set(magic);
  assert(paste.done(s) && !sym.done(s));
  set('1 0; 0 1'); assert(!sym.done(s));
  set('0 0; 0 0'); assert(!skew.done(s));
  set('1 2+i; 2+i 0'); assert(sym.done(s) && !skew.done(s));
  set('0 2-i; -2+i 0'); assert(skew.done(s) && !sym.done(s));
  assert.equal(seed.target(s).element, zero);
  set('0 0 0 0; 0 0 0 0; 0 0 0 0; 0 0 0 0');
  assert.equal(seed.target(s).element, pos);
  assert.equal(pos.selector, '[data-row="0"][data-col="1"]');
  a.data.entries[0][1] = '1';
  assert(seed.done(s) && !cyc.done(s));
  a.data.entries[2][3] = '1';
  assert(!seed.done(s) && seed.target(s).element === zero);
  cyc.perform(s);
  assert(cyc.done(s) && !operations.prepareWalkthrough(s));
  assertWalkthroughStart(main, s);
  assert.match(main.blurb, /over any ring/);
  const example = { keys: {}, api: { assetKey: a => a.name, create(kind, name, data) {
    assert.equal(kind, 'matrix');
    assert.equal(data.dataType, 'finite-field');
    assert.equal(data.finiteFieldPrime, 7);
    assert.equal(data.entries.length, 4);
    assert(data.entries.every(row => row.length === 4 && row.every(x => /^[0-6]$/.test(x))));
    return a;
  } } };
  operations.example.result(example);
  assert.equal(example.keys.A, 'A');
  assert.match(operations.prepareWalkthrough({ keys: {}, assets: new Map() }), /Reset/);
  set('0 1 2; 3 4 5');
  assert.match(operations.prepareWalkthrough(s), /Reset/);
  set('1 2; 3 4');
  assert(!operations.prepareWalkthrough(s));
  const edit = control('edit'), type = control('type'), prime = control('prime');
  input.selectors = [{ spec: { id: 'field' }, editButton: edit }];
  const field = { ...panel('field-input'), assetKey: 'R', controls: control('ring-fields'), message: control('feedback'),
    coefficientType: type, fieldRows: { finiteFieldPrime: prime } };
  const assets = control('assets'), surface = control('.workspace-native-surface'), canvas = control('slice-viewport');
  const latticeTab = control('[data-canvas-tab="scene"]');
  control('[data-assets-content]').closest = () => assets;
  // The mask joins Type and its fields into one rectangle. All other areas must match exactly.
  function checkArea(step, ...extra) {
    const ids = nodes => Array.from(nodes, node => node.id).sort();
    const expected = [view.body, ...extra];
    assert.deepEqual(ids(step.workArea(s)), ids(expected), 'clickable blocks');
    const unmask = node => node.parentElement === field.controls ? [type,prime] : [node];
    assert.deepEqual(ids(step.unmasked(s).flatMap(unmask)), ids(expected), 'lit blocks');
    const protectedNodes = step.protect(s).filter(Boolean).flatMap(unmask);
    for (const node of expected) if (![assets,tab,latticeTab].includes(node))
      assert(protectedNodes.includes(node === surface ? canvas : node), 'protect covers ' + node.id);
  }
  for (const step of [create,open,paste]) checkArea(step);
  for (const step of [sym,skew,seed,cyc]) checkArea(step,presets);
  ring.enter(s);
  assert(!ring.done(s));
  assert.equal(ring.target(s).element, edit);
  checkArea(ring,edit);
  checkArea(random,presets,edit);
  s.panels.push(field);
  assert.equal(ring.target(s).element, type);
  checkArea(ring,type,prime);
  checkArea(paste);
  for (const dataType of ['finite-extension','function-field']) {
    r.data = { dataType, finiteFieldPrime: 7, finiteFieldDegree: 2, rationalFunctionVariables: ['t'] };
    assert(!ring.done(s));
    assert.equal(ring.target(s).element, type);
    assert.equal(ring.target(s).text, 'SageMath handles this ring. Here, choose another Type.');
    checkArea(ring,type,prime);
  }
  r.data = { dataType: 'finite-field', finiteFieldPrime: 7 };
  assert(ring.done(s));
  assert.equal(ring.doneText(s), 'A is now over 𝔽₇.');
  field.message.dataset.state = 'error';
  assert(!ring.done(s));
  field.message.dataset.state = '';
  ring.enter(s, true);
  assert(ring.done(s), 'Back keeps the original ring baseline');
  random.enter(s);
  assert(!random.done(s));
  assert.equal(random.target(s).element, dice, 'Edit R keeps A · Modify open');
  checkArea(random,presets,type,prime);
  input.closed = true;
  assert.equal(random.target(s).element, tile);
  field.closed = true;
  input.closed = false;
  assert.equal(random.target(s).element, dice);
  set('1 0; 0 1');
  assert(random.done(s));
  assert.match(random.doneText(s), /Random entries of 𝔽₇/);
  checkArea(random,presets,edit);
  const [computeAny] = operations.steps;
  view.computation.status = 'invalid';
  for (const step of [ring,random,computeAny]) {
    assert(!step.done(s));
    assert.equal(step.target(s).element, dice);
    assert.match(step.target(s).text,/no sense/);
  }
  checkArea(ring,presets,edit);
  checkArea(computeAny,computationBody,presets);
  view.computation.status = 'current';
  checkArea(computeAny,computationBody);
  const publish = (operation, entries = a.data.entries) => {
    select.value = operation;
    result = { operation, blocks: [{ title: 'P' }, { title: operation === 'jordan' ? 'J' : 'A', entries }] };
    op.computation = { status: 'current', refs: { matrix: 'A' } };
  };
  for (const [operation, explanation] of Object.entries({
    transpose: /column 1/, inverse: /identity/, power: /Change n/, exp: /exp\(−A\)/, rcf: /no eigenvalues/,
    qr: /upper triangular/, svd: /singular values/, polar: /positive semidefinite/
  })) {
    publish(operation);
    assert(computeAny.done(s));
    assert.match(computeAny.doneText(s), explanation);
    assert.equal(computeAny.branch(s).length, 0);
  }
  const fail = (operation, error) => {
    select.value = operation;
    op.computation.status = 'stale';
    result = { operation, error };
    assert(!computeAny.done(s));
    return computeAny.target(s);
  };
  assert.equal(fail('inverse', 'The matrix is singular.').element, dice);
  assert.match(computeAny.target(s).text,/no inverse/);
  checkArea(computeAny,computationBody,presets);
  assert.equal(fail('jordan', 'This operation is numerical/analytic and is not available over 𝔽₇. Try ...').element, edit);
  checkArea(computeAny,computationBody,edit);
  field.closed = false;
  assert.equal(computeAny.target(s).element, type);
  assert.match(computeAny.target(s).text,/needs ℂ/);
  checkArea(computeAny,computationBody,type,prime);
  assert.match(fail('jordan', 'Other problem').text, /Read the message/);
  result = null;
  assert(!computeAny.done(s));
  assert.equal(computeAny.target(s).element, compute);
  assert.match(computeAny.target(s).text,/Choose any operation/);
  r.data.dataType = 'complex';
  publish('jordan');
  checkArea(computeAny,computationBody,type,prime);
  assert.match(computeAny.doneText(s), /J is diagonal/);
  const [build, decompose] = computeAny.branch(s);
  assert.equal(build.target(s).element, zero);
  checkArea(build,presets);
  checkArea(decompose,computationBody,type,prime,presets);
  set('0 0 0; 0 0 0; 0 0 0');
  assert.equal(build.target(s).element, pos);
  checkArea(build,presets);
  checkArea(decompose,computationBody,type,prime);
  a.data.entries[0][1] = '1';
  assert.equal(build.target(s).element, cyclic);
  assert(!build.done(s));
  build.perform(s);
  assert(build.done(s));
  assert.equal(build.doneSpotlight(s), cyclic, 'the Cyc ring stays still at completion');
  assert.equal(a.data.entries.length, 3);
  assert.equal(a.data.entries[1][2], '1');
  publish('jordan');
  assert.match(computeAny.doneText(s), /not diagonal/);
  assert(decompose.done(s));
  checkArea(decompose,computationBody,type,prime);
  assert.match(decompose.doneText(s), /only eigenvalue is 0/);
  a.data.entries[2][0] = '1';
  op.computation.status = 'stale';
  assert(!build.done(s) && !decompose.done(s));
  publish('jordan');
  assert(decompose.done(s));
  assert.match(decompose.doneText(s), /3rd roots/);
  a.data.entries[2][0] = '2';
  assert(!decompose.done(s));
  checkArea(decompose,computationBody,type,prime,presets);
  field.closed = true;
  publish('bruhat');
  assert.match(computeAny.doneText(s), /at most one 1/);
  const [corner, again] = computeAny.branch(s);
  assert.equal(operations.walkthroughSteps[0], again);
  checkArea(corner,computationBody);
  assert(!corner.done(s) && corner.target(s).element === pos);
  assert.equal(pos.selector, '[data-row="2"][data-col="0"]');
  set('1 0; 0 1');
  op.computation.status = 'stale';
  assert(!corner.done(s));
  publish('bruhat');
  assert(corner.done(s));
  again.enter(s);
  assert(!again.done(s) && again.target(s).element === dice);
  checkArea(again,computationBody,presets);
  set('0 1; 0 0');
  op.computation.status = 'stale';
  assert(!again.done(s) && again.target(s).element === compute);
  publish('transpose');
  assert(!again.done(s) && again.target(s).element === select);
  publish('bruhat');
  assert(again.done(s), 'no anti-diagonal requirement');
  checkArea(again,computationBody,presets);
  assert.match(again.doneText(s), /infinite field/);
  r.data.dataType = 'finite-field';
  assert(!operations.prepareWalkthrough(s), 'keep a square matrix over its current ring');
  assert.match(again.doneText(s), /𝔽₇ about 73%/);
  cyc.perform(s);
  assert.match(again.doneText(s), /𝔽₇ about 54%/);
  r.data.finiteFieldPrime = 11;
  assert.match(again.doneText(s), /𝔽₁₁ about 68%/);
  const [complex, small, make, pair, arrows, det] = lattice.steps;
  assert.equal(lattice.walkthroughSteps[0], arrows);
  checkArea(complex,edit);
  field.closed = false;
  checkArea(complex,type,prime);
  for (const dataType of ['finite-field','finite-extension','rational-function','function-field','number-field']) {
    r.data.dataType = dataType;
    assert(complex.when(s) && !complex.done(s));
  }
  for (const dataType of ['real','integer','rational','complex']) {
    r.data.dataType = dataType;
    assert(!complex.when(s) && complex.done(s));
  }
  view.computation.status = 'invalid';
  assert(!complex.done(s) && complex.target(s).element === dice, 'recover before asking for a paste into a hidden grid');
  assert.equal(small.target(s).element, dice);
  checkArea(complex,type,prime,presets);
  checkArea(small,presets);
  view.computation.status = 'current';
  assert.equal(code(small), '2 1; 1 4');
  small.perform(s);
  assert(small.done(s) && !det.done(s));
  assert.match(pair.doneText(s), /det A = 7: L contains 1 in 7/);
  s.assets.set('L', { kind: 'lattice', data: { basisMode: 'matrix-object', matrix: 'A' } });
  lattice.refresh(s);
  assert(make.done(s));
  const basis = control('basis'), basisRow = control('basis-row'), scene = panel('geometry-view');
  scene.id = 'scene';
  scene.computation = { refs: { nodes: ['L'] } };
  editor.shadow = editor.inspectorShadow;
  s.panels.push(scene, { ...panel('lattice-input'), assetKey: 'L', selectors: [{ spec: { id: 'matrix' }, select: basis, row: basisRow }] });
  checkArea(small);
  checkArea(make,basisRow);
  basisRow.hidden = true;
  checkArea(make,assets);
  basisRow.hidden = false;
  for (const step of [pair,arrows,det]) checkArea(step,surface);
  s.api.panelsFit = () => false;
  for (const step of [pair,arrows,det]) checkArea(step,surface,tab,latticeTab);
  set('2 1; 1 2'); assert.match(det.target(s).text, /det A = 3/);
  set('1 2; 2 1'); assert.match(pair.doneText(s), /det A = −3: L contains 1 in 3/);
  set('2 1; 1 1'); assert(det.done(s) && det.doneText(s).includes('det A = 1'));
  set('0 1; 1 4'); assert(det.done(s) && det.doneText(s).includes('det A = −1'));
  assert.match(pair.doneText(s), /−1: L is all/);
  set('2 2; 1 1'); assert.match(pair.doneText(s), /parallel/);
  assert.match(det.target(s).text, /parallel.*Try to reach/);
  set('0 0; 0 0'); assert.match(pair.doneText(s), /only the origin/);
  assert.match(det.target(s).text, /only the origin.*Try to reach/);
  set('0.5 0; 0 2'); assert(!det.done(s));
  assert.match(pair.doneText(s), /integers/);
  const [content, format] = send.steps;
  const exporter = control('#workspace-io-exporter'), fmt = control('#workspace-io-format'), link = control('#workspace-io-sagecell');
  const copy = control('#workspace-io-copy'), download = control('#workspace-io-download');
  const card = control('#workspace-io-card'), head = control('#workspace-io-head');
  const exportPanel = control('#workspace-io-export-panel');
  const importTab = control('[data-workspace-io-tab="import"]'), exportTab = control('[data-workspace-io-tab="export"]');
  importTab.click = () => { assert(content.workArea(s).includes(importTab)); exportPanel.hidden = true; };
  exportTab.click = () => { exportPanel.hidden = false; };
  exportPanel.hidden = true;
  const leaveContent = content.enter(s);
  assert.equal(content.target(s).element, exportTab);
  content.perform(s); assert(content.done(s));
  leaveContent();
  checkArea(content,exportPanel);
  checkArea(format,exportPanel);
  for (const action of [copy,download]) {
    const leave = format.enter(s);
    assert(!format.done(s));
    assert.equal(format.target(s).text, 'Choose any format.');
    action.dispatchEvent(new Event('click'));
    assert(format.done(s));
    assert.match(format.doneText(s),/Import brings it back/);
    assert.equal(format.branch(s).length,0);
    leave();
  }
  a.name = 'A_{2}';
  for (const value of ['json','latex','mathematica','matlab','rows','sage','macaulay2','python']) {
    const leaveFormat = format.enter(s);
    assert.equal(fmt.value, '', 'Back restores Default format');
    fmt.value = value;
    assert(format.done(s));
    assert.match(format.doneText(s), ({ json:/Import/, latex:/LaTeX/, rows:/each row/ })[value] || /defines A2/);
    const branch = format.branch(s);
    leaveFormat();
    if (value === 'json') { assert.equal(branch.length, 0); continue; }
    for (const step of branch) checkArea(step,exportPanel);
    const [visit,tip] = branch;
    if (['latex','mathematica','matlab','rows'].includes(value)) {
      assert.equal(branch.length,1);
      const leave = visit.enter(s);
      assert.equal(visit.target(s).element,copy);
      download.dispatchEvent(new Event('click'));
      assert(!visit.done(s));
      copy.dispatchEvent(new Event('click'));
      assert(visit.done(s));
      assert.match(visit.doneText(s), { latex:/LaTeX document/, mathematica:/Mathematica/, matlab:/MATLAB/, rows:/paste it anywhere/ }[value]);
      fmt.value = 'sage';
      assert(!visit.done(s) && visit.target(s).element === fmt);
      leave();
      continue;
    }
    assert.equal(branch.length,2);
    assert.equal(code(tip), value === 'python' ? 'print(A2*A2)' : 'A2*A2');
    assert(tip.tip && !tip.done(s));
    for (const type of ['click', 'auxclick']) {
      const leave = visit.enter(s);
      link.dispatchEvent(Object.assign(new Event('auxclick'), { button: 2 }));
      assert(!visit.done(s));
      link.dispatchEvent(Object.assign(new Event(type), { button: type === 'click' ? 0 : 1 }));
      assert(visit.done(s));
      leave();
    }
  }
  r.data.dataType = 'finite-field';
  assert.equal(code(format.branch(s)[1]), 'print((A2*A2).applyfunc(lambda x: x % p))');
  content.enter(s); assert.equal(exporter.value, '');
  await Promise.resolve();
  assert(exportPanel.hidden && !content.workArea(s).includes(importTab));
  card.classList.contains = name => name === 'collapsed';
  assert.equal(content.target(s).element, head);
  const opened = [], panels = { 'matrix-input':input, 'matrix-view':view, 'matrix-computation':op, 'geometry-view':scene };
  const prepared = { keys: {}, seen: new Set(), assets: new Map(), panels: [], api: {
    assetKey: a => a.name, closePicker() {},
    create(kind, name, data) {
      const asset = { kind, name: name || 'A', data };
      prepared.assets.set(asset.name, asset);
      return asset;
    },
    openPanel(type) { opened.push(type); return panels[type]; },
    panelsFit: () => true, showSplit(left, right) { assert.equal(left,view); assert.equal(right,scene); }
  } };
  // The first sample has determinant 7 and is singular over 𝔽₇. Only the identity may reach Assets.
  const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
  const draws = [2,1,0,0, 1,4,0,0, 0,0,1,0, 0,0,0,1, ...identity];
  math.random = () => { assert(draws.length); return draws.shift()/7; };
  compute.click = () => publish(select.value);
  operations.result(prepared);
  assert.deepEqual(Array.from(prepared.assets.get('A').data.entries.flat(), Number),identity);
  operations.showResult(prepared);
  assert.deepEqual(opened.splice(0),['matrix-input','matrix-view','matrix-computation']);
  assert.equal(result.operation,'bruhat');
  assertWalkthroughStart(operations, { ...prepared, panels: [input, view, op] });
  lattice.result(prepared); lattice.showResult(prepared);
  assert.deepEqual(opened.splice(0),['matrix-view','geometry-view']);
  assert.equal(prepared.assets.get('A').data.dataType,'integer');
  assert(make.done(prepared));
  assertWalkthroughStart(lattice, { ...prepared, panels: [view, scene] });
  assert.equal(lattice.resultTitle(prepared),'det A = 4: L contains 1 in 4 integer points.');
  head.click = () => { card.classList.contains = () => false; };
  send.result(prepared); send.showResult(prepared);
  assert.deepEqual(opened,['matrix-view']);
  assert.equal(exporter.value,'A');
  assert.equal(fmt.value,'sage');
  assert.equal(send.walkthroughSteps[0],format.branch(prepared)[0]);
  assertWalkthroughStart(send, prepared);
  console.log('PASS matrix lessons, Bruhat, lattice and export results, bright blocks, rings and recovery');
}

function lrProgress() {
  const panes = new Element();
  const leftPane = new Element(), rightPane = new Element(), assetsTab = new Element();
  const lambdaTab = new Element(), muTab = new Element();
  const split = new Element();
  split.getAttribute = () => 'true';
  lambdaTab.dataset.canvasTab = 'lambda';
  muTab.dataset.canvasTab = 'mu';
  const elements = new Map([
    ['#workspace-split-view', split],
    ['#workspace-canvas-panes', panes], ['#workspace-canvas-pane-primary', leftPane],
    ['#workspace-canvas-pane-secondary', rightPane],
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
  assert.equal(addLR.target().placementAnchor, picker, 'the cue stays anchored to the panel picker');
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
  assertWalkthroughStart(tutorial, state);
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
  assert(!tip.when({ api: { panelsFit: () => false } }));
  assert(tip.when({ api: { panelsFit: (a, b) => a === 'young-view' && b === 'young-view' } }));
  tip.enter(state);
  assert.equal(tip.target(state).text, 'Drag the λ tab onto the left pane to see both shapes beside the result.');
  for (touch of [false, true]) {
    tabClickLoop(tip, state, touch, lambda => {
      lambdaTab.dataset.shownIn = lambda ? 'secondary' : '';
      muTab.dataset.shownIn = lambda ? '' : 'secondary';
      return lambda ? [muTab, lambdaTab, leftPane, 'μ tab onto the left pane', ' to see both shapes beside the result']
        : [lambdaTab, muTab, leftPane, 'λ tab onto the left pane', ' to see both shapes beside the result'];
    });
  }
  touch = false;
  assert.deepEqual(Array.from(tip.workArea(state)), [lambdaTab, muTab], 'both operand tabs remain clickable');
  assert(tip.target(state).avoid.includes(output), 'the tip avoids covering the computed output');
  assert.deepEqual(Array.from(tip.unmasked(state)), [output]);
  lambdaTab.dataset.shownIn = 'primary';
  assert.equal(tip.done(state), true);
  assert(!tip.target(state).clickHint, 'no drag hint after the tip is complete');
  lambdaTab.dataset.shownIn = 'secondary';
  muTab.dataset.shownIn = 'primary';
  assert(tip.done(state), 'either order works');
  computation.status = 'missing';
  computation.settings.fixedRank = true;
  compute.remove();
  assert.equal(walkCompute.target(state).element, stable);
  assert.equal(guideCompute.target(state, back).element, stable);
  console.log('PASS LR tutorial size boundaries, missing-equation recovery and Stable (GL) recovery');
}

run().then(urlMode).then(brightControls).then(triggeredClickHint).then(completedStep).then(backToCompletedStep).then(backToActionStep).then(deadEnd).then(backCue).then(fullInstructionHeight).then(dockedGuide).then(conditionalSteps).then(optionalWhy).then(optionalTip).then(finalTip).then(equivalentMenu).then(completedCreate).then(rebuiltTabActivation).then(pickerScrollGuard).then(panelScrollCues).then(nonRepeatingHints).then(lrProgress).then(tutorialMath).then(inlineOptionsAndStepEntry).then(cubeProgress)
  .then(tallBlocks).then(stateBranches).then(matrixProgress).then(arrowCrossing).then(classProgress).then(tropicalProgress).then(toricProgress).then(arQuiverProgress).then(stableCurveProgress).then(vermaProgress).then(weylProgress).then(knotProgress)
  .then(checkWalkthroughStarts)
  .catch(error => { console.error(error); process.exitCode = 1; });
