const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, 'math_workspace.js'), 'utf8');
const document = {
  addEventListener() {},
  querySelector() { return null; }
};
const window = {
  addEventListener() {},
  MathWorkspaceNumbers: require('./math_workspace_numbers.js'),
  MathWorkspaceSlicing: require('./math_workspace_slicing.js'),
  MathWorkspaceMeromorphic: require('./math_workspace_meromorphic.js')
};

vm.runInNewContext(source, {
  console,
  document,
  window,
  location: { protocol: 'file:', origin: 'null' },
  URLSearchParams,
  Intl,
  Date,
  Map,
  Set,
  Promise,
  setTimeout,
  clearTimeout
});

const api = window.MathWorkspaceAssetsTest;
assert(api, 'workspace must expose Assets test hooks');

const assets = [
  { kind: 'variety', id: 'X1', name: 'X', plainName: 'X', type: 'abstract', data: {}, dependencies: [], properties: {} },
  { kind: 'variety', id: 'X2', name: 'Y', plainName: 'Y', type: 'abstract', data: {}, dependencies: [], properties: {} },
  { kind: 'sheaf', id: 'E3', name: '\\mathcal{E}', plainName: 'E', type: 'abstract', data: { base: 'variety:X1' }, dependencies: [{ kind: 'variety', id: 'X1' }], properties: {} }
];
api.state.snapshot = { revision: 10, assets, capabilities: { variety: true, sheaf: true, map: false } };
const coordinator = api.createAssetsCardCoordinator();

const bindInput = ref => api.ensureAssetInputInstance(ref, { coordinator });
const title = instance => api.assetInputPanelTitle(assets.find(asset => api.assetKey(asset) === api.assetKey(instance.targetRef)));
const x = bindInput({ kind: 'variety', id: 'X1' });
const xKey = x.key;
api.state.selected = new Set(['variety:X2']);
assert.deepStrictEqual(
  { ...title(x) },
  { rendered: '\\(X\\) · Input', plain: 'X · Input' },
  'Input title uses its bound object when Explorer selection changes'
);

x.draft.name = 'X_{';
const y = bindInput({ kind: 'variety', id: 'X2' });
assert.strictEqual(title(y).plain, 'Y · Input');
const reopened = bindInput({ kind: 'variety', id: 'X1' });
assert.strictEqual(title(reopened).plain, 'X · Input');
assert.strictEqual(reopened.draft.name, 'X_{', 'A → B → A must restore the same title owner and invalid draft');

assets[0].name = 'X_{renamed}';
assets[0].plainName = 'X renamed';
assert.strictEqual(title(reopened).plain, 'X renamed · Input');
assert.strictEqual(bindInput(assets[0]).key, xKey, 'rename must not replace Input Instance identity');

assert.deepStrictEqual(
  { ...title(bindInput({ kind: 'sheaf', id: 'E3' })) },
  { rendered: '\\(\\mathcal{E}\\) · Input', plain: 'E · Input' },
  'LaTeX names need a MathJax-ready title and plain fallback'
);

assert(!coordinator.slots.has('input'), 'blank workspaces have no workspace-owned Input slot');
const objects = require('./math_workspace_objects.js');
for (const [kind, type, panelType] of [
  ['variety', 'abstract', 'variety-input'],
  ['variety', 'toric', 'toric-variety-input'],
  ['sheaf', 'abstract', 'sheaf-object-input'],
  ['map', 'ordinary', 'map-input']
]) {
  assert.strictEqual(objects.capabilityFor({ kind, type }).modify, panelType);
  assert.strictEqual(objects.definitions.find(definition => definition.id === panelType).input, kind);
}
assert(objects.definitions.find(definition => definition.id === 'sheaf-input').sheafInput);
for (const [kind, name] of [['variety', 'X'], ['sheaf', 'ℰ'], ['map', 'f']]) {
  assert.strictEqual(api.assetInputPanelTitle({ kind, name, plainName: name }).plain, name + ' · Input');
}

{
  const { retireAssetsInputLayout } = require('./math_workspace_io.js');
  const draft = { cardType: 'input', targetRef: { kind: 'variety', id: 'X1' }, draft: x.draft };
  const dock = 'dock:assets::input';
  const saved = {
    assetCards: { slots: [{ cardType: 'input' }, { cardType: 'hodge' }], instances: [draft] },
    workspace: {
      tabs: ['assets', dock],
      panes: { primary: 'assets', secondary: dock },
      split: true, focusedPane: 'secondary', inspectorSourceId: dock,
      inspectorOrder: ['assets::input', 'workspace-io-card'],
      dockedPanels: [{ id: dock, source: 'sidebar', key: 'assets::input', location: 'main' }]
    }
  };
  retireAssetsInputLayout(saved);
  assert.deepStrictEqual(saved.assetCards, { slots: [{ cardType: 'hodge' }], instances: [draft] });
  assert.deepStrictEqual(saved.workspace, {
    tabs: ['assets'], panes: { primary: 'assets', secondary: '' }, split: false,
    focusedPane: 'primary', inspectorSourceId: 'assets', inspectorOrder: ['workspace-io-card'], dockedPanels: []
  });
}

assert(api.assetsUtilitySlots instanceof Map, 'utility cards need Slot-owned chrome state');
const utility = api.assetsUtilitySlots.get('importExport');
assert(utility, 'Import / Export needs its own utility Slot');
assert.strictEqual(Object.hasOwn(utility, 'targetRef'), false, 'utility Slot must not invent an object target');

{
  const propertyCoordinator = api.createAssetsCardCoordinator();
  const calls = { presentations: [], captures: 0, labels: [] };
  let nativePresentation = { collapsed: false, pinned: false, displayMode: 'normal' };
  const session = {
    kind: 'assets-property-slot', cardType: 'hodge', applyingAssets: false, boundInstanceKey: null, bindingToken: null,
    editor: {
      setBindingToken() {},
      applyAssets() { return true; },
      focusAssetCard() { return true; },
      setCardVisible() { return true; },
      prioritizeCard() { return true; },
      focusCard() { return true; },
      getCardPresentation() { return { ...nativePresentation }; },
      setCardPresentation(_key, value) { calls.presentations.push({ ...value }); nativePresentation = { ...nativePresentation, ...value }; return true; },
      setCardLabel(_key, rendered, aria) { calls.labels.push({ rendered, aria }); return true; },
      captureAssetProperties() { calls.captures += 1; return null; },
      setInspectorActive() {}
    }
  };
  const bind = (id) => api.bindAssetPropertySlot('hodge', { kind: 'variety', id }, {
    coordinator: propertyCoordinator,
    session,
    snapshot: api.state.snapshot,
    render: false,
    focus: false,
    promote: false
  });
  bind('X1');
  nativePresentation = { collapsed: true, pinned: true, displayMode: 'wide' };
  bind('X2');
  const slot = propertyCoordinator.slots.get('hodge');
  assert.deepStrictEqual(
    { collapsed: slot.collapsed, pinned: slot.pinned, displayMode: slot.displayMode },
    nativePresentation,
    'retarget must retain Property Slot chrome presentation'
  );
  assert.deepStrictEqual(calls.presentations.at(-1), nativePresentation, 'retarget must reapply Slot presentation to the renderer');
  assert.deepStrictEqual(calls.labels.at(-1), { rendered: '\\(Y\\) · Hodge Numbers', aria: 'Y · Hodge Numbers' });

  const revision = api.state.snapshot.revision;
  assert.strictEqual(api.handleAssetPropertySessionChange(session, { bindingToken: session.bindingToken, interaction: 'card-chrome' }, () => {}, propertyCoordinator), false);
  assert.strictEqual(calls.captures, 0, 'Property card chrome must not capture or write back properties');
  assert.strictEqual(api.state.snapshot.revision, revision, 'Property card chrome must not increment Asset revision');
}

console.log('math workspace card identity tests passed');
