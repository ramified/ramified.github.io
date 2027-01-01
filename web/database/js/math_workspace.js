(function () {
  'use strict';
  const slicing = window.MathWorkspaceSlicing;
  const presentation = window.MathWorkspacePresentation, viewDefaults = new Map();
  const viewDefaultsFor = ref => viewDefaults.get(assetKey(ref)) || {};

  const PANEL_MIN_WIDTH = { assets: 160, 'young-view': 160, input: 280, other: 240 };
  const assetsDefinition = { id: 'assets', label: 'Assets', kind: 'assets' };
  const byId = new Map([[assetsDefinition.id, assetsDefinition]]);
  const canvases = new Map(), dockedPanels = new Map();
  // Retain imported standalone calculator data for lossless backup export.
  let legacyCalculatorSnapshots = [];
  const paneCanvases = { primary: '', secondary: '' };
  let designLab = null, creationPicker = null;
  let defaultCleanupQueued = false, collectingDefaults = false;
  const DESIGN_LAB_ID = 'dock:workspace-design-lab';
  let objectWorkspace = null, panelCatalog = null, renderingCardPicker = false, panelManagerOpen = false, restoringWorkspace = false;
  let activeCanvasId = '', focusedPane = 'primary', splitView = false, splitShown = false, suppressCanvasClickUntil = 0;
  const DEFAULT_CANVAS_HEIGHT = 680, MIN_CANVAS_HEIGHT = 240, MAX_CANVAS_HEIGHT = 1600;
  const ASSET_LAYOUTS = ['icons', 'list', 'details', 'tiles', 'content'];
  const OBJECT_INPUT_KINDS = ['number', 'young', 'lie', 'field', 'place', 'matrix', 'category', 'functor', 'dynkin', 'strands', ...(slicing?.kinds || []), ...(window.MathWorkspaceMosaic?.kinds||[]), ...(window.MathWorkspaceTopology?.kinds||[]), 'complex','filtration','field-extension'];
  const meromorphic = window.MathWorkspaceMeromorphic;
  OBJECT_INPUT_KINDS.push(...meromorphic.kinds);
  const ASSET_KINDS = ['variety', 'sheaf', 'map', ...OBJECT_INPUT_KINDS];
  const INPUT_AUTOSAVE_DEBOUNCE_MS = 450, INPUT_AUTOSAVE_MAX_WAIT_MS = 1500;
  const assetState = {
    ready: true, view: null,
    snapshot: { revision: 0, assets: [], capabilities: { variety: true, sheaf: true, map: true } },
    layout: 'icons', sort: 'creation', direction: 'asc', showDefaults: false, selected: new Set(), anchor: '', metadata: new Map(),
    creationCounter: 0, nextObjectId: 0, renameKey: '', marquee: null, canvasHeight: DEFAULT_CANVAS_HEIGHT,
    cards: { importExport: true },
    // Deprecated CARD-003 compatibility observations only.  New Property Card
    // renderers, commands, and callbacks must use their Slot/Instance binding.
    propertySession: null, propertyRef: null,
    referencePicker: null, draggedAssetKey: '', contextTargetRef: null
  };
  const $ = (selector) => document.querySelector(selector);
  const assetKey = (asset) => `${asset?.kind || ''}:${asset?.id || ''}`;
  const assetRef = (asset) => ({ kind: asset.kind, id: asset.id });

  const ASSET_CARD_REGISTRY = Object.freeze({
    hodge: Object.freeze({ cardType: 'hodge', label: 'Hodge Numbers', nativeCardKey: 'hodge-card', supportedKinds: Object.freeze(['variety']) }),
    betti: Object.freeze({ cardType: 'betti', label: 'Betti Table', nativeCardKey: 'betti-card', supportedKinds: Object.freeze(['variety']) }),
    'homology-variety': Object.freeze({ cardType: 'homology-variety', label: 'Variety Homology Classes', nativeCardKey: 'homology-card', supportedKinds: Object.freeze(['variety']) }),
    'homology-sheaf': Object.freeze({ cardType: 'homology-sheaf', label: 'Sheaf Class Relations', nativeCardKey: 'homology-card', supportedKinds: Object.freeze(['sheaf']) }),
    'homology-map': Object.freeze({ cardType: 'homology-map', label: 'Map Pullback / Pushforward', nativeCardKey: 'homology-card', supportedKinds: Object.freeze(['map']) }),
    'characteristic-classes': Object.freeze({ cardType: 'characteristic-classes', label: 'Characteristic Classes', nativeCardKey: 'class-card', supportedKinds: Object.freeze(['sheaf']) }),
    'characteristic-steps': Object.freeze({ cardType: 'characteristic-steps', label: 'Step by Step', nativeCardKey: 'class-step-card', supportedKinds: Object.freeze(['sheaf']) }),
    'sheaf-cohomology': Object.freeze({ cardType: 'sheaf-cohomology', label: 'Sheaf Cohomology', nativeCardKey: 'cohomology-card', supportedKinds: Object.freeze(['sheaf']) })
  });
  const NATIVE_ASSET_CARD_TYPES = Object.freeze(Object.keys(ASSET_CARD_REGISTRY).filter((cardType) => ASSET_CARD_REGISTRY[cardType].nativeCardKey));
  const ASSET_PROPERTY_CARDS = new Set(NATIVE_ASSET_CARD_TYPES.map((cardType) => ASSET_CARD_REGISTRY[cardType].nativeCardKey));
  const propertyCardType = (cardType,kind) => cardType==='homology' ? 'homology-'+kind : cardType;
  const cardSupportsAsset = (cardType, assetKind) => ASSET_CARD_REGISTRY[propertyCardType(cardType,assetKind)]?.supportedKinds.includes(assetKind) === true;
  const assetCardInstanceKey = (targetRef, cardType) => `asset:${targetRef?.kind || ''}:${targetRef?.id || ''}:${propertyCardType(cardType,targetRef?.kind)}`;
  const createAssetCardSlot = (cardType) => ({
    cardType, visible: false, activeInstanceKey: null, recentInstanceKeys: [],
    order: null, collapsed: false, pinned: false, displayMode: 'normal',
    rendererSession: null, bindingEpoch: 0, retargeting: false
  });
  function createAssetsCardCoordinator(options = {}) {
    return {
      slots: new Map(Object.keys(ASSET_CARD_REGISTRY).map((cardType) => [cardType, createAssetCardSlot(cardType)])),
      instances: new Map(), nextBindingToken: 0, outerRefreshCount: 0,
      inputTaskQueue: [], inputTaskRunning: false,
      // Browser timer functions require their Window receiver.  Keep the
      // coordinator API method-safe while preserving injected deterministic
      // timers used by the autosave tests.
      setTimer: options.setTimer || ((callback, delay) => setTimeout(callback, delay)),
      clearTimer: options.clearTimer || ((token) => clearTimeout(token)),
      now: options.now || Date.now
    };
  }
  const assetsCardState = createAssetsCardCoordinator();
  const importExportSlot = createAssetCardSlot('importExport');
  importExportSlot.visible = true;
  const assetsUtilitySlots = new Map([['importExport', importExportSlot]]);
  const cloneAssetRef = (ref) => ref ? { kind: ref.kind, id: ref.id } : null;
  const workspaceOwnedCardSlot = (key) => assetsUtilitySlots.get(key) || null;
  function createAssetCardInstance(targetRef, cardType) {
    cardType=propertyCardType(cardType,targetRef?.kind);
    const stableRef = Object.freeze(cloneAssetRef(targetRef));
    return { key: assetCardInstanceKey(stableRef, cardType), targetRef: stableRef, cardType, localUiState: {}, capturedRevision: assetState.snapshot.revision, derivedStale: false };
  }

  function status(message, kind = '') {
    const node = $('#workspace-status');
    node.textContent = message || '';
    node.dataset.state = kind;
  }

  function ensureAssetsPropertySlotSession(cardType) {
    const slot = assetsCardState.slots.get(cardType), card = ASSET_CARD_REGISTRY[cardType];
    if (!slot || !card?.nativeCardKey) throw new Error('Unknown Assets Property Card.');
    if (slot.rendererSession) return slot.rendererSession;
    let session = null;
    const host = document.createElement('section'), inspectorHost = document.createElement('section');
    const id = 'assets-properties-' + cardType;
    inspectorHost.className = 'workspace-native-inspector';
    inspectorHost.hidden = true;
    const onResultChange = () => {
      if (session && !session.applyingAssets && $('#workspace-io-exporter').value === 'property:' + cardType) previewExport();
    };
    const editor = window.MathWorkspaceNativeEditors.factories.complex.mount(host, {
      id: 'workspace-' + id, inspectorHost, createAssetPropertyCommand,
      validateAssetCardBinding: cardSupportsAsset, onResultChange,
      getCardActionState: () => workspaceOwnedCardActionState(inspectorHost),
      onCardAction: ({ action, delta }) => {
        if (action === 'move') return moveWorkspaceOwnedCard(inspectorHost, delta);
        if (action === 'move-area') moveSideCardToMain(inspectorHost);
      },
      onChange: change => {
        try {
          handleAssetPropertySessionChange(session, change);
          if (cardType === 'hodge' || cardType === 'characteristic-steps') onResultChange();
        }
        catch (error) { status(error.message, 'error'); }
      },
      onError: error => status(error.message || String(error), 'error')
    });
    $('#workspace-canvas-parking').append(host);
    $('#workspace-cards').append(inspectorHost);
    session = { kind: 'assets-property-slot', cardType, applyingAssets: false,
      boundInstanceKey: null, bindingToken: null, host, inspectorHost, editor };
    session.inspectorHost.dataset.assetCardSlot = cardType;
    slot.rendererSession = session;
    session.editor.listCards?.().forEach((entry) => session.editor.setCardVisible?.(entry.key, false));
    session.editor.setCanvasActive?.(false);
    session.editor.setInspectorActive?.(false);
    return session;
  }

  const clampCanvasHeight = (height) => Math.max(MIN_CANVAS_HEIGHT, Math.min(MAX_CANVAS_HEIGHT, Math.round(Number(height) || DEFAULT_CANVAS_HEIGHT)));
  function canvasHeightFor(id) {
    if (id === 'assets') return clampCanvasHeight(assetState.canvasHeight);
    return clampCanvasHeight((objectWorkspace?.panels.get(id)||dockedPanels.get(id))?.canvasHeight);
  }
  function canvasHeightModeFor(id) { return (id==='assets'?assetState:(objectWorkspace?.panels.get(id)||dockedPanels.get(id)))?.canvasHeightMode; }
  function panelMinWidth(type) {
    return PANEL_MIN_WIDTH[type] ?? (window.MathWorkspaceObjects.definitions.find(definition => definition.id === type)?.input
      ? PANEL_MIN_WIDTH.input : PANEL_MIN_WIDTH.other);
  }
  function panelsFit(first, second) {
    return $('#workspace-canvas-panes').clientWidth / 2 >= Math.max(panelMinWidth(first), panelMinWidth(second));
  }
  function canvasType(id) {
    return objectWorkspace?.panels.get(id)?.definition.id || id;
  }
  function requestedPairFits() {
    const first = paneCanvases[focusedPane];
    const second = paneCanvases[otherPane(focusedPane)] || openedCanvasIds().find(id => id !== first);
    return !!first && !!second && panelsFit(canvasType(first), canvasType(second));
  }
  function shouldShowSplit() {
    return splitView && !!paneCanvases.primary && !!paneCanvases.secondary && requestedPairFits();
  }
  function visibleCanvasIds() {
    return (splitShown ? [paneCanvases.primary, paneCanvases.secondary] : [paneCanvases[focusedPane]]).filter(Boolean);
  }
  function updateSplitButton() {
    const split = $('#workspace-split-view'), tooNarrow = canvases.size >= 2 && !requestedPairFits();
    split.disabled = canvases.size < 2 || tooNarrow;
    split.textContent = splitShown ? 'single view' : 'split view';
    split.setAttribute('aria-pressed', String(splitShown));
    if (tooNarrow) split.title = 'Not enough width to show these panels side by side';
    else split.removeAttribute('title');
  }
  function updateCanvasHeightLayout() {
    const view = document.querySelector('.workspace-view-card'), panes = $('#workspace-canvas-panes'), resizer = $('#workspace-canvas-resizer');
    if (!view || !panes || !resizer) return;
    const ids = visibleCanvasIds(), preferred = ids.length ? Math.max(...ids.map(canvasHeightFor)) : DEFAULT_CANVAS_HEIGHT;
    const available = Math.max(MIN_CANVAS_HEIGHT, Math.floor(window.innerHeight - (view.getBoundingClientRect().top + window.scrollY) - 16));
    const outerHeight = ids.some(id=>canvasHeightModeFor(id)==='manual') ? preferred : Math.min(preferred, available);
    const extra = node => parseFloat(node?.style.getPropertyValue('--options-height')) || 0;
    const tallest = Math.max(0, ...ids.map(id => extra(canvases.get(id)?.node)));
    view.style.setProperty('--workspace-base-height', outerHeight + 'px');
    view.style.setProperty('--workspace-view-height', (outerHeight + tallest) + 'px');
    resizer.setAttribute('aria-label',splitShown?'Resize both canvas panes':'Resize canvas');
    resizer.setAttribute('aria-valuenow', String(outerHeight));
    resizer.setAttribute('aria-disabled', String(!activeCanvasId));
    resizer.tabIndex = activeCanvasId ? 0 : -1;
    // Measure against each slot's own content box, including in a split view.
    for (const id of ids) {
      const node = canvases.get(id)?.node;
      if (node) node.style.setProperty('--workspace-session-pane-height', `calc(100% - ${tallest - extra(node)}px)`);
    }
  }
  function setCanvasHeight(id, height) {
    const next = clampCanvasHeight(height);
    if (id === 'assets') { assetState.canvasHeight = next; assetState.canvasHeightMode = 'manual'; }
    else {
      const session = objectWorkspace?.panels.get(id)||dockedPanels.get(id);
      if (!session) return;
      session.canvasHeight = next; session.canvasHeightMode = 'manual';
    }
    updateCanvasHeightLayout();
  }
  function resizeVisibleCanvases(height){
    for(const id of visibleCanvasIds())if(id)setCanvasHeight(id,height);
  }
  function visibleCanvasHeight(){return Number($('#workspace-canvas-resizer').getAttribute('aria-valuenow')) || canvasHeightFor(activeCanvasId);}
  function beginCanvasResize(event) {
    if (!activeCanvasId || event.button !== 0) return;
    event.preventDefault();
    const resizer = event.currentTarget, startingHeight = visibleCanvasHeight(), startingY = event.clientY;
    resizer.setPointerCapture?.(event.pointerId);
    const resize = (move) => resizeVisibleCanvases(startingHeight + move.clientY - startingY);
    const finish = () => {
      window.removeEventListener('pointermove', resize);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
    window.addEventListener('pointermove', resize);
    window.addEventListener('pointerup', finish, { once: true });
    window.addEventListener('pointercancel', finish, { once: true });
  }
  function handleCanvasResizeKeydown(event) {
    if (!activeCanvasId) return;
    const step = event.shiftKey ? 80 : 24;
    if (event.key === 'ArrowUp') { event.preventDefault(); resizeVisibleCanvases(visibleCanvasHeight() - step); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); resizeVisibleCanvases(visibleCanvasHeight() + step); }
    else if (event.key === 'Home') { event.preventDefault(); resizeVisibleCanvases(MIN_CANVAS_HEIGHT); }
    else if (event.key === 'End') { event.preventDefault(); resizeVisibleCanvases(MAX_CANVAS_HEIGHT); }
  }

  function renderInspector() {
    scheduleDefaultCleanup();
    NATIVE_ASSET_CARD_TYPES.forEach((cardType) => {
      const slot = assetsCardState.slots.get(cardType), session = slot?.rendererSession;
      if (!session) return;
      const cardKey = ASSET_CARD_REGISTRY[cardType].nativeCardKey;
      const instance = assetsCardState.instances.get(slot.activeInstanceKey);
      const hasVisibleCard = session.editor?.listCards?.().some((card) => card.key === cardKey && card.available !== false && card.visible);
      session.editor?.setInspectorActive?.(!!slot.visible && !!instance && (!!hasVisibleCard || !!session.dependencyInvalid));
    });
    $('#workspace-io-card').hidden = !workspaceOwnedCardSlot('importExport').visible;
    for (const record of dockedPanels.values()) {
      const active = record.location === 'side' || record.location === 'main' && visibleCanvasIds().includes(record.id);
      if (record.source === 'canvas') record.node.hidden = record.location !== 'side';
      else { record.node.hidden = !active; record.entry.editor?.setCanvasActive?.(active); }
    }
    $('#workspace-add-card').setAttribute('aria-expanded', String(!$('#workspace-card-picker').hidden));
    refreshWorkspaceOwnedCardChrome();
    if (objectWorkspace) updateImportExport();
  }

  function openCanvas(id) {
    if (id.startsWith('object:')) { objectWorkspace?.open(id.slice(7), '', 'main'); return; }
    if (dockedPanels.has(id)) { placeDockedPanel(dockedPanels.get(id), 'main'); return; }
    if (id !== 'assets') return;
    if (!canvases.has(id)) {
      canvases.set(id, {kind: 'assets', definition: assetsDefinition, node: ensureAssetsView()});
    }
    selectCanvasTab(id);
  }

  const otherPane = (name) => name === 'primary' ? 'secondary' : 'primary';
  const openedCanvasIds = () => Array.from(canvases.keys());
  function createDockedPanel(spec) {
    if(dockedPanels.has(spec.id))return dockedPanels.get(spec.id);
    const record={...spec,location:'side',canvasHeight:clampCanvasHeight(spec.canvasHeight)};
    if(spec.source==='canvas'){
      const definition = assetsDefinition;
      record.entry = canvases.get('assets') || {kind:'assets', definition, node:ensureAssetsView()};
      const shell=document.createElement('section'),head=document.createElement('div'),title=document.createElement('span'),body=document.createElement('div');
      shell.className='card workspace-assets-inspector-card workspace-docked-canvas';head.className='card-head';head.tabIndex=0;head.setAttribute('role','button');head.setAttribute('aria-expanded','true');title.className='card-head-label';title.textContent=definition.label;body.className='card-body';head.append(title,Object.assign(document.createElement('em'),{className:'toggle-icon',textContent:'▾'}));shell.append(head,body);record.node=shell;record.body=body;
      const toggle=event=>{if(!shouldToggleWorkspaceOwnedCard(event,shell))return;shell.classList.toggle('collapsed');head.setAttribute('aria-expanded',String(!shell.classList.contains('collapsed')));};
      head.addEventListener('click',toggle);head.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();toggle(event);}});
      installWorkspaceOwnedCardChrome(shell,spec.id,{hide:()=>placeDockedPanel(record,'hidden'),actions:[['move-area','Move to main area','↗',()=>moveDockedToMain(record)]]});
    }else{
      record.node=[...$('#workspace-cards').children].find(node=>inspectorNodeKey(node)===spec.key);
      if(!record.node)throw new Error('The sidebar panel no longer exists.');
      const session=record.node.dataset.assetCardSlot&&assetsCardState.slots.get(record.node.dataset.assetCardSlot)?.rendererSession;
      const label=record.node.querySelector('.card-head-label')?.textContent||session?.editor.listCards().find(card=>card.visible)?.label||'Panel';
      const editor=session?{setCanvasActive:active=>session.editor.setInspectorActive(active)}:null;
      record.entry={kind:'docked-panel',definition:{id:spec.id,label,kind:'docked-panel',...session?.cardTitle},node:record.node,editor};byId.set(spec.id,record.entry.definition);
    }
    record.node.dataset.dockedPanel=record.id;dockedPanels.set(record.id,record);return record;
  }
  function placeDockedPanel(record,location){
    if(canvases.has(record.id))closeCanvas(record.id);
    record.location=location;
    if(location==='main'){
      record.node.classList.remove('collapsed');record.node.querySelector('.card-head')?.setAttribute('aria-expanded','true');
      if(record.source==='sidebar'&&record.node.dataset.assetCardSlot){const slot=assetsCardState.slots.get(record.node.dataset.assetCardSlot);slot.collapsed=false;slot.rendererSession?.editor.setCardPresentation(ASSET_CARD_REGISTRY[slot.cardType].nativeCardKey,{collapsed:false});}
      if(record.source==='canvas'){record.node.hidden=true;$('#workspace-canvas-parking').append(record.node);}
      record.entry.node.classList.remove('collapsed');record.entry.node.dataset.location='main';
      canvases.set(record.id,record.entry);selectCanvasTab(record.id);
    }else{
      record.entry.node.dataset.location='side';
      if(record.source==='canvas')record.body.append(record.entry.node);
      (location==='side'?$('#workspace-cards'):$('#workspace-canvas-parking')).prepend(record.node);
      record.node.hidden=location==='hidden';record.entry.node.hidden=location==='hidden';record.entry.editor?.setCanvasActive?.(location==='side');
      renderCanvasView();updateImportExport();
    }
  }
  function moveDockedToMain(record) {
    focusPaneForMove(record.id);
    placeDockedPanel(record, 'main');
  }
  // Property cards hold long formulas. Give them a whole tab instead of half of a split view.
  const dockedCard = node => node && dockedPanels.get('dock:' + inspectorNodeKey(node));
  function moveSideCardToMain(node) {
    const key = inspectorNodeKey(node);
    placeDockedPanel(createDockedPanel({ id: 'dock:' + key, source: 'sidebar', key }), 'main');
    if (splitView) setSplitView(false);
  }
  function reorderCanvasTabs(id,before){
    const entry=canvases.get(id);if(!entry)return;
    const entries=[...canvases].filter(([key])=>key!==id),index=entries.findIndex(([key])=>key===before);
    entries.splice(index<0?entries.length:index,0,[id,entry]);canvases.clear();entries.forEach(([key,value])=>canvases.set(key,value));renderCanvasTabs();updateImportExport();
  }
  function clearDockedPanels(){
    for(const record of dockedPanels.values()){
      if(record.source==='canvas'){$('#workspace-canvas-parking').append(record.entry.node);record.node.remove();}
      else{delete record.node.dataset.dockedPanel;$('#workspace-cards').append(record.node);byId.delete(record.id);}
    }
    dockedPanels.clear();
  }
  function selectCanvasTab(id, drop = false) {
    if (!canvases.has(id)) return;
    const other = otherPane(focusedPane);
    if (splitView && paneCanvases[other] === id) {
      if (splitShown || drop) {
        const current = paneCanvases[focusedPane]; paneCanvases[focusedPane] = id; paneCanvases[other] = current;
      } else focusedPane = other;
    } else {
      paneCanvases[focusedPane] = id;
      if (!splitView) paneCanvases.secondary = '';
    }
    activeCanvasId = paneCanvases[focusedPane];
    renderCanvasView(); updateImportExport();
  }
  function focusCanvasPane(name) {
    const id = paneCanvases[name];
    if (!id || (focusedPane === name && activeCanvasId === id)) return;
    focusedPane = name; activeCanvasId = id; renderCanvasView(); updateImportExport();
  }
  function setSplitView(enabled) {
    const ids = openedCanvasIds();
    if (enabled && ids.length < 2) return;
    splitView = !!enabled;
    if (splitView) {
      const other = otherPane(focusedPane);
      if (!paneCanvases[other] || paneCanvases[other] === paneCanvases[focusedPane]) paneCanvases[other] = ids.find((id) => id !== paneCanvases[focusedPane]) || '';
    } else {
      const kept = paneCanvases[focusedPane], companion = paneCanvases[otherPane(focusedPane)];
      paneCanvases.primary = kept;
      // Keep the parked companion for the next Split view action.
      paneCanvases.secondary = companion; focusedPane = 'primary'; activeCanvasId = kept;
    }
    renderCanvasView(); updateImportExport();
  }
  function closeCanvas(id) {
    const canvas = canvases.get(id);
    if (!canvas) return;
    $('#workspace-canvas-parking').appendChild(canvas.node); canvas.node.hidden = true;
    canvases.delete(id);
    if(dockedPanels.has(id))dockedPanels.get(id).location='hidden';
    if (canvas.kind === 'object-panel') objectWorkspace?.closed(id);
    const ids = openedCanvasIds();
    ['primary', 'secondary'].forEach((name) => {
      if (paneCanvases[name] === id) paneCanvases[name] = ids.find((candidate) => candidate !== paneCanvases[otherPane(name)]) || '';
    });
    if (splitView && (!paneCanvases.primary || !paneCanvases.secondary)) splitView = false;
    if (!splitView) {
      paneCanvases.primary = paneCanvases.primary || paneCanvases.secondary || ids[0] || '';
      paneCanvases.secondary = ''; focusedPane = 'primary';
    } else if (!paneCanvases[focusedPane]) focusedPane = paneCanvases.primary ? 'primary' : 'secondary';
    activeCanvasId = paneCanvases[focusedPane] || '';
    renderCanvasView(); updateImportExport();
  }

  // Typeset synchronously. Keep the plain name as hidden text, or show it when typesetting is unavailable.
  function inlineAssetMath(name, plain) {
    const content = document.createDocumentFragment(), text = Object.assign(document.createElement('span'), { textContent: plain });
    content.append(text);
    try {
      const math = window.MathJax?.tex2chtml?.(name, { display: false });
      if (math) {
        math.querySelector('mjx-assistive-mml')?.remove();
        math.setAttribute('aria-hidden', 'true');
        text.hidden = true;
        content.append(math);
        // CHTML adds character rules on demand, so refresh them after each formula.
        const sheet = window.MathJax.chtmlStylesheet();
        if (!sheet.isConnected) document.head.append(sheet);
      }
    } catch (_) { /* The plain name stays visible. */ }
    return content;
  }

  function renderCanvasTabs() {
    const host = $('#workspace-canvas-tabs'); host.replaceChildren();
    const visibleIds = visibleCanvasIds();
    if (splitShown) host.setAttribute('aria-multiselectable', 'true');
    else host.removeAttribute('aria-multiselectable');
    canvases.forEach((entry, id) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', className: `workspace-canvas-tab${id === activeCanvasId ? ' active' : ''}`, textContent: entry.definition.label });
      button.setAttribute('aria-label', entry.definition.label);
      const panel = objectWorkspace?.panels.get(id);
      const asset = [panel?.assetKey, entry.definition.assetKey, ...Object.values(panel?.computation?.refs || {})]
        .map(key => typeof key === 'string' && assetByKey(key))
        .find(record => record && entry.definition.label.startsWith((record.plainName || record.name) + ' · '));
      const plain = asset?.plainName || asset?.name;
      if (plain && entry.definition.label.startsWith(plain + ' · ')) {
        button.replaceChildren(inlineAssetMath(asset.name, plain), entry.definition.label.slice(plain.length));
      }
      const shownIn = splitView && visibleIds.includes(id) ? (id === paneCanvases.primary ? 'primary' : 'secondary') : '';
      button.dataset.canvasTab = id; button.setAttribute('role', 'tab'); button.setAttribute('aria-selected', String(splitShown ? !!shownIn : id === activeCanvasId));
      if (shownIn) button.dataset.shownIn = shownIn;
      if (splitShown && id === activeCanvasId) button.setAttribute('aria-current', 'true');
      if (shownIn && shownIn !== focusedPane) button.title = 'Shown in the other pane. Click to swap sides.';
      button.addEventListener('click', () => {if(Date.now()>=suppressCanvasClickUntil)selectCanvasTab(id);});
      const close = Object.assign(document.createElement('button'), { type: 'button', className: 'workspace-canvas-tab-close', textContent: '×', title: `Close ${entry.definition.label}` });
      close.dataset.canvasTabClose = id; close.setAttribute('aria-label', close.title); close.addEventListener('click', (event) => { event.stopPropagation(); closeCanvas(id); if (!canvases.size) focusCanvasEmptyAction(); });
      const tab = Object.assign(document.createElement('div'), { className: 'workspace-canvas-tab-group' }); tab.append(button, close); host.appendChild(tab);
    });
    const add = Object.assign(document.createElement('button'), { type: 'button', className: 'workspace-canvas-add-tab', title: 'Open a panel' });
    const glyph = Object.assign(document.createElement('span'), { className: 'workspace-canvas-add-tab-glyph', textContent: '+' }); glyph.setAttribute('aria-hidden', 'true'); add.append(glyph);
    add.dataset.workspaceAddTab = ''; add.setAttribute('aria-label', 'Open a panel'); add.setAttribute('aria-haspopup', 'menu'); add.setAttribute('aria-expanded', String(addTabMenuOpen()));
    add.addEventListener('click', () => toggleAddTabMenu(add)); host.appendChild(add);
  }

  function updateCanvasPaneTitles() {
    ['primary', 'secondary'].forEach((name) => {
      const pane = $('#workspace-canvas-pane-' + name);
      let title = pane.querySelector('.workspace-canvas-pane-title');
      if (!title) {
        title = Object.assign(document.createElement('div'), { id: pane.id + '-title', className: 'workspace-canvas-pane-title', hidden: true });
        pane.prepend(title);
      }
      const label = byId.get(paneCanvases[name])?.label || '';
      title.textContent = label; title.title = label;
      pane.setAttribute('aria-labelledby', title.id);
    });
  }

  function renderCanvasView() {
    const panes = $('#workspace-canvas-panes'), primary = $('#workspace-canvas-pane-primary'), secondary = $('#workspace-canvas-pane-secondary'), parking = $('#workspace-canvas-parking');
    splitShown = shouldShowSplit();
    panes.dataset.split = String(splitShown);
    primary.hidden = !splitShown && focusedPane !== 'primary';
    secondary.hidden = !splitShown && focusedPane !== 'secondary';
    updateCanvasPaneTitles();
    [primary, secondary].forEach((pane) => pane.classList.toggle('focused', pane.dataset.pane === focusedPane));
    canvases.forEach((entry, id) => {
      const paneName = ['primary', 'secondary'].find(name => paneCanvases[name] === id && (splitShown || name === focusedPane));
      if (paneName) {
        const slot = document.querySelector(`#workspace-canvas-pane-${paneName} .workspace-canvas-pane-slot`);
        slot.querySelector('.workspace-canvas-empty')?.remove();
        const alreadyActive = entry.node.parentElement === slot && !entry.node.hidden;
        if (!alreadyActive) {
          if (entry.node.parentElement !== slot) slot.appendChild(entry.node);
          entry.node.hidden = false;
          entry.editor?.setCanvasActive?.(true);
        }
      } else {
        const alreadyInactive = entry.node.parentElement === parking && entry.node.hidden;
        if (!alreadyInactive) {
          if (entry.node.parentElement !== parking) parking.appendChild(entry.node);
          entry.node.hidden = true;
          entry.editor?.setCanvasActive?.(false);
        }
      }
    });
    [primary, secondary].forEach((pane) => {
      if (pane.hidden) return;
      const slot = pane.querySelector('.workspace-canvas-pane-slot'), id = paneCanvases[pane.dataset.pane];
      pane.classList.toggle('workspace-canvas-pane-empty', !id);
      if (id) return;
      // Rebuild only when the situation changes, so a focused action survives re-renders.
      const state = canvasEmptyState(), current = slot.querySelector(':scope > .workspace-canvas-empty');
      if (current?.dataset.canvasEmpty !== state) slot.replaceChildren(buildCanvasEmpty(state));
    });
    $('#workspace-canvas-name').textContent = activeCanvasId ? byId.get(activeCanvasId).label : 'No open panels';
    updateSplitButton();
    renderCanvasTabs(); renderInspector(); renderCardPicker(); updateCanvasHeightLayout();
    objectWorkspace?.resize();
  }

  // An empty main area must offer a way back: Assets itself can be closed, so
  // the guidance depends on where Assets currently is.
  function canvasEmptyState() {
    return dockedPanels.get('assets')?.location === 'side' ? 'assets-side' : 'all-closed';
  }
  function buildCanvasEmpty(state) {
    const element = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
    const action = (label, key, className, run) => {
      const button = element('button', className, label); button.type = 'button'; button.dataset.canvasEmptyAction = key;
      button.addEventListener('click', run); return button;
    };
    const empty = element('div', 'workspace-canvas-empty'), body = element('div', 'workspace-canvas-empty-body'), actions = element('div', 'workspace-canvas-empty-actions');
    empty.dataset.canvasEmpty = state; empty.setAttribute('role', 'group'); empty.setAttribute('aria-label', 'Empty main area');
    const newObject = action('New object', 'new-object', 'btn', startNewObject); newObject.setAttribute('aria-haspopup', 'dialog');
    if (state === 'assets-side') {
      body.append(element('strong', '', 'No panel is open here.'), element('p', 'workspace-canvas-empty-hint', 'Open an object from Assets in the side panels, or create a new one.'));
      actions.append(newObject);
    } else {
      newObject.classList.add('btn-ghost');
      body.append(element('strong', '', 'All panels are closed.'), element('p', 'workspace-canvas-empty-hint', 'Reopen Assets to browse your objects, or create a new one.'));
      actions.append(action('Open Assets', 'assets', 'btn', () => openCanvas('assets')), newObject);
    }
    const more = element('p', 'workspace-canvas-empty-more', 'Need something else? ');
    more.append(action('Add panel…', 'add-panel', 'workspace-canvas-empty-link', revealCardPicker));
    body.append(actions, more); empty.append(body);
    return empty;
  }
  function focusCanvasEmptyAction() {
    document.querySelector('#workspace-canvas-pane-primary .workspace-canvas-empty-actions button')?.focus({ preventScroll: true });
  }
  // New objects appear in Assets, so an empty main area shows Assets first.
  // When other panels are open, creation leaves the current view in place.
  function startNewObject() {
    if (!canvases.size && dockedPanels.get('assets')?.location !== 'side') openCanvas('assets');
    openAssetsCreationPicker();
  }
  // Opens the existing picker at its sidebar button, so the user also learns where it lives.
  function revealCardPicker() {
    $('#workspace-add-card').scrollIntoView?.({ block: 'nearest' });
    if ($('#workspace-card-picker').hidden) openCardPicker();
  }

  function addTabMenuOpen() {
    const menu = $('#workspace-assets-context-menu');
    return !menu.hidden && menu.dataset.menuOwner === 'add-tab';
  }
  function toggleAddTabMenu(anchor) {
    if (addTabMenuOpen()) { closeAssetsContextMenu(); return; }
    closeAssetsContextMenu(); closeCardPicker();
    const menu = $('#workspace-assets-context-menu'), assetsShown = visibleCanvasIds().includes('assets');
    menu.replaceChildren(); menu.style.maxHeight = ''; menu.classList.remove('workspace-touch-menu', 'workspace-assets-menu-left');
    const assets = menuButton('Assets', () => openCanvas('assets'), { disabled: assetsShown, checked: assetsShown });
    if (dockedPanels.get('assets')?.location === 'side') assets.title = 'Move Assets from the side panels to the main area';
    menu.append(assets, menuButton('New object…', startNewObject), Object.assign(document.createElement('div'), { className: 'workspace-assets-menu-separator' }), menuButton('Add panel…', revealCardPicker));
    menu.dataset.menuOwner = 'add-tab'; menu.setAttribute('aria-label', 'Open a panel'); anchor.setAttribute('aria-expanded', 'true');
    menu.hidden = false; menu.style.left = '0px'; menu.style.top = '0px';
    const box = anchor.getBoundingClientRect(), rect = menu.getBoundingClientRect();
    const below = box.bottom + 4, top = below + rect.height <= window.innerHeight - 6 ? below : Math.max(6, box.top - rect.height - 4);
    menu.style.left = `${Math.max(6, Math.min(box.left, window.innerWidth - rect.width - 6))}px`; menu.style.top = `${top}px`;
    menu.querySelector('button:not(:disabled)')?.focus();
  }
  function handleContextMenuKeydown(event) {
    const menu = event.currentTarget;
    if (event.key === 'Escape') {
      event.preventDefault(); closeAssetsContextMenu({ restoreFocus: true });
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !event.target.closest('.workspace-assets-submenu')) {
      const items = [...menu.querySelectorAll(':scope > button:not(:disabled), :scope > .workspace-assets-menu-cascade > button:not(:disabled)')];
      if (!items.length) return;
      event.preventDefault(); const index = items.indexOf(event.target), step = event.key === 'ArrowDown' ? 1 : -1;
      items[index < 0 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length].focus();
    }
  }

  function renderCardPicker() {
    const options = $('#workspace-card-options');
    if (!options || !panelCatalog || $('#workspace-card-picker').hidden || renderingCardPicker) return;
    renderingCardPicker = true;
    try {
      const focusedOption = options.contains(document.activeElement) ? document.activeElement.dataset.optionIdentity : '';
      const selected = [...assetState.selected].map(key => assetByKey(key)).filter(Boolean);
      const selectedKeys = selected.map(assetKey);
      const individualOpen = options.querySelector('[data-individual-properties]')?.open;
      const name = key => assetByKey(key)?.plainName || assetByKey(key)?.name || 'Missing asset';
      const bindings = refs => [...new Set(Object.entries(refs || {}).filter(([role]) => role !== 'view').flatMap(([,value]) => Array.isArray(value) ? value : [value]).filter(Boolean))];
      const allPanels = [...(objectWorkspace?.panels.values() || [])];
      const panelLabel = panel => panel.node.dataset.workspaceLabel || panel.definition.label + (bindings(panel.computation?.refs).length ? ' · ' + bindings(panel.computation.refs).map(name).join(', ') : '');
      const views = allPanels.map((panel,index) => ({ id: panel.id, type: panel.definition.id, closed: panel.closed, active: panel.id === activeCanvasId, assetKeys: panel.assetKey ? [panel.assetKey] : bindings(panel.computation?.refs), label: (panel.assetKey ? name(panel.assetKey) : panelLabel(panel)) + ' · View ' + (index+1) }));
      const matchingPanel = (type, suggestedRefs, key) => allPanels.filter(panel=>{
        if(!panel.computation || panel.definition.id!==type)return false;
        const refs=type==='plethysm'&&!suggestedRefs.lambda&&panel.computation.settings?.mode!=='advanced'?{mu:panel.computation.refs.mu}:panel.computation.refs;
        return panelCatalog.bindingKey(type,refs,panel.computation.rule)===key;
      }).sort((a,b)=>Number(a.closed)-Number(b.closed))[0];
      const suggestions = panelCatalog.suggest(selectedKeys,assetState.snapshot.assets,views,
        (type, refs, key) => matchingPanel(type, refs, key)?.computation.settings), represented = new Set();
      $('#workspace-card-context').textContent = selected.length ? 'Selected: ' + selected.map(asset => asset.plainName || asset.name).join(', ') : 'Select one or more assets to see matching panels.';
      options.replaceChildren();
      const heading = (label,parent=options) => parent.appendChild(Object.assign(document.createElement('div'),{className:'workspace-card-options-heading',textContent:label}));
      const append = (parent,{key,identity=key,type,label,detail,checked,resources=[],action}) => {
        const row = Object.assign(document.createElement('label'),{className:'workspace-check workspace-card-option'}), check = Object.assign(document.createElement('input'),{type:'checkbox',checked:!!checked});
        check.dataset.cardKey=key;check.dataset.optionIdentity=identity;if(type)check.dataset.panelType=type;
        const text=document.createElement('span');text.append(document.createTextNode(label));if(detail)text.append(Object.assign(document.createElement('small'),{textContent:detail}));
        check.addEventListener('change',()=>{
          const visible=check.checked,loader=window.MathWorkspaceLoader,task='panel-option:'+identity;
          if (visible && closeCardPicker()) $('#workspace-add-card').focus({ preventScroll: true });
          const apply=()=>{action(visible);renderInspector();renderCardPicker();};
          const fail=error=>status(error.message,'error');
          try {
            if(visible&&loader?.needs(resources))loader.perform(task,resources,label,apply,fail);
            else {loader?.cancel(task);apply();}
          } catch(error){fail(error);}
        });
        row.append(check,text);parent.append(row);
      };
      const appendSuggestion = (suggestion, parent = options) => {
        const panel = suggestion.route==='objects' ? matchingPanel(suggestion.id, suggestion.refs, suggestion.key) : null;
        const slot = suggestion.route==='assets' ? assetsCardState.slots.get(suggestion.cardType) : null;
        const target = suggestion.refs.asset, instanceKey = target && assetCardInstanceKey(assetRefFromKey(target),suggestion.cardType);
        const isBound = !!slot && !!instanceKey && slot.activeInstanceKey===instanceKey;
        if(panel)represented.add(panel.id);if(isBound)represented.add(suggestion.id);
        const context = suggestion.viewLabel || bindings(suggestion.refs).map(name).join(', ');
        append(parent,{key:panel?.id || 'suggest:'+suggestion.key,identity:suggestion.key,type:suggestion.id,label:suggestion.label,detail:[context,suggestion.missing.length?'Needs: '+suggestion.missing.join(', '):''].filter(Boolean).join(' · '),checked:panel ? !panel.closed : isBound&&slot.visible,resources:suggestion.route==='assets'?['complex']:[],action:visible=>{
          if(suggestion.route==='objects') {
            if(panel)objectWorkspace.setVisible(panel.id,visible);
            else if(visible)objectWorkspace.open(suggestion.id,'','side',{keepPickerOpen:true,refs:suggestion.refs,rule:suggestion.rule});
          } else if(visible)bindAssetPropertySlot(suggestion.cardType,assetRefFromKey(target),{selectTarget:false});
          else if(isBound)slot.visible=false;
        }});
      };
      const properties = suggestions.filter(s => s.ready && s.role === 'property');
      if (properties.length) {
        heading('Properties');
        if (selectedKeys.length < 2) properties.forEach(s => appendSuggestion(s));
        else {
          const byAsset = new Map(selectedKeys.map(key => [key, []]));
          const other = [];
          for (const suggestion of properties) {
            const refs = bindings(suggestion.refs);
            const used = selectedKeys.filter(key => refs.includes(key));
            if (used.length === selectedKeys.length) appendSuggestion(suggestion);
            else if (used.length === 1) byAsset.get(used[0]).push(suggestion);
            else other.push(suggestion);
          }
          other.forEach(s => appendSuggestion(s));
          if ([...byAsset.values()].some(items => items.length)) {
            const details = document.createElement('details');
            details.className = 'workspace-existing-panels';
            details.dataset.individualProperties = '';
            details.open = !!individualOpen;
            details.append(Object.assign(document.createElement('summary'), { textContent: 'Individual properties' }));
            for (const [key, items] of byAsset) {
              if (!items.length) continue;
              heading(name(key), details);
              items.forEach(s => appendSuggestion(s, details));
            }
            options.append(details);
          }
        }
      }
      for(const [label,items] of [['More inputs needed',suggestions.filter(s=>!s.ready&&s.role==='property')],['Open / display',suggestions.filter(s=>s.role==='display')],['View settings',suggestions.filter(s=>s.role==='view')]]) {
        if(items.length){heading(label);items.forEach(s => appendSuggestion(s));}
      }
      if(selected.length&&!suggestions.length)options.appendChild(Object.assign(document.createElement('p'),{className:'workspace-card-context',textContent:'No additional panels for this selection.'}));
      const existing=allPanels.filter(panel=>!panel.definition.input&&!represented.has(panel.id));
      const nativeExisting=NATIVE_ASSET_CARD_TYPES.filter(type=>assetsCardState.slots.get(type)?.activeInstanceKey&&!represented.has('asset:'+type));
      if(existing.length||nativeExisting.length) {
        const details=document.createElement('details');details.className='workspace-existing-panels';details.open=panelManagerOpen;
        details.appendChild(Object.assign(document.createElement('summary'),{textContent:'Existing panels ('+(existing.length+nativeExisting.length)+')'}));
        details.addEventListener('toggle',()=>{if(details.isConnected)panelManagerOpen=details.open;});options.append(details);
        existing.forEach(panel=>append(details,{key:panel.id,type:panel.definition.id,label:panelLabel(panel),checked:!panel.closed,action:visible=>objectWorkspace.setVisible(panel.id,visible)}));
        nativeExisting.forEach(type=>{const slot=assetsCardState.slots.get(type),instance=assetsCardState.instances.get(slot.activeInstanceKey),card=ASSET_CARD_REGISTRY[type];append(details,{key:'asset:'+type,label:card.targetLabels?.[instance?.targetRef?.kind]||card.label,detail:instance?name(assetKey(instance.targetRef)):'',checked:slot.visible,action:visible=>{slot.visible=visible;}});});
      }
      const closedDocked=[...dockedPanels.values()].filter(record=>record.location==='hidden'&&record.id!==DESIGN_LAB_ID);
      if(closedDocked.length){heading('Closed panels');closedDocked.forEach(record=>append(options,{key:record.id,label:record.entry.definition.label,checked:false,action:visible=>{if(visible)placeDockedPanel(record,'side');}}));}
      if(designLab?.active) append(options,{key:'design-lab',label:'Design Lab',checked:!document.getElementById('workspace-design-lab')?.hidden,action:visible=>{if(visible)designLab.open();else {const record=dockedPanels.get(DESIGN_LAB_ID);if(record)placeDockedPanel(record,'hidden');}}});
      heading('Workspace');
      if (!canvases.has('assets') && !dockedPanels.has('assets')) append(options,{key:'assets',label:'Assets',checked:false,action:()=>openCanvas('assets')});
      append(options,{key:'importExport',label:'Import / Export',checked:importExportSlot.visible,action:visible=>{
        importExportSlot.visible = assetState.cards.importExport = visible;
        const dock = dockedPanels.get('dock:workspace-io-card');
        if (dock) placeDockedPanel(dock, visible ? 'side' : 'hidden');
      }});
      if(focusedOption)[...options.querySelectorAll('input')].find(input=>input.dataset.optionIdentity===focusedOption)?.focus({preventScroll:true});
    } finally { renderingCardPicker=false; }
  }

  function closeCardPicker() {
    const picker = $('#workspace-card-picker'); if (picker.hidden) return false;
    const individual = picker.querySelector('[data-individual-properties]');
    if (individual) individual.open = false;
    picker.hidden = true; $('#workspace-add-card').setAttribute('aria-expanded', 'false'); return true;
  }

  function openCardPicker() {
    const picker = $('#workspace-card-picker'), button = $('#workspace-add-card'), rect = button.getBoundingClientRect();
    picker.hidden = false; renderCardPicker();picker.style.left = `${Math.max(8, Math.min(rect.right - 310, window.innerWidth - 318))}px`; picker.style.top = `${Math.max(8, Math.min(rect.bottom + 7, window.innerHeight - picker.offsetHeight - 8))}px`;
    button.setAttribute('aria-expanded', 'true');
    $('#workspace-card-options input')?.focus({ preventScroll: document.body.hasAttribute('data-tutorial-guide') });
  }

  function workspaceOwnedAssetCards() {
    return Array.from($('#workspace-cards').children).filter((card) =>
      !card.hidden && (card.classList.contains('workspace-assets-inspector-card') || !!card.dataset.assetCardSlot));
  }
  function workspaceOwnedCardKey(card) {
    return card?.dataset?.workspaceOwnedChrome || card?.dataset?.assetCardSlot || '';
  }
  function syncWorkspaceOwnedCardSlot(card) {
    const slot = workspaceOwnedCardSlot(workspaceOwnedCardKey(card));
    if (!slot || !card?.classList?.contains('workspace-assets-inspector-card')) return;
    slot.visible = !card.hidden;
    slot.collapsed = card.classList.contains('collapsed');
    slot.pinned = card.classList.contains('is-pinned');
    slot.displayMode = card.dataset.cardWideState || 'normal';
    assetState.cards[slot.cardType] = slot.visible;
  }
  function syncWorkspaceOwnedCardOrder() {
    workspaceOwnedAssetCards().forEach((card, order) => {
      const slot = workspaceOwnedCardSlot(workspaceOwnedCardKey(card)) || assetsCardState.slots.get(workspaceOwnedCardKey(card));
      if (slot) slot.order = order;
    });
    updateAssetPropertySlotOrder();
    refreshWorkspaceOwnedCardChrome();
  }
  function workspaceOwnedCardActionState(card) {
    const cards = workspaceOwnedAssetCards(), index = cards.indexOf(card);
    return { canMoveUp: index > 0, canMoveDown: index >= 0 && index < cards.length - 1 };
  }
  function refreshWorkspaceOwnedCardChrome() {
    const cards = workspaceOwnedAssetCards();
    cards.forEach((card) => {
      const state = workspaceOwnedCardActionState(card);
      card.querySelector?.('[data-workspace-card-action="move-up"]')?.toggleAttribute('disabled', !state.canMoveUp);
      card.querySelector?.('[data-workspace-card-action="move-down"]')?.toggleAttribute('disabled', !state.canMoveDown);
    });
    NATIVE_ASSET_CARD_TYPES.forEach((cardType) => assetsCardState.slots.get(cardType)?.rendererSession?.editor?.refreshCardDock?.());
  }
  function moveWorkspaceOwnedCard(card, delta) {
    const cards = workspaceOwnedAssetCards(), index = cards.indexOf(card), other = cards[index + delta];
    if (!other) return false;
    card.parentElement.insertBefore(card, delta < 0 ? other : other.nextSibling);
    syncWorkspaceOwnedCardOrder();
    return true;
  }
  function applyWorkspaceOwnedSlotPresentation(card, key) {
    const slot = workspaceOwnedCardSlot(key);
    if (!card || !slot) return;
    card.classList.toggle('collapsed', !!slot.collapsed);
    card.classList.toggle('is-pinned', !!slot.pinned);
    card.dataset.cardWideState = slot.displayMode || 'normal';
    card.querySelector('.card-head')?.setAttribute('aria-expanded', String(!slot.collapsed));
    card.querySelector('.card-pin-btn')?.setAttribute('aria-pressed', String(!!slot.pinned));
  }
  function installWorkspaceOwnedCardChrome(card, key, options = {}) {
    if (!card || card.dataset.workspaceOwnedChrome) return;
    card.dataset.workspaceOwnedChrome = key;
    const head = card.querySelector('.card-head'); if (!head) return;
    if (!head.querySelector('.drag-handle')) head.insertBefore(Object.assign(document.createElement('span'), { className: 'drag-handle', textContent: '⋮⋮' }), head.firstChild).setAttribute('aria-hidden', 'true');
    const tools = Object.assign(document.createElement('span'), { className: 'workspace-card-tools' });
    // Cards without "move to main" keep an empty slot so pin / ↑ / ↓ / × line up across cards.
    if (!(options.actions || []).some(([actionKey]) => actionKey === 'move-area')) {
      const spacer = Object.assign(document.createElement('span'), { className: 'workspace-card-tool workspace-card-tool-spacer' });
      spacer.setAttribute('aria-hidden', 'true'); tools.appendChild(spacer);
    }
    const hide = () => {
      if (options.hide) { options.hide(); refreshWorkspaceOwnedCardChrome(); renderCardPicker(); return; }
      const slot = workspaceOwnedCardSlot(key); if (!slot) return;
      slot.visible = false; assetState.cards[key] = false; renderInspector(); renderCardPicker(); refreshWorkspaceOwnedCardChrome();
    };
    [...(options.actions || []), ['move-up', 'Move up', '↑', () => moveWorkspaceOwnedCard(card, -1)], ['move-down', 'Move down', '↓', () => moveWorkspaceOwnedCard(card, 1)], ['hide', 'Hide card', '×', hide]].forEach(([actionKey, label, glyph, action]) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', className: 'workspace-card-tool', textContent: glyph, title: label });
      button.dataset.workspaceCardAction = actionKey;
      button.setAttribute('aria-label', label);
      ['pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach((type) => button.addEventListener(type, (event) => event.stopPropagation()));
      button.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); action(); }); tools.appendChild(button);
    });
    head.appendChild(tools);
    applyWorkspaceOwnedSlotPresentation(card, key);
  }

  function shouldToggleWorkspaceOwnedCard(event, card) {
    if (event.target.closest('.workspace-card-tools, .drag-handle')) return false;
    if (!card.dataset.workspaceCardDragSuppressed) return true;
    delete card.dataset.workspaceCardDragSuppressed;
    return false;
  }

  function cloneWorkspaceDragPreview(source, nested=false) {
    const sourceRoot=source.getRootNode();
    if(!nested&&sourceRoot instanceof ShadowRoot){
      const host=document.createElement('section'),root=host.attachShadow({mode:'open'}),content=document.createElement('div');content.className='workspace-card-inspector';
      for(const css of sourceRoot.querySelectorAll('style'))root.append(css.cloneNode(true));
      content.append(cloneWorkspaceDragPreview(source,true));root.append(content);return host;
    }
    const clone = source.cloneNode(false);
    for (const child of source.childNodes) clone.appendChild(cloneWorkspaceDragPreview(child,true));
    // Native calculator cards live in shadow roots, which cloneNode omits.
    if (source.shadowRoot) {
      const shadow = clone.attachShadow({ mode: 'open' });
      for (const child of source.shadowRoot.childNodes) shadow.appendChild(cloneWorkspaceDragPreview(child,true));
    }
    if (source instanceof HTMLInputElement || source instanceof HTMLTextAreaElement || source instanceof HTMLSelectElement) clone.value = source.value;
    if (source instanceof HTMLInputElement) clone.checked = source.checked;
    if (source instanceof HTMLCanvasElement) {
      try { clone.getContext('2d')?.drawImage(source, 0, 0); } catch (_) {}
    }
    return clone;
  }

  function enableWorkspaceOwnedCardDragging() {
    const container = $('#workspace-cards');
    if (!container || container.dataset.workspaceOwnedDragReady) return;
    container.dataset.workspaceOwnedDragReady = 'true';
    document.querySelector('.math-workspace-layout').addEventListener('pointerdown', (event) => {
      const path = event.composedPath?.() || [event.target];
      const tab = path.find(node=>node?.dataset?.canvasTab);
      const handle = tab || path.find((node) => node?.classList?.contains('drag-handle'));
      const objectNode = path.find(node => node?.dataset?.objectPanel);
      const panel = objectWorkspace?.panels.get(tab?.dataset.canvasTab||objectNode?.dataset.objectPanel);
      const topCard = path.find(node=>node?.dataset?.dockedPanel||node?.parentElement===container&&(node.classList?.contains('workspace-assets-inspector-card')||node.dataset?.assetCardSlot));
      const card = tab?.closest('.workspace-canvas-tab-group') || objectNode || topCard;
      if (!handle || !card || event.button !== 0) return;
      let spec = panel ? null : dockedPanels.get(tab?.dataset.canvasTab||topCard?.dataset.dockedPanel);
      if(!panel&&!spec){
        if(tab)spec={id:tab.dataset.canvasTab,source:'canvas'};
        else if(topCard)spec={id:'dock:'+inspectorNodeKey(topCard),source:'sidebar',key:inspectorNodeKey(topCard)};
        else return;
      }
      const id=panel?.id||spec.id,tabs=$('#workspace-canvas-tabs');
      const rect = card.getBoundingClientRect();
      const drag = { startX: event.clientX, startY: event.clientY, active: false, ghost: null, placeholder: null, pane: null, target: null, beforeTab:null };
      const display = card.style.display, pointerId = event.pointerId;
      const clearPane = () => { drag.pane?.removeAttribute('data-panel-drop'); drag.pane = null; };
      const move = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        if (!drag.active && Math.hypot(moveEvent.clientX - drag.startX, moveEvent.clientY - drag.startY) < 4) return;
        moveEvent.preventDefault();
        if (!drag.active) {
          drag.active = true;
          drag.ghost = cloneWorkspaceDragPreview(card);
          drag.ghost.id = 'workspace-card-drag-ghost';
          drag.ghost.removeAttribute('data-object-panel');
          drag.ghost.removeAttribute('data-docked-panel');
          drag.ghost.setAttribute('aria-hidden', 'true');
          drag.ghost.inert = true;
          Object.assign(drag.ghost.style, { position: 'fixed', width: `${rect.width}px`, height: `${rect.height}px`, margin: '0', zIndex: '9999', pointerEvents: 'none', opacity: '.88', boxShadow: '0 8px 32px rgba(0,0,0,.22)', overflow: 'hidden', transition: 'none' });
          document.body.appendChild(drag.ghost);
          drag.placeholder = document.createElement('div');
          drag.placeholder.className = 'workspace-card-drop-placeholder';
          drag.placeholder.setAttribute('aria-hidden', 'true');
          drag.placeholder.style.height = `${tab?240:rect.height}px`;
          container.append(drag.placeholder);drag.placeholder.hidden=true;
          drag.tabMarker=document.createElement('div');drag.tabMarker.className='workspace-tab-drop-placeholder';drag.tabMarker.setAttribute('aria-hidden','true');
          if(tab)card.style.opacity='.4';else card.style.display = 'none';
          document.body.classList.add('card-dragging');
        }
        drag.ghost.style.left = `${rect.left + moveEvent.clientX - drag.startX}px`;
        drag.ghost.style.top = `${rect.top + moveEvent.clientY - drag.startY}px`;
        const target = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
        clearPane();drag.tabMarker.remove();
        drag.target = target?.closest('#workspace-canvas-tabs') ? 'tabs' : target?.closest('[data-pane]') ? 'main' : target?.closest('.workspace-inspector') ? 'side' : null;
        drag.placeholder.hidden = drag.target !== 'side';
        if(drag.target==='tabs'){
          const groups=[...tabs.children].filter(group=>group!==card&&group.querySelector('[data-canvas-tab]'));
          const before=groups.find(group=>{const box=group.getBoundingClientRect();return moveEvent.clientY<box.top||moveEvent.clientY<=box.bottom&&moveEvent.clientX<box.left+box.width/2;});
          drag.beforeTab=before?.querySelector('[data-canvas-tab]').dataset.canvasTab||null;
          tabs.insertBefore(drag.tabMarker,before||tabs.querySelector(':scope > [data-workspace-add-tab]'));return;
        }
        if (drag.target === 'main') {
          drag.pane = target.closest('[data-pane]');
          drag.pane.setAttribute('data-panel-drop', 'true');
          return;
        }
        if (drag.target !== 'side') return;
        const siblings = [...container.children].filter(item=>item!==card&&item!==drag.placeholder&&!item.hidden&&item.getBoundingClientRect().height>0);
        const before = siblings.find((item) => {
          const rect = item.getBoundingClientRect();
          return moveEvent.clientY < rect.top + rect.height / 2;
        });
        if (before) container.insertBefore(drag.placeholder, before); else container.appendChild(drag.placeholder);
      };
      const finish = (finishEvent) => {
        if (finishEvent.pointerId !== pointerId) return;
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', finish);
        document.removeEventListener('pointercancel', finish);
        window.removeEventListener('blur', cancel);
        document.removeEventListener('keydown', escape);
        if (drag.active) {
          const destination = drag.pane;
          clearPane();
          drag.ghost.remove();
          drag.tabMarker.remove();card.style.display = display;card.style.opacity='';
          document.body.classList.remove('card-dragging');
          card.dataset.workspaceCardDragSuppressed = 'true';
          suppressCanvasClickUntil=Date.now()+500;
          // A restricted tutorial can veto a tab drop before it changes the layout.
          if (finishEvent.type === 'pointerup' && (!tab || tab.dispatchEvent(new CustomEvent('workspace-tab-drop', {
            bubbles: true, cancelable: true, detail: destination
          })))) {
            if (drag.target === 'tabs'||drag.target === 'main' && destination) {
              if(destination)focusedPane=destination.dataset.pane;
              if(panel){if(panel.location!=='main')objectWorkspace.move(panel,'main');else selectCanvasTab(id, !!destination);}
              else if(canvases.has(id))selectCanvasTab(id, !!destination);
              else placeDockedPanel(createDockedPanel(spec),'main');
              if(drag.target==='tabs')reorderCanvasTabs(id,drag.beforeTab);
            } else if (drag.target === 'side') {
              let node;
              if(panel && panel.location!=='side')objectWorkspace.move(panel,'side',{before:drag.placeholder});
              else if(panel)node=panel.node;
              else if(!tab&&spec.source==='sidebar'&&!dockedPanels.has(id))node=card;
              else{const record=createDockedPanel(spec);placeDockedPanel(record,'side');node=record.node;}
              if(node)container.insertBefore(node, drag.placeholder);
            }
          }
          drag.placeholder.remove();
          syncWorkspaceOwnedCardOrder();
          refreshWorkspaceOwnedCardChrome();
          setTimeout(() => delete card.dataset.workspaceCardDragSuppressed, 0);
        }
      };
      const cancel = () => finish({ pointerId, type: 'pointercancel' });
      const escape = (keyEvent) => { if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); cancel(); } };
      document.addEventListener('pointermove', move, { passive: false });
      document.addEventListener('pointerup', finish);
      document.addEventListener('pointercancel', finish);
      window.addEventListener('blur', cancel);
      document.addEventListener('keydown', escape);
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  function initialiseWorkspaceOwnedCardShells() {
    const container = $('#workspace-cards');
    if (!container) return;
    // Input and Import / Export use the same shared CalculatorCards chrome as
    // native calculator cards; the workspace dock only adds move/hide actions.
    window.CalculatorCards?.init?.({ root: container, side: [], enforceInitial: false });
    if (!container.dataset.workspaceOwnedSlotSyncReady) {
      container.dataset.workspaceOwnedSlotSyncReady = 'true';
      const sync = (event) => {
        const card = event.target.closest?.('.workspace-assets-inspector-card');
        if (!card) return;
        setTimeout(() => { syncWorkspaceOwnedCardSlot(card); refreshWorkspaceOwnedCardChrome(); }, 0);
      };
      container.addEventListener('click', sync);
      container.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') sync(event); });
    }
    workspaceOwnedAssetCards().forEach(syncWorkspaceOwnedCardSlot);
    syncWorkspaceOwnedCardOrder();
    refreshWorkspaceOwnedCardChrome();
  }

  function ensureAssetsView() {
    if (assetState.view) return assetState.view;
    const view = document.createElement('section');
    view.className = 'workspace-assets-view'; view.tabIndex = 0; view.setAttribute('aria-label', 'Assets explorer');
    view.innerHTML = `<span class="workspace-assets-count" data-assets-count aria-live="polite"></span>
      <div class="workspace-assets-content" data-assets-content role="listbox" aria-label="Mathematical assets" aria-multiselectable="true"></div>`;
    const content = view.querySelector('[data-assets-content]');
    view.addEventListener('contextmenu', handleAssetsContextMenu); content.addEventListener('pointerdown', beginAssetMarquee);
    content.addEventListener('dblclick', event => {
      if (content.dataset.assetsEmpty === 'empty' && !event.target.closest('button,a')) content.querySelector('[data-empty-create-variant="none"] [data-assets-create]')?.click();
    });
    view.addEventListener('keydown', handleAssetKeydown);
    assetState.view = view;
    renderAssets();
    return view;
  }

  function mountAssetInput(panel, record) {
    const instance = ensureAssetInputInstance(assetRef(record));
    const form = document.createElement('form');
    form.className = 'workspace-card-form';
    form.dataset.assetsEditor = '';
    form.noValidate = true;
    form.innerHTML = `
        <label class="workspace-field workspace-field-inline"><span class="input-label">Name</span><input class="workspace-control workspace-code-control" data-assets-name type="text" maxlength="80" spellcheck="false"></label>
        <label class="workspace-field workspace-field-inline"><span class="input-label">Type</span><select class="workspace-control" data-assets-subtype></select></label>
        <div class="workspace-form-fields" data-assets-fields></div>
        <p class="workspace-status" data-assets-editor-status role="status" aria-live="polite"></p>
        <div class="workspace-io-actions" data-assets-conflict-actions hidden><button type="button" class="btn btn-ghost" data-assets-resolve="draft">Save my version</button><button type="button" class="btn btn-ghost" data-assets-resolve="saved">Load saved version</button></div>
    `;
    const name = form.querySelector('[data-assets-name]'), subtype = form.querySelector('[data-assets-subtype]');
    subtype.replaceChildren(...ASSET_SUBTYPES[record.kind].map(([value, label]) => new Option(label, value)));
    const autosave = Object.assign(document.createElement('span'), { className: 'workspace-autosave-status' });
    autosave.dataset.assetsAutosaveStatus = '';
    panel.title.after(autosave);
    panel.controls.append(form);
    panel.name = name;
    panel.assetInput = instance;
    Object.assign(instance, { form, autosave, panel });
    instance.rendererEpoch += 1;

    const capture = options => captureAssetInputDraftFromForm(instance, options);
    const commit = () => {
      capture({ schedule: false });
      flushAssetInputInstance(instance);
    };
    form.querySelectorAll('[data-assets-resolve]').forEach(button => button.addEventListener('click', () => {
      if (button.dataset.assetsResolve === 'draft') capture({ schedule: false });
      resolveAssetInputConflict(instance, button.dataset.assetsResolve);
    }));
    window.CalculatorInputSettings.listenEditable(name, 'input', () => capture({ immediate: false }), { commitHandled: true });
    form.addEventListener('change', event => {
      if (event.target === subtype) {
        const type = subtype.value, loader = window.MathWorkspaceLoader;
        const resources = window.MathWorkspaceObjects.assetResources({ kind: record.kind, type });
        const task = 'asset-subtype:' + panel.id;
        if (loader?.needs(resources)) {
          const epoch = instance.rendererEpoch;
          loader.perform(task, resources, subtype.selectedOptions[0].textContent, () => {
            acceptAssetInputAsyncResult(instance.key, epoch, instance.taskGeneration, () => {
              if (form.isConnected && subtype.value === type) subtype.dispatchEvent(new Event('change', { bubbles: true }));
            });
          }, error => status(error.message, 'error'));
          return;
        }
        loader?.cancel(task);
        capture({ immediate: true, type });
        renderAssetInputFields(instance);
        renderAssetInputStatus(instance);
      } else if (event.target.matches('select[data-assets-field],input[type="checkbox"][data-assets-field],input[type="radio"][data-assets-field]')) {
        capture({ immediate: true });
        if (['operation','differentialWedge','role'].includes(event.target.dataset.assetsField)) {
          renderAssetInputFields(instance);
          renderAssetInputStatus(instance);
        }
      }
    });
    form.addEventListener('focusout', event => {
      if (!event.target.matches('[data-assets-name],[data-assets-field],[data-assets-reference],[data-assets-tensor-exponent],[data-assets-divisor-class]')) return;
      commit();
    });
    form.addEventListener('keydown', event => {
      // Without a submit button, forms with several text inputs do not submit implicitly.
      if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229
          || !event.target.matches('input:not([readonly]):is([type="text"],[type="number"])')) return;
      event.preventDefault();
      commit();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      commit();
    });
  }

  const ASSET_SUBTYPES = {
    ...meromorphic.subtypes,
    filtration:[['filtration','Filtration']], complex:[['complex','Complex']],
    field: [['field', 'Ring']], 'field-extension':[['field-extension','Field extension']], place:slicing.subtypes.place,
    'mosaic-space':[['mosaic-space','Mosaic Space']], 'mosaic-diagram':[['mosaic-diagram','Mosaic Diagram']],
    knot:[['knot','Knot / Link']], 'dual-graph':[['dual-graph','Graph']],
    ...(slicing?.subtypes || {}),
    dynkin: [['dynkin', 'Marked Dynkin diagram']],
    strands: [['strands', 'Strands']],
    matrix: [['matrix', 'Matrix']],
    number: [['number', 'Number']],
    category: [['category', 'Category']],
    functor: [['functor', 'Functor']],
    young: [['partition', 'Young diagram'], ['generalized', 'Generalized Young diagram']],
    lie: [['simple', 'Lie type']],
    variety: [['abstract', 'Abstract variety'], ['curve', 'Curve'], ['symmetric-product-curve', 'Symmetric product of a curve'], ['abelian', 'Abelian variety'], ['ppav-moduli', 'Moduli of ppav'], ['point', 'Point'], ['projective', 'Projective space'], ['grassmannian', 'Grassmannian'], ['complete-intersection', 'Complete intersection'], ['product', 'Product of varieties'], ['toric', 'Toric variety']],
    sheaf: [['abstract', 'Abstract sheaf'], ['locally-free', 'Locally free sheaf'], ['structure', 'Structure sheaf'], ['tangent', 'Tangent sheaf'], ['cotangent', 'Cotangent sheaf'], ['canonical', 'Canonical sheaf'], ['twist', 'Twist'], ['divisor-line', 'Divisor line bundle'], ['universal-bundle', 'Universal bundle'], ['direct-sum', 'Direct sum'], ['self-direct-sum', 'Self direct sum'], ['self-tensor-product', 'Self tensor product'], ['dual', 'Dual sheaf'], ['internal-hom', 'Internal Hom'], ['ideal-sheaf', 'Ideal sheaf'], ['normal-bundle', 'Normal bundle'], ['conormal-bundle', 'Conormal bundle'], ['relative-tangent', 'Relative tangent'], ['relative-cotangent', 'Relative cotangent'], ['tensor', 'Tensor product'], ['schur', 'Schur functor'], ['map-operation', 'Pullback / pushforward'], ['ses-term', 'Short exact sequence']],
    map: [['ordinary', 'Map of varieties'], ['sheaf', 'Map of sheaves'], ['abel-jacobi', 'Abel–Jacobi map'], ['composition', 'Composition of maps']]
  };
  const texPlainName = (value) => String(value || '').replace(/\\(?:mathcal|mathfrak|mathbf|mathrm|operatorname)\s*\{([^}]*)\}/g, '$1').replace(/[{}$\\]/g, '').replace(/[_^]/g, ' ').replace(/\s+/g, ' ').trim();
  // Display text for titles and menus: TeX Greek letters become the glyphs MathJax shows in Assets ("\Delta" → "Δ").
  const TEX_GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', ell: 'ℓ' };
  const DOUBLE_STRUCK_EXCEPTIONS = { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' };
  const FRAKTUR_EXCEPTIONS = { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' };
  const SUBSCRIPT_NAME_CHARACTERS = {
    '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
    a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ',
    o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ', ə: 'ₔ',
    β: 'ᵦ', γ: 'ᵧ', ρ: 'ᵨ', φ: 'ᵩ', ϕ: 'ᵩ', χ: 'ᵪ'
  };
  const SUBSCRIPT_NAME_DIGITS = '₀₁₂₃₄₅₆₇₈₉';
  const SUPERSCRIPT_NAME_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

  function displayAssetNameScripts(text) {
    const scripts = /(?<!\\)([_^])\s*(\{|[\p{L}\p{N}+=()-]+)/gu;
    let result = '', start = 0;
    for (let match; (match = scripts.exec(text));) {
      const [, marker, token] = match;
      let group = token;
      if (token === '{') {
        const contentStart = scripts.lastIndex;
        let depth = 1, end = contentStart;
        for (; end < text.length && depth; end += 1) {
          if (text[end] === '\\') end += 1;
          else if (text[end] === '{') depth += 1;
          else if (text[end] === '}') depth -= 1;
        }
        if (depth) break;
        group = displayAssetNameScripts(text.slice(contentStart, end - 1));
        scripts.lastIndex = end;
      }
      const digits = marker === '_' ? SUBSCRIPT_NAME_DIGITS : SUPERSCRIPT_NAME_DIGITS;
      const glyphs = Array.from(group, char => /[0-9]/.test(char) ? digits[Number(char)]
        : marker === '_' ? (char === ',' ? ',' : SUBSCRIPT_NAME_CHARACTERS[char]) : ({s:'ˢ','-':'⁻'})[char]);
      result += text.slice(start, match.index);
      result += glyphs.length && glyphs.every(Boolean) ? glyphs.join('') : marker + group;
      start = scripts.lastIndex;
    }
    return result + text.slice(start);
  }

  function plainAssetName(value, { fraktur = true, scripts = fraktur } = {}) {
    let text = String(value || '').replace(/\^\\vee\b/g, '∨')
      .replace(/\s*\\(otimes|oplus|circ|bigwedge)\b\s*/g, (_, op) => ({otimes:'⊗',oplus:'⊕',circ:'∘',bigwedge:'⋀'})[op])
      .replace(/\\([A-Za-z]+)(?![A-Za-z])/g, (match, command) => TEX_GREEK[command] || match);
    text = text.replace(/\\mathbb\s*\{([^{}]*)\}/g, (_, letters) => letters.replace(/[A-Z]/g, letter =>
      DOUBLE_STRUCK_EXCEPTIONS[letter] || String.fromCodePoint(0x1d538 + letter.charCodeAt(0) - 65)));
    if (fraktur) {
      text = text.replace(/\\mathfrak\s*\{([^{}]*)\}/g, (_, letters) => letters.replace(/[A-Za-z]/g, letter => {
        const code = letter.charCodeAt(0);
        return FRAKTUR_EXCEPTIONS[letter] || String.fromCodePoint(code < 97 ? 0x1d504 + code - 65 : 0x1d51e + code - 97);
      }));
    }
    if (!scripts) return texPlainName(text);
    text = text.replace(/\\(?:mathcal|mathfrak|mathbf|mathrm|operatorname)\s*\{([^}]*)\}/g, '$1');
    return displayAssetNameScripts(text).replace(/[{}$\\]/g, '').replace(/\s+/g, ' ').trim();
  }
  // Uniqueness keeps comparing the TeX spelling, so existing names do not start colliding or splitting.
  const canonicalAssetName = (value) => texPlainName(value).toLocaleLowerCase().replace(/\s+/g, '');
  const cloneAssetProperties = (properties) => properties ? JSON.parse(JSON.stringify(properties)) : {};
  const cloneAssetPropertyValue = (value) => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  const ASSET_PROPERTY_FIELDS_BY_KIND = Object.freeze({
    variety: new Set(['homology', 'grassmannianYoungBasis']),
    sheaf: new Set(['homology', 'basis']),
    map: new Set(['homology'])
  });
  const propertyValueEqual = (left, right) => JSON.stringify(left) === JSON.stringify(right);
  function assetRefFromKey(key) {
    const separator = String(key || '').indexOf(':');
    return separator > 0 ? { kind: key.slice(0, separator), id: key.slice(separator + 1) } : { kind: '', id: '' };
  }
  function createAssetPropertyCommand({ sourceRef, revision, before = {}, after = {}, reason = 'homology' } = {}) {
    const beforeObjects = before?.objects || before || {}, afterObjects = after?.objects || after || {};
    const changes = [];
    new Set([...Object.keys(beforeObjects), ...Object.keys(afterObjects)]).forEach((key) => {
      const ref = assetRefFromKey(key), allowed = ASSET_PROPERTY_FIELDS_BY_KIND[ref.kind] || new Set();
      const previous = beforeObjects[key] || {}, current = afterObjects[key] || {}, set = {}, unset = [];
      allowed.forEach((field) => {
        const had = Object.prototype.hasOwnProperty.call(previous, field), has = Object.prototype.hasOwnProperty.call(current, field);
        if (has && (!had || !propertyValueEqual(previous[field], current[field]))) set[field] = cloneAssetPropertyValue(current[field]);
        else if (had && !has) unset.push(field);
      });
      if (Object.keys(set).length || unset.length) changes.push({ ref, propertiesPatch: { set, unset } });
    });
    return { sourceRef: sourceRef ? { kind: sourceRef.kind, id: sourceRef.id } : null, revision, changes, reason };
  }
  let diagnosticCache = { revision: -1, assets: null, loaderRevision: -1, value: {} };
  function assetDiagnostics() {
    synchronizeTopologyAssets();
    synchronizeVarietyAssets();
    synchronizeReferenceDefinitions();
    const loaderRevision=window.MathWorkspaceLoader?.revision;
    if(diagnosticCache.revision!==assetState.snapshot.revision||diagnosticCache.assets!==assetState.snapshot.assets||diagnosticCache.loaderRevision!==loaderRevision){
      diagnosticCache={revision:assetState.snapshot.revision,assets:assetState.snapshot.assets,loaderRevision,value:window.MathWorkspaceDiagnostics?.analyze(assetState.snapshot.assets)||{}};
    }
    return diagnosticCache.value;
  }
  // Definitions name the assets they reference (e.g. "Knot / link on S"); refresh them after a referenced asset is renamed.
  // Definitions are not part of fingerprints, so this never invalidates computed properties.
  const NAMED_REFERENCE_DEFINITION_KINDS=new Set(['mosaic-diagram','knot','dual-graph','field-extension','number','matrix','place','dynkin','strands']);
  NAMED_REFERENCE_DEFINITION_KINDS.add('meromorphic');
  function synchronizeReferenceDefinitions(){
    let changed=false;
    for(const asset of assetState.snapshot.assets){
      if(!NAMED_REFERENCE_DEFINITION_KINDS.has(asset.kind))continue;
      let definition;try{definition=assetDefinitionFor(asset.kind,asset.type,asset.data);}catch(_){continue;}
      if(definition!==asset.definition){asset.definition=definition;changed=true;}
    }
    if(changed)assetState.snapshot.revision++;
  }
  function synchronizeTopologyAssets(){
    const changed=window.MathWorkspaceTopology?.synchronize(assetState.snapshot.assets)||[];
    for(const graph of changed)if(graph.kind==='dual-graph')updateSlicingDimensions(graph,graph);
    if(changed.length){for(const asset of changed){asset.dependencies=assetDependencies(asset.kind,asset.type,asset.data);asset.definition=assetDefinitionFor(asset.kind,asset.type,asset.data);asset.properties={};asset.fingerprint=JSON.stringify({name:asset.name,type:asset.type,data:asset.data,dependencies:asset.dependencies});}assetState.snapshot.revision++;}
  }
  const localAssetSnapshot = () => {synchronizeTopologyAssets();synchronizeVarietyAssets();return { revision: assetState.snapshot.revision, diagnostics: assetDiagnostics(), assets: assetState.snapshot.assets.map((asset) => ({ ...asset, ...(asset.kind === 'matrix' && asset.data.field ? {definition:assetDefinitionFor(asset.kind,asset.type,asset.data)} : {}), ...(asset.sliceViewBaseline?{sliceViewBaseline:cloneAssetProperties(asset.sliceViewBaseline)}:{}), dependencies: (asset.dependencies || []).map((ref) => ({ ...ref })), data: cloneAssetProperties(asset.data), properties: cloneAssetProperties(asset.properties) })), capabilities: { variety: true, young: true, lie: true, sheaf: true, map: true } };};
  const assetMathSignature = (asset) => JSON.stringify({ kind: asset?.kind, type: asset?.type, data: asset?.data || {}, dependencies: asset?.dependencies || [] });
  function invalidateDerivedAssetProperties(record, next) {
    if (!record || assetMathSignature(record) === assetMathSignature(next)) return cloneAssetProperties(record?.properties);
    // Homology rules are mathematical consequences of an object's construction.
    // Retaining them after a structural edit would leave hidden references to an
    // old base or endpoint. Card chrome remains session UI state, not Asset data.
    const properties = cloneAssetProperties(record.properties);
    delete properties.homology;
    return properties;
  }
  function captureAssetInputDraftFromForm(instance, options = {}) {
    const { form } = instance;
    if (instance.deleted || form.querySelector('[data-assets-fields]').dataset.rebuilding === 'true') return false;
    const data = assetEditorData(instance);
    if (options.type && options.type !== instance.draft.type) {
      if (instance.draft.kind === 'sheaf' && GEOMETRIC_HYPOTHESES[options.type]) data.confirmed = false;
      const next = window.MathWorkspaceNumbers.references(instance.draft.kind, options.type);
      for (const spec of window.MathWorkspaceNumbers.references(instance.draft.kind, instance.draft.type).filter(spec => spec.scalar)) {
        if (next.some(item => item.field === spec.field)) continue;
        if (options.type === 'ppav-moduli' && spec.field === 'genus') data.genus = window.MathWorkspaceNumbers.literalValue({data}, spec, assetState.snapshot.assets);
        else delete data[spec.field];
      }
      if (instance.draft.kind === 'variety' && VARIETY_INPUT_FIELDS[options.type]) {
        const defaults = normalizedAssetData('variety', options.type);
        for (const field of VARIETY_INPUT_FIELDS[options.type]) if (!Object.hasOwn(data, field) && Object.hasOwn(defaults, field)) data[field] = defaults[field];
      }
    }
    const draft = cloneInputDraft({
      ...instance.draft,
      name: form.querySelector('[data-assets-name]').value,
      type: options.type || instance.draft.type,
      data
    });
    if (JSON.stringify(draft) === JSON.stringify(instance.draft)) return true;
    return updateAssetInputDraft(instance, draft, options);
  }
  const fieldHtml = (label, name, value = '', type = 'text', options = {}) => `<label class="workspace-field workspace-field-inline"><span class="input-label">${label}</span><input class="workspace-control${type === 'text' ? ' workspace-code-control' : ''}" data-assets-field="${name}" type="${type}" value="${String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"${options.readOnly ? ' readonly aria-readonly="true"' : ''}></label>`;
  const assetByKey = (key, kind = '') => assetState.snapshot.assets.find((asset) => assetKey(asset) === key && (!kind || asset.kind === kind)) || null;
  const DIRECT_SHEAF_TYPES = new Set(['abstract', 'locally-free', 'structure', 'tangent', 'cotangent', 'canonical', 'twist', 'divisor-line', 'universal-bundle']);
  const MAP_BASE_ENDPOINT = { 'ideal-sheaf': 'codomain', 'normal-bundle': 'domain', 'conormal-bundle': 'domain', 'relative-tangent': 'domain', 'relative-cotangent': 'domain' };
  const GEOMETRIC_HYPOTHESES = {
    'ideal-sheaf': 'The map is a closed embedding.',
    'normal-bundle': 'The map is a closed embedding of smooth varieties.',
    'conormal-bundle': 'The map is a closed embedding of smooth varieties.',
    'relative-tangent': 'The map and its target are smooth.',
    'relative-cotangent': 'The map and its target are smooth.'
  };
  function syncTensorAliases(kind, type, data) {
    // Keep legacy binary aliases aligned with the complete factor list.
    if (kind === 'sheaf' && type === 'tensor' && Array.isArray(data.parents)) {
      data.first = data.parents[0] || ''; data.second = data.parents[1] || '';
    }
  }
  const isDirectSheafType = (type) => DIRECT_SHEAF_TYPES.has(type);
  function inferredSheafBase(type,data={}) {return window.MathWorkspaceSheafModel.base({kind:'sheaf',id:'draft',type,data},assetState.snapshot.assets);}
  const nonnegativeInt = (value, fallback = 0) => Number.isFinite(Number(value)) ? Math.max(0, Math.round(Number(value))) : fallback;
  function degreeList(value) {
    return window.MathWorkspaceSheafModel.degrees(value ?? '');
  }
  function completeIntersectionInputParameters(data) {
    const degrees = degreeList(data.degrees), dimension = varietyInteger(data.dimension, 3);
    if (dimension == null || dimension > 15) throw new Error('Dimension must be an integer from 0 to 15.');
    return { degrees, ambientDimension: dimension + degrees.length };
  }
  function changeCompleteIntersectionSlider(control, instance) {
    const form = instance.form, degreesField = form?.querySelector('[data-assets-field="degrees"]');
    if (!degreesField) return;
    let degrees;
    try { degrees = degreeList(degreesField.value); } catch (_) { return; }
    if (control.hasAttribute('data-assets-ci-count')) {
      const count = Number(control.value);
      degrees = Array.from({ length: count }, (_, i) => degrees[i] ?? 2);
    } else degrees[Number(control.dataset.assetsCiDegree)] = Number(control.value);
    // A touch drag leaves focus in the Degrees text. Moving a slider is explicit, so it replaces that draft.
    window.CalculatorInputSettings.syncEditableValue(degreesField, degrees.join(', '), { force: true });
    captureAssetInputDraftFromForm(instance, { immediate: false });
  }
  function syncCompleteIntersectionAmbient(form, ambient) {
    const output = form.querySelector('[data-assets-ci-ambient]');
    output.dataset.assetsCiAmbient = ambient;
    if (ambient === '') { output.replaceChildren(); return; }
    const name = `\\mathbb{P}^{${ambient}}`;
    output.replaceChildren('in ', inlineAssetMath(name, plainAssetName(name)));
  }
  function syncCompleteIntersectionInput(instance, data) {
    const form = instance.form, count = form?.querySelector('[data-assets-ci-count]');
    if (!count) return;
    const degreesField = form.querySelector('[data-assets-field="degrees"]');
    data = data || { dimension: form.querySelector('[data-assets-field="dimension"]').value, degrees: degreesField.value };
    const rows = form.querySelector('[data-assets-ci-degrees]');
    let degrees;
    try { degrees = degreeList(data.degrees); } catch (_) {
      count.disabled = true;
      rows.querySelectorAll('input').forEach(control => { control.disabled = true; });
      syncCompleteIntersectionAmbient(form, '');
      return;
    }
    count.disabled = false;
    window.CalculatorInputSettings.syncEditableValue(count, degrees.length);
    form.querySelector('[data-assets-ci-count-value]').textContent = String(degrees.length);
    // Update rows in place: dragging a slider must retain that control and focus.
    while (rows.children.length > degrees.length) rows.lastElementChild.remove();
    while (rows.children.length < degrees.length) {
      const index = rows.children.length, row = document.createElement('label');
      row.className = 'workspace-field workspace-field-inline';
      row.innerHTML = `<span class="input-label">Degree ${index + 1}</span><span class="workspace-ci-slider"><input class="workspace-control" type="range" min="1" step="1" data-assets-ci-degree="${index}" aria-label="Degree ${index + 1}"><output data-assets-ci-degree-value></output></span>`;
      const slider = row.querySelector('input');
      slider.addEventListener('input', () => changeCompleteIntersectionSlider(slider, instance));
      slider.addEventListener('change', () => changeCompleteIntersectionSlider(slider, instance));
      rows.append(row);
    }
    degrees.forEach((degree, index) => {
      const row = rows.children[index], slider = row.querySelector('input');
      slider.disabled = false; slider.max = String(Math.max(12, degree));
      window.CalculatorInputSettings.syncEditableValue(slider, degree);
      row.querySelector('output').textContent = String(degree);
    });
    let ambient = '';
    try { ambient = completeIntersectionInputParameters(data).ambientDimension; } catch (_) {}
    syncCompleteIntersectionAmbient(form, ambient);
  }
  const DERIVED_VARIETY_DIMENSIONS = new Set(['point', 'curve', 'symmetric-product-curve', 'ppav-moduli', 'grassmannian', 'complete-intersection', 'product', 'toric']);
  const GROUPED_VARIETY_COPY_NAMES = new Set(['complete-intersection', 'ppav-moduli', 'product']);
  const VARIETY_INPUT_FIELDS = {
    abstract: ['dimension'], curve: ['genus'], 'symmetric-product-curve': ['genus', 'power'], abelian: ['dimension'],
    'ppav-moduli': ['genus'], point: [], projective: ['dimension'], grassmannian: ['r', 'n'],
    'complete-intersection': ['dimension', 'ambientDimension', 'degrees'], product: ['first', 'second']
  };
  const VARIETY_CONSTRUCTION_FIELDS = new Set(Object.values(VARIETY_INPUT_FIELDS).flat());
  function varietyInteger(value, fallback, min = 0) {
    const raw = value ?? fallback;
    return String(raw).trim() !== '' && Number.isSafeInteger(Number(raw)) && Number(raw) >= min ? Number(raw) : null;
  }
  // Derived fields are projections of the construction, never editable drafts.
  // This deliberately does not normalize unrelated drafts such as curve genus.
  function derivedVarietyDimension(type,data) {try{return window.MathWorkspaceSheafModel.dimension({kind:'variety',id:'dimension-draft',type,data},assetState.snapshot.assets);}catch(_){return null;}}
  function varietyDimension(asset, visiting = new Set()) {
    if (!asset || visiting.has(assetKey(asset))) return null;
    const next = new Set(visiting); next.add(assetKey(asset));
    return derivedVarietyDimension(asset.type, asset.data || {}, next);
  }
  function defaultVarietyName(type, data = {}) {
    if (type === 'curve') return String(data.genus?.value ?? data.genus)==='1'?'E':'C';
    if (type === 'abelian') return 'A';
    if (type === 'point') return 'p';
    if (type === 'projective') return `\\mathbb{P}^{${data.dimension ?? 3}}`;
    if (type === 'grassmannian') return `\\operatorname{Gr}(${data.r ?? 2},${data.n ?? 4})`;
    if (type === 'ppav-moduli') return `\\mathcal{A}_{${data.genus ?? 2}}`;
    if (type === 'symmetric-product-curve') return `\\operatorname{Sym}^{${data.power ?? 3}}(C)`;
    if (type === 'complete-intersection') {const ds=degreeList(data.degrees??'');return ds.length?`X_{${ds.join(',')}}`:`\\mathbb{P}^{${data.dimension??data.ambientDimension??3}}`;}
    if (type === 'product') return `${assetByKey(data.first, 'variety')?.name || 'X'}\\times ${assetByKey(data.second, 'variety')?.name || 'Y'}`;
    return 'X';
  }
  function nameOperand(name, script = '') {
    const trailing = script && name.slice(name.lastIndexOf(script)).match(/^[_^](?:\{.*\}|\\\w+|\w)$/);
    return /\\(?:oplus|otimes|circ)|\//.test(name) || trailing ? '(' + name + ')' : name;
  }
  function defaultSheafName(type, data) {
    const fallback = '\\mathcal{E}', model = window.MathWorkspaceSheafModel;
    const base = assetByKey(data.base, 'variety'), X = base?.name;
    if (!X || type === 'abstract' || type === 'ses-term') return fallback;
    const O = '\\mathcal{O}_{' + X + '}', k = data.differentialWedge ? data.wedgeDegree ?? 1 : 1;
    if (type === 'structure') return O;
    if (type === 'tangent') return (data.differentialWedge ? '\\bigwedge^{' + k + '}' : '') + '\\mathcal{T}_{' + X + '}';
    if (type === 'cotangent') return '\\Omega^{' + k + '}_{' + X + '}';
    if (type === 'canonical') return 'K_{' + X + '}';
    if (type === 'twist') return O + '(' + (data.twist?.value ?? data.twist ?? 1) + ')';
    if (type === 'divisor-line') return O + '(D)';
    if (type === 'universal-bundle') return base.type === 'grassmannian' ? 'S' : O + '(-1)';
    if (type === 'locally-free') return String(data.rank?.value ?? data.rank) === '1' ? '\\mathcal{L}' : fallback;
    const sheaf = key => assetByKey(key, 'sheaf')?.name;
    const A = sheaf(data.parent), derived = data.exact !== true;
    if (type === 'tensor') {
      const factors = model.tensorParents(data).map(sheaf);
      if (!factors.every(Boolean)) return fallback;
      return factors.map((f,i) => {
        const n = String(data.exponents?.[i] ?? 1);
        return n === '1' ? nameOperand(f) : nameOperand(f,'^') + '^{\\otimes ' + n + '}';
      }).join('\\otimes ') || O;
    }
    if (type === 'direct-sum' || type === 'internal-hom') {
      const a = sheaf(data.first), b = sheaf(data.second);
      if (!a || !b) return fallback;
      if (type === 'direct-sum') return nameOperand(a) + '\\oplus ' + nameOperand(b);
      return (derived ? '\\mathbf{R}' : '') + '\\mathcal{H}om(' + a + ',' + b + ')';
    }
    if (A && type === 'dual') return nameOperand(A,'^') + '^\\vee';
    if (A && type === 'schur') return '\\mathbb{S}_{(' + String(data.partition ?? '2,1').match(/\d+/g)?.join(',') + ')}' + nameOperand(A);
    if (A && type.startsWith('self-')) return nameOperand(A,'^') + (type === 'self-direct-sum' ? '^{\\oplus ' : '^{\\otimes ') + (data.multiplicity ?? 2) + '}';
    const map = assetByKey(data.map,'map');
    if (!map) return fallback;
    let ends;
    try { ends = model.endpoints(map, assetState.snapshot.assets); } catch { return fallback; }
    const C = assetByKey(ends.domain,'variety')?.name, target = assetByKey(ends.codomain,'variety')?.name;
    if (!C || !target) return fallback;
    if (type === 'map-operation' && A) {
      const push = data.operation === 'pushforward', op = push ? (data.proper === false ? '_{!}' : '_{*}') : '^{*}';
      return (derived ? (push ? '\\mathbf{R}' : '\\mathbf{L}') : '') + nameOperand(map.name,op[0]) + op + nameOperand(A);
    }
    const ideal = 'I_{' + C + '}', relative = '_{' + C + '/' + target + '}';
    return ({'ideal-sheaf':ideal, 'conormal-bundle':ideal + '/' + ideal + '^{2}', 'normal-bundle':'\\mathcal{N}' + relative,
      'relative-tangent':'\\mathcal{T}' + relative, 'relative-cotangent':'\\Omega^{1}' + relative})[type] || fallback;
  }
  function synchronizeVarietyAssets() {
    const visited = new Set(), visiting = new Set(); let changed = false;
    const visit = record => {
      if (!record || !['variety','sheaf','map'].includes(record.kind) || visited.has(assetKey(record)) || visiting.has(assetKey(record))) return;
      visiting.add(assetKey(record));
      for (const ref of record.dependencies || []) visit(assetByKey(assetKey(ref)));
      visiting.delete(assetKey(record)); visited.add(assetKey(record));
      const data = { ...record.data };
      if (record.kind === 'variety' && DERIVED_VARIETY_DIMENSIONS.has(record.type)) data.dimension = String(varietyDimension(record) ?? '');
      if (record.kind === 'sheaf' && !isDirectSheafType(record.type)) {
        try { data.base = inferredSheafBase(record.type,data); } catch { data.base = ''; }
      }
      const automatic = record.autoName && record.autoName === record.name;
      const name = automatic ? uniqueDefaultAssetName(record.kind, record.type, assetKey(record), data) : record.name;
      if (name === record.name && data.dimension === record.data?.dimension && data.base === record.data?.base) return;
      if (data.base !== record.data?.base) record.dependencies = assetDependencies(record.kind,record.type,data);
      const next = { ...record, name, data };
      Object.assign(record, { name, ...(automatic ? { autoName: name } : {}), plainName: plainAssetName(name), data,
        definition: assetDefinitionFor(record.kind, record.type, data), properties: invalidateDerivedAssetProperties(record, next) });
      record.fingerprint = JSON.stringify({ name, type: record.type, data, dependencies: record.dependencies });
      const instance = assetInputInstanceForRef(record);
      if (instance && !instance.dirty) {
        instance.draft = inputDraftFromRecord(record);
        if (instance.form) syncAssetInputDerivedFields(instance);
      }
      changed = true;
    };
    assetState.snapshot.assets.forEach(visit);
    for (const a of assetState.snapshot.assets) {
      if (a.kind !== 'meromorphic') continue;
      const name = uniqueDefaultAssetName(a.kind, a.type, assetKey(a), a.data);
      if (a.name === name) { a.autoName = name; continue; }
      if (a.autoName !== a.name) continue;
      Object.assign(a, { name, autoName: name, plainName: plainAssetName(name),
        fingerprint: JSON.stringify({ name, type: a.type, data: a.data, dependencies: a.dependencies }) });
      changed = true;
    }
    if (changed) assetState.snapshot.revision += 1;
  }
  function normalizedAssetData(kind, type, source = {}) {
    source=presentation.split(kind,source).data;
    if (kind === 'variety' && type === 'toric') return slicing.normalize(kind,type,source);
    if (kind==='place') return slicing.placeSource({kind,data:source},assetState.snapshot.assets).data;
    if (OBJECT_INPUT_KINDS.includes(kind)) return window.MathWorkspaceObjects.normalize(kind, type, source);
    const data = window.MathWorkspaceNumbers.normalizeInputs(kind, type, source);
    if (kind === 'variety' && type === 'ppav-moduli' && typeof data.genus === 'object') {
      data.genus = window.MathWorkspaceNumbers.literalValue({data}, window.MathWorkspaceNumbers.references('variety','curve')[0], assetState.snapshot.assets);
      if (!data.genus) throw new Error('Enter a genus value for this variety type.');
    }
    if (kind === 'variety') {
      if (type === 'symmetric-product-curve') data.power = String(data.power??3);
      else if (type === 'ppav-moduli') data.genus = String(data.genus??2);
      else if (type === 'grassmannian') { data.r=String(data.r??2);data.n=String(data.n??4); }
      else if (type === 'complete-intersection') { data.degrees = degreeList(data.degrees ?? '').join(', '); data.ambientDimension = String(data.ambientDimension??3); }
      data.dimension = DERIVED_VARIETY_DIMENSIONS.has(type) ? String(derivedVarietyDimension(type, data) ?? '') : String(data.dimension??3);
    } else if (kind === 'sheaf') {
      const cached=data.workspaceSheafComplex?.payload?.construction;
      if (['tensor','internal-hom','map-operation'].includes(type) && !Object.hasOwn(data,'exact') && cached && (Object.hasOwn(cached,'exact')||Object.hasOwn(cached,'derived'))) data.exact=cached.exact===true||cached.derived===false;
      if (type==='ses-term') data.role ??= 'middle';
      if (type==='map-operation' && !Object.hasOwn(data,'proper') && cached?.type==='pushforward') data.proper=cached.proper===true;
      if (['tangent','cotangent'].includes(type) && data.differentialWedge === true) data.wedgeDegree = String(data.wedgeDegree ?? 1);
      if (type === 'tensor') {
        data.parents = window.MathWorkspaceSheafModel.tensorParents(data);
        data.exponents = window.MathWorkspaceSheafModel.tensorExponents(data);
      }
      syncTensorAliases(kind, type, data);
      if (type === 'twist') data.twist = String(data.twist?.value ?? data.twist ?? 1);
      if (!isDirectSheafType(type)) data.base = inferredSheafBase(type, data);
    }
    return data;
  }
  const ASSET_DRAG_TYPE = 'application/x-math-workspace-asset';
  const escapeHtml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const sesLabels = { sub: 'Subsheaf', middle: 'Middle term', quotient: 'Quotient' };
  function referenceFieldSpecs(kind, type, data = {}) {
    if(kind==='meromorphic')return meromorphic.specs(data);
    if(kind==='complex'||kind==='filtration')return [];
    if(kind==='field')return [{field:'constantField',label:'Constant field',expectedKind:'field',optional:true,requiresField:true}];
    if(kind==='field-extension')return [{field:'base',label:'Base field',expectedKind:'field',requiresField:true},{field:'target',label:'Target field',expectedKind:'field',optional:true,requiresField:true}];
    if(kind==='mosaic-space')return [];
    if(kind==='mosaic-diagram')return [{field:'space',label:'Mosaic space',expectedKind:'mosaic-space'}];
    if(window.MathWorkspaceTopology?.kinds.includes(kind))return [{field:'source',label:'Mosaic Diagram source',expectedKind:'mosaic-diagram',optional:true}];
    if (kind === 'variety' && type === 'toric') return [{field:'fan',label:'Fan',expectedKind:'fan',optional:!!data.cone},{field:'cone',label:'Affine cone',expectedKind:'cone',optional:!!data.fan}];
    if (['dynkin','strands'].includes(kind)) return [{ field: 'lie', label: 'Lie type', expectedKind: 'lie' }];
    if (kind === 'functor') return ['domain', 'codomain'].map(field => ({ field, label: field === 'domain' ? 'Domain' : 'Codomain', expectedKind: 'category' }));
    if (kind === 'number') return window.MathWorkspaceNumbers.references(kind,type);
    if (OBJECT_INPUT_KINDS.includes(kind)) return [];
    if (kind === 'variety' && ['curve','symmetric-product-curve'].includes(type)) return window.MathWorkspaceNumbers?.references(kind,type) || [];
    if (kind === 'variety') return type === 'product' ? [{ field: 'first', label: 'First factor', expectedKind: 'variety' }, { field: 'second', label: 'Second factor', expectedKind: 'variety' }] : [];
    if (kind === 'sheaf') {
      const specs = isDirectSheafType(type) ? [{ field: 'base', label: 'Base variety', expectedKind: 'variety' }] : [];
      if (type === 'tensor') {
        const parents = window.MathWorkspaceSheafModel.tensorParents(data);
        if (!parents.length) specs.push({ field: 'base', label: 'Base variety', expectedKind: 'variety' });
        parents.forEach((_,index)=>specs.push({ field: index === 0 ? 'first' : index === 1 ? 'second' : 'tensorFactor'+index, label: 'Factor '+(index+1), expectedKind: 'sheaf', tensorIndex: index }));
      }
      if (type === 'ses-term') {
        const others = window.MathWorkspaceSheafModel.sesRoles.filter(role => role !== (data.role ?? 'middle'));
        others.forEach((role,i) => specs.push({ field: i ? 'second' : 'first', label: sesLabels[role], expectedKind: 'sheaf' }));
      }
      if (['direct-sum', 'internal-hom'].includes(type)) specs.push(...['first', 'second'].map((field, index) => ({ field, label: index ? 'Second sheaf' : 'First sheaf', expectedKind: 'sheaf' })));
      if (['dual', 'self-direct-sum', 'self-tensor-product', 'schur'].includes(type)) specs.push({ field: 'parent', label: 'Parent sheaf', expectedKind: 'sheaf' });
      if (MAP_BASE_ENDPOINT[type] || type === 'map-operation') specs.push({ field: 'map', label: 'Source map', expectedKind: 'map', ...(GEOMETRIC_HYPOTHESES[type] ? { geometricConfirmation: true } : {}) });
      if(type==='map-operation')specs.push({field:'parent',label:'Source sheaf',expectedKind:'sheaf'});
      return [...specs,...(window.MathWorkspaceNumbers?.references(kind,type)||[])];
    }
    const expectedKind = type === 'sheaf' ? 'sheaf' : type === 'composition' ? 'map' : 'variety';
    return [{ field: 'domain', label: type === 'composition' ? 'First map' : 'Domain', expectedKind }, { field: 'codomain', label: type === 'composition' ? 'Second map' : 'Codomain', expectedKind }];
  }
  function referenceKeys(kind, type, data) {
    if(kind==='meromorphic')return [...new Set(data.refs)];
    if(['complex','filtration','field-extension'].includes(kind))return window.MathWorkspaceStructures.references(kind,data);
    if (slicing?.isAsset({kind,type}) || kind === 'matrix') return slicing.refKeys({kind,type,data});
    return [...new Set([...referenceFieldSpecs(kind, type, data).map((spec) => assetReferenceKey(data, spec)).filter(Boolean),...window.MathWorkspaceSheafModel.references({kind,id:'draft',type,data})])];
  }
  function assetReferenceKey(data, spec) { return Number.isInteger(spec.tensorIndex) ? window.MathWorkspaceSheafModel.tensorParents(data)[spec.tensorIndex] || '' : window.MathWorkspaceNumbers.referenceKey(data, spec); }
  function dataWithReference(data, spec, key) {
    if(spec.refIndex!=null)return meromorphic.replace(data,spec.refIndex,key);
    if (Number.isInteger(spec.tensorIndex)) {
      const next = { ...data, parents: window.MathWorkspaceSheafModel.tensorParents(data) };
      next.parents[spec.tensorIndex] = key; syncTensorAliases('sheaf', 'tensor', next); return next;
    }
    const next = { ...data, [spec.field]: spec.scalar ? { kind: 'reference', ref: key } : key };
    if (spec.geometricConfirmation && data[spec.field] !== key) next.confirmed = false;
    return next;
  }
  function referenceWouldCreateCycle(currentKey, candidateKey, kind, type, data) {
    if (!currentKey || !candidateKey) return false;
    const visiting = new Set();
    const reachesCurrent = (key) => {
      if (key === currentKey) return true;
      if (visiting.has(key)) return false;
      visiting.add(key);
      const asset = assetByKey(key);
      const dependencies = key === currentKey ? referenceKeys(kind, type, data) : (asset?.dependencies || []).map(assetKey);
      return dependencies.some(reachesCurrent);
    };
    return reachesCurrent(candidateKey);
  }
  function referenceEligibility(spec, candidateKey, context) {
    const candidate = assetByKey(candidateKey);
    if (!candidate) return { allowed: false, reason: 'missing' };
    if (spec.requiresField && !window.MathWorkspaceRings.isField(candidate)) return { allowed: false, reason: 'This operation requires a field.' };
    if (spec.scalar) { try { window.MathWorkspaceNumbers.scalar({kind:context.kind,type:context.type,data:dataWithReference(context.data,spec,candidateKey)},spec,assetState.snapshot.assets); } catch(error) { return {allowed:false,reason:error.message}; } }
    if (candidate.kind !== spec.expectedKind) return { allowed: false, reason: 'type' };
    if (candidateKey === context.currentKey) return { allowed: false, reason: 'self' };
    if (spec.distinctFrom && candidateKey && candidateKey === context.data[spec.distinctFrom]) return { allowed: false, reason: 'duplicate' };
    const projected = dataWithReference(context.data, spec, candidateKey);
    if (referenceWouldCreateCycle(context.currentKey, candidateKey, context.kind, context.type, projected)) return { allowed: false, reason: 'cycle' };
    return { allowed: true, asset: candidate };
  }
  // A map fixes the base of its source sheaf. The other term of an exact sequence suggests one.
  function sourceSheafBase(spec, context) {
    const { type, data } = context, assets = assetState.snapshot.assets, model = window.MathWorkspaceSheafModel;
    if (context.kind !== 'sheaf' || spec.expectedKind !== 'sheaf') return '';
    if (type === 'ses-term') return model.base(assetByKey(data[spec.field === 'first' ? 'second' : 'first']), assets);
    if (type !== 'map-operation') return '';
    try { const ends = model.endpoints(assetByKey(data.map), assets); return data.operation === 'pushforward' ? ends.domain : ends.codomain; }
    catch (_) { return ''; }
  }
  function eligibleReferenceAssets(spec, context) {
    const assets = assetState.snapshot.assets, base = context.type === 'map-operation' && sourceSheafBase(spec, context);
    return assets.filter((asset) => referenceEligibility(spec, assetKey(asset), context).allowed
      && (!base || window.MathWorkspaceSheafModel.base(asset, assets) === base));
  }
  function referenceContext(instance) {
    const { kind, type, data } = instance.draft;
    return { kind, type, currentKey: assetKey(instance.targetRef), data: { ...data, ...assetEditorData(instance) } };
  }
  const canCreateReference = (spec,context) => ['variety','sheaf','map'].includes(context.kind) && ['variety','sheaf','map'].includes(spec.expectedKind);
  function referenceFieldHtml(spec, context, controlOnly = false) {
    const selected = assetByKey(assetReferenceKey(context.data, spec),spec.expectedKind);
    const eligible = eligibleReferenceAssets(spec, context);
    const text = selected ? `\\(${escapeHtml(selected.name)}\\)` : `Choose ${spec.expectedKind}…`;
    const label = selected ? `${spec.label}: ${selected.plainName || selected.name}` : `${spec.label}: choose a ${spec.expectedKind}`;
    const control = `<button class="workspace-control workspace-reference-control" type="button" data-assets-reference="${spec.field}"${Number.isInteger(spec.tensorIndex) ? ` data-assets-tensor-index="${spec.tensorIndex}"` : ''} data-assets-reference-value="${selected ? assetKey(selected) : ''}" data-assets-expected-kind="${spec.expectedKind}" data-assets-reference-label="${escapeHtml(spec.label)}" aria-haspopup="listbox" aria-expanded="false" aria-label="${escapeHtml(label)}"${eligible.length || spec.scalar || canCreateReference(spec,context) ? '' : ' disabled'}><span class="workspace-reference-value${selected ? ' workspace-reference-math' : ''}">${text}</span><span class="workspace-reference-arrow" aria-hidden="true">⌄</span></button>`;
    return controlOnly ? control : `<label class="workspace-field workspace-field-inline"><span class="input-label">${spec.label}</span>${control}</label>`;
  }
  function scalarFieldHtml(spec, context) {
    const parameter = window.MathWorkspaceNumbers.input(context.data, spec), literal = parameter.kind !== 'reference';
    const control = literal ? `<input class="workspace-control" type="text" inputmode="numeric" data-scalar-value="${spec.field}" aria-label="${spec.label}" value="${escapeHtml(parameter.value)}" placeholder="Enter an integer">` : referenceFieldHtml(spec, context, true);
    const action = literal ? '' : `<button type="button" class="btn btn-ghost" data-scalar-edit="${spec.field}" aria-label="Edit ${spec.label.toLowerCase()} Number asset"${parameter.ref ? '' : ' disabled'}>Edit</button>`;
    return `<div class="workspace-field workspace-field-inline workspace-scalar-field" role="group" aria-label="${spec.label}"><span class="input-label">${spec.label}</span><div class="workspace-scalar-controls"><select class="workspace-control" data-scalar-mode="${spec.field}" aria-label="${spec.label} input source"><option value="literal"${parameter.kind==='literal'?' selected':''}>Value</option><option value="expression"${parameter.kind==='expression'?' selected':''}>Expression</option><option value="reference"${literal ? '' : ' selected'}>Asset</option></select>${control}${action}</div></div>`;
  }
  function bindScalarField(group, spec, instance) {
    const numbers = window.MathWorkspaceNumbers, mode = group.querySelector('[data-scalar-mode]');
    mode.addEventListener('change', () => {
      const requested=mode.value;mode.value=numbers.input(instance.draft.data,spec).kind;
      captureAssetInputDraftFromForm(instance, { schedule: false });
      mode.value=requested;
      const current = numbers.input(instance.draft.data, spec), saved = numbers.input(assetByKey(assetKey(instance.targetRef)).data, spec);
      const parameter = mode.value !== 'reference' ? { kind: mode.value, value: numbers.literalValue(instance.draft, spec, assetState.snapshot.assets) }
        : saved.kind === 'reference' ? saved : { kind: 'reference', ref: '' };
      if (current.kind === 'reference' && !current.ref && saved.kind === 'literal' && mode.value === 'literal') parameter.value = saved.value;
      updateAssetInputDraft(instance, { data: { [spec.field]: parameter } }, { immediate: true });
      renderAssetInputFields(instance); renderAssetInputStatus(instance);
      instance.form.querySelector(`[data-scalar-mode="${spec.field}"]`)?.focus();
    });
    const value = group.querySelector('[data-scalar-value]');
    if (value) {
      window.CalculatorInputSettings.listenEditable(value, 'input', () => captureAssetInputDraftFromForm(instance, { immediate: false }), { commitHandled: true });
      value.addEventListener('blur', () => { captureAssetInputDraftFromForm(instance, { schedule: false }); flushAssetInputInstance(instance); });
    }
    group.querySelector('[data-scalar-edit]')?.addEventListener('click', () => objectWorkspace.open('number-input', numbers.referenceKey(instance.draft.data, spec), 'side'));
  }
  function inferredBase(draft) {
    try { return window.MathWorkspaceSheafModel.base(draft, assetState.snapshot.assets) || ''; } catch { return ''; }
  }
  function inferredBaseFieldHtml(draft) {
    const key = inferredBase(draft), base = assetByKey(key, 'variety');
    const text = base ? `\\(${escapeHtml(base.name)}\\)` : 'Not determined yet';
    const label = base ? `Base variety inferred from this construction: ${base.plainName || base.name}` : 'Base variety is inferred from this construction';
    return `<label class="workspace-field workspace-field-inline"><span class="input-label">Base variety</span><span class="workspace-control workspace-reference-control workspace-reference-derived" data-derived-base="${escapeHtml(key)}" role="status" aria-label="${escapeHtml(label)}"><span class="workspace-reference-value${base ? ' workspace-reference-math' : ''}">${text}</span></span></label>`;
  }
  function assetInputPanelTitle(record) {
    return { rendered: `\\(${record.name}\\) · Input`, plain: `${record.plainName || plainAssetName(record.name) || record.name} · Input` };
  }
  function syncSesPreview(instance) {
    const preview = instance.form.querySelector('[data-ses-preview]');
    if (!preview) return;
    const terms = window.MathWorkspaceSheafModel.sesTerms(instance.draft.data,assetKey(instance.targetRef));
    const formula = ['0',...terms.map(key=>assetByKey(key)?.name || '{?}'),'0'].join(' \\to ');
    if (preview.dataset.sesPreview === formula) return;
    window.MathJax?.typesetClear?.([preview]);
    preview.dataset.sesPreview = formula;
    preview.textContent = '\\(' + formula + '\\)';
    window.MathJax?.typesetPromise?.([preview]).catch(() => {});
  }
  function refreshAssetInput(panel, record) {
    if (!record) return;
    if (!panel.assetInput) mountAssetInput(panel, record);
    const instance = panel.assetInput, title = assetInputPanelTitle(record);
    if (panel.node.dataset.workspaceLabel !== title.plain || panel.inputTitle !== title.rendered) {
      window.MathJax?.typesetClear?.([panel.title]);
      panel.title.textContent = panel.inputTitle = title.rendered;
      panel.node.dataset.workspaceLabel = title.plain;
      panel.head.setAttribute('aria-label', title.plain);
      window.MathJax?.typesetPromise?.([panel.title]).catch(() => {});
    }
    if (instance.draft.type==='ses-term') syncSesPreview(instance);
    const fields = instance.form.querySelector('[data-assets-fields]');
    if (instance.projectedDraft !== instance.draft && !fields.contains(document.activeElement)) {
      renderAssetInput(instance);
    } else {
      renderAssetInputStatus(instance);
    }
  }
  function unmountAssetInput(panel) {
    const instance = panel.assetInput;
    window.MathWorkspaceLoader?.cancel('asset-subtype:' + panel.id);
    if (!instance) return;
    if (instance.form.contains(assetState.referencePicker?.control)) closeReferencePicker();
    instance.rendererEpoch += 1;
    instance.form = instance.autosave = instance.projectedDraft = instance.panel = null;
  }
  function renderAssetInput(instance) {
    const { form, draft } = instance;
    if (!form || instance.deleted) return;
    window.CalculatorInputSettings.syncEditableValue(form.querySelector('[data-assets-name]'), draft.name);
    form.querySelector('[data-assets-subtype]').value = draft.type;
    renderAssetInputFields(instance);
    renderAssetInputStatus(instance);
  }
  function renderAssetInputFields(instance) {
    const { form, draft } = instance;
    if (!form || instance.deleted) return;
    if (form.contains(assetState.referencePicker?.control)) closeReferencePicker();
    const { kind, type, data: rawData } = draft, currentKey = assetKey(instance.targetRef), record = assetByKey(currentKey);
    const data = { ...normalizedAssetData(kind, type, record?.type === type ? record.data : {}), ...window.MathWorkspaceNumbers.migrateInputs(kind, type, rawData) };
    const fields = form.querySelector('[data-assets-fields]'), context = { kind, type, currentKey, data };
    let html = '';
    instance.projectedDraft = draft;
    if (kind === 'variety') {
      const derivedDimension = DERIVED_VARIETY_DIMENSIONS.has(type);
      const dimension = type === 'complete-intersection' ? data.dimension ?? derivedVarietyDimension(type, data) ?? ''
        : derivedDimension ? derivedVarietyDimension(type, data) ?? '' : data.dimension ?? 3;
      const dimensionField = fieldHtml('Dimension', 'dimension', dimension, 'number', { readOnly: derivedDimension&&type!=='complete-intersection' });
      // The ambient projective space is derived, so it reads as a suffix instead of taking its own row.
      html += type === 'complete-intersection'
        ? dimensionField.replace(/<input[^>]*>/, '<span class="workspace-ci-slider workspace-ci-dimension">$&<output data-assets-ci-ambient></output></span>')
        : dimensionField;
      if (type === 'ppav-moduli') html += fieldHtml('Genus', 'genus', data.genus ?? 2, 'number');
      if (type === 'symmetric-product-curve') html += fieldHtml('Symmetric power m', 'power', data.power ?? 3, 'number');
      if (type === 'grassmannian') html += fieldHtml('r', 'r', data.r ?? 2, 'number') + fieldHtml('n', 'n', data.n ?? 4, 'number');
      if (type === 'complete-intersection') html += `<label class="workspace-field workspace-field-inline"><span class="input-label">Equations</span><span class="workspace-ci-slider"><input class="workspace-control" type="range" min="0" max="8" step="1" value="0" data-assets-ci-count aria-label="Equations"><output data-assets-ci-count-value>0</output></span></label>`
        + fieldHtml('Degrees', 'degrees', data.degrees ?? '')
        + `<div class="workspace-form-fields" data-assets-ci-degrees></div><p class="workspace-card-context">Leave Degrees empty for projective space. For degrees above 12, use the Degrees list (maximum 99).</p>`;
      if(type==='point')html+=`<div class="workspace-form-actions">${['\\{*\\}','pt','p','\\{p\\}'].map(name=>`<button type="button" class="btn btn-ghost" data-point-name="${escapeHtml(name)}">\\(${escapeHtml(name)}\\)</button>`).join('')}</div>`;
      referenceFieldSpecs(kind, type).forEach((spec) => { html += spec.scalar ? scalarFieldHtml(spec, context) : referenceFieldHtml(spec, context); });
    } else if (kind === 'sheaf') {
      const specs = referenceFieldSpecs(kind, type, data);
      specs.filter((spec) => spec.field === 'base').forEach((spec) => { html += referenceFieldHtml(spec, context); });
      if (['tangent','cotangent'].includes(type)) {
        html += `<label class="workspace-check"><input type="checkbox" data-assets-field="differentialWedge"${data.differentialWedge===true?' checked':''}><span>Exterior power</span></label>`;
        if (data.differentialWedge===true) {
          let max=null;try{max=window.MathWorkspaceSheafModel.dimension(assetByKey(data.base),assetState.snapshot.assets);}catch(_){}
          const degree=String(data.wedgeDegree??1);
          const degrees=max==null?[degree]:Array.from({length:max+1},(_,i)=>String(i));
          if(!degrees.includes(degree))degrees.push(degree);
          html += `<label class="workspace-field workspace-field-inline"><span class="input-label">Exterior degree</span><select class="workspace-control" data-assets-field="wedgeDegree"${max==null?' disabled':''}>${degrees.map(value=>`<option value="${escapeHtml(value)}"${degree===value?' selected':''}${max!=null&&Number(value)>max?' disabled':''}>${escapeHtml(value)}${max!=null&&Number(value)>max?' (unavailable)':''}</option>`).join('')}</select></label><p class="workspace-card-context">Exterior degree k means the k-th wedge power, rather than a tensor power. Degree 0 gives the structure sheaf.</p>`;
        }
      }
      if (type === 'divisor-line') {
        let basis=[];try{basis=window.MathWorkspaceSheafModel.divisorBasis(data.base,assetState.snapshot.assets);}catch(error){html+=`<p class="workspace-card-context">${escapeHtml(error.message)}</p>`;}
        const known=new Set(basis.map(d=>d.id)),coefficients=data.divisorCoefficients||{};
        const rows=[...basis,...Object.keys(coefficients).filter(id=>!known.has(id)&&String(coefficients[id]).trim()!=='0').map(id=>({id,plain:id+' (unavailable on this base)',latex:''}))];
        html += rows.map(def=>`<label class="workspace-field workspace-field-inline"><span class="input-label">${def.latex?'\\('+escapeHtml(def.latex)+'\\)':escapeHtml(def.plain)}</span><input class="workspace-control workspace-code-control" type="text" data-assets-divisor-class="${escapeHtml(def.id)}" value="${escapeHtml(coefficients[def.id]??'0')}" aria-label="Coefficient of ${escapeHtml(def.plain||def.id)} in D" autocomplete="off" spellcheck="false"></label>`).join('');
        html += `<p class="workspace-card-context">${rows.length?'Write D in the displayed divisor classes. Coefficients accept integers or fractions; set unavailable classes to 0.':'This base has no known divisor classes; D = 0.'}</p>`;
      }
      if (type === 'twist') html += fieldHtml('Twist r', 'twist', data.twist ?? 1, 'number');
      if(['self-direct-sum','self-tensor-product'].includes(type))html+=fieldHtml('Multiplicity','multiplicity',data.multiplicity??'2');
      if (type === 'ses-term') {
        const choices = window.MathWorkspaceSheafModel.sesRoles.map(role =>
          `<option value="${role}"${data.role===role?' selected':''}>the ${sesLabels[role][0].toLowerCase()+sesLabels[role].slice(1)}</option>`);
        html += `<label class="workspace-field workspace-field-inline"><span class="input-label">This sheaf is</span><select class="workspace-control" data-assets-field="role">${choices.join('')}</select></label>`;
      }
      if (type === 'map-operation') html += `<label class="workspace-field workspace-field-inline"><span class="input-label">Operation</span><select class="workspace-control" data-assets-field="operation"><option value="pullback"${data.operation === 'pushforward' ? '' : ' selected'}>Pullback</option><option value="pushforward"${data.operation === 'pushforward' ? ' selected' : ''}>Pushforward</option></select></label>`;
      specs.filter((spec) => spec.field !== 'base').forEach((spec) => {
        if (type === 'tensor') {
          const index = spec.tensorIndex;
          html += `<div class="workspace-tensor-factor workspace-form-fields" data-assets-tensor-row="${index}">${referenceFieldHtml(spec, context)}<label class="workspace-field workspace-field-inline"><span class="input-label">Exponent</span><input class="workspace-control workspace-code-control" type="text" data-assets-tensor-exponent="${index}" value="${escapeHtml(data.exponents?.[index] ?? '1')}" spellcheck="false" autocomplete="off" aria-label="Exponent for factor ${index+1}"></label><button class="btn btn-ghost" type="button" data-assets-tensor-remove="${index}" aria-label="Remove factor ${index+1}">Remove factor</button></div>`;
        } else html += spec.scalar ? scalarFieldHtml(spec, context) : referenceFieldHtml(spec, context);
      });
      if (type === 'tensor') html += `<div class="workspace-form-actions"><button class="btn btn-ghost" type="button" data-assets-tensor-add${window.MathWorkspaceSheafModel.tensorParents(data).length >= window.MathWorkspaceSheafModel.tensorLimit ? ' disabled' : ''}>Add factor</button><span class="workspace-card-context">${window.MathWorkspaceSheafModel.tensorParents(data).length} / ${window.MathWorkspaceSheafModel.tensorLimit} factors</span></div><p class="workspace-card-context">Exponents accept expressions such as 2 or n + 1. An empty product is the structure sheaf on the selected base.</p>`;
      if (!isDirectSheafType(type) && !(type === 'tensor' && !window.MathWorkspaceSheafModel.tensorParents(data).length)) html += inferredBaseFieldHtml({ kind, type, data });
      if (GEOMETRIC_HYPOTHESES[type]) {
        const confirmed = data.confirmed === true || data.confirmed == null && !!data.workspaceSheafComplex?.payload?.construction;
        html += `<label class="workspace-check"><input type="checkbox" data-assets-field="confirmed"${confirmed ? ' checked' : ''}><span>${GEOMETRIC_HYPOTHESES[type]}</span></label>`;
      }
      if (type === 'ses-term') html += '<div class="workspace-reference-math" data-ses-preview></div>';
      if (type === 'schur') html += fieldHtml('Partition', 'partition', data.partition ?? '2,1');
    } else {
      referenceFieldSpecs(kind, type).forEach((spec) => { html += referenceFieldHtml(spec, context); });
    }
    const optionsOpen = fields.querySelector('.workspace-young-display-options')?.open;
    fields.dataset.rebuilding='true';fields.innerHTML = html;delete fields.dataset.rebuilding;
    if (kind === 'sheaf' && (type === 'map-operation' || type === 'internal-hom')) {
      const { details, controls } = window.MathWorkspaceObjects.displayOptions();
      const push = type === 'map-operation' && data.operation === 'pushforward';
      const letter = push || type === 'internal-hom' ? '𝐑' : '𝐋';
      controls.innerHTML = `<label class="workspace-check"><input type="checkbox" data-assets-field="exact"${data.exact === true ? ' checked' : ''}><span>Omit ${letter}</span></label>`;
      if (push) controls.insertAdjacentHTML('beforeend', `<label class="workspace-check"><input type="checkbox" data-assets-field="proper"${data.proper !== false ? ' checked' : ''}><span>Use <span data-pushforward-symbol></span></span></label>`);
      details.open = !!optionsOpen;
      fields.append(details);
    }
    if (type==='ses-term') syncSesPreview(instance);
    fields.querySelectorAll('[data-point-name]').forEach(button=>button.addEventListener('click',()=>{const name=form.querySelector('[data-assets-name]');window.CalculatorInputSettings.syncEditableValue(name,button.dataset.pointName,{force:true});captureAssetInputDraftFromForm(instance,{immediate:true});}));
    fields.querySelectorAll('input[data-assets-field]:not([readonly]),input[data-assets-tensor-exponent],input[data-assets-divisor-class]').forEach(field => {
      window.CalculatorInputSettings.listenEditable(field, 'input', () => captureAssetInputDraftFromForm(instance, { immediate: false }), { commitHandled: true });
    });
    fields.querySelectorAll('[data-assets-reference]').forEach(control => bindReferenceField(control, instance));
    fields.querySelector('[data-assets-tensor-add]')?.addEventListener('click', () => changeTensorFactors(instance));
    fields.querySelectorAll('[data-assets-tensor-remove]').forEach(button => button.addEventListener('click', () => changeTensorFactors(instance, Number(button.dataset.assetsTensorRemove))));
    const ciCount = fields.querySelector('[data-assets-ci-count]');
    if (ciCount) {
      ciCount.addEventListener('input', () => changeCompleteIntersectionSlider(ciCount, instance));
      ciCount.addEventListener('change', () => changeCompleteIntersectionSlider(ciCount, instance));
      syncCompleteIntersectionInput(instance);
    }
    fields.querySelectorAll('.workspace-scalar-field').forEach(group => bindScalarField(group, referenceFieldSpecs(kind, type).find(spec => spec.field === group.querySelector('[data-scalar-mode]').dataset.scalarMode), instance));
    window.MathJax?.typesetClear?.([fields]);
    window.MathJax?.typesetPromise?.([fields]).catch(() => {});
  }
  function assetEditorData(instance) {
    const { form, draft } = instance, data = {};
    if (draft.kind === 'sheaf' && draft.type === 'tensor' && form.querySelector('[data-assets-tensor-add]')) {
      const previous = window.MathWorkspaceSheafModel.tensorParents(instance?.draft.data || {});
      data.parents = [...form.querySelectorAll('[data-assets-tensor-index]')].map(field => field.dataset.assetsReferenceValue || previous[Number(field.dataset.assetsTensorIndex)] || '');
      data.exponents = [...form.querySelectorAll('[data-assets-tensor-exponent]')].map(field => field.value);
      syncTensorAliases('sheaf', 'tensor', data);
    }
    form.querySelectorAll('[data-assets-field]').forEach((field) => { if (!field.readOnly) data[field.dataset.assetsField] = field.type === 'checkbox' ? field.checked : field.value; });
    if (draft.type==='divisor-line' && form.querySelector('[data-assets-divisor-class]')) {
      data.divisorCoefficients={...(instance?.draft.data.divisorCoefficients||{})};
      form.querySelectorAll('[data-assets-divisor-class]').forEach(field=>{data.divisorCoefficients[field.dataset.assetsDivisorClass]=field.value;});
    }
    form.querySelectorAll('[data-scalar-value]').forEach(field => { data[field.dataset.scalarValue] = { kind: field.closest('.workspace-scalar-field').querySelector('[data-scalar-mode]').value, value: field.value }; });
    if(draft.kind==='variety'&&draft.type==='complete-intersection'){
      try { data.ambientDimension = String(completeIntersectionInputParameters(data).ambientDimension); } catch (_) {}
    }
    form.querySelectorAll('[data-assets-reference]').forEach((field) => {
      if (field.hasAttribute('data-assets-tensor-index')) return;
      const name = field.dataset.assetsReference, value = field.dataset.assetsReferenceValue || '';
      if (field.closest('.workspace-scalar-field')) { data[name] = { kind: 'reference', ref: value }; return; }
      // Reference controls are replaced when another reference is chosen.  A
      // transient empty button must never erase a value already kept in the
      // draft (notably the other endpoint of a map).
      if (value || !Object.prototype.hasOwnProperty.call(instance?.draft?.data || {}, name)) data[name] = value;
    });
    return data;
  }
  function validateAssetData(kind, type, data, currentKey) {
    if(kind==='meromorphic')return meromorphic.analyze({kind,id:assetRefFromKey(currentKey).id,data},assetState.snapshot.assets);
    if(window.MathWorkspaceTopology?.kinds.includes(kind)){
      const original=assetByKey(currentKey);
      if(data.source&&data.source!==original?.data.source)window.MathWorkspaceTopology.resolve({kind,data},assetState.snapshot.assets);
      return;
    }
    if(kind==='field'){const problems=window.MathWorkspaceStructures.issues({kind,data},assetState.snapshot.assets);if(problems.length)throw new Error(problems.join(' '));}
    if(['complex','filtration','field-extension'].includes(kind)){
      const issues=window.MathWorkspaceStructures.issues({kind,data},assetState.snapshot.assets);if(issues.length)throw new Error(issues.join(' '));return;
    }
    if(window.MathWorkspaceNumbers && (kind==='number'||window.MathWorkspaceNumbers.references(kind,type).some(spec=>spec.scalar&&data[spec.field]))) {
      const candidate={...(assetByKey(currentKey)||{kind,id:'draft',name:'a'}),type,data};
      const assets=[...assetState.snapshot.assets.filter(asset=>assetKey(asset)!==currentKey),candidate];
      if(kind==='number')window.MathWorkspaceNumbers.evaluate(candidate,assets);
      else for(const spec of window.MathWorkspaceNumbers.references(kind,type))if(spec.scalar)window.MathWorkspaceNumbers.scalar(candidate,spec,assets);
    }
    if (slicing?.isAsset({kind,type}) || kind === 'matrix') {
      const candidate={kind,type,data,...assetRefFromKey(currentKey||kind+':draft')};
      for(const spec of slicing.references(candidate)) for(const key of (spec.many?slicing.readRef(data,spec.field)||[]:[slicing.readRef(data,spec.field)])) {
        if (!key) continue;
        if (!assetByKey(key,spec.kind) && !slicing.refKeys(assetByKey(currentKey)||{kind,type,data:{}}).includes(key)) throw new Error('Choose an existing '+spec.label+' asset.');
      }
      const graph=slicing.closure([assetKey(candidate)],[...assetState.snapshot.assets.filter(a=>assetKey(a)!==currentKey),candidate]);
      if(graph.missing.some(text=>text.startsWith('Cyclic'))) throw new Error('Asset references cannot form a cycle.');
      if (['formula','tropical'].includes(kind) && data.ambientDimension <= 8) slicing.math('validate',{asset:candidate,assets:assetState.snapshot.assets});
      return;
    }
    if (['dynkin','strands'].includes(kind)) {
      if (data.lie && !assetByKey(data.lie, 'lie') && assetByKey(currentKey)?.data.lie !== data.lie) throw new Error('Choose an existing Lie type asset.');
      return;
    }
    if (kind === 'functor') {
      for (const field of ['domain', 'codomain']) if (data[field] && !assetByKey(data[field], 'category')) throw new Error('Functor endpoints must reference Category assets.');
      return;
    }
    const context = { kind, type, data, currentKey };
    referenceFieldSpecs(kind, type, data).forEach((spec) => {
      const key = assetReferenceKey(data, spec);
      if (spec.optional && !key) return;
      if (spec.scalar && !key) return;
      const result = referenceEligibility(spec, key, context);
      if (!result.allowed) throw new Error(`${spec.label} must reference an allowed ${spec.expectedKind}.`);
    });
    if (kind === 'variety') {
      if (type === 'complete-intersection' && nonnegativeInt(data.ambientDimension, 0) < degreeList(data.degrees).length) throw new Error('Ambient dimension must be at least the number of defining degrees.');
    } else if (kind === 'sheaf') {
      if (!isDirectSheafType(type) && !assetByKey(data.base, 'variety')) throw new Error('This construction must determine a compatible base variety.');
      if (['direct-sum', 'internal-hom'].includes(type)) {
        const firstBase = assetByKey(data.first, 'sheaf')?.data?.base, secondBase = assetByKey(data.second, 'sheaf')?.data?.base;
        if (!firstBase || firstBase !== secondBase) throw new Error('Both parent sheaves must have the same base variety.');
      }
    }
    const sheafIssues=window.MathWorkspaceSheafModel.issues({kind,id:assetRefFromKey(currentKey||kind+':draft').id,type,data},assetState.snapshot.assets);
    if(sheafIssues.length)throw new Error(sheafIssues.join(' '));
  }
  const cloneInputDraft = (draft) => {
    const data = window.MathWorkspaceNumbers.migrateInputs(draft?.kind, draft?.type, draft?.data || {});
    syncTensorAliases(draft?.kind, draft?.type, data);
    if (draft?.kind === 'variety' && VARIETY_INPUT_FIELDS[draft.type]) {
      for (const field of VARIETY_CONSTRUCTION_FIELDS) if (!VARIETY_INPUT_FIELDS[draft.type].includes(field)) delete data[field];
    }
    if (draft?.kind === 'variety' && DERIVED_VARIETY_DIMENSIONS.has(draft.type)&&draft.type!=='complete-intersection') delete data.dimension;
    return { name: String(draft?.name ?? ''), autoName: draft?.autoName || '', kind: draft?.kind || 'variety', type: draft?.type || 'abstract', data };
  };
  const inputDraftFromRecord = (record) => cloneInputDraft({ name: record?.name || '', autoName: record?.autoName ?? (record?.kind === 'variety' && /^X(?:_\{[1-9]\d*\})?$/.test(record.name) ? record.name : ''), kind: record?.kind || 'variety', type: record?.type || 'abstract', data: record?.data || {} });
  const assetInputDefinition = record => JSON.stringify(inputDraftFromRecord(record),(_key,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
  function createAssetInputInstance(targetRef, record = assetByKey(assetKey(targetRef)), revision = assetState.snapshot.revision) {
    if (!targetRef || !record || assetKey(targetRef) !== assetKey(record)) throw new Error('The Input target no longer exists.');
    const stableRef = Object.freeze(cloneAssetRef(targetRef));
    return {
      key: assetCardInstanceKey(stableRef, 'input'), targetRef: stableRef, cardType: 'input',
      draft: inputDraftFromRecord(record), baseDefinition: assetInputDefinition(record), dirty: false, validation: { valid: true, message: '', field: '' },
      autosaveStatus: 'Saved', taskGeneration: 0, rendererEpoch: 0, baseRevision: revision,
      conflictState: null, debounceTimer: null, maxWaitTimer: null, maxWaitStartedAt: null, deleted: false
    };
  }
  function assetInputInstanceForRef(targetRef, coordinator = assetsCardState) {
    return coordinator.instances.get(assetCardInstanceKey(targetRef, 'input')) || null;
  }
  function balancedLatex(value) {
    let depth = 0, escaped = false;
    for (const char of String(value ?? '')) {
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === '{') depth += 1;
      else if (char === '}' && --depth < 0) return false;
    }
    return depth === 0 && !escaped;
  }
  function validateAssetInputDraft(instance) {
    const record = assetByKey(assetKey(instance?.targetRef));
    if (!instance || instance.deleted || !record) return { valid: false, message: 'The Input target no longer exists.', field: '' };
    const draft = cloneInputDraft(instance.draft), name = draft.name.trim(), currentKey = assetKey(instance.targetRef);
    if (!name) return { valid: false, message: 'An asset name cannot be empty.', field: 'name' };
    if (!balancedLatex(name)) return { valid: false, message: 'The name contains incomplete LaTeX.', field: 'name' };
    if (assetState.snapshot.assets.some((asset) => assetKey(asset) !== currentKey && canonicalAssetName(asset.name) === canonicalAssetName(name))) return { valid: false, message: 'Another asset already has that name.', field: 'name' };
    const numericFields = new Set(['dimension', 'genus', 'power', 'r', 'n', 'ambientDimension', 'rank', 'twist']);
    for (const [field, value] of Object.entries(draft.data)) {
      if (typeof value === 'string' && !balancedLatex(value)) return { valid: false, message: `${field} contains incomplete LaTeX.`, field };
      if (numericFields.has(field) && typeof value !== 'object' && (String(value).trim() === '' || !Number.isFinite(Number(value)) || !Number.isInteger(Number(value)))) return { valid: false, message: `${field} must be a complete integer.`, field };
    }
    if (draft.kind === 'variety' && draft.type === 'complete-intersection') {
      try { completeIntersectionInputParameters(draft.data); }
      catch (error) { return { valid: false, message: error.message, field: '' }; }
    }
    if (draft.kind === 'variety' && !['product', 'toric'].includes(draft.type) && derivedVarietyDimension(draft.type, draft.data) == null) return { valid: false, message: 'The variety parameters must define a valid dimension.', field: '' };
    try {
      const unfinished = { valid: false, unfinished: true, message: '', field: '' };
      let missing = false;
      for (const spec of referenceFieldSpecs(draft.kind, draft.type, draft.data)) {
        const key = assetReferenceKey(draft.data, spec);
        if (key && !referenceEligibility(spec, key, { ...draft, currentKey }).allowed)
          return { valid: false, field: spec.field, message: `${spec.label} must reference an allowed ${spec.expectedKind}.` };
        if (!key && !spec.optional && (!spec.scalar || draft.data[spec.field]?.kind === 'reference')) {
          missing = true;
          if (spec.scalar) delete draft.data[spec.field];
        }
      }
      const data = normalizedAssetData(draft.kind, draft.type, draft.data);
      if (missing) {
        const issues = window.MathWorkspaceSheafModel.issues({ ...draft, data }, assetState.snapshot.assets, true);
        if (issues.length) throw new Error(issues.join(' '));
        return unfinished;
      }
      if(draft.kind==='sheaf'&&draft.type==='divisor-line')data.divisorCoefficients=window.MathWorkspaceSheafModel.divisorCoefficients(data,assetState.snapshot.assets);
      if (draft.kind === 'sheaf' && GEOMETRIC_HYPOTHESES[draft.type] && !data.confirmed && !(data.confirmed == null && data.workspaceSheafComplex?.payload?.construction)) {
        validateAssetData(draft.kind, draft.type, { ...data, confirmed: true }, currentKey);
        return unfinished;
      }
      validateAssetData(draft.kind, draft.type, data, currentKey);
      return { valid: true, message: '', field: '', normalized: { name, autoName: draft.autoName === draft.name ? name : '', kind: draft.kind, type: draft.type, data, dependencies: assetDependencies(draft.kind, draft.type, data) } };
    } catch (error) { return { valid: false, message: error.message, field: '' }; }
  }
  function inputSemanticValue(record) {
    return JSON.stringify({ name: record?.name || '', autoName: record?.autoName || '', kind: record?.kind || '', type: record?.type || '', data: record?.data || {}, dependencies: record?.dependencies || [] });
  }
  function createAssetInputCommitCommand(instance) {
    const validation = validateAssetInputDraft(instance);
    instance.validation = { valid: validation.valid, unfinished: validation.unfinished, message: validation.message, field: validation.field || '' };
    if (!validation.valid) return null;
    return {
      instanceKey: instance.key, targetRef: cloneAssetRef(instance.targetRef), baseRevision: instance.baseRevision,
      baseDefinition: instance.baseDefinition ?? assetInputDefinition(assetByKey(assetKey(instance.targetRef))),
      rendererEpoch: instance.rendererEpoch, taskGeneration: instance.taskGeneration,
      normalized: { ...validation.normalized, data: { ...validation.normalized.data }, dependencies: validation.normalized.dependencies.map(cloneAssetRef) }
    };
  }
  function inputTaskMatches(command, coordinator = assetsCardState) {
    const instance = coordinator.instances.get(command?.instanceKey);
    return !!instance && !instance.deleted && instance.cardType === 'input' && assetKey(instance.targetRef) === assetKey(command.targetRef)
      && instance.rendererEpoch === command.rendererEpoch && instance.taskGeneration === command.taskGeneration;
  }
  function rebaseCleanAssetInputInstances(revision, coordinator = assetsCardState) {
    for (const instance of coordinator.instances.values()) if (instance.cardType === 'input' && !instance.dirty && !instance.conflictState) {
      instance.baseRevision = revision;
      const record=assetByKey(assetKey(instance.targetRef));if(record)instance.baseDefinition=assetInputDefinition(record);
    }
  }
  function updateSlicingDimensions(record, next) {
    const key = assetKey(record), affected = new Set([key]);
    if (!['lie','matrix','roots','weyl','character','lattice','voronoi','cone','fan','polytope','field','place','dual-graph','dynkin'].includes(next.kind)) return affected;
    const oldData=record.data, data=next.data;
    const dimensions=next.kind==='field' ? ['dataType','numberFieldSymbol','numberFieldPolynomial'] : ['family','rank','rows','cols','ambientDimension'];
    if (!['place','lattice','dual-graph','dynkin'].includes(next.kind)&&dimensions.every(field=>oldData[field]===data[field])
      && JSON.stringify(slicing.refKeys(record))===JSON.stringify(slicing.refKeys(next))) return affected;

    const before = assetState.snapshot.assets;
    const projected = before.map(asset => asset === record ? next : asset);
    const index = new Map(projected.map((asset, i) => [assetKey(asset), i]));
    const visited = new Set();
    function reconcile(i) {
      if (visited.has(i)) return;
      visited.add(i);
      const asset = projected[i];
      if (asset.kind === 'dynkin') {
        const lie = projected[index.get(asset.data.lie)];
        const data = lie && window.MathWorkspaceObjects.fitDynkin(asset.data, lie.data);
        if (data && JSON.stringify(data) !== JSON.stringify(asset.data)) projected[i] = { ...asset, data };
        return;
      }
      if (!slicing.isAsset(asset) && asset.kind !== 'matrix') return;
      // Resolve upstream dimensions first, including Lie-derived basis matrices.
      for (const ref of slicing.refKeys(asset)) if (index.has(ref)) reconcile(index.get(ref));
      if(asset.kind==='place') {
        const {data}=slicing.placeSource(asset,projected);
        if(JSON.stringify(data)!==JSON.stringify(asset.data)) projected[i]={...asset,data};
        return;
      }
      const derived = slicing.derivedDimension(asset, projected);
      if (derived?.n == null || derived.n === asset.data.ambientDimension) return;
      const previous = slicing.derivedDimension(before[i], before);
      if (derived.source==='graph-cycles'&&(derived.n<2||derived.n>8))return;
      if (!['graph-cycles','s-units'].includes(derived.source)&&derived.n === previous?.n && derived.sourceKey === previous.sourceKey) return;
      try { projected[i] = { ...asset, data: slicing.resize(asset, derived.n) }; }
      catch (_) { /* Keep the reference and coordinates. Slicing issues report the mismatch. */ }
    }
    projected.forEach((_, i) => reconcile(i));
    next.data = projected[index.get(key)].data;
    projected.forEach((asset, i) => {
      const saved = before[i], assetId = assetKey(asset);
      if (asset === saved || assetId === key) return;
      const { name, type, data, dependencies } = asset;
      Object.assign(saved, {
        data, definition: assetDefinitionFor(asset.kind, type, data),
        properties: invalidateDerivedAssetProperties(saved, asset),
        fingerprint: JSON.stringify({ name, type, data, dependencies })
      });
      affected.add(assetId);
      const input = assetInputInstanceForRef(assetRef(saved));
      if (input && !input.dirty) input.draft = inputDraftFromRecord(saved);
    });
    return affected;
  }
  function commitAssetInputCommand(command, options = {}) {
    const coordinator = options.coordinator || assetsCardState, refresh = options.refresh || ((snapshot, targetRef, affectedAssetKeys) => applyAssetSnapshot(snapshot, targetRef, { affectedAssetKeys }));
    if (!inputTaskMatches(command, coordinator)) return { committed: false, stale: true };
    const instance = coordinator.instances.get(command.instanceKey), record = assetByKey(assetKey(command.targetRef));
    if (!record) return { committed: false, stale: true };
    if (command.baseDefinition !== assetInputDefinition(record)) {
      instance.autosaveStatus = 'Conflict'; instance.conflictState = { expectedRevision: command.baseRevision, actualRevision: assetState.snapshot.revision };
      instance.validation = { valid: true, message: 'This asset was edited elsewhere. Keep your edits or use the saved version.', field: '' };
      return { committed: false, conflict: true };
    }
    const next = { ...record, ...command.normalized };
    next.data=window.MathWorkspaceSheafModel.editedData(record,next.type,next.data);
    const constructionChanged = next.data !== command.normalized.data;
    next.dependencies=assetDependencies(next.kind,next.type,next.data);
    if (inputSemanticValue(record) === inputSemanticValue(next)) {
      instance.dirty = false; instance.autosaveStatus = 'Saved'; instance.conflictState = null; instance.baseRevision = assetState.snapshot.revision;instance.baseDefinition=assetInputDefinition(record);
      return { committed: false, unchanged: true };
    }
    if(record.kind==='frame'&&JSON.stringify(record.data)!==JSON.stringify(next.data))delete record.sliceViewBaseline;
    recordTutorialVarietyEdit(record, next);
    const affectedAssetKeys = updateSlicingDimensions(record, next);
    const staged = {
      ...record, name: next.name, autoName: next.autoName, plainName: plainAssetName(next.name), kind: next.kind, type: next.type,
      typeLabel: ASSET_SUBTYPES[next.kind].find(([value]) => value === next.type)?.[1] || next.kind,
      definition: assetDefinitionFor(next.kind, next.type, next.data), dependencies: next.dependencies, data: next.data,
      properties: invalidateDerivedAssetProperties(record, next)
    };
    staged.fingerprint = JSON.stringify({ name: staged.name, type: staged.type, data: staged.data, dependencies: staged.dependencies, properties: staged.properties });
    Object.assign(record, staged);
    if (constructionChanged) {
      // Invalidation must also reach the draft: another Save or autosave must
      // not republish its old construction after the factors have committed.
      // Keep all editable raw values and their focused controls untouched.
      delete instance.draft.data.construction;
      instance.draft.data.workspaceSheafComplex = copyInput(next.data.workspaceSheafComplex);
    }
    assetState.snapshot.revision += 1;
    assetState.snapshot.capabilities = localAssetSnapshot().capabilities;
    instance.dirty = false; instance.autosaveStatus = 'Saved'; instance.conflictState = null; instance.baseRevision = assetState.snapshot.revision;instance.baseDefinition=assetInputDefinition(record);
    rebaseCleanAssetInputInstances(assetState.snapshot.revision, coordinator);
    refresh(localAssetSnapshot(), command.targetRef, affectedAssetKeys);
    return { committed: true, revision: assetState.snapshot.revision };
  }
  function resolveAssetInputConflict(instance,choice,options={}) {
    const record=assetByKey(assetKey(instance?.targetRef));if(!record||!instance.conflictState||!['draft','saved'].includes(choice))return false;
    cancelAssetInputAutosave(instance,options.coordinator||assetsCardState);
    instance.conflictState=null;instance.baseRevision=assetState.snapshot.revision;instance.baseDefinition=assetInputDefinition(record);
    if(choice==='saved'){
      instance.draft=inputDraftFromRecord(record);instance.dirty=false;instance.validation={valid:true,message:'',field:''};instance.autosaveStatus='Saved';
    }else{instance.autosaveStatus='Editing';flushAssetInputInstance(instance,options);}
    if(!options.coordinator||options.coordinator===assetsCardState){renderAssetInput(instance);renderAssets();}
    return true;
  }
  function clearAssetInputTimers(instance, coordinator = assetsCardState) {
    if (instance?.debounceTimer != null) coordinator.clearTimer(instance.debounceTimer);
    if (instance?.maxWaitTimer != null) coordinator.clearTimer(instance.maxWaitTimer);
    if (instance) { instance.debounceTimer = null; instance.maxWaitTimer = null; instance.maxWaitStartedAt = null; }
  }
  function cancelAssetInputAutosave(instance, coordinator = assetsCardState) {
    if (!instance) return;
    clearAssetInputTimers(instance, coordinator); instance.taskGeneration += 1;
  }
  function renderAssetInputStatus(instance) {
    const record=instance&&assetByKey(assetKey(instance.targetRef)),item=record&&document.querySelector(`[data-asset-key="${assetKey(record)}"]`);
    if(item)syncAssetWarning(record,item);
    const form = instance?.form; if (!form || instance.deleted) return;
    syncAssetInputDerivedFields(instance);
    const message = form.querySelector('[data-assets-editor-status]');
    const diagnosticMessages=record?window.MathWorkspaceDiagnostics?.messages(assetDiagnostics()[assetKey(record)],assetState.snapshot.assets)||[]:[];
    instance.autosave.textContent = instance.autosaveStatus;
    if (message) message.textContent = instance.validation?.message || (diagnosticMessages.length?'⚠ Needs repair: '+diagnosticMessages.join(' '):'');
    form.querySelector('[data-assets-conflict-actions]').hidden=!instance.conflictState;
    form.dataset.autosaveState = instance.autosaveStatus.toLowerCase().replace(/[^a-z]+/g, '-');
    const invalid = instance.validation?.field;
    form.querySelectorAll('[data-assets-name],[data-assets-field],[data-scalar-value],[data-assets-reference]').forEach(field => {
      const key = field.dataset.assetsField || field.dataset.scalarValue || field.dataset.assetsReference || 'name';
      field.setAttribute('aria-invalid', String(!instance.validation?.valid && !instance.validation?.unfinished && (invalid ? invalid === key : key !== 'name' && !field.checked)));
    });
  }
  function drainAssetInputQueue(coordinator = assetsCardState) {
    if (coordinator.inputTaskRunning) return;
    coordinator.inputTaskRunning = true;
    try { while (coordinator.inputTaskQueue.length) coordinator.inputTaskQueue.shift()(); }
    finally { coordinator.inputTaskRunning = false; }
  }
  function queueAssetInputAutosave(instance, rendererEpoch = instance?.rendererEpoch, taskGeneration = instance?.taskGeneration, options = {}) {
    const coordinator = options.coordinator || assetsCardState;
    if (!instance || instance.deleted || instance.rendererEpoch !== rendererEpoch || instance.taskGeneration !== taskGeneration) return false;
    clearAssetInputTimers(instance, coordinator);
    const command = createAssetInputCommitCommand(instance);
    if (!command) { instance.autosaveStatus = instance.validation.unfinished ? 'Unfinished' : 'Invalid draft'; renderAssetInputStatus(instance); return false; }
    instance.autosaveStatus = 'Saving…'; renderAssetInputStatus(instance);
    coordinator.inputTaskQueue.push(() => {
      const result = commitAssetInputCommand(command, { coordinator, refresh: options.refresh });
      renderAssetInputStatus(instance); return result;
    });
    drainAssetInputQueue(coordinator);
    return true;
  }
  function scheduleAssetInputAutosave(instance, options = {}) {
    const coordinator = options.coordinator || assetsCardState, now = coordinator.now();
    if (!instance || instance.deleted) return false;
    if (instance.maxWaitStartedAt == null) instance.maxWaitStartedAt = now;
    if (instance.debounceTimer != null) coordinator.clearTimer(instance.debounceTimer);
    if (instance.maxWaitTimer != null) coordinator.clearTimer(instance.maxWaitTimer);
    const epoch = instance.rendererEpoch, generation = instance.taskGeneration;
    if (options.immediate) return queueAssetInputAutosave(instance, epoch, generation, options);
    instance.debounceTimer = coordinator.setTimer(() => queueAssetInputAutosave(instance, epoch, generation, options), INPUT_AUTOSAVE_DEBOUNCE_MS);
    const remaining = Math.max(0, INPUT_AUTOSAVE_MAX_WAIT_MS - (now - instance.maxWaitStartedAt));
    instance.maxWaitTimer = coordinator.setTimer(() => queueAssetInputAutosave(instance, epoch, generation, options), remaining);
    return true;
  }
  function updateAssetInputDraft(instance, patch, options = {}) {
    if (!instance || instance.deleted) return false;
    instance.taskGeneration += 1;
    const data = { ...instance.draft.data, ...(patch.data || {}) };
    if (instance.draft.kind === 'sheaf' && instance.draft.type === 'tensor' && patch.type && patch.type !== 'tensor') { delete data.parents; delete data.exponents; }
    instance.draft = cloneInputDraft({ ...instance.draft, ...patch, data });
    instance.projectedDraft = instance.draft;
    if (instance.draft.name !== instance.draft.autoName) instance.draft.autoName = '';
    if (instance.draft.autoName && ['variety','sheaf','map'].includes(instance.draft.kind)) {
      const validation = validateAssetInputDraft(instance);
      if (validation.valid) {
        instance.draft.name = uniqueDefaultAssetName(instance.draft.kind, instance.draft.type, assetKey(instance.targetRef), validation.normalized.data);
        instance.draft.autoName = instance.draft.name;
      }
    }
    instance.dirty = true; instance.validation = { valid: true, message: '', field: '' };
    instance.autosaveStatus = instance.conflictState ? 'Conflict' : 'Editing';
    renderAssetInputStatus(instance);
    return options.schedule === false ? true : scheduleAssetInputAutosave(instance, options);
  }
  function syncAssetInputDerivedFields(instance) {
    const { form } = instance;
    const derived = form.querySelector('[data-derived-base]');
    if (derived && derived.dataset.derivedBase !== inferredBase(instance.draft)) {
      const row = derived.closest('label'), parent = row.parentElement;
      window.MathJax?.typesetClear?.([row]);
      row.outerHTML = inferredBaseFieldHtml(instance.draft);
      window.MathJax?.typesetPromise?.([parent.querySelector('[data-derived-base]')]).catch(() => {});
    }
    const { type, data, name, autoName } = instance.draft;
    if (autoName && name === autoName) window.CalculatorInputSettings.syncEditableValue(form.querySelector('[data-assets-name]'), name);
    const omit = (type === 'internal-hom' || type === 'map-operation') && form.querySelector('[data-assets-field="exact"]');
    if (omit) {
      const map = assetByKey(data.map, 'map'), plain = map?.plainName || 'f';
      const symbol = form.querySelector('[data-pushforward-symbol]');
      if (symbol && symbol.dataset.map !== (map?.name || 'f')) {
        symbol.dataset.map = map?.name || 'f';
        symbol.replaceChildren(inlineAssetMath('{' + symbol.dataset.map + '}_*', plain + '_*'));
      }
      const script = symbol ? (data.proper === false ? '_!' : '_*') : '^*';
      const op = type === 'internal-hom' ? 'Hom' : plain + script;
      const letter = symbol || type === 'internal-hom' ? '𝐑' : '𝐋';
      omit.closest('label').title = `Write ${op} instead of ${letter}${op}. The classes do not change.`;
    }
    if (instance.draft.kind !== 'variety') return;
    if(type==='complete-intersection')syncCompleteIntersectionInput(instance, data);
    if (DERIVED_VARIETY_DIMENSIONS.has(type)) {
      const field = form.querySelector('[data-assets-field="dimension"]');
      if (field?.readOnly) window.CalculatorInputSettings.syncEditableValue(field, derivedVarietyDimension(type, data) ?? '');
    }
  }
  function flushAssetInputInstance(instance, options = {}) {
    if (!instance?.dirty || instance.deleted) return false;
    return scheduleAssetInputAutosave(instance, { ...options, immediate: true });
  }
  function ensureAssetInputInstance(targetRef, options = {}) {
    const coordinator = options.coordinator || assetsCardState, target = assetByKey(assetKey(targetRef));
    if (!target) throw new Error('The selected asset no longer exists.');
    const key = assetCardInstanceKey(targetRef, 'input');
    let instance = coordinator.instances.get(key);
    if (!instance) { instance = createAssetInputInstance(targetRef, target); coordinator.instances.set(key, instance); }
    return instance;
  }
  function acceptAssetInputAsyncResult(instanceKey, rendererEpoch, taskGeneration, callback, coordinator = assetsCardState) {
    const instance = coordinator.instances.get(instanceKey);
    if (!instance || instance.deleted || instance.rendererEpoch !== rendererEpoch || instance.taskGeneration !== taskGeneration) return false;
    callback?.(instance); return true;
  }
  function assetDependencies(kind, type, data) {
    return referenceKeys(kind, type, data).map((key) => { const [dependencyKind, id] = key.split(':'); return { kind: dependencyKind, id }; });
  }
  function referenceSpecForControl(control, context) {
    return referenceFieldSpecs(context.kind, context.type, context.data).find((spec) => spec.field === control.dataset.assetsReference) || null;
  }
  function changeTensorFactors(instance, removeIndex = null) {
    const { form } = instance;
    if (instance.deleted || instance.draft.kind !== 'sheaf' || instance.draft.type !== 'tensor') return;
    captureAssetInputDraftFromForm(instance, { schedule: false });
    const data = { ...instance.draft.data }, parents = window.MathWorkspaceSheafModel.tensorParents(data);
    const exponents = parents.map((_,index)=>data.exponents?.[index] ?? '1');
    data.base = inferredSheafBase('tensor', data) || data.base;
    if (removeIndex == null) {
      if (parents.length >= window.MathWorkspaceSheafModel.tensorLimit) return;
      parents.push(''); exponents.push('1');
    } else {
      if (!Number.isInteger(removeIndex) || removeIndex < 0 || removeIndex >= parents.length) return;
      parents.splice(removeIndex, 1); exponents.splice(removeIndex, 1);
    }
    updateAssetInputDraft(instance, { data: { ...data, parents, exponents } }, { immediate: true });
    renderAssetInputFields(instance); renderAssetInputStatus(instance);
    const selector = removeIndex == null ? `[data-assets-tensor-index="${parents.length-1}"]` : parents.length ? `[data-assets-tensor-remove="${Math.min(removeIndex,parents.length-1)}"]` : '[data-assets-reference="base"]';
    form.querySelector(selector)?.focus();
  }
  function referenceDragKey(dataTransfer) {
    try {
      const value = JSON.parse(dataTransfer?.getData(ASSET_DRAG_TYPE) || 'null');
      return value?.kind && value?.id ? assetKey(value) : assetState.draggedAssetKey;
    } catch (_) { return assetState.draggedAssetKey; }
  }
  function markReferenceDrop(control, state) {
    delete control.dataset.dropState;
    if (!state) return;
    control.dataset.dropState = state;
    clearTimeout(control._assetsDropTimer);
    control._assetsDropTimer = setTimeout(() => { if (control.dataset.dropState === state) delete control.dataset.dropState; }, 260);
  }
  function syncPickCandidates(picker) {
    assetState.referencePicker = picker;
    assetState.view?.querySelectorAll('.workspace-asset-item').forEach(item =>
      item.classList.toggle('is-pick-candidate', !!picker?.keys.has(item.dataset.assetKey)));
  }
  function syncReferencePick(picker) {
    syncPickCandidates(picker);
    if (picker && !['variety','map','sheaf'].includes(picker.kind)) return;
    for (const panel of objectWorkspace.panels.values()) {
      if (panel.definition.sheafView && (!picker || !panel.node.hidden && !panel.closed))
        panel.propertyRenderer?.editor.objectIO('pick', picker);
    }
  }
  function closeReferencePicker() {
    const picker = assetState.referencePicker;
    if (!picker) return false;
    picker.control?.setAttribute('aria-expanded', 'false');
    picker.node?.remove(); syncReferencePick(null);
    return true;
  }
  function chooseAssetReference(control, spec, key, instance) {
    if (instance.deleted || !instance.form.contains(control)) return;
    const context = referenceContext(instance);
    if (!referenceEligibility(spec, key, context).allowed) return;
    // `context.data` includes every current reference.  Rebuilding from the
    // clicked control's transient DOM snapshot can omit its sibling (for
    // example, a map's Domain while choosing its Codomain).
    updateAssetInputDraft(instance, { data: dataWithReference(context.data, spec, key) }, { immediate: true });
    closeReferencePicker(); renderAssetInputFields(instance); renderAssetInputStatus(instance);
    instance.form.querySelector(`[data-assets-reference="${CSS.escape(spec.field)}"]`)?.focus();
  }
  function openReferencePicker(control, instance) {
    if (instance.deleted || control.disabled) return;
    if (assetState.referencePicker?.control === control) { closeReferencePicker(); return; }
    closeReferencePicker();
    const context = referenceContext(instance), spec = referenceSpecForControl(control, context);
    if (!spec) return;
    const entries = eligibleReferenceAssets(spec, context), picker = document.createElement('div');
    const choose = key => chooseAssetReference(control, spec, key, instance);
    picker.className = 'workspace-reference-picker'; picker.setAttribute('role', 'listbox'); picker.setAttribute('aria-label', `${spec.label} choices`);
    if (!entries.length && !canCreateReference(spec,context)) picker.appendChild(Object.assign(document.createElement('p'), { className: 'workspace-reference-picker-empty', textContent: `No compatible ${spec.expectedKind} is available.` }));
    entries.forEach((asset) => {
      const option = document.createElement('button'); option.type = 'button'; option.className = 'workspace-reference-option'; option.setAttribute('role', 'option'); option.dataset.assetKey = assetKey(asset); option.setAttribute('aria-selected', String(assetKey(asset) === control.dataset.assetsReferenceValue));
      option.setAttribute('aria-label', `${asset.plainName || asset.name}, ${asset.typeLabel}`);
      option.innerHTML = `<span class="workspace-reference-option-name">\\(${escapeHtml(asset.name)}\\)</span><small>${escapeHtml(asset.typeLabel)}</small>`;
      option.addEventListener('click', () => choose(assetKey(asset)));
      picker.appendChild(option);
    });
    if (canCreateReference(spec,context)) {
      const add = document.createElement('button');
      add.type = 'button'; add.className = 'workspace-reference-option'; add.setAttribute('role','option');
      add.textContent = '+ New ' + spec.expectedKind;
      add.addEventListener('click', () => {
        const base = sourceSheafBase(spec, context);
        const asset = createObjectAsset(spec.expectedKind, base ? { data: { base } } : {});
        chooseAssetReference(control, spec, assetKey(asset), instance);
        const type = window.MathWorkspaceObjects.capabilityFor(asset).modify;
        objectWorkspace.open(type, assetKey(asset), 'side', {owner:instance.panel})?.name?.focus();
      });
      picker.appendChild(add);
    }
    picker.addEventListener('keydown', (event) => {
      const options = Array.from(picker.querySelectorAll('.workspace-reference-option'));
      const index = options.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); closeReferencePicker(); control.focus(); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); options[(index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]?.focus(); }
      else if (event.key === 'Home') { event.preventDefault(); options[0]?.focus(); }
      else if (event.key === 'End') { event.preventDefault(); options.at(-1)?.focus(); }
    });
    document.body.appendChild(picker); control.setAttribute('aria-expanded', 'true');
    syncReferencePick({ node: picker, control, kind: spec.expectedKind, keys: new Set(entries.map(assetKey)), choose });
    const controlRect = control.getBoundingClientRect(), pickerRect = picker.getBoundingClientRect();
    picker.style.left = `${Math.max(6, Math.min(controlRect.left, window.innerWidth - pickerRect.width - 6))}px`;
    picker.style.top = `${Math.max(6, Math.min(controlRect.bottom + 4, window.innerHeight - pickerRect.height - 6))}px`;
    window.MathJax?.typesetPromise?.([picker]).catch(() => {});
    picker.querySelector('.workspace-reference-option[aria-selected="true"], .workspace-reference-option')?.focus();
  }
  function bindReferenceField(control, instance) {
    control.addEventListener('click', () => openReferencePicker(control, instance));
    control.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && closeReferencePicker()) { event.preventDefault(); return; }
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); openReferencePicker(control, instance); }
    });
    const dragResult = (event) => {
      const context = referenceContext(instance), spec = referenceSpecForControl(control, context), key = referenceDragKey(event.dataTransfer);
      return { spec, key, result: spec ? referenceEligibility(spec, key, context) : { allowed: false } };
    };
    control.addEventListener('dragenter', (event) => { const { result } = dragResult(event); markReferenceDrop(control, result.allowed ? 'valid' : 'invalid'); });
    control.addEventListener('dragover', (event) => { const { result } = dragResult(event); markReferenceDrop(control, result.allowed ? 'valid' : 'invalid'); if (result.allowed) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
    control.addEventListener('dragleave', () => markReferenceDrop(control, ''));
    control.addEventListener('drop', (event) => { const { spec, key, result } = dragResult(event); if (!result.allowed) { markReferenceDrop(control, 'invalid'); return; } event.preventDefault(); markReferenceDrop(control, ''); chooseAssetReference(control, spec, key, instance); });
  }
  function assetDefinitionFor(kind, type, data, { scripts = false } = {}) {
    if(meromorphic.kinds.includes(kind))return meromorphic.definition(kind,data,assetState.snapshot.assets);
    const referenceName = key => {
      const asset = assetByKey(key);
      return asset && (scripts ? asset.plainName : plainAssetName(asset.name, { scripts: false }));
    };
    if(kind==='filtration')return 'Filtration · '+data.objects.length+' terms · '+data.direction+' from '+data.startDegree;
    if(kind==='complex')return 'Complex · '+data.objects.length+' terms · '+data.direction+' from '+data.startDegree;
    if(kind==='field-extension')return (referenceName(data.target)||data.generator)+' / '+(referenceName(data.base)||'Choose base field')+' · '+data.polynomial;
    if(kind==='mosaic-space')return data.rows+' × '+data.cols+' · '+data.lattice+' · '+data.boundary;
    // Show referenced assets by their display names, never by internal keys such as "mosaic-space:M8".
    if(kind==='mosaic-diagram')return (data.diagramType==='dual'?'Graph':'Knot / link')+' on '+(referenceName(data.space)||'Choose mosaic space');
    if(kind==='knot')return data.pd.length+' crossings · '+data.circles+' crossing-free circles'+(data.source?' · follows '+(referenceName(data.source)||'a removed source'):' · independent');
    if(kind==='dual-graph')return data.edges.length+(data.edges.length===1?' edge':' edges')+' · genus '+window.MathWorkspaceTopology.graphInfo(data).genus+(data.source?' · follows '+(referenceName(data.source)||'a removed source'):'');
    if (kind === 'number') return (data.hasValue?data.value:'Symbolic number')+' · '+(referenceName(data.field)||'Ring');
    if (kind === 'field') return window.MathWorkspaceObjects.fieldLabel(data);
    if (kind === 'place') {
      const resolved=slicing.placeSource({kind,data},assetState.snapshot.assets);
      return window.MathWorkspacePlaces.label(data,resolved.ring,referenceName(data.field),resolved);
    }
    if (slicing?.isAsset({kind,type})) return kind === 'frame' ? 'Point and full basis in '+(data.dual?'(R^'+data.ambientDimension+')*':'R^'+data.ambientDimension) : kind === 'variety' ? 'Toric variety · '+(data.fan?'fan':'affine cone') : (slicing.labels[kind]||kind)+' in R^'+data.ambientDimension;
    const lieType = key => {
      const lie = assetByKey(key, 'lie');
      return lie ? assetDefinitionFor('lie', '', lie.data).replace(/\d/g, digit => SUBSCRIPT_NAME_DIGITS[digit]) : 'Choose Lie type';
    };
    if (kind === 'dynkin') return lieType(data.lie) + ' · vertices ' + data.vertices.join(', ') + (data.quiver ? ' · quiver' : '');
    if (kind === 'strands') return lieType(data.lie) + ' · ' + data.generators.length + ' generators';
    if (kind === 'matrix') return data.construction ? data.construction.basis+' · '+lieType(data.construction.lie) : data.rows + ' × ' + data.cols + ' · ' + window.MathWorkspaceObjects.fieldLabel(assetByKey(data.field)?.data || data);
    if (kind === 'category') return data.opposite ? 'Opposite category' : 'Category · objects ' + data.objectSymbol;
    if (kind === 'functor') return data.variance + ': ' + (data.domain || '?') + ' → ' + (data.codomain || '?');
    if (kind === 'young') return `${type === 'generalized' ? 'Generalized rows' : 'Partition'} (${data.partition || '∅'})`;
    if (kind === 'lie') return ['A','B','C','D'].includes(data.family) ? `${data.family}${data.rank}` : data.family;
    if (kind === 'variety') {
      if (type === 'projective') return `Projective space of dimension ${data.dimension || 0}`;
      if (type === 'grassmannian') return `Gr(${data.r || '?'}, ${data.n || '?'})`;
      if (type === 'complete-intersection') return `Complete intersection of degrees ${data.degrees || '—'} in ℙ^${data.ambientDimension || '?'}`;
      if (type === 'curve') { const parameter = window.MathWorkspaceNumbers.input(data, window.MathWorkspaceNumbers.references(kind,type)[0]); return `Curve of genus ${parameter.kind === 'literal' ? parameter.value : referenceName(parameter.ref) || '?'}`; }
      return `${ASSET_SUBTYPES.variety.find(([value]) => value === type)?.[1] || 'Variety'} · dimension ${type === 'point' ? 0 : data.dimension || '?'}`;
    }
    if (kind === 'sheaf') return `${ASSET_SUBTYPES.sheaf.find(([value]) => value === type)?.[1] || 'Sheaf'} on ${data.base ? data.base.split(':')[1] : 'a variety'}`;
    return `${ASSET_SUBTYPES.map.find(([value]) => value === type)?.[1] || 'Map'}: ${data.domain ? data.domain.split(':')[1] : '?'} → ${data.codomain ? data.codomain.split(':')[1] : '?'}`;
  }
  function assetDisplayDefinition(asset) {
    const { kind, type, data, definition, typeLabel } = asset;
    // Workspace backups include the stored definition, which uses the legacy spelling.
    if (NAMED_REFERENCE_DEFINITION_KINDS.has(kind) || kind === 'variety' && type === 'curve') {
      return assetDefinitionFor(kind, type, data, { scripts: true });
    }
    return definition || typeLabel;
  }
  async function assetRequest(action, payload = {}) {
    if (action === 'snapshot') return localAssetSnapshot();
    if (action === 'rename') { const record = assetState.snapshot.assets.find((asset) => assetKey(asset) === assetKey(payload.ref)); const name = String(payload.name || '').trim(); if (!record) throw new Error('The selected asset no longer exists.'); if (!name) throw new Error('An asset name cannot be empty.'); if (assetState.snapshot.assets.some((asset) => asset !== record && canonicalAssetName(asset.name) === canonicalAssetName(name))) throw new Error('Another asset already has that name.'); record.autoName = ''; record.name = name; record.plainName = plainAssetName(name); record.fingerprint = JSON.stringify({ name, type: record.type, data: record.data, dependencies: record.dependencies }); assetState.snapshot.revision += 1; const instance = assetInputInstanceForRef(assetRef(record)); if (instance && !instance.dirty) { instance.draft = { ...instance.draft, name, autoName: '' }; instance.baseRevision = assetState.snapshot.revision; instance.autosaveStatus = 'Saved'; } rebaseCleanAssetInputInstances(assetState.snapshot.revision); return localAssetSnapshot(); }
    if (action === 'plan-delete') {
      const selectedKeys = new Set((payload.refs || []).map(assetKey)), deleting = new Set(selectedKeys); let changed = true;
      while (changed) { changed = false; assetState.snapshot.assets.forEach((asset) => { if (!deleting.has(assetKey(asset)) && (asset.dependencies || []).some((ref) => deleting.has(assetKey(ref)))) { deleting.add(assetKey(asset)); changed = true; } }); }
      for(const a of assetState.snapshot.assets)if(a.kind==='meromorphic'&&!selectedKeys.has(assetKey(a)))deleting.delete(assetKey(a));
      const selected = assetState.snapshot.assets.filter((asset) => selectedKeys.has(assetKey(asset))), dependents = assetState.snapshot.assets.filter((asset) => deleting.has(assetKey(asset)) && !selectedKeys.has(assetKey(asset)));
      return { revision: assetState.snapshot.revision, selected, dependents, all: [...selected, ...dependents] };
    }
    if (action === 'commit-delete') {
      if (Number(payload.revision) !== assetState.snapshot.revision) throw new Error('Assets changed while deletion was being confirmed. Review the deletion again.');
      const plan = await assetRequest('plan-delete', payload), deleting = new Set(plan.all.map(assetKey));
      assetState.snapshot.assets = assetState.snapshot.assets.filter((asset) => !deleting.has(assetKey(asset)));
      assetState.snapshot.revision += 1;
      removeAssetInputInstances(deleting);
      rebaseCleanAssetInputInstances(assetState.snapshot.revision);
      return localAssetSnapshot();
    }
    throw new Error('Unknown Assets operation.');
  }

  function commitAssetPropertyCommand(command, refresh = applyAssetSnapshot) {
    if (!command || command.reason !== 'homology') throw new Error('Invalid Asset property command.');
    if (!command.sourceRef || !ASSET_KINDS.includes(command.sourceRef.kind) || !String(command.sourceRef.id || '')) throw new Error('Invalid Asset property command source.');
    if (!Number.isInteger(command.revision) || command.revision !== assetState.snapshot.revision) throw new Error('Asset property command is stale.');
    const source = assetByKey(assetKey(command.sourceRef));
    if (!source || source.kind !== command.sourceRef.kind) throw new Error('Asset property command source no longer exists.');
    if (!Array.isArray(command.changes)) throw new Error('Invalid Asset property changes.');
    const allowedOwners = assetDependencyClosure([assetKey(source)]), seen = new Set(), staged = [];
    for (const change of command.changes) {
      const ref = change?.ref, key = assetKey(ref), record = assetByKey(key);
      if (!ref || !ASSET_KINDS.includes(ref.kind) || !String(ref.id || '') || !record || record.kind !== ref.kind) throw new Error('Asset property command owner no longer exists.');
      if (!allowedOwners.has(key)) throw new Error('Asset property command owner is outside the source dependency graph.');
      if (seen.has(key)) throw new Error('Asset property command repeats an owner.');
      seen.add(key);
      const patch = change.propertiesPatch;
      if (!patch || typeof patch !== 'object' || Array.isArray(patch) || Object.keys(patch).some((field) => !['set', 'unset'].includes(field))) throw new Error('Invalid Asset properties patch.');
      const set = patch.set || {}, unset = patch.unset || [];
      if (!set || typeof set !== 'object' || Array.isArray(set) || !Array.isArray(unset) || new Set(unset).size !== unset.length) throw new Error('Invalid Asset properties patch.');
      const fields = [...Object.keys(set), ...unset], allowed = ASSET_PROPERTY_FIELDS_BY_KIND[ref.kind];
      if (fields.some((field) => !allowed?.has(field)) || Object.keys(set).some((field) => unset.includes(field))) throw new Error('Asset properties patch contains an unapproved field.');
      const next = cloneAssetProperties(record.properties);
      Object.entries(set).forEach(([field, value]) => { next[field] = cloneAssetPropertyValue(value); });
      unset.forEach((field) => { delete next[field]; });
      if (!propertyValueEqual(record.properties || {}, next)) staged.push({ record, next });
    }
    if (!staged.length) return false;
    staged.forEach(({ record, next }) => {
      record.properties = next;
      record.fingerprint = JSON.stringify({ name: record.name, type: record.type, data: record.data, dependencies: record.dependencies, properties: record.properties });
    });
    assetState.snapshot.revision += 1;
    // The command is validated and staged in full before this single atomic
    // mutation/refresh boundary.  Native projections never become owners.
    refresh(localAssetSnapshot(), command.sourceRef);
    return true;
  }
  function captureAndCommitAssetPropertyCommand(session, refresh = applyAssetSnapshot) {
    if (session?.kind === 'assets-property-slot') return handleAssetPropertySessionChange(session, session.bindingToken, refresh);
    if (!session || session.applyingAssets) return false;
    const command = session.editor?.captureAssetProperties?.();
    return command ? commitAssetPropertyCommand(command, refresh) : false;
  }

  function planAssetPropertySlotBinding(cardType, targetRef, coordinator = assetsCardState) {
    cardType=propertyCardType(cardType,targetRef?.kind);
    const card = ASSET_CARD_REGISTRY[cardType], slot = coordinator.slots.get(cardType);
    if (!card?.nativeCardKey || !slot) throw new Error('Unknown Assets Property Card.');
    const target = assetByKey(assetKey(targetRef));
    if (!target || target.kind !== targetRef?.kind) throw new Error('The selected Asset no longer exists.');
    if (!cardSupportsAsset(cardType, target.kind)) throw new Error(`${card.label} is not available for this Asset.`);
    const instanceKey = assetCardInstanceKey(targetRef, cardType);
    return {
      card, slot, target, instanceKey,
      instance: coordinator.instances.get(instanceKey) || createAssetCardInstance(targetRef, cardType),
      isNewInstance: !coordinator.instances.has(instanceKey)
    };
  }

  function updateAssetPropertySlotPresentation(slot, session, cardKey) {
    const presentation = session.editor?.getCardPresentation?.(cardKey);
    if (!presentation) return;
    slot.collapsed = !!presentation.collapsed;
    slot.pinned = !!presentation.pinned;
    slot.displayMode = presentation.displayMode || 'normal';
  }

  function updateAssetPropertyCardTitle(session, card, target) {
    const label=card.targetLabels?.[target.kind]||card.label;
    const mathTitle = `\\(${target.name}\\) · ${label}`;
    const plainTitle = `${target.plainName || target.name} · ${label}`;
    session.editor?.setCardLabel?.(card.nativeCardKey, mathTitle, plainTitle);
    session.cardTitle = { label: plainTitle, assetKey: assetKey(target) };
    const docked = dockedCard(session.inspectorHost);
    if (docked) Object.assign(docked.entry.definition, session.cardTitle);
    if (docked && canvases.has(docked.id)) { renderCanvasTabs(); updateCanvasPaneTitles(); }
  }

  function applyAssetPropertyBindingProjection(session, slot, instance, snapshot, bindingToken) {
    const card = ASSET_CARD_REGISTRY[slot.cardType], target = assetByKey(assetKey(instance.targetRef));
    if (!target || !cardSupportsAsset(slot.cardType, target.kind)) throw new Error('The Property Card target is no longer compatible.');
    session.editor?.setBindingToken?.(bindingToken);
    const messages=window.MathWorkspaceDiagnostics?.messages(snapshot.diagnostics?.[assetKey(target)],snapshot.assets)||[];
    session.dependencyInvalid=!!messages.length;
    const shadow=session.editor?.inspectorShadow;
    if(shadow&&!session.dependencyWarning){
      session.dependencyWarning=document.createElement('section');session.dependencyWarning.className='card workspace-dependency-warning';session.dependencyWarning.setAttribute('role','status');
      (shadow.querySelector('.workspace-card-inspector')||shadow).prepend(session.dependencyWarning);
    }
    if(session.dependencyWarning){session.dependencyWarning.hidden=!messages.length;session.dependencyWarning.textContent='⚠ '+(target.plainName||target.name)+' · Needs repair: '+messages.join(' ');}
    if(messages.length){
      session.editor?.applyAssets?.({...snapshot,assets:[]},null,null);
      session.editor?.listCards?.().forEach(card=>session.editor?.setCardVisible?.(card.key,false));
      return;
    }
    const projected={...snapshot,assets:snapshot.assets.filter(asset=>snapshot.diagnostics?.[assetKey(asset)]?.valid!==false)};
    const applied = session.editor?.applyAssets?.(projected, instance.targetRef, null, {
      cardType: slot.cardType,
      instanceKey: instance.key
    });
    if (applied === false) throw new Error('The Property Card target could not be projected.');
    ASSET_PROPERTY_CARDS.forEach((cardKey) => session.editor?.setCardVisible?.(cardKey, cardKey === card.nativeCardKey && slot.visible));
    if (!session.editor?.focusAssetCard?.(card.nativeCardKey)) throw new Error('This property card is not available for the selected Asset.');
    if (!session.editor?.setCardVisible?.(card.nativeCardKey, slot.visible)) throw new Error('This property card could not be displayed.');
    session.editor?.setCardPresentation?.(card.nativeCardKey, {
      collapsed: !!slot.collapsed,
      pinned: !!slot.pinned,
      displayMode: slot.displayMode || 'normal'
    });
    updateAssetPropertyCardTitle(session, card, target);
  }

  function updateAssetPropertySlotOrder() {
    const host = $('#workspace-cards');
    if (!host) return;
    const children = Array.from(host.children);
    NATIVE_ASSET_CARD_TYPES.forEach((cardType) => {
      const slot = assetsCardState.slots.get(cardType);
      if (slot?.rendererSession) slot.order = children.indexOf(slot.rendererSession.inspectorHost);
    });
  }

  function bindAssetPropertySlot(cardType, targetRef, options = {}) {
    cardType=propertyCardType(cardType,targetRef?.kind);
    const coordinator = options.coordinator || assetsCardState;
    const plan = planAssetPropertySlotBinding(cardType, targetRef, coordinator);
    const slot = plan.slot, session = options.session || ensureAssetsPropertySlotSession(cardType), snapshot = options.snapshot || localAssetSnapshot();
    const oldState = {
      activeInstanceKey: slot.activeInstanceKey,
      recentInstanceKeys: slot.recentInstanceKeys.slice(),
      visible: slot.visible,
      collapsed: slot.collapsed,
      pinned: slot.pinned,
      displayMode: slot.displayMode,
      rendererSession: slot.rendererSession,
      boundInstanceKey: session.boundInstanceKey,
      bindingToken: session.bindingToken
    };
    const oldInstance = coordinator.instances.get(oldState.activeInstanceKey);
    if (slot.rendererSession && slot.rendererSession !== session) throw new Error('The Property Card Slot already has another renderer.');
    if (slot.retargeting || session.applyingAssets) throw new Error('The Property Card Slot is already changing target.');
    if (oldInstance) updateAssetPropertySlotPresentation(slot, session, plan.card.nativeCardKey);

    const bindingToken = `${plan.instanceKey}@${++coordinator.nextBindingToken}`;
    slot.retargeting = true;
    session.applyingAssets = true;
    try {
      slot.visible = true;
      applyAssetPropertyBindingProjection(session, slot, plan.instance, snapshot, bindingToken);
      plan.instance.derivedStale = false;
      if (plan.isNewInstance) coordinator.instances.set(plan.instanceKey, plan.instance);
      if (oldState.activeInstanceKey && oldState.activeInstanceKey !== plan.instanceKey) {
        slot.recentInstanceKeys = [oldState.activeInstanceKey, ...slot.recentInstanceKeys.filter((key) => key !== oldState.activeInstanceKey && key !== plan.instanceKey)];
      }
      slot.activeInstanceKey = plan.instanceKey;
      slot.rendererSession = session;
      slot.bindingEpoch += 1;
      session.boundInstanceKey = plan.instanceKey;
      session.bindingToken = bindingToken;
      // Deprecated observation only; no renderer or command reads these fields.
      assetState.propertySession = session;
      assetState.propertyRef = cloneAssetRef(plan.instance.targetRef);
      if (options.selectTarget !== false) {
        assetState.selected = new Set([assetKey(plan.instance.targetRef)]);
        assetState.anchor = assetKey(plan.instance.targetRef);
      }
    } catch (error) {
      slot.activeInstanceKey = oldState.activeInstanceKey;
      slot.recentInstanceKeys = oldState.recentInstanceKeys;
      slot.visible = oldState.visible;
      slot.collapsed = oldState.collapsed;
      slot.pinned = oldState.pinned;
      slot.displayMode = oldState.displayMode;
      slot.rendererSession = oldState.rendererSession;
      session.boundInstanceKey = oldState.boundInstanceKey;
      session.bindingToken = oldState.bindingToken;
      session.editor?.setBindingToken?.(oldState.bindingToken);
      if (oldInstance) {
        try { applyAssetPropertyBindingProjection(session, slot, oldInstance, snapshot, oldState.bindingToken); }
        catch (_) { session.editor?.setInspectorActive?.(false); }
      } else {
        ASSET_PROPERTY_CARDS.forEach((cardKey) => session.editor?.setCardVisible?.(cardKey, false));
        session.editor?.setInspectorActive?.(false);
      }
      throw error;
    } finally {
      session.applyingAssets = false;
      slot.retargeting = false;
    }

    if (options.promote !== false) {
      session.editor?.prioritizeCard?.(plan.card.nativeCardKey);
      promoteInspectorCard(session.inspectorHost);
    }
    // A card in the main area comes to the front. One whose tab was closed returns to the side.
    const docked = options.render !== false && dockedCard(session.inspectorHost);
    if (docked?.location === 'main') selectCanvasTab(docked.id);
    else if (docked?.location === 'hidden') placeDockedPanel(docked, 'side');
    updateAssetPropertySlotOrder();
    if (options.render !== false) {
      assetsCardState.outerRefreshCount += 1;
      renderAssets();
      renderInspector();
    }
    if (options.focus !== false) session.editor?.focusCard?.(plan.card.nativeCardKey);
    return plan.instance;
  }

  function handleAssetPropertySessionChange(session, emittedBindingToken, refresh = applyAssetSnapshot, coordinator = assetsCardState) {
    if (!session || session.applyingAssets || session.dependencyInvalid) return false;
    const change = emittedBindingToken && typeof emittedBindingToken === 'object'
      ? emittedBindingToken
      : { bindingToken: emittedBindingToken };
    emittedBindingToken = change.bindingToken;
    const slot = coordinator.slots.get(session.cardType);
    if (!slot || slot.retargeting || emittedBindingToken !== session.bindingToken) return false;
    if (change.interaction === 'card-chrome') {
      const syncChrome = () => {
        if (slot.rendererSession && slot.rendererSession !== session) return;
        updateAssetPropertySlotPresentation(slot, session, ASSET_CARD_REGISTRY[session.cardType].nativeCardKey);
        const cardEntry = session.editor?.listCards?.().find((entry) => entry.key === ASSET_CARD_REGISTRY[session.cardType].nativeCardKey);
        if (cardEntry) slot.visible = !!cardEntry.visible;
        if (coordinator === assetsCardState) {
          renderInspector();
          if (!$('#workspace-card-picker')?.hidden) renderCardPicker();
          refreshWorkspaceOwnedCardChrome();
        }
      };
      syncChrome();
      if (coordinator === assetsCardState) setTimeout(syncChrome, 0);
      return false;
    }
    if (!session.boundInstanceKey || slot.activeInstanceKey !== session.boundInstanceKey) return false;
    const instance = coordinator.instances.get(session.boundInstanceKey);
    if (!instance || instance.cardType !== session.cardType) return false;
    const command = session.editor?.captureAssetProperties?.();
    if (!command) return false;
    if (assetKey(command.sourceRef) !== assetKey(instance.targetRef)) return false;
    return commitAssetPropertyCommand(command, refresh);
  }

  function assetPropertyInstanceAffected(instance, affectedAssetKeys) {
    if (!affectedAssetKeys?.size) return true;
    return [...assetDependencyClosure([assetKey(instance.targetRef)])].some((key) => affectedAssetKeys.has(key));
  }
  function markAffectedAssetPropertyInstances(affectedAssetKeys, coordinator = assetsCardState) {
    if (!affectedAssetKeys?.size) return;
    for (const instance of coordinator.instances.values()) {
      if (instance.cardType !== 'input' && assetPropertyInstanceAffected(instance, affectedAssetKeys)) instance.derivedStale = true;
    }
  }
  function reprojectActiveAssetPropertySlots(snapshot, options = {}, coordinator = assetsCardState) {
    NATIVE_ASSET_CARD_TYPES.forEach((cardType) => {
      const slot = coordinator.slots.get(cardType), session = slot?.rendererSession;
      const instance = coordinator.instances.get(slot?.activeInstanceKey);
      if (!slot?.visible || !session || !instance || (options.onlyStale && !instance.derivedStale)) return;
      session.applyingAssets = true;
      try { applyAssetPropertyBindingProjection(session, slot, instance, snapshot, session.bindingToken); }
      catch (error) { status(error?.message || String(error), 'error'); }
      finally { session.applyingAssets = false; }
      instance.derivedStale = false;
    });
  }

  function pruneAssetPropertyBindings(present) {
    for (const [key, instance] of assetsCardState.instances) {
      if (!present.has(assetKey(instance.targetRef))) {
        if (instance.cardType === 'input') { instance.deleted = true; cancelAssetInputAutosave(instance); }
        assetsCardState.instances.delete(key);
      }
    }
    NATIVE_ASSET_CARD_TYPES.forEach((cardType) => {
      const slot = assetsCardState.slots.get(cardType);
      slot.recentInstanceKeys = slot.recentInstanceKeys.filter((key) => assetsCardState.instances.has(key));
      if (slot.activeInstanceKey && !assetsCardState.instances.has(slot.activeInstanceKey)) {
        slot.activeInstanceKey = null;
        slot.visible = false;
        if (slot.rendererSession) {
          slot.rendererSession.boundInstanceKey = null;
          slot.rendererSession.bindingToken = null;
          slot.rendererSession.editor?.setBindingToken?.(null);
          slot.rendererSession.editor?.setInspectorActive?.(false);
        }
      }
    });
  }

  function removeAssetInputInstances(deleting, coordinator = assetsCardState) {
    const keys = deleting instanceof Set ? deleting : new Set(deleting || []);
    for (const [key, instance] of coordinator.instances) {
      if (instance.cardType !== 'input' || !keys.has(assetKey(instance.targetRef))) continue;
      instance.deleted = true; cancelAssetInputAutosave(instance, coordinator); coordinator.instances.delete(key);
    }
  }

  function applyAssetSnapshot(snapshot, activeRef = null, options = {}) {
    if (!snapshot || !Array.isArray(snapshot.assets)) return;
    const now = Date.now(), present = new Set();
    snapshot.assets.forEach((asset) => {
      const key = assetKey(asset); present.add(key); const previous = assetState.metadata.get(key);
      if (!previous) assetState.metadata.set(key, { createdAt: now, modifiedAt: now, order: ++assetState.creationCounter, fingerprint: asset.fingerprint });
      else if (previous.fingerprint !== asset.fingerprint) Object.assign(previous, { modifiedAt: now, fingerprint: asset.fingerprint });
    });
    Array.from(assetState.metadata.keys()).forEach((key) => { if (!present.has(key)) assetState.metadata.delete(key); });
    assetState.selected = new Set(Array.from(assetState.selected).filter((key) => present.has(key)));
    if (!present.has(assetState.anchor)) assetState.anchor = '';
    if (!present.has(assetState.renameKey)) assetState.renameKey = '';
    if (assetState.propertyRef && !present.has(assetKey(assetState.propertyRef))) assetState.propertyRef = null;
    assetState.snapshot = snapshot;
    synchronizeVarietyAssets();
    rebaseCleanAssetInputInstances(snapshot.revision);
    pruneAssetPropertyBindings(present);
    markAffectedAssetPropertyInstances(options.affectedAssetKeys);
    reprojectActiveAssetPropertySlots(localAssetSnapshot(), { onlyStale: !!options.affectedAssetKeys?.size });
    renderAssets(); renderInspector();
    objectWorkspace?.refresh(localAssetSnapshot());
    scheduleDefaultCleanup();
  }

  function defaultAssetRoots() {
    const roots = new Set(), add = key => { if (typeof key === 'string' && key) roots.add(key); };
    // Hidden panels retain their saved bindings so reopening remains lossless.
    for (const panel of objectWorkspace?.panels.values() || []) {
      add(panel.assetKey);
      Object.values(panel.computation?.refs || {}).flat().forEach(add);
    }
    // Current slot bindings survive hiding; historical instances are caches.
    for (const slot of assetsCardState.slots.values()) {
      const instance = assetsCardState.instances.get(slot.activeInstanceKey);
      if (instance?.targetRef) add(assetKey(instance.targetRef));
    }
    for (const instance of assetsCardState.instances.values()) if (instance.dirty) {
      if (instance.targetRef) add(assetKey(instance.targetRef));
      const draft = instance.draft;
      if (draft) { try { referenceKeys(draft.kind, draft.type, draft.data).forEach(add); } catch (_) { /* Keep the model dependency closure for incomplete drafts. */ } }
    }
    return roots;
  }
  function collectUnusedDefaults() {
    if (restoringWorkspace || collectingDefaults || !objectWorkspace) return;
    const unused = new Set(window.MathWorkspaceDefaults.unusedDefaultKeys(assetState.snapshot.assets, defaultAssetRoots()));
    if (!unused.size) return;
    collectingDefaults = true;
    try {
      assetState.snapshot.assets = assetState.snapshot.assets.filter(asset => !unused.has(assetKey(asset)));
      assetState.snapshot.revision += 1;
      removeAssetInputInstances(unused);
      applyAssetSnapshot(localAssetSnapshot(), null, { affectedAssetKeys: unused });
    } finally { collectingDefaults = false; }
  }
  function scheduleDefaultCleanup() {
    if (!objectWorkspace || restoringWorkspace || collectingDefaults || defaultCleanupQueued) return;
    defaultCleanupQueued = true;
    // Finish the current binding/creation transaction before examining owners.
    // This runs before the next user event, without a debounce or timer delay.
    Promise.resolve().then(() => { defaultCleanupQueued = false; collectUnusedDefaults(); });
  }

  function assetDependencyClosure(keys) {
    const pending = [...keys], closure = new Set();
    while (pending.length) {
      const key = pending.pop();
      if (closure.has(key)) continue;
      const asset = assetByKey(key); if (!asset) continue;
      closure.add(key);
      (asset.dependencies || []).forEach((ref) => pending.push(assetKey(ref)));
    }
    return closure;
  }
  function orderedAssets() {
    const entries = assetState.snapshot.assets.filter(asset => assetState.showDefaults || !asset.isDefault), direction = assetState.direction === 'desc' ? -1 : 1;
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    entries.sort((left, right) => {
      const lm = assetState.metadata.get(assetKey(left)) || {}, rm = assetState.metadata.get(assetKey(right)) || {};
      let compared = 0;
      if (assetState.sort === 'name') compared = collator.compare(plainAssetName(left.name, { fraktur: false }) || left.name, plainAssetName(right.name, { fraktur: false }) || right.name);
      else if (assetState.sort === 'type') compared = collator.compare(left.typeLabel, right.typeLabel);
      else if (assetState.sort === 'modified') compared = (lm.modifiedAt || 0) - (rm.modifiedAt || 0);
      else compared = (lm.order || 0) - (rm.order || 0);
      return compared ? compared * direction : (lm.order || 0) - (rm.order || 0);
    });
    return entries;
  }

  const formatAssetTime = (value) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  function syncAssetWarning(asset,item) {
    const key=assetKey(asset),diagnostic=assetDiagnostics()[key],instance=assetInputInstanceForRef(assetRef(asset));
    const messages=window.MathWorkspaceDiagnostics?.messages(diagnostic,assetState.snapshot.assets)||[];
    if(instance?.dirty&&instance.validation?.valid===false&&!instance.validation.unfinished)messages.push('Unsaved draft: '+instance.validation.message);
    if(instance?.conflictState)messages.push('Unsaved edits conflict with the saved version.');
    item.querySelector('.workspace-asset-warning')?.remove();
    item.setAttribute('aria-label',`${asset.plainName||asset.name}, ${asset.typeLabel}${asset.isDefault?', Default asset':''}`);
    if(!messages.length){delete item.dataset.validation;return;}
    const message='Needs repair: '+messages.join(' '),warning=Object.assign(document.createElement('span'),{className:'workspace-asset-warning',textContent:'⚠',title:message});
    warning.setAttribute('role','img');warning.setAttribute('aria-label',message);item.dataset.validation='invalid';
    item.setAttribute('aria-label',item.getAttribute('aria-label')+'. '+message);item.querySelector('.workspace-asset-icon')?.append(warning);
  }
  function createAssetItem(asset) {
    const key = assetKey(asset), meta = assetState.metadata.get(key) || {}, item = document.createElement('div');
    item.className = `workspace-asset-item workspace-asset-${asset.kind}`; item.dataset.assetKey = key; item.dataset.assetKind = asset.kind; item.dataset.assetId = asset.id;
    if (assetState.referencePicker?.keys.has(key)) item.classList.add('is-pick-candidate');
    if (asset.isDefault) item.dataset.defaultAsset = 'true';
    item.draggable = true;
    item.setAttribute('role', assetState.layout === 'details' ? 'row' : 'option'); item.setAttribute('aria-selected', String(assetState.selected.has(key)));
    item.setAttribute('aria-label', `${asset.plainName || asset.name}, ${asset.typeLabel}${asset.isDefault ? ', Default asset' : ''}`); item.tabIndex = assetState.selected.has(key) ? 0 : -1;
    const icon = window.MathWorkspaceAssetIcons.render(asset, assetByKey);
    const name = Object.assign(document.createElement('span'), { className: 'workspace-asset-name', title: asset.name, textContent: `\\(${asset.name}\\)` });
    const type = Object.assign(document.createElement('span'), { className: 'workspace-asset-type', textContent: asset.typeLabel + (asset.isDefault ? ' · Default' : '') });
    const definition = Object.assign(document.createElement('span'), { className: 'workspace-asset-definition', textContent: assetDisplayDefinition(asset) });
    const modified = Object.assign(document.createElement('time'), { className: 'workspace-asset-modified', textContent: formatAssetTime(meta.modifiedAt) });
    if (assetState.renameKey === key) {
      const input = Object.assign(document.createElement('input'), { className: 'workspace-asset-rename', value: asset.name }); input.setAttribute('aria-label', `Rename ${asset.plainName || asset.name}`);
      input.addEventListener('click', (event) => event.stopPropagation()); input.addEventListener('keydown', handleRenameKeydown); input.addEventListener('blur', () => commitAssetRename(key, input.value)); name.replaceChildren(input);
    }
    item.append(icon, name, type, definition, modified);
    syncAssetWarning(asset,item);
    item.addEventListener('click', handleAssetClick);
    item.addEventListener('dblclick', handleAssetDoubleClick);
    item.addEventListener('dragstart', (event) => {
      assetState.draggedAssetKey = key;
      event.dataTransfer?.setData(ASSET_DRAG_TYPE, JSON.stringify(assetRef(asset)));
      event.dataTransfer?.setData('text/plain', plainAssetName(asset.name, { fraktur: false }) || asset.name);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
    });
    item.addEventListener('dragend', () => { assetState.draggedAssetKey = ''; document.querySelectorAll('[data-drop-state]').forEach((target) => { delete target.dataset.dropState; }); });
    return item;
  }

  function openAssetsCreationPicker() { closeAssetsContextMenu(); creationPicker.open(); }

  function renderAssets() {
    renderCardPicker();
    if (!assetState.view) return;
    const content = assetState.view.querySelector('[data-assets-content]'), entries = orderedAssets();
    const hiddenDefaults = assetState.showDefaults ? 0 : assetState.snapshot.assets.filter(asset => asset.isDefault).length;
    assetState.view.querySelector('[data-assets-count]').textContent = `${entries.length} object${entries.length === 1 ? '' : 's'}${hiddenDefaults ? ` · ${hiddenDefaults} default${hiddenDefaults === 1 ? '' : 's'} hidden` : ''}${assetState.selected.size ? ` · ${assetState.selected.size} selected` : ''}`;
    content.dataset.layout = assetState.layout; content.dataset.assetsEmpty = !assetState.ready ? 'loading' : !entries.length ? 'empty' : 'false';
    content.setAttribute('role', entries.length ? 'listbox' : 'group');
    if (entries.length) content.setAttribute('aria-multiselectable', 'true'); else content.removeAttribute('aria-multiselectable');
    // Keep an in-progress press or keyboard focus on New object across empty Assets renders.
    if (assetState.ready && !entries.length && content.firstElementChild?.querySelector('[data-assets-create]')) return;
    content.replaceChildren();
    if (!assetState.ready) { content.appendChild(Object.assign(document.createElement('p'), { className: 'workspace-assets-empty', textContent: 'Loading Assets…' })); return; }
    if (!entries.length) {
      const empty = Object.assign(document.createElement('div'), { className: 'workspace-assets-empty' });
      empty.innerHTML = '<strong>This Assets view is empty.</strong><button type="button" class="btn workspace-assets-create" data-assets-create aria-haspopup="dialog">New object</button><span>You can also right-click here to create a mathematical object.</span>';
      empty.querySelector('[data-assets-create]').addEventListener('click', openAssetsCreationPicker);
      window.MathWorkspaceEmptyCreateLab?.decorate(empty);
      content.appendChild(empty); return;
    }
    if (assetState.layout === 'details') {
      const header = Object.assign(document.createElement('div'), { className: 'workspace-assets-details-header' }); header.setAttribute('role', 'row');
      ['Name', 'Type', 'Definition', 'Date modified'].forEach((label) => header.appendChild(Object.assign(document.createElement('span'), { textContent: label }))); content.appendChild(header);
    }
    entries.forEach((asset) => content.appendChild(createAssetItem(asset)));
    const rename = content.querySelector('.workspace-asset-rename'); if (rename) { rename.focus(); rename.select(); }
    if (!assetState.renameKey && window.MathJax?.typesetPromise) { window.MathJax.typesetClear?.([content]); window.MathJax.typesetPromise([content]).then(() => window.MathWorkspaceAssetIcons.typeset(content)).catch(() => {}); }
  }

  function selectAssetKey(key, event = {}) {
    const keys = orderedAssets().map(assetKey), additive = !!(event.ctrlKey || event.metaKey);
    if (event.shiftKey && assetState.anchor && keys.includes(assetState.anchor)) {
      const start = keys.indexOf(assetState.anchor), end = keys.indexOf(key), range = keys.slice(Math.min(start, end), Math.max(start, end) + 1);
      assetState.selected = additive ? new Set([...assetState.selected, ...range]) : new Set(range);
    } else if (additive) {
      if (assetState.selected.has(key)) assetState.selected.delete(key); else assetState.selected.add(key);
      assetState.anchor = key;
    } else {
      assetState.selected = new Set([key]); assetState.anchor = key;
    }
    assetState.renameKey = ''; syncAssetSelectionDom();
    if (assetState.selected.size === 1) objectWorkspace?.selectAsset([...assetState.selected][0]);
  }

  function syncAssetSelectionDom() {
    renderCardPicker();
    if (!assetState.view) return;
    const entries = orderedAssets();
    const hiddenDefaults = assetState.showDefaults ? 0 : assetState.snapshot.assets.filter(asset => asset.isDefault).length;
    assetState.view.querySelector('[data-assets-count]').textContent = `${entries.length} object${entries.length === 1 ? '' : 's'}${hiddenDefaults ? ` · ${hiddenDefaults} default${hiddenDefaults === 1 ? '' : 's'} hidden` : ''}${assetState.selected.size ? ` · ${assetState.selected.size} selected` : ''}`;
    assetState.view.querySelectorAll('[data-asset-key]').forEach((item) => {
      const selected = assetState.selected.has(item.dataset.assetKey);
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    });
  }

  function handleAssetClick(event) {
    const item = event.target.closest('[data-asset-key]');
    if (assetState.referencePicker?.keys.has(item?.dataset.assetKey)) return assetState.referencePicker.choose(item.dataset.assetKey);
    if (item && !event.target.closest('input')) selectAssetKey(item.dataset.assetKey, assetState.touchMultiSelect && (event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents) ? { ctrlKey: true } : event);
  }
  function handleAssetDoubleClick(event) {
    const item = event.target.closest('[data-asset-key]');
    if (!item || event.target.closest('input') || assetState.touchMultiSelect && (event.workspaceTouch || event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents)) return;
    assetState.selected = new Set([item.dataset.assetKey]); assetState.anchor = item.dataset.assetKey; renderAssets(); openSelectedAsset();
  }
  const selectedAssetRecords = () => orderedAssets().filter((asset) => assetState.selected.has(assetKey(asset)));

  // The card requested by an Assets action should be the first thing the
  // user sees in the independent workspace Inspector.  Keep this ownership
  // local to the workspace instead of changing historical calculator cards.
  function promoteInspectorCard(card) {
    const parent = card?.parentElement;
    if (parent && parent.firstElementChild !== card) parent.insertBefore(card, parent.firstElementChild);
  }

  function focusPaneBesideAssets() {
    const assetsPane = ['primary','secondary'].find(name => paneCanvases[name] === 'assets' && (splitView || name === 'primary'));
    if (assetsPane) { splitView = true; focusedPane = otherPane(assetsPane); }
  }
  // ↗ lands where Open would, beside Assets. In any other single view it splits, so the current canvas stays visible.
  function focusPaneForMove(id) {
    focusPaneBesideAssets();
    if (!splitView && paneCanvases.primary && paneCanvases.primary !== id) { splitView = true; focusedPane = 'secondary'; }
  }
  async function openSelectedAsset() {
    const selected=selectedAssetRecords();if(selected.length!==1)return;
    const asset=selected[0],type=window.MathWorkspaceObjects.capabilityFor(asset).open;
    closeAssetsContextMenu();
    if (!objectWorkspace) return;
    // Build the display first, then place it beside Assets. Sidebar Assets
    // already remains visible, so preserve that placement and the current split.
    const panel = objectWorkspace.openOverview(type,assetKey(asset));
    if(panel.location==='side'&&!panel.closed){objectWorkspace.reveal(panel);return;}
    focusPaneBesideAssets();
    if (panel.location === 'main') selectCanvasTab(panel.id);
    else objectWorkspace.move(panel,'main');
  }
  async function modifySelectedAsset() {
    const selected = selectedAssetRecords();
    if (selected.length !== 1) return;
    closeAssetsContextMenu();
    return modifyAsset(selected[0]);
  }
  function modifyAsset(asset) {
    asset = asset && assetByKey(assetKey(asset));
    if (!asset || !objectWorkspace) return;
    const modifyType = window.MathWorkspaceObjects.capabilityFor(asset)?.modify;
    if (!modifyType) return;
    const existing = objectWorkspace.find(modifyType, assetKey(asset));
    const location = existing?.closed ? existing.lastLocation : existing?.location;
    const side = window.MathWorkspaceObjects.definitions.some(definition => definition.id === modifyType && definition.assetInput);
    if (location === 'main' || !existing && !side) focusPaneBesideAssets();
    return existing ? objectWorkspace.reveal(existing) : objectWorkspace.open(modifyType, assetKey(asset), side ? 'side' : 'main');
  }

  function openAssetProperty(cardType, contextTargetRef = assetState.contextTargetRef) {
    cardType=propertyCardType(cardType,contextTargetRef?.kind);
    const ref = cloneAssetRef(contextTargetRef), asset = assetByKey(assetKey(ref)), card = ASSET_CARD_REGISTRY[cardType];
    closeAssetsContextMenu();
    const loader=window.MathWorkspaceLoader;
    try {
      if (!asset || !card?.nativeCardKey) throw new Error('The context Asset no longer exists.');
      if(loader?.needs(['complex']))return loader.perform('asset-property',['complex'],card.label,()=>openAssetProperty(cardType,ref),error=>status(error.message,'error'));
      bindAssetPropertySlot(cardType, ref);
      status(`Showing ${card.targetLabels?.[asset.kind]||card.label} for ${asset.plainName || asset.name}.`, 'success');
    } catch (error) { status(error?.message || String(error), 'error'); }
  }
  function assetPropertiesMenuItems(contextTargetRef = assetState.contextTargetRef) {
    const target = assetByKey(assetKey(contextTargetRef));
    if (!target) return [menuButton('Choose one object', () => {}, { disabled: true })];
    const capturedRef = cloneAssetRef(contextTargetRef);
    const capturedKey = assetKey(target);
    const items = [];
    for(const suggestion of (panelCatalog?.suggest([capturedKey],assetState.snapshot.assets) || []).filter(item=>item.role==='property')) items.push(menuButton(suggestion.label,()=>{
      closeAssetsContextMenu();
      if(suggestion.route==='assets')openAssetProperty(suggestion.cardType,capturedRef);
      else objectWorkspace?.open(suggestion.id,'','side',{refs:suggestion.refs,rule:suggestion.rule});
    }));
    return items;
  }

  const reservedAssetNames = new Set();
  function uniqueDefaultAssetName(kind, type = '', currentKey = '', data = {}) {
    const isTaken = (candidate) => reservedAssetNames.has(canonicalAssetName(candidate)) || assetState.snapshot.assets.some((asset) => assetKey(asset) !== currentKey && canonicalAssetName(asset.name) === canonicalAssetName(candidate));
    if(data.preferredName)return sequenceName([data.preferredName]);
    if(kind==='meromorphic')return sequenceName([meromorphic.title(data,assetState.snapshot.assets)]);
    if(kind==='dirichlet')return sequenceName(['χ']);
    if (kind === 'young') {
      const bases = ['\\lambda', '\\mu', '\\nu'];
      return sequenceName(bases);
    }
    function sequenceName(bases) {
      const displayNames = new Set(assetState.snapshot.assets.filter(asset => assetKey(asset) !== currentKey)
        .map(asset => plainAssetName(asset.name)));
      for (let index = 1; ; index++) {
        for (const base of bases) {
          const candidate = index === 1 ? base : `${base}_{${index}}`;
          if (!isTaken(candidate) && !displayNames.has(plainAssetName(candidate))) return candidate;
        }
      }
    }
    const source = kind === 'cone' && data.constructionMode === 'dual' && assetByKey(data.cone)?.name;
    const cone = source ? (source.includes('^') ? '{'+source+'}' : source)+'^\\vee' : '\\sigma';
    const first = kind === 'map' && type === 'composition' && assetByKey(data.domain,'map');
    const second = first && assetByKey(data.codomain,'map');
    const defaultMapName = second ? second.name + '\\circ ' + first.name : 'f';
    const base = ({knot:'K','dual-graph':'G',filtration:'F',complex:'C', 'field-extension':'L/K','mosaic-space':'S','mosaic-diagram':'M',number:'a',field:'R',frame:data.dual?'F*':'F',polytope:'P',sphere:'S',point:'p',vector:'v',roots:'R',lattice:data.basisMode==='graph-cycles'?'J':data.dynkinLatticeKind==='weight'?'Λ':'L',voronoi:'V',formula:'Z',tropical:'T',weyl:'W',character:'χ',place:'\\mathfrak{p}',cone,fan:'\\Sigma'})[kind] || (kind === 'dynkin' ? '\\Delta' : kind === 'strands' ? 'w' : kind === 'matrix' ? 'A' : kind === 'category' ? '\\mathcal{C}' : kind === 'functor' ? 'F' : kind === 'lie' ? '\\mathfrak{g}' : kind === 'variety' ? defaultVarietyName(type, data) : kind === 'sheaf' ? defaultSheafName(type, data) : defaultMapName);
    const grouped = kind === 'variety' && GROUPED_VARIETY_COPY_NAMES.has(type)
      || ['sheaf','map'].includes(kind) && !['\\mathcal{E}','\\mathcal{L}','f'].includes(base);
    const numberedBase = grouped ? '(' + base + ')' : base;
    const numbered = number => numberedBase + '_{' + number + '}';
    const current = currentKey && assetByKey(currentKey);
    if (current && current.autoName === current.name && (current.name === base || current.name.startsWith(numberedBase + '_{') && /^_\{[1-9]\d*\}$/.test(current.name.slice(numberedBase.length)))) return current.name;
    if (grouped && current && current.autoName === current.name && current.name.startsWith(base + '_{')) {
      const suffix = current.name.slice(base.length), repaired = numberedBase + suffix;
      if (/^_\{[1-9]\d*\}$/.test(suffix) && !isTaken(repaired)) return repaired;
    }
    let name = base, number = 2;
    while (isTaken(name)) name = numbered(number++);
    return name;
  }
  function createDefaultAsset(kind, options = {}) {
    const type = options.type || ASSET_SUBTYPES[kind][0][0];
    if (!ASSET_SUBTYPES[kind].some(([value]) => value === type)) throw new Error('Unsupported object subtype.');
    const firstVariety = assetState.snapshot.assets.find((asset) => asset.kind === 'variety');
    const source = options.data || (firstVariety && kind === 'sheaf' && isDirectSheafType(type) ? { base: assetKey(firstVariety) } : firstVariety && kind === 'map' && type === 'ordinary' ? { domain: assetKey(firstVariety), codomain: assetKey(firstVariety) } : {});
    const supplied = options.defaults === false ? source : window.MathWorkspaceDefaults.assetData(kind, type, source, ensureDefaultDependency);
    if(type==='fan-polytope'&&supplied.fan) supplied.ambientDimension=assetByKey(supplied.fan)?.data.ambientDimension??supplied.ambientDimension;
    if(kind==='cone'&&supplied.constructionMode==='dual') supplied.ambientDimension=assetByKey(supplied.cone)?.data.ambientDimension??supplied.ambientDimension;
    if(kind==='lattice'&&supplied.basisMode==='graph-cycles'){
      const rank=window.MathWorkspaceTropical.source({kind,data:supplied},assetState.snapshot.assets).rank;
      if(rank>=2&&rank<=8)supplied.ambientDimension=rank;
    }
    if(kind==='character'&&supplied.lattice) supplied.ambientDimension=assetByKey(supplied.lattice)?.data.ambientDimension??supplied.ambientDimension;
    let data = normalizedAssetData(kind, type, supplied);
    if(kind==='lattice'&&data.basisMode==='s-units') {
      const {rank}=slicing.sUnitSource({kind,data},assetState.snapshot.assets);
      if(rank>=2&&rank<=8) data=slicing.resize({kind,type,data},rank);
    }
    if (options.defaults !== false) validateAssetData(kind, type, data, '');
    const prefix = { field: 'R', dynkin: 'D', strands: 'W', matrix: 'A', category: 'C', functor: 'F', young: 'Y', lie: 'L', variety: 'X', sheaf: 'E', map: 'M' }[kind] || kind.charAt(0).toUpperCase();
    const name = options.name || uniqueDefaultAssetName(kind, type, '', data);
    const record = { id: `${prefix}${++assetState.nextObjectId}`, kind, name, ...(['variety','sheaf','map','meromorphic'].includes(kind) ? { autoName: options.name ? '' : name } : {}), type, data, ...(options.isDefault ? { isDefault: true } : {}) };
    const view=options.view||presentation.split(kind,supplied).view;if(Object.keys(view).length)viewDefaults.set(assetKey(record),JSON.parse(JSON.stringify(view)));
    record.plainName = plainAssetName(record.name);
    record.typeLabel = ASSET_SUBTYPES[kind].find(([value]) => value === type)?.[1] || kind;
    record.dependencies = assetDependencies(kind, type, data);
    record.definition = assetDefinitionFor(kind, type, data);
    record.fingerprint = JSON.stringify({ name: record.name, type, data, dependencies: record.dependencies });
    assetState.snapshot.assets.push(record);
    assetState.snapshot.revision += 1;
    assetState.snapshot.capabilities = localAssetSnapshot().capabilities;
    if (options.select !== false) {
      assetState.selected = new Set([assetKey(record)]);
      assetState.anchor = assetKey(record);
    }
    rebaseCleanAssetInputInstances(assetState.snapshot.revision);
    return record;
  }
  function ensureDefaultDependency(kind, options = {}) {
    scheduleDefaultCleanup();
    const type = options.type || ASSET_SUBTYPES[kind][0][0];
    const source = window.MathWorkspaceDefaults.assetData(kind, type, options.data || {}, ensureDefaultDependency);
    const data = normalizedAssetData(kind, type, source);
    if(options.name)return createDefaultAsset(kind,{type,data,defaults:false,isDefault:true,select:false,
      name:uniqueDefaultAssetName(kind,type,'',{preferredName:options.name})});
    const existing = assetState.snapshot.assets.find(asset => asset.kind === kind && asset.type === type &&
      (!(options.defaultOnly||data.dynkinLatticeKind==='weight')||asset.isDefault) && JSON.stringify(normalizedAssetData(kind, type, asset.data)) === JSON.stringify(data));
    return existing || createDefaultAsset(kind, { type, data, defaults: false, isDefault: true, select: false });
  }
  function creationDependencies(kind) {
    if(kind==='character') return [];
    const type = ASSET_SUBTYPES[kind][0][0], requested = [];
    // Inspect the constructor without creating defaults or changing the workspace.
    const template = window.MathWorkspaceDefaults.assetData(kind, type, {}, (parentKind, options) => {
      const ref = { kind: parentKind, id: 'creation-preview-' + requested.length };
      requested.push({ key: assetKey(ref), kind: parentKind, options });
      return ref;
    });
    const normalized = normalizedAssetData(kind, type, {});
    const specs = slicing?.isAsset({kind,type}) || kind === 'matrix'
      ? slicing.references({kind,type,data:normalized}) : referenceFieldSpecs(kind,type);
    return Object.entries(template).flatMap(([field, value]) => {
      const request = requested.find(item => item.key === value);
      if (!request) return [];
      const candidates = assetState.snapshot.assets.filter(asset => {
        if (asset.kind !== request.kind || asset.isDefault) return false;
        if (specs.some(spec => spec.field === field && spec.requiresField) && !window.MathWorkspaceRings.isField(asset)) return false;
        if (['roots','weyl','voronoi'].includes(kind)) {
          const dimension = request.kind === 'lie' ? asset.data.rank : asset.data.ambientDimension;
          if (dimension !== normalized.ambientDimension) return false;
        }
        return true;
      }).map(asset => ({key:assetKey(asset),label:(asset.plainName || asset.name)+' · '+asset.typeLabel}));
      return candidates.length ? [{field,label:specs.find(spec=>spec.field===field)?.label || field,candidates}] : [];
    });
  }
  function prepareAssetCreation(kind) {
    const objects = window.MathWorkspaceObjects, loader = window.MathWorkspaceLoader;
    const capability = objects.capabilityFor({ kind });
    const ids = window.MathWorkspaceMosaic.kinds.includes(kind) ? objects.panelResources(capability.open, {kind}) : objects.panelResources(capability?.modify);
    return loader?.needs(ids) ? loader.ensure(ids) : null;
  }
  function createAsset(kind, options = {}) {
    closeAssetsContextMenu();
    const record = createObjectAsset(kind, options);
    const { modify, open } = window.MathWorkspaceObjects.capabilityFor(record);
    const mosaic = window.MathWorkspaceMosaic.kinds.includes(kind);
    const panel = objectWorkspace?.open(modify, assetKey(record), 'side', { created: !mosaic });
    if (mosaic) objectWorkspace?.open(open, assetKey(record), 'main');
    if (kind === 'meromorphic') return () => panel?.controls.querySelector('input')?.focus({ preventScroll: document.body.hasAttribute('data-tutorial-guide') });
    return () => panel?.name?.focus();
  }
  function updateObjectAsset(ref, patch = {}) {
    const record = assetByKey(assetKey(ref));
    if (!record) throw new Error('The referenced asset no longer exists.');
    const name = String(patch.name ?? record.name).trim(), type = patch.type || record.type;
    if (!name || !balancedLatex(name)) throw new Error('Enter a complete asset name.');
    if (assetState.snapshot.assets.some(asset => asset.id !== record.id && canonicalAssetName(asset.name) === canonicalAssetName(name))) throw new Error('Another asset already has that name.');
    const data = window.MathWorkspaceSheafModel.editedData(record,type,normalizedAssetData(record.kind, type, patch.data || record.data));
    if(patch.data||patch.type)validateAssetData(record.kind, type, data, assetKey(record));
    const view=patch.view||presentation.split(record.kind,patch.data||{}).view;if(Object.keys(view).length)viewDefaults.set(assetKey(record),JSON.parse(JSON.stringify(view)));
    const next = { ...record, name, ...(name !== record.name && record.autoName ? {autoName:''} : {}), type, data, dependencies: assetDependencies(record.kind, type, data) };
    if (inputSemanticValue(next) === inputSemanticValue(record)) return record;
    if(record.kind==='frame'&&JSON.stringify(record.data)!==JSON.stringify(data)){
      // View gestures share one reset point per frame. Mathematical edits
      // establish a new reset point, including edits made outside its views.
      if(patch.sliceViewEdit&&!record.isDefault)next.sliceViewBaseline=record.sliceViewBaseline||slicing.clone(record.data);
      else {delete record.sliceViewBaseline;delete next.sliceViewBaseline;}
    }
    if (tutorialYoungEdits && record.kind === 'young' && JSON.stringify(data.rows) !== JSON.stringify(record.data.rows)) {
      const key = assetKey(record);
      tutorialYoungEdits.set(key, (tutorialYoungEdits.get(key) || 0) + 1);
    }
    recordTutorialVarietyEdit(record, next);
    const affectedAssetKeys = updateSlicingDimensions(record, next);
    Object.assign(record, next, {
      plainName: plainAssetName(name), typeLabel: ASSET_SUBTYPES[record.kind].find(entry => entry[0] === type)?.[1] || type,
      definition: assetDefinitionFor(record.kind, type, next.data), properties: invalidateDerivedAssetProperties(record, next)
    });
    record.fingerprint = JSON.stringify({ name, type, data: next.data, dependencies: record.dependencies });
    assetState.snapshot.revision += 1;
    const input = assetInputInstanceForRef(ref);
    if (input && !input.dirty) input.draft = inputDraftFromRecord(record);
    applyAssetSnapshot(localAssetSnapshot(), ref, { affectedAssetKeys });
    return assetByKey(assetKey(ref));
  }
  function createObjectAsset(kind, options = {}) {
    if (!ASSET_KINDS.includes(kind)) throw new Error('Unknown mathematical object type.');
    if (Object.hasOwn(options, 'name')) {
      options = { ...options, name: String(options.name ?? '').trim() };
      if (!options.name || !balancedLatex(options.name) || assetState.snapshot.assets.some(asset => canonicalAssetName(asset.name) === canonicalAssetName(options.name))) throw new Error('Choose a complete, unique asset name.');
    }
    const previous = { snapshot: { ...assetState.snapshot, assets: assetState.snapshot.assets.slice() }, nextObjectId: assetState.nextObjectId, selected: assetState.selected, anchor: assetState.anchor };
    let record;
    if (options.name) reservedAssetNames.add(canonicalAssetName(options.name));
    try { record = createDefaultAsset(kind, options); }
    catch (error) { Object.assign(assetState, previous); rebaseCleanAssetInputInstances(assetState.snapshot.revision); throw error; }
    finally { if (options.name) reservedAssetNames.delete(canonicalAssetName(options.name)); }
    applyAssetSnapshot(localAssetSnapshot(), assetRef(record), { affectedAssetKeys: new Set([assetKey(record)]) });
    return assetByKey(assetKey(record));
  }
  function importCategoryGraph(value) {
    const graph = window.MathWorkspaceObjects.prepareCategoryGraph(value), ids = new Map(), created = [], layout = [];
    for (const item of [...graph.categories, ...graph.functors]) if (!item.name.trim() || !balancedLatex(item.name)) throw new Error('The preset contains an incomplete object name.');
    // Validate the whole graph before allocating any Asset IDs or changing the store.
    const add = (kind, item, data) => {
      const record = createDefaultAsset(kind, { defaults: false });
      let name = item.name.trim(), serial = 2;
      while (assetState.snapshot.assets.some(asset => asset !== record && canonicalAssetName(asset.name) === canonicalAssetName(name))) name = item.name.trim() + '_{' + serial++ + '}';
      Object.assign(record, { name, plainName: plainAssetName(name), data, dependencies: assetDependencies(kind, kind, data), definition: assetDefinitionFor(kind, kind, data) });
      record.fingerprint = JSON.stringify({ name, type: kind, data, dependencies: record.dependencies }); created.push(assetKey(record)); return record;
    };
    for (const item of graph.categories) {
      const record = add('category', item, item.data); ids.set(item.sourceId, assetKey(record));
      if (Number.isFinite(item.point.x) && Number.isFinite(item.point.y)) layout.push({ id: assetKey(record), x: Math.max(.06, Math.min(.94, item.point.x)), y: Math.max(.06, Math.min(.94, item.point.y)) });
    }
    for (const item of graph.functors) add('functor', item, { ...item.data, domain: ids.get(item.data.domain), codomain: ids.get(item.data.codomain) });
    applyAssetSnapshot(localAssetSnapshot(), null, { affectedAssetKeys: new Set(created) });
    const panel = objectWorkspace.open('category-diagram', '', 'main'); panel.computation.refs.nodes = created; objectWorkspace.refresh();
    panel.propertyRenderer?.editor.objectIO('layout', layout);
    return created;
  }
  function importRootObject(ref, value) {
    const asset = assetByKey(assetKey(ref));
    if (!asset || !['dynkin','strands'].includes(asset.kind)) throw new Error('Choose a Dynkin or Strands destination.');
    const model = window.MathWorkspaceObjects, prepared = model.prepareRootImport(asset.kind, value);
    let parent = assetByKey(prepared.data.lie, 'lie');
    if (prepared.lie) {
      if (!parent || JSON.stringify(parent.data) !== JSON.stringify(prepared.lie)) parent = assetState.snapshot.assets.find(item => item.kind === 'lie' && JSON.stringify(item.data) === JSON.stringify(prepared.lie));
    }
    const issues = model.rootObjectIssues({ kind: asset.kind, data: prepared.data }, prepared.lie ? { kind: 'lie', data: prepared.lie } : parent);
    if (issues.length) throw new Error(issues.join(' '));
    // The full payload is validated before creating any dependency. Never edit a shared Lie asset on import.
    if (!parent) parent = createObjectAsset('lie', { data: prepared.lie });
    return updateObjectAsset(ref, { data: { ...prepared.data, lie: assetKey(parent) } });
  }
  function importSlicing(value, ref) {
    const graph=slicing.prepareImport(value,window.MathWorkspaceObjects.normalize),destination=ref&&assetByKey(assetKey(ref));
    return importObjectGraph(graph,destination,ref);
  }
  function importObjectGraph(graph,destination,ref) {
    const primary=graph.records.find(a=>assetKey(a)===graph.primary);
    if(ref&&(!destination||graph.legacy||destination.kind!==primary?.kind)) throw new Error('Choose an asset of the same kind, or import a whole slicing experiment.');
    let nextId=assetState.nextObjectId;
    const remap=new Map(graph.records.map(a=>[assetKey(a),a===primary&&destination?assetKey(destination):a.kind+':S'+(++nextId)]));
    const usedNames=new Set(assetState.snapshot.assets.map(a=>canonicalAssetName(a.name)));
    const staged=graph.records.map(a=>{
      const key=remap.get(assetKey(a)),data=slicing.clone(a.data);
      if(graph.meromorphic)window.MathWorkspaceIO.remapFunctionReferences(a.kind,data,remap);
      for(const spec of slicing.references(a)) {
        const parts=spec.field.split('.'),field=parts.pop(),parent=parts.reduce((d,k)=>d[k],data),value=parent[field];
        parent[field]=spec.many?(value||[]).map(k=>remap.get(k)||k):(remap.get(value)||value||'');
      }
      let name=a===primary&&destination?destination.name:a.name.trim(),serial=2;
      if(!name||!balancedLatex(name)) throw new Error('Every imported asset needs a complete name.');
      if(!(a===primary&&destination)) { while(usedNames.has(canonicalAssetName(name)))name=a.name.trim()+'_{'+serial+++'}';usedNames.add(canonicalAssetName(name)); }
      const type=a.type,kind=a.kind,id=key.slice(key.indexOf(':')+1),normalized=kind==='place'?slicing.normalize(kind,type,data):normalizedAssetData(kind,type,data),dependencies=assetDependencies(kind,type,normalized);
      return {kind,id,type,name,plainName:plainAssetName(name),data:normalized,dependencies,typeLabel:ASSET_SUBTYPES[kind]?.find(entry=>entry[0]===type)?.[1]||type,definition:assetDefinitionFor(kind,type,normalized),fingerprint:JSON.stringify({name,type,data:normalized,dependencies})};
    });
    if(graph.meromorphic && destination.autoName===destination.name)staged.at(-1).autoName=destination.name;
    const all=[...assetState.snapshot.assets.filter(a=>!destination||assetKey(a)!==assetKey(destination)),...staged];
    for(const a of staged) {
      if(graph.meromorphic){if(a.kind==='meromorphic')meromorphic.analyze(a,all);continue;}
      const errors=slicing.issues(a,all,false); if(errors.length) throw new Error(errors.join(' '));
      if(a.kind==='place') {
        a.data=slicing.placeSource(a,all).data;
        a.fingerprint=JSON.stringify({name:a.name,type:a.type,data:a.data,dependencies:a.dependencies});
      }
      if(['formula','tropical'].includes(a.kind)) slicing.math('validate',{asset:a,assets:all});
    }
    // Publish only after the complete graph, references and formulas have passed validation.
    assetState.nextObjectId=nextId;assetState.snapshot.assets=all;assetState.snapshot.revision+=1;
    const created=staged.map(assetKey);applyAssetSnapshot(localAssetSnapshot(),ref||null,{affectedAssetKeys:new Set(created)});
    if(graph.legacy) {
      const panel=objectWorkspace.open('slicing-scene','','main');panel.computation.refs={frame:remap.get(graph.frame),nodes:graph.nodes.map(k=>remap.get(k))};objectWorkspace.refresh();
      panel.propertyRenderer?.editor.objectIO('view',{viewport:graph.viewport,layers:graph.layers.map(([key,layer])=>[remap.get(key),layer])});
    }
    return destination?assetByKey(assetKey(destination)):created;
  }
  function importNumberAsset(ref,value) {
    if(value.kind!=='number'||value.type!=='number')throw new Error('Choose a Number asset JSON file.');
    const record=assetByKey(assetKey(ref));if(!record)throw new Error('The Number was deleted.');
    const data=window.MathWorkspaceNumbers.normalize(value.data);
    if(!value.dependencies?.length)return updateObjectAsset(ref,{data});
    if(!Array.isArray(value.dependencies)||value.dependencies.length!==1)throw new Error('A Number export must contain its coefficient Ring dependency.');
    const source=value.dependencies[0];
    if(source.kind!=='field'||source.type!=='field'||assetKey(source)!==data.field)throw new Error('The Number export has an incompatible coefficient Ring.');
    const fieldData=window.MathWorkspaceObjects.normalize('field','field',source.data);
    const existing=assetState.snapshot.assets.find(asset=>asset.kind==='field'&&JSON.stringify(asset.data)===JSON.stringify(fieldData));
    const parent=existing||{kind:'field',id:'import-number-field',name:'R',type:'field',data:fieldData};
    const candidate={...record,data:{...data,field:assetKey(parent)}};
    window.MathWorkspaceNumbers.evaluate(candidate,[...assetState.snapshot.assets.filter(asset=>assetKey(asset)!==assetKey(ref)),...(!existing?[parent]:[]),candidate]);
    const target=existing||createDefaultAsset('field',{data:fieldData,select:false});
    return updateObjectAsset(ref,{data:{...data,field:assetKey(target)}});
  }
  function commitSheafGraph(graph,managedKeys=[]) {
    if(!Array.isArray(graph?.entries))throw new Error('Invalid Sheaf Input graph.');
    const model=window.MathWorkspaceSheafModel,old=assetState.snapshot.assets,ids=new Map(),staged=[],nativeKeys={},used=new Set();
    let nextId=assetState.nextObjectId;
    const allocate=(kind,nativeId,existingKey)=>{
      const existing=assetByKey(existingKey),k=existing&&existing.kind===kind?assetKey(existing):kind+':'+({variety:'X',sheaf:'E',map:'M',number:'N',complex:'C'}[kind])+(++nextId);
      ids.set(nativeId,k);nativeKeys[nativeId]=k;return k;
    };
    for(const entry of graph.entries){if(!['variety','sheaf','map'].includes(entry.kind)||!ASSET_SUBTYPES[entry.kind].some(([t])=>t===entry.type))throw new Error('Unsupported native input object.');allocate(entry.kind,entry.nativeId,entry.assetKey);}
    for(const n of graph.numbers||[])allocate('number',n.id,n.__workspaceAssetKey);
    for(const sequence of graph.sequences||[]){const previous=old.find(a=>a.kind==='complex'&&a.data.legacy?.nativeSequence?.id===sequence.id);allocate('complex',sequence.id,previous&&assetKey(previous));}
    const sourceKeys=new Set([...managedKeys,...ids.values()]);
    for(const asset of old)if(!sourceKeys.has(assetKey(asset)))used.add(canonicalAssetName(asset.name));
    const record=(kind,nativeId,name,type,data,properties={})=>{
      const k=ids.get(nativeId),previous=assetByKey(k);
      if(!name||!balancedLatex(name)||used.has(canonicalAssetName(name)))throw new Error('Choose distinct, complete names for the constructed assets: '+name);
      used.add(canonicalAssetName(name));
      const next={...previous,kind,id:assetRefFromKey(k).id,name,autoName:'',plainName:plainAssetName(name),type,typeLabel:ASSET_SUBTYPES[kind].find(([t])=>t===type)?.[1]||type,data,properties};
      next.dependencies=assetDependencies(kind,type,data);next.definition=assetDefinitionFor(kind,type,data);next.fingerprint=JSON.stringify({name,type,data,properties,dependencies:next.dependencies});staged.push(next);return next;
    };
    let numberField=old.find(a=>a.kind==='field'&&a.data.dataType==='rational');
    if((graph.numbers||[]).length&&!numberField){const id='R'+(++nextId);numberField={kind:'field',id,name:uniqueDefaultAssetName('field'),type:'field',data:window.MathWorkspaceObjects.normalize('field','field',{dataType:'rational'}),dependencies:[],properties:{}};numberField.plainName=numberField.name;numberField.typeLabel='Ring';numberField.definition='Q';staged.push(numberField);}
    for(const n of graph.numbers||[])record('number',n.id,n.name,'number',window.MathWorkspaceNumbers.normalize({field:assetKey(numberField),hasValue:n.hasValue===true,value:n.value??0,replaceWithValue:n.replaceWithValue===true,positive:n.positive!==false}));
    const scalar=(raw,previous,spec)=>{
      raw=String(raw??'').trim()||spec.defaultValue;
      if(previous){try{if(window.MathWorkspaceNumbers.scalar({data:{[spec.field]:previous}},spec,old)===raw)return previous;}catch(_){}}
      const number=[...old,...staged].find(a=>a.kind==='number'&&(a.name===raw||window.MathWorkspaceNumbers.symbol(a)===raw));
      if(number)return {kind:'reference',ref:assetKey(number)};
      return {kind:/^\+?\d+$/.test(raw)?'literal':'expression',value:raw};
    };
    for(const entry of graph.entries){
      const previous=assetByKey(ids.get(entry.nativeId)),p=entry.data.workspaceSheafComplex.payload,c=p.construction||{};
      const payload=model.remap(p,ids);payload.id=entry.nativeId;delete payload.__workspaceAssetKey;
      const data={workspaceSheafComplex:{payload}},props={};
      if(payload.homology){props.homology=payload.homology;delete payload.homology;}
      if(entry.kind==='variety'){
        Object.assign(data,{dimension:String(p.dim??3)});
        if(['curve','symmetric-product-curve'].includes(entry.type)){const spec=window.MathWorkspaceNumbers.references('variety',entry.type)[0];data.genus=scalar(entry.type==='curve'?p.genus:p.symmetricProductGenus,previous?.data.genus,spec);}
        if(entry.type==='symmetric-product-curve')data.power=String(p.symmetricProductM??0);
        if(entry.type==='ppav-moduli')data.genus=String(p.ppavGenus??2);
        if(entry.type==='grassmannian')Object.assign(data,{r:String(p.grassmannianR),n:String(p.grassmannianN)});
        if(entry.type==='complete-intersection')Object.assign(data,{degrees:model.degrees(p.ciDegrees).join(', '),ambientDimension:String(p.ciAmbient??(Number(p.dim)+model.degrees(p.ciDegrees).length))});
        if(entry.type==='product')Object.assign(data,{first:ids.get(c.varietyIds?.[0]),second:ids.get(c.varietyIds?.[1])});
        if(p.grassmannianYoungBasis)props.grassmannianYoungBasis=true;
      }else if(entry.kind==='sheaf'){
        Object.assign(data,{base:ids.get(p.baseVarietyId),twist:String(p.twist??1)});props.basis=p.basis||'chern';
        if(['abstract','locally-free'].includes(entry.type)){const spec=window.MathWorkspaceNumbers.references('sheaf',entry.type)[0];data.rank=scalar(p.rank,previous?.data.rank,spec);}else data.rank=String(p.rank??'');
        if(p.divisorCoefficients)data.divisorCoefficients=copyInput(p.divisorCoefficients);
        if(p.workspaceDifferentialWedge)Object.assign(data,{differentialWedge:true,wedgeDegree:String(p.workspaceDifferentialWedge.degree)});
        if(['direct-sum','tensor','internal-hom'].includes(entry.type))Object.assign(data,{first:ids.get(c.internalHom?c.sourceSheafId:c.sheafIds?.[0]),second:ids.get(c.internalHom?c.targetSheafId:c.sheafIds?.[1]),exact:c.exact===true});
        if(entry.type==='ses-term'){
          Object.assign(data,{role:previous.data.role,first:previous.data.first,second:previous.data.second});
          delete data.workspaceSheafComplex;
        }
        if(entry.type==='tensor'){data.parents=(c.sheafIds||[]).map(id=>ids.get(id));data.exponents=c.exponents;}
        if(['dual','self-direct-sum','self-tensor-product','schur'].includes(entry.type))data.parent=ids.get(c.sheafId);
        if(c.multiplicity!=null)data.multiplicity=String(c.multiplicity);if(c.partition)data.partition=c.partition.join(',');
        const mapId=c.mapId||c.idealSheafMapId||c.normalBundleMapId||c.conormalBundleMapId||c.relativeSheafMapId;
        if(mapId){data.map=ids.get(mapId);data.confirmed=true;}
        if(entry.type==='map-operation')Object.assign(data,{parent:ids.get(c.sheafId),operation:c.type,exact:c.exact===true,proper:c.proper===true});
      }else Object.assign(data,entry.type==='composition'?{domain:ids.get(c.mapIds?.[0]),codomain:ids.get(c.mapIds?.[1])}:{domain:ids.get(p.domainId),codomain:ids.get(p.codomainId)});
      // Internal Hom adds its own dual of the source; the user may already have one of that name.
      let name=entry.name;if(c.internalHomDual&&!previous)for(let i=2;used.has(canonicalAssetName(name));i++)name=entry.name+'_{'+i+'}';
      record(entry.kind,entry.nativeId,name,entry.type,data,props);
    }
    for(const sequence of graph.sequences||[]){
      const terms=(sequence.sheafIds||[]).map(id=>({symbol:graph.entries.find(e=>e.nativeId===id)?.name||'?',ref:ids.get(id)||''}));
      const maps=(sequence.mapIds||[]).map(id=>({symbol:graph.entries.find(e=>e.nativeId===id)?.name||'',ref:ids.get(id)||''}));
      if(!terms.length)continue;
      const previous=assetByKey(ids.get(sequence.id));let name=previous?.name||'SES';for(let i=2;used.has(canonicalAssetName(name));i++)name='SES_{'+i+'}';
      const data=window.MathWorkspaceStructures.normalize('complex',{objects:terms,maps:maps.length===terms.length-1?maps:Array.from({length:terms.length-1},()=>({symbol:'',ref:''})),condition:'declared',legacy:{nativeSequence:model.remap(sequence,ids)}});
      data.legacy.nativeSequence.id=sequence.id;record('complex',sequence.id,name,'complex',data);
    }
    const all=[...old.filter(a=>!sourceKeys.has(assetKey(a))),...staged];
    const diagnostics=window.MathWorkspaceDiagnostics.analyze(all);
    for(const a of staged)if(diagnostics[assetKey(a)]?.valid===false)throw new Error(window.MathWorkspaceDiagnostics.messages(diagnostics[assetKey(a)],all).join(' '));
    assetState.nextObjectId=nextId;assetState.snapshot={...assetState.snapshot,assets:all,revision:assetState.snapshot.revision+1};
    const active=nativeKeys[graph.activeNativeId]||graph.activeKey;
    applyAssetSnapshot(localAssetSnapshot(),active?assetRefFromKey(active):null,{affectedAssetKeys:new Set(sourceKeys)});
    return {ids:nativeKeys,keys:staged.filter(a=>['variety','sheaf','map','number'].includes(a.kind)).map(assetKey),active};
  }
  function copyInput(value){return JSON.parse(JSON.stringify(value));}
  function initialiseObjectPanels() {
    if (!window.MathWorkspaceObjects) return;
    objectWorkspace = window.MathWorkspaceObjects.mount({
      nextAssetName: kind => plainAssetName(uniqueDefaultAssetName(kind)),
      inlineAssetMath, syncPickCandidates, importMeromorphic:(value,ref)=>importObjectGraph(meromorphic.importGraph(value),assetByKey(assetKey(ref)),ref),
      snapshot: localAssetSnapshot, displayDefinition: assetDisplayDefinition, viewDefaults: viewDefaultsFor, create: createObjectAsset, update: updateObjectAsset, commitSheafGraph, ensureDefault: ensureDefaultDependency, publishDefaults: () => applyAssetSnapshot(localAssetSnapshot()), importCategoryGraph, importRootObject, importSlicing, importNumberAsset, captureWorkspace, restoreWorkspace, importAsset: (ref, value) => {
        if (!ASSET_SUBTYPES[ref.kind]?.some(([type]) => type === value.type)) throw new Error('Unsupported object subtype.');
        return updateObjectAsset(ref, { type: value.type, data: value.data });
      }, status, closePicker: closeCardPicker, ioChanged: updateImportExport,
      selectAsset: ref => {
        if (!ref) {
          assetState.selected.clear(); assetState.anchor='';
          assetState.renameKey=''; syncAssetSelectionDom(); return;
        }
        const key = assetKey(ref); if (!assetByKey(key)) return;
        assetState.selected = new Set([key]); assetState.anchor = key;
        assetState.renameKey = ''; syncAssetSelectionDom();
      },
      installChrome: panel => {
        installWorkspaceOwnedCardChrome(panel.node, panel.id, {
          hide: () => objectWorkspace.move(panel, 'hidden'),
          actions: [['move-area', 'Move to main area', '↗', () => {
            if (panel.location !== 'main') focusPaneForMove(panel.id);
            objectWorkspace.move(panel, panel.location === 'main' ? 'side' : 'main');
          }]]
        });
        panel.moveButton = panel.head.querySelector('[data-workspace-card-action="move-area"]');
        panel.moveButton.textContent = panel.location === 'main' ? '↙' : '↗';
        panel.moveButton.title = panel.location === 'main' ? 'Move to side panels' : 'Move to main area';
        panel.moveButton.setAttribute('aria-label', panel.moveButton.title);
        const sync = card => { if (card.dataset.objectPanel) objectWorkspace.syncPresentation(card.dataset.objectPanel); };
        window.CalculatorCards?.init?.({ root: panel.node.parentElement, side: [], enforceInitial: false, onOpen: sync, onCollapse: sync });
        if (!panel.pinButton) {
          panel.pinButton = panel.head.querySelector('.card-pin-btn');
          panel.pinButton?.addEventListener('click', () => objectWorkspace.syncSidePin(panel));
        }
        const state = workspaceOwnedCardActionState(panel.node);
        panel.head.querySelector('[data-workspace-card-action="move-up"]').disabled = !state.canMoveUp;
        panel.head.querySelector('[data-workspace-card-action="move-down"]').disabled = !state.canMoveDown;
        refreshWorkspaceOwnedCardChrome();
      },
      side: $('#workspace-cards'), parking: $('#workspace-canvas-parking'), split: () => splitShown,
      refreshAssetInput, unmountAssetInput, flushAssetInput: flushAssetInputInstance,
      edit: ref => modifyAsset(assetByKey(assetKey(ref))),
      placeMain: panel => {
        const definition = { id: panel.id, label: panel.node.dataset.workspaceLabel || panel.title.textContent, kind: 'object-panel' };
        byId.set(panel.id, definition);
        canvases.set(panel.id, { kind: 'object-panel', definition, node: panel.node, editor: { setCanvasActive: active => { panel.node.hidden = !active; } } });
        selectCanvasTab(panel.id);
      },
      removeMain: closeCanvas,
      tabAfter(id,source) {
        const tabs=openedCanvasIds().filter(key=>key!==id);
        reorderCanvasTabs(id,tabs[tabs.indexOf(source)+1]);
      },
      title: (id, label) => { const definition = byId.get(id); if (definition && definition.label !== label) { definition.label = label; updateCanvasPaneTitles(); renderCanvasTabs(); if (activeCanvasId === id) $('#workspace-canvas-name').textContent = label; } },
      focusPane: name => { if (name === 'primary' || name === 'secondary') focusedPane = name; },
      pickerChanged: () => { if (!$('#workspace-card-picker').hidden) renderCardPicker(); scheduleDefaultCleanup(); },
      exportCards() {
        const cards = [];
        for (const type of ['characteristic-classes','characteristic-steps','hodge']) {
          const slot = assetsCardState.slots.get(type), session = slot.rendererSession;
          const instance = assetsCardState.instances.get(slot.activeInstanceKey);
          if (!slot.visible || !instance || !session || session.dependencyInvalid || dockedCard(session.inspectorHost)?.location === 'hidden') continue;
          cards.push({type, key:assetKey(instance.targetRef), label:ASSET_CARD_REGISTRY[type].label, editor:session.editor});
        }
        return cards;
      }
    });
    window.MathWorkspaceObjectPanels = objectWorkspace;
  }
  function beginAssetRename() {
    const selected = selectedAssetRecords();
    if (selected.length !== 1) return;
    closeAssetsContextMenu(); assetState.renameKey = assetKey(selected[0]); renderAssets();
  }
  function handleRenameKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault(); const key = assetState.renameKey; assetState.renameKey = ''; renderAssets();
      assetState.view.querySelector(`[data-asset-key="${CSS.escape(key)}"]`)?.focus();
    } else if (event.key === 'Enter') {
      event.preventDefault(); commitAssetRename(assetState.renameKey, event.currentTarget.value);
    }
  }
  async function commitAssetRename(key, value) {
    if (!key || assetState.renameKey !== key) return;
    const asset = assetState.snapshot.assets.find((entry) => assetKey(entry) === key);
    if (!asset) return;
    assetState.renameKey = '';
    try {
      applyAssetSnapshot(await assetRequest('rename', { ref: assetRef(asset), name: value })); status('Asset renamed.', 'success');
    } catch (error) {
      assetState.renameKey = key; renderAssets(); status(error.message, 'error');
    }
  }

  function handleAssetKeydown(event) {
    if (event.target.closest('input,select,button')) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault(); const ordered = orderedAssets(); assetState.selected = new Set(ordered.map(assetKey)); assetState.anchor = ordered[0] ? assetKey(ordered[0]) : ''; renderAssets();
    } else if (event.key === 'F2') { event.preventDefault(); beginAssetRename(); }
    else if (event.key === 'Delete') { event.preventDefault(); deleteAssets(selectedAssetRecords().map(assetRef)); }
    else if (event.key === 'Enter') { event.preventDefault(); openSelectedAsset(); }
    else if (event.key === 'Escape') {
      event.preventDefault(); if (!closeAssetsContextMenu()) { assetState.selected.clear(); assetState.anchor = ''; renderAssets(); }
    } else if ((event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) && assetState.selected.size) {
      event.preventDefault();
      assetState.touchMenu = false;
      const selected = selectedAssetRecords();
      assetState.contextTargetRef = selected.length === 1 ? assetRef(selected[0]) : null;
      const rect = assetState.view.querySelector('[aria-selected="true"]')?.getBoundingClientRect();
      if (rect) showAssetsContextMenu(rect.left + 12, rect.top + 12, 'item');
    }
  }

  function beginAssetMarquee(event) {
    if (event.currentTarget.querySelector('[data-empty-create-variant="none"]')) return;
    if (event.pointerType === 'touch' || event.button !== 0 || event.target.closest('[data-asset-key],input,select,button')) return;
    closeAssetsContextMenu(); event.preventDefault();
    const marquee = Object.assign(document.createElement('div'), { className: 'workspace-assets-marquee' }); document.body.appendChild(marquee);
    const baseline = (event.ctrlKey || event.metaKey) ? new Set(assetState.selected) : new Set();
    assetState.marquee = { startX: event.clientX, startY: event.clientY, marquee, baseline };
    const move = (moveEvent) => updateAssetMarquee(moveEvent);
    const finish = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', finish); document.removeEventListener('pointercancel', finish);
      assetState.marquee?.marquee.remove(); assetState.marquee = null; renderAssets();
    };
    document.addEventListener('pointermove', move, { passive: false }); document.addEventListener('pointerup', finish, { once: true }); document.addEventListener('pointercancel', finish, { once: true });
    updateAssetMarquee(event);
  }
  function updateAssetMarquee(event) {
    const drag = assetState.marquee;
    if (!drag) return;
    event.preventDefault();
    const left = Math.min(drag.startX, event.clientX), top = Math.min(drag.startY, event.clientY), right = Math.max(drag.startX, event.clientX), bottom = Math.max(drag.startY, event.clientY);
    Object.assign(drag.marquee.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    const next = new Set(drag.baseline);
    assetState.view.querySelectorAll('[data-asset-key]').forEach((item) => {
      const rect = item.getBoundingClientRect(); if (rect.right >= left && rect.left <= right && rect.bottom >= top && rect.top <= bottom) next.add(item.dataset.assetKey);
    });
    assetState.selected = next;
    assetState.view.querySelectorAll('[data-asset-key]').forEach((item) => item.setAttribute('aria-selected', String(next.has(item.dataset.assetKey))));
    assetState.view.querySelector('[data-assets-count]').textContent = `${assetState.snapshot.assets.length} objects${next.size ? ` · ${next.size} selected` : ''}`;
    renderCardPicker();
  }

  function handleAssetsContextMenu(event) {
    event.preventDefault(); assetState.touchMenu = !!event.workspaceTouch; const item = event.target.closest('[data-asset-key]');
    if (item) {
      const target = assetByKey(item.dataset.assetKey);
      assetState.contextTargetRef = target ? assetRef(target) : null;
      if (!assetState.touchMenu || !assetState.selected.has(item.dataset.assetKey)) { assetState.selected = new Set([item.dataset.assetKey]); assetState.anchor = item.dataset.assetKey; }
      if (assetState.selected.size !== 1) assetState.contextTargetRef = null;
      renderAssets();
      showAssetsContextMenu(event.clientX, event.clientY, 'item');
    } else if (event.workspaceMenuDisabled) {
      showAssetsContextMenu(event.clientX, event.clientY, 'background', { disabled: true });
    } else {
      assetState.contextTargetRef = null; if (!assetState.touchMenu || !assetState.touchMultiSelect) { assetState.selected.clear(); assetState.anchor = ''; } renderAssets(); showAssetsContextMenu(event.clientX, event.clientY, 'background');
    }
  }
  function menuButton(label, action, options = {}) {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: label, disabled: !!options.disabled });
    button.setAttribute('role', 'menuitem'); if (options.checked) button.dataset.checked = 'true';
    // Floating submenus can lose their synthetic click when the pointer leaves
    // the cascade on mouse-up.  Activate on pointer-down, with click retained
    // for keyboard activation and assistive technologies.
    let activated = false;
    const activate = (event) => {
      if (activated || button.disabled || event?.type === 'pointerdown' && event.pointerType === 'touch') return;
      activated = true;
      if (event?.type === 'pointerdown') event.preventDefault();
      action(); closeAssetsContextMenu();
    };
    button.addEventListener('pointerdown', activate);
    button.addEventListener('click', activate); return button;
  }
  function menuCascade(label, children, options = {}) {
    const wrapper = Object.assign(document.createElement('div'), { className: 'workspace-assets-menu-cascade' });
    const trigger = Object.assign(document.createElement('button'), { type: 'button', disabled: !!options.disabled });
    trigger.setAttribute('role', 'menuitem'); trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-expanded', 'false');
    trigger.append(document.createTextNode(label), Object.assign(document.createElement('span'), { className: 'workspace-assets-menu-arrow', textContent: '›' }));
    const submenu = Object.assign(document.createElement('div'), { className: 'workspace-assets-submenu' }); submenu.setAttribute('role', 'menu'); children.forEach((child) => submenu.appendChild(child));
    const setOpen = (open) => { wrapper.dataset.open = String(open); trigger.setAttribute('aria-expanded', String(open)); };
    const openExclusive = () => {
      if (trigger.disabled) return;
      wrapper.parentElement?.querySelectorAll('.workspace-assets-menu-cascade').forEach((item) => {
        item.dataset.open = 'false'; item.querySelector(':scope > button')?.setAttribute('aria-expanded', 'false');
      });
      setOpen(true);
    };
    wrapper.addEventListener('mouseenter', () => { if (!assetState.touchMenu) openExclusive(); }); wrapper.addEventListener('mouseleave', () => { if (!assetState.touchMenu) setOpen(false); }); trigger.addEventListener('focus', () => { if (!assetState.touchMenu) openExclusive(); });
    trigger.addEventListener('click', (event) => { event.stopPropagation(); if (assetState.touchMenu && wrapper.dataset.open === 'true') setOpen(false); else openExclusive(); });
    trigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') { event.preventDefault(); setOpen(true); submenu.querySelector('button:not(:disabled)')?.focus(); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); setOpen(false); trigger.focus(); }
    });
    submenu.addEventListener('keydown', (event) => { if (event.key === 'ArrowLeft') { event.preventDefault(); setOpen(false); trigger.focus(); } });
    wrapper.append(trigger, submenu); return wrapper;
  }
  function showAssetsContextMenu(x, y, kind, { disabled = false } = {}) {
    closeAssetsContextMenu(); const menu = $('#workspace-assets-context-menu'); menu.replaceChildren(); menu.style.maxHeight = ''; menu.classList.toggle('workspace-touch-menu', !!assetState.touchMenu);
    menu.dataset.menuOwner = kind === 'item' ? 'asset-item' : 'asset-background';
    if (kind === 'item') {
      menu.append(
        menuButton('Open', openSelectedAsset, { disabled: assetState.selected.size !== 1 }),
        menuButton('Modify', modifySelectedAsset, { disabled: assetState.selected.size !== 1 }),
        menuCascade('Properties', assetPropertiesMenuItems(assetState.contextTargetRef), { disabled: !assetState.contextTargetRef }),
        menuButton('Rename', beginAssetRename, { disabled: assetState.selected.size !== 1 }),
        menuButton(`Delete${assetState.selected.size > 1 ? ` ${assetState.selected.size} assets` : ''}`, () => deleteAssets(selectedAssetRecords().map(assetRef)), { disabled: !assetState.selected.size })
      );
    } else {
      const viewItems = ASSET_LAYOUTS.map((layout) => menuButton(layout[0].toUpperCase() + layout.slice(1), () => { assetState.layout = layout; renderAssets(); }, { checked: assetState.layout === layout }));
      const sortItems = [['creation', 'Creation order'], ['name', 'Name'], ['type', 'Object type'], ['modified', 'Date modified']].map(([value, label]) => menuButton(label, () => { assetState.sort = value; renderAssets(); }, { checked: assetState.sort === value }));
      sortItems.push(Object.assign(document.createElement('div'), { className: 'workspace-assets-menu-separator' }), menuButton('Ascending', () => { assetState.direction = 'asc'; renderAssets(); }, { checked: assetState.direction === 'asc', disabled: assetState.sort === 'creation' }), menuButton('Descending', () => { assetState.direction = 'desc'; renderAssets(); }, { checked: assetState.direction === 'desc', disabled: assetState.sort === 'creation' }));
      const defaults = menuButton('Show default assets', () => {
        assetState.showDefaults = !assetState.showDefaults;
        const visible = new Set(orderedAssets().map(assetKey));
        assetState.selected = new Set([...assetState.selected].filter(key => visible.has(key)));
        if (!visible.has(assetState.anchor)) assetState.anchor = '';
        renderAssets();
      }, { checked: assetState.showDefaults });
      defaults.setAttribute('role', 'menuitemcheckbox'); defaults.setAttribute('aria-checked', String(assetState.showDefaults));
      menu.append(menuCascade('View', viewItems), menuCascade('Sort by', sortItems), menuButton('New…', () => creationPicker.open()), defaults);
    }
    if (assetState.touchMenu) {
      menu.append(menuButton(assetState.touchMultiSelect ? 'Finish multiple selection' : 'Select multiple', () => { assetState.touchMultiSelect = !assetState.touchMultiSelect; assetState.view.dataset.touchMultiselect = String(assetState.touchMultiSelect); syncAssetSelectionDom(); }));
      menu.append(menuButton('Select all', () => { assetState.touchMultiSelect = true; assetState.view.dataset.touchMultiselect = 'true'; assetState.selected = new Set(orderedAssets().map(assetKey)); syncAssetSelectionDom(); }));
    }
    if (disabled) menu.querySelectorAll('button').forEach(button => { button.disabled = true; });
    menu.hidden = false; menu.classList.toggle('workspace-assets-menu-left', x > window.innerWidth - 460); menu.style.left = '0px'; menu.style.top = '0px';
    const rect = menu.getBoundingClientRect(); menu.style.left = `${Math.max(6, Math.min(x, window.innerWidth - rect.width - 6))}px`; menu.style.top = `${Math.max(6, Math.min(y, window.innerHeight - rect.height - 6))}px`;
    if (assetState.touchMenu) menu.style.maxHeight = `${window.innerHeight - parseFloat(menu.style.top) - 6}px`;
    menu.querySelector('button:not(:disabled)')?.focus();
  }
  function closeAssetsContextMenu({ restoreFocus = false } = {}) {
    const menu = $('#workspace-assets-context-menu'); if (menu.hidden) return false;
    const owner = menu.dataset.menuOwner;
    menu.hidden = true; menu.replaceChildren();
    if (owner) { delete menu.dataset.menuOwner; menu.removeAttribute('aria-label'); document.querySelector('[data-workspace-add-tab]')?.setAttribute('aria-expanded', 'false'); }
    if (restoreFocus) {
      if (owner === 'add-tab') document.querySelector('[data-workspace-add-tab]')?.focus();
      else if (assetState.view?.isConnected && !assetState.view.closest('[hidden]')) assetState.view.focus({ preventScroll: true });
    }
    return true;
  }

  async function deleteAssets(refs) {
    closeAssetsContextMenu(); if (!refs.length) return;
    try {
      const plan = await assetRequest('plan-delete', { refs });
      if (!plan.all?.length || !await confirmAssetDelete(plan)) return;
      applyAssetSnapshot(await assetRequest('commit-delete', { refs, revision: plan.revision }));
      assetState.selected.clear(); assetState.anchor = ''; status(`Deleted ${plan.all.length} asset${plan.all.length === 1 ? '' : 's'}.`, 'success');
    } catch (error) { status(error.message, 'error'); }
  }
  function confirmAssetDelete(plan) {
    const dialog = $('#workspace-assets-delete-dialog'), selected = plan.selected || [], dependents = plan.dependents || [];
    $('#workspace-assets-delete-summary').textContent = dependents.length ? `Deleting the selection will also delete ${dependents.length} dependent asset${dependents.length === 1 ? '' : 's'}. This cannot be undone.` : `Delete ${selected.length} selected asset${selected.length === 1 ? '' : 's'}? This cannot be undone.`;
    fillDeleteList($('#workspace-assets-delete-selected'), 'Selected', selected); fillDeleteList($('#workspace-assets-delete-dependents'), 'Also deleted', dependents);
    if (typeof dialog.showModal !== 'function') return Promise.resolve(window.confirm($('#workspace-assets-delete-summary').textContent));
    return new Promise((resolve) => { dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true }); dialog.showModal(); dialog.querySelector('[value="cancel"]')?.focus(); });
  }
  function fillDeleteList(host, heading, entries) {
    host.replaceChildren(); host.hidden = !entries.length; if (!entries.length) return;
    host.appendChild(Object.assign(document.createElement('h3'), { textContent: heading })); const list = document.createElement('ul');
    entries.forEach((asset) => list.appendChild(Object.assign(document.createElement('li'), { textContent: `${asset.plainName || asset.name} — ${asset.typeLabel}` }))); host.appendChild(list);
  }

  function inspectorNodeKey(node) {
    return node.dataset.objectPanel || (node.dataset.assetCardSlot ? 'asset-card:' + node.dataset.assetCardSlot : node.dataset.workspaceCard || node.id);
  }
  function captureWorkspace() {
    const slots = [...assetsCardState.slots.values()].map(slot => ({
      cardType: slot.cardType, visible: slot.visible, activeInstanceKey: slot.activeInstanceKey, recentInstanceKeys: slot.recentInstanceKeys,
      collapsed: slot.collapsed, pinned: slot.pinned, displayMode: slot.displayMode,
      snapshot: slot.rendererSession?.editor.capture() || null
    }));
    const instances = [...assetsCardState.instances.values()].map(instance => ({
      targetRef: instance.targetRef, cardType: instance.cardType, localUiState: instance.localUiState || {},
      ...(instance.cardType === 'input' ? { draft: instance.draft, baseDefinition: instance.baseDefinition, dirty: instance.dirty, validation: instance.validation, autosaveStatus: instance.autosaveStatus } : {})
    }));
    const tabs = openedCanvasIds().filter(id => id !== DESIGN_LAB_ID);
    const panes = { ...paneCanvases };
    for (const name of ['primary','secondary']) if (panes[name] === DESIGN_LAB_ID) panes[name] = tabs.find(id => id !== panes[otherPane(name)]) || '';
    const savedSplit = splitView && !!panes.primary && !!panes.secondary && panes.primary !== panes.secondary;
    if (!savedSplit) { panes.primary = panes.primary || panes.secondary || tabs[0] || ''; panes.secondary = ''; }
    return window.MathWorkspaceIO.clone({
      schema: window.MathWorkspaceIO.schema, version: 1,
      assets: localAssetSnapshot().assets.map(asset => ({ ...asset, plainName: plainAssetName(asset.name, { fraktur: false }) })),
      panels: objectWorkspace.capturePanels(),
      calculators: legacyCalculatorSnapshots,
      assetCards: { slots, instances,
        importExport: { visible: importExportSlot.visible, collapsed: importExportSlot.collapsed, pinned: importExportSlot.pinned, displayMode: importExportSlot.displayMode } },
      workspace: { tabs, panes, split: savedSplit, focusedPane: savedSplit ? focusedPane : 'primary', inspectorSourceId: 'assets',
        viewDefaults:[...viewDefaults].filter(([key])=>assetByKey(key)),
        dockedPanels:[...dockedPanels.values()].filter(record => record.id !== DESIGN_LAB_ID).map(({id,source,key,location,canvasHeight,canvasHeightMode})=>({id,source,key,location,canvasHeight,canvasHeightMode})),
        inspectorOrder: [...$('#workspace-cards').children].filter(node => node.id !== 'workspace-design-lab').map(inspectorNodeKey),
        settings: window.MathWorkspaceSettings?.capture(),
        assets: { layout: assetState.layout, sort: assetState.sort, direction: assetState.direction, showDefaults: assetState.showDefaults, selected: [...assetState.selected], anchor: assetState.anchor, canvasHeight: assetState.canvasHeight, canvasHeightMode: assetState.canvasHeightMode, metadata: [...assetState.metadata] } }
    });
  }
  function prepareWorkspace(text) {
    const io = window.MathWorkspaceIO, raw = io.parse(text);
    window.MathWorkspaceTopology.migrateWorkspace(raw);
    io.migrateHomologyCards(raw);
    io.retireAssetsInputLayout(raw);
    presentation.migrateWorkspace(raw);
    window.MathWorkspaceSettings?.validate(raw.workspace.settings);
    for(const panel of raw.panels)if(panel.type==='asset-view'){
      const key=panel.computation?.refs?.asset,asset=raw.assets.find(a=>assetKey(a)===key),capability=window.MathWorkspaceObjects.capabilityFor(asset);
      if(capability&&capability.open!=='asset-view'){
        const definition=window.MathWorkspaceObjects.definitions.find(d=>d.id===capability.open);panel.type=definition.id;
        panel.computation.refs=definition.structureScene?{nodes:[key]}:definition.geometryView?{asset:key,frame:asset.kind==='frame'?key:'',nodes:asset.kind==='frame'?[]:[key]}:{[definition.viewRole||'asset']:key};
      }
    }
    const prepared = io.validate(raw, {
      subtypes: ASSET_SUBTYPES, definitions: window.MathWorkspaceObjects.definitions,
      nameKey: canonicalAssetName, validName: name => typeof name === 'string' && !!name.trim() && balancedLatex(name),
      normalize: (kind, type, data) => OBJECT_INPUT_KINDS.includes(kind) || slicing.isAsset({kind,type}) ? window.MathWorkspaceObjects.normalize(kind,type,data) : window.MathWorkspaceNumbers.normalizeInputs(kind,type,io.clone(data)),
      references: asset => ['complex','filtration','field-extension'].includes(asset.kind)
        ? window.MathWorkspaceStructures.references(asset.kind,asset.data).map(key=>({key,kind:key.split(':')[0]}))
        : asset.kind==='meromorphic' ? meromorphic.specs(asset.data).map(s=>({key:asset.data.refs[s.refIndex],kind:s.expectedKind,allowMissing:true}))
        : slicing.isAsset(asset) || asset.kind === 'matrix'
        ? slicing.references(asset).flatMap(spec => (spec.many ? slicing.readRef(asset.data,spec.field) || [] : [slicing.readRef(asset.data,spec.field)]).map(key => ({key,kind:spec.kind})))
        : referenceFieldSpecs(asset.kind,asset.type,asset.data).map(spec => ({key:assetReferenceKey(asset.data,spec),kind:spec.expectedKind,...(window.MathWorkspaceTopology.kinds.includes(asset.kind)&&spec.field==='source'?{allowMissing:true}:{})}))
    });
    for(const asset of prepared.assets)if(['complex','filtration'].includes(asset.kind)){
      const issues=window.MathWorkspaceStructures.issues(asset,prepared.assets);if(issues.length)throw new Error(issues.join(' '));
    }
    for(const asset of prepared.assets)if(asset.kind==='frame'&&asset.sliceViewBaseline){
      const baseline=slicing.normalize('frame','frame',asset.sliceViewBaseline);
      if(baseline.ambientDimension!==asset.data.ambientDimension)throw new Error('Invalid saved frame reset baseline.');
      asset.sliceViewBaseline=baseline;
    }
    const types = new Set(Object.keys(ASSET_CARD_REGISTRY));
    for (const slot of prepared.assetCards.slots) if (!types.has(slot.cardType) || !Array.isArray(slot.recentInstanceKeys)) throw new Error('Invalid saved Assets card.');
    for (const instance of prepared.assetCards.instances) {
      if (instance.cardType !== 'input' && !types.has(instance.cardType) || !prepared.assets.some(a => assetKey(a) === assetKey(instance.targetRef)) || instance.cardType === 'input' && (!instance.draft || typeof instance.draft.name !== 'string' || !instance.draft.data)) throw new Error('Invalid saved Assets input.');
      if (instance.cardType === 'input') instance.draft = cloneInputDraft(instance.draft);
      if(instance.cardType!=='input'&&!cardSupportsAsset(instance.cardType,instance.targetRef.kind))throw new Error('Incompatible saved Assets property target.');
    }
    prepared.importNote=window.MathWorkspaceMosaic.importNote(raw.assets);
    return io.retireCalculatorLayout(prepared);
  }
  function applyWorkspaceBackup(saved) {
    const io = window.MathWorkspaceIO;
    window.MathWorkspaceLoader?.cancelActions();
    window.MathWorkspaceSettings?.restore(saved.workspace.settings);
    closeCardPicker(); closeAssetsContextMenu(); closeReferencePicker();
    for (const instance of assetsCardState.instances.values()) if (instance.cardType === 'input') { instance.deleted = true; cancelAssetInputAutosave(instance); }
    clearDockedPanels();
    objectWorkspace.clearPanels();
    for (const slot of assetsCardState.slots.values()) slot.rendererSession?.editor.dispose();
    assetsCardState.instances.clear(); assetsCardState.inputTaskQueue.length = 0;
    Object.keys(ASSET_CARD_REGISTRY).forEach(type => assetsCardState.slots.set(type, createAssetCardSlot(type)));
    for (const [id, definition] of byId) if (definition.kind === 'object-panel') byId.delete(id);
    if (assetState.view) { $('#workspace-canvas-parking').append(assetState.view); assetState.view.hidden = true; }
    canvases.clear(); paneCanvases.primary = ''; paneCanvases.secondary = ''; splitView = false; focusedPane = 'primary'; activeCanvasId = '';
    assetState.propertyRef = null; assetState.propertySession = null;
    const revision = assetState.snapshot.revision + 1;
    const assets = saved.assets.map(asset => {
      if(asset.kind==='place') asset={...asset,data:slicing.placeSource(asset,saved.assets).data};
      const dependencies = assetDependencies(asset.kind,asset.type,asset.data);
      return { ...io.clone(asset), plainName: plainAssetName(asset.name), typeLabel: ASSET_SUBTYPES[asset.kind].find(([type]) => type === asset.type)[1], dependencies,
        definition: assetDefinitionFor(asset.kind,asset.type,asset.data), fingerprint: JSON.stringify({name:asset.name,type:asset.type,data:asset.data,dependencies}) };
    });
    viewDefaults.clear();for(const [key,view]of saved.workspace.viewDefaults||[])viewDefaults.set(key,io.clone(view));
    assetState.snapshot = { revision, assets, capabilities: {} }; assetState.snapshot = localAssetSnapshot();
    assetState.nextObjectId = Math.max(0, ...assets.map(a => Number(a.id.match(/\d+$/)?.[0]) || 0));
    for(const a of assets)if(a.kind==='meromorphic')for(const ref of a.data.refs)assetState.nextObjectId=Math.max(assetState.nextObjectId,Number(ref.match(/\d+$/)?.[0])||0);
    const settings = saved.workspace.assets;
    assetState.layout = ASSET_LAYOUTS.includes(settings.layout) ? settings.layout : 'icons';
    assetState.showDefaults = settings.showDefaults === true;
    assetState.sort = ['creation','name','type','modified'].includes(settings.sort) ? settings.sort : 'creation'; assetState.direction = settings.direction === 'desc' ? 'desc' : 'asc';
    assetState.selected = new Set((settings.selected || []).filter(key => assetByKey(key) && (assetState.showDefaults || !assetByKey(key).isDefault))); assetState.anchor = assetState.selected.has(settings.anchor) ? settings.anchor : ''; assetState.renameKey = '';
    assetState.canvasHeight = clampCanvasHeight(settings.canvasHeight); assetState.canvasHeightMode = settings.canvasHeightMode==='manual'?'manual':'auto'; assetState.metadata = new Map(settings.metadata || []); assetState.creationCounter = Math.max(0,...[...assetState.metadata.values()].map(m => Number(m.order) || 0));
    for (const item of saved.assetCards.instances) {
      const instance = item.cardType === 'input' ? createAssetInputInstance(item.targetRef) : createAssetCardInstance(item.targetRef,item.cardType);
      instance.localUiState = io.clone(item.localUiState);
      if (item.cardType === 'input') Object.assign(instance,{draft:io.clone(item.draft),baseDefinition:typeof item.baseDefinition==='string'?item.baseDefinition:instance.baseDefinition,dirty:!!item.dirty,validation:io.clone(item.validation),autosaveStatus:item.dirty ? 'Restored draft' : item.autosaveStatus,baseRevision:revision});
      if (item.cardType === 'input' && !instance.dirty) {
        const record = assetByKey(assetKey(instance.targetRef));
        // Automatic copy labels may have been repaired while loading Assets.
        // A clean automatic Input follows that repair; user drafts stay intact.
        if (GROUPED_VARIETY_COPY_NAMES.has(record.type) && record.autoName === record.name && instance.draft.autoName
          && instance.draft.name === instance.draft.autoName && instance.draft.name !== record.name) {
          Object.assign(instance.draft, { name: record.name, autoName: record.autoName });
          instance.baseDefinition = assetInputDefinition(record);
        }
      }
      assetsCardState.instances.set(instance.key,instance);
    }
    for (const item of saved.assetCards.slots) {
      const slot = assetsCardState.slots.get(item.cardType);
      Object.assign(slot,{visible:!!item.visible,activeInstanceKey:item.activeInstanceKey,recentInstanceKeys:item.recentInstanceKeys,collapsed:!!item.collapsed,pinned:!!item.pinned,displayMode:item.displayMode});
      const instance = assetsCardState.instances.get(slot.activeInstanceKey);
      if (instance) {
        slot.activeInstanceKey = null; // This renderer is new; it has no previous presentation to capture.
        bindAssetPropertySlot(item.cardType,instance.targetRef,{render:false,focus:false,promote:false});
        if (item.snapshot&&!slot.rendererSession.dependencyInvalid) { slot.rendererSession.applyingAssets = true; try { slot.rendererSession.editor.restore(item.snapshot); } finally { slot.rendererSession.applyingAssets = false; } }
        Object.assign(slot,{visible:!!item.visible,recentInstanceKeys:item.recentInstanceKeys,collapsed:!!item.collapsed,pinned:!!item.pinned,displayMode:item.displayMode});
        const card=ASSET_CARD_REGISTRY[item.cardType];
        slot.rendererSession.editor.setCardPresentation(card.nativeCardKey,{collapsed:slot.collapsed,pinned:slot.pinned,displayMode:slot.displayMode});
        slot.rendererSession.editor.setCardVisible(card.nativeCardKey,slot.visible&&!slot.rendererSession.dependencyInvalid);
        if(slot.rendererSession.dependencyInvalid)slot.rendererSession.editor.listCards().forEach(card=>slot.rendererSession.editor.setCardVisible(card.key,false));
      }
    }
    Object.assign(importExportSlot,saved.assetCards.importExport); applyWorkspaceOwnedSlotPresentation($('#workspace-io-card'),'importExport');
    legacyCalculatorSnapshots = saved.calculators;
    objectWorkspace.restorePanels(saved.panels);
    for(const spec of saved.workspace.dockedPanels||[])placeDockedPanel(createDockedPanel(spec),spec.location);
    // Rebuild tab order after all panels exist, including tabs parked behind the active one.
    const mainPanels = new Map(canvases); canvases.clear();
    for (const id of saved.workspace.tabs) {
      if (mainPanels.has(id)) canvases.set(id,mainPanels.get(id));
      else if (id === 'assets') canvases.set(id,{kind:'assets',definition:assetsDefinition,node:ensureAssetsView()});
    }
    Object.assign(paneCanvases,saved.workspace.panes); splitView = !!saved.workspace.split; focusedPane = saved.workspace.focusedPane; activeCanvasId = paneCanvases[focusedPane] || '';
    const nodes = new Map([...$('#workspace-cards').children].map(node => [inspectorNodeKey(node),node]));
    for (const key of saved.workspace.inspectorOrder) if (key && nodes.has(key)) $('#workspace-cards').append(nodes.get(key));
    renderAssets(); renderCanvasView(); renderInspector();
  }
  function restoreWorkspace(text) {
    const saved=prepareWorkspace(text),loader=window.MathWorkspaceLoader,objects=window.MathWorkspaceObjects;
    const resources=[...new Set([
      ...saved.assets.flatMap(objects.assetResources),
      ...saved.panels.flatMap(panel=>{
        const target=panel.type==='mosaic-view' && saved.assets.find(a=>assetKey(a)===panel.computation?.refs?.asset);
        return objects.panelResources(panel.type,target);
      }),
      ...(saved.assetCards.slots.some(slot=>slot.activeInstanceKey)?['complex']:[])
    ])];
    const restore=()=>{
      for (const asset of saved.assets) if (['formula','tropical'].includes(asset.kind) && asset.data.ambientDimension <= 8) slicing.math('validate',{asset,assets:saved.assets});
      const before=captureWorkspace();
      restoringWorkspace = true;
      try { applyWorkspaceBackup(saved); }
      catch (error) { applyWorkspaceBackup(before); throw new Error('Workspace import failed; the previous workspace was restored. ' + error.message); }
      finally { restoringWorkspace = false; scheduleDefaultCleanup(); updateImportExport(); }
      return {importNote:saved.importNote};
    };
    return loader?.needs(resources)?loader.ensure(resources).then(restore):restore();
  }
  function chooseOptions(select, entries, placeholder) {
    const previous = select.value; select.replaceChildren(new Option(placeholder, '')); entries.filter((entry) => !entry.disabled).forEach((entry) => select.appendChild(new Option(entry.label, entry.id)));
    if (Array.from(select.options).some((item) => item.value === previous)) select.value = previous; select.disabled = entries.length === 0;
  }
  let exportPreviewVersion=0,importing=false;
  function previewExport() {
    const version = ++exportPreviewVersion, key = $('#workspace-io-exporter').value, format = $('#workspace-io-format').value || 'json';
    const output = $('#workspace-io-output'), link = $('#workspace-io-sagecell');
    const publish = (text, valid = true) => {
      if (version !== exportPreviewVersion) return;
      output.value = text;
      link.hidden = !valid || !['sage', 'macaulay2', 'python'].includes(format) || !output.value.trim();
      if (link.hidden) link.removeAttribute('href');
      else link.href = window.MathWorkspaceIO.sageCellUrl(format, output.value);
      if (valid) return text;
    };
    const fail = error => publish(error.message, false);
    try {
      const preview = key ? objectWorkspace.exportText(key, format) : '';
      if (!preview?.then) return publish(preview);
      publish('Preparing export…', false);
      return preview.then(publish, fail);
    } catch (error) { return fail(error); }
  }
  function updateImportExport(event) {
    if (restoringWorkspace) return;
    const entries = objectWorkspace?.ioEntries() || [], exporter = $('#workspace-io-exporter'), importer = $('#workspace-io-importer');
    chooseOptions(exporter, entries.filter(entry => !entry.importOnly), 'Choose an asset or property…');
    const formats = exporter.value ? objectWorkspace.exportFormats(exporter.value) : [];
    const format = $('#workspace-io-format');
    chooseOptions(format, formats, 'Default format'); $('#workspace-io-format-row').hidden = formats.length < 2;
    if (formats[0]?.id === 'latex') {
      format.options[0].remove();
      if (event?.target === exporter || !format.value) format.value = 'latex';
    }
    chooseOptions(importer, entries.filter(entry => entry.canImport), 'Choose the destination asset…');
    $('#workspace-io-target').textContent = importer.value === 'workspace' ? 'Importing a complete workspace backup replaces this workspace, including its objects and panels.' : 'Choose a complete workspace backup, an asset, or a property. Object imports update the selected asset.';
    previewExport();
    ['export', 'copy', 'download'].forEach(action => { $('#workspace-io-' + action).disabled = !exporter.value; });
    $('#workspace-io-input').disabled = !importer.value;
    $('#workspace-io-import').disabled = importing || !importer.value;
  }
  function showImportExportTab(name) {
    document.querySelectorAll('[data-workspace-io-tab]').forEach(tab => {
      tab.setAttribute('aria-selected', String(tab.dataset.workspaceIoTab === name));
    });
    $('#workspace-io-export-panel').hidden = name !== 'export';
    $('#workspace-io-import-panel').hidden = name !== 'import';
  }
  function initialiseImportExport() {
    const run = action => async () => { try { await action(); } catch (error) { status(error.message, 'error'); } };
    $('#workspace-io-format').addEventListener('change', updateImportExport);
    $('#workspace-io-exporter').addEventListener('change', updateImportExport);
    $('#workspace-io-importer').addEventListener('change', updateImportExport);
    $('#workspace-io-export').addEventListener('click', previewExport);
    $('#workspace-io-copy').addEventListener('click', run(async () => {
      const text = await previewExport();
      if (text) { await navigator.clipboard.writeText(text); status('Copied export data.', 'success'); }
    }));
    $('#workspace-io-download').addEventListener('click', run(async () => {
      const entry = objectWorkspace.ioEntries().find(entry => entry.id === $('#workspace-io-exporter').value);
      const format = $('#workspace-io-format').value || 'json', extension = format === 'json' || format === 'preset' ? 'json' : format === 'latex' ? 'tex' : format === 'sage' ? 'sage' : format === 'macaulay2' ? 'm2' : 'txt';
      const text = await previewExport();
      if (!text) return;
      const url = URL.createObjectURL(new Blob([text], { type: extension === 'json' ? 'application/json' : 'text/plain' })), link = document.createElement('a');
      link.href = url; link.download = entry.filename.replace(/\.json$/, '.' + extension); link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }));
    $('#workspace-io-import').addEventListener('click', run(async () => {
      if(importing)return;
      const key = $('#workspace-io-importer').value;
      const entry = objectWorkspace.ioEntries().find(entry => entry.id === key);
      importing=true;$('#workspace-io-import').disabled=true;
      try {
        const result=objectWorkspace.importText(key,$('#workspace-io-input').value);
        if(result?.then)status('Preparing import…');
        const note=(await result)?.importNote;
        status('Imported into ' + entry.label + '.' + (note?' '+note:''), 'success');
      } finally {importing=false;updateImportExport();}
    }));
  }

  function initialise() {
    panelCatalog = window.MathWorkspacePanelCatalog.create({assets:ASSET_SUBTYPES,definitions:window.MathWorkspaceObjects.definitions,nativePanels:ASSET_CARD_REGISTRY,
      resolveRefs: (id, refs, assets) => {
        const definition = window.MathWorkspaceObjects.definitions.find(item => item.id === id);
        return definition ? window.MathWorkspaceDefaults.panelRefs(definition, refs, assets, (kind, options = {}) => {
          const type = options.type || ASSET_SUBTYPES[kind][0][0], data = normalizedAssetData(kind, type, options.data || {});
          return assets.find(asset => asset.kind === kind && asset.type === type && JSON.stringify(normalizedAssetData(kind, type, asset.data)) === JSON.stringify(data));
        }) : refs;
      }
    });
    window.MathWorkspacePanelRegistry = panelCatalog;
    initialiseObjectPanels();
    initialiseImportExport();
    $('#workspace-split-view').addEventListener('click', () => setSplitView(!splitView));
    $('#workspace-io-card').classList.add('workspace-assets-inspector-card'); installWorkspaceOwnedCardChrome($('#workspace-io-card'), 'importExport'); enableWorkspaceOwnedCardDragging();
    $('#workspace-add-card').addEventListener('click', () => $('#workspace-card-picker').hidden ? openCardPicker() : closeCardPicker());
    // Add panel behaves like the other popovers: Escape or a press outside it (and outside its button) closes it.
    document.addEventListener('pointerdown', (event) => { if (!$('#workspace-card-picker').hidden && !$('#workspace-card-picker').contains(event.target) && !$('#workspace-add-card').contains(event.target)) closeCardPicker(); }, true);
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]') && closeCardPicker()) { event.preventDefault(); $('#workspace-add-card').focus(); } });
    document.querySelectorAll('[data-pane]').forEach((pane) => pane.addEventListener('pointerdown', () => focusCanvasPane(pane.dataset.pane)));
    $('#workspace-canvas-panes').addEventListener('workspace-options-resize', updateCanvasHeightLayout);
    $('#workspace-canvas-resizer').addEventListener('pointerdown', beginCanvasResize);
    $('#workspace-canvas-resizer').addEventListener('keydown', handleCanvasResizeKeydown);
    $('#workspace-assets-context-menu').addEventListener('keydown', handleContextMenuKeydown);
    // The + button toggles its own menu, so its pointer-down must not close it first.
    document.addEventListener('pointerdown', (event) => {
      if (!$('#workspace-assets-context-menu').hidden && !$('#workspace-assets-context-menu').contains(event.target) && !(addTabMenuOpen() && event.target.closest?.('[data-workspace-add-tab]'))) closeAssetsContextMenu();
      const picker = assetState.referencePicker;
      if (picker && !event.composedPath().some(node => node === picker.node || node === picker.control || node === picker.stage || node.classList?.contains('is-pick-candidate'))) closeReferencePicker();
    }, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && closeReferencePicker()) event.preventDefault(); });
    window.addEventListener('blur', () => { closeAssetsContextMenu(); closeReferencePicker(); }); window.addEventListener('resize', () => { updateCanvasHeightLayout(); closeAssetsContextMenu(); closeCardPicker(); closeReferencePicker(); });
    document.querySelectorAll('[data-workspace-io-tab]').forEach(tab => {
      tab.addEventListener('click', () => showImportExportTab(tab.dataset.workspaceIoTab));
    });
    openCanvas('assets');
    const canvasPanes = $('#workspace-canvas-panes');
    let lastPaneWidth = canvasPanes.clientWidth;
    new ResizeObserver(() => {
      const width = canvasPanes.clientWidth;
      if (width === lastPaneWidth) return;
      lastPaneWidth = width;
      if (splitShown !== shouldShowSplit()) renderCanvasView();
      else updateSplitButton();
    }).observe(canvasPanes);
    const creationEntries=window.MathWorkspaceCreation.catalog(ASSET_SUBTYPES,window.MathWorkspaceObjects.kindLabels);
    creationPicker = window.MathWorkspaceCreation.init({entries:creationEntries,create:createAsset,prepare:prepareAssetCreation,dependencies:creationDependencies,capabilities:()=>assetState.snapshot.capabilities,returnFocus:()=>assetState.view});
    designLab = window.MathWorkspaceDesignLab.init({
      render: renderAssets,
      mount(node) {
        $('#workspace-cards').prepend(node);
        createDockedPanel({id:DESIGN_LAB_ID,key:node.id,source:'sidebar'});
        const current = () => dockedPanels.get(DESIGN_LAB_ID) || createDockedPanel({id:DESIGN_LAB_ID,key:node.id,source:'sidebar'});
        installWorkspaceOwnedCardChrome(node,'design-lab',{hide:()=>placeDockedPanel(current(),'hidden'),actions:[['move-area','Move to main area','↗',()=>moveDockedToMain(current())]]});
        const head=node.querySelector('.card-head');
        const toggle=event=>{if(!shouldToggleWorkspaceOwnedCard(event,node))return;node.classList.toggle('collapsed');head.setAttribute('aria-expanded',String(!node.classList.contains('collapsed')));};
        head.addEventListener('click',toggle);head.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();toggle(event);}});
      },
      show(node) {const record=dockedPanels.get(DESIGN_LAB_ID)||createDockedPanel({id:DESIGN_LAB_ID,key:node.id,source:'sidebar'});placeDockedPanel(record,'side');node.hidden=false;node.scrollIntoView({block:'nearest'});},
      remove(node) {if(canvases.has(DESIGN_LAB_ID))closeCanvas(DESIGN_LAB_ID);dockedPanels.delete(DESIGN_LAB_ID);byId.delete(DESIGN_LAB_ID);node.remove();renderCardPicker();}
    });
  }

  window.MathWorkspaceAssetsTest = { assetKey, layouts: ASSET_LAYOUTS.slice(), selectAssetKey, orderedAssets, state: assetState, assetRequest, canonicalAssetName, normalizedAssetData, validateAssetData, referenceFieldSpecs, referenceEligibility, referenceWouldCreateCycle, referenceDragKey, isDirectSheafType, inferredSheafBase, assetMathSignature, invalidateDerivedAssetProperties, createAssetPropertyCommand, commitAssetPropertyCommand, captureAndCommitAssetPropertyCommand, cardSupportsAsset, assetCardInstanceKey, ASSET_CARD_REGISTRY, NATIVE_ASSET_CARD_TYPES, assetsCardState, assetsUtilitySlots, assetInputPanelTitle, createAssetsCardCoordinator, planAssetPropertySlotBinding, bindAssetPropertySlot, handleAssetPropertySessionChange, createAssetInputInstance, ensureAssetInputInstance, assetInputInstanceForRef, validateAssetInputDraft, createAssetInputCommitCommand, commitAssetInputCommand, resolveAssetInputConflict, updateAssetInputDraft, scheduleAssetInputAutosave, flushAssetInputInstance, cancelAssetInputAutosave, queueAssetInputAutosave, drainAssetInputQueue, removeAssetInputInstances, acceptAssetInputAsyncResult, markAffectedAssetPropertyInstances, reprojectActiveAssetPropertySlots, INPUT_AUTOSAVE_DEBOUNCE_MS, INPUT_AUTOSAVE_MAX_WAIT_MS, DEFAULT_CANVAS_HEIGHT, MIN_CANVAS_HEIGHT, MAX_CANVAS_HEIGHT, canvasHeightFor };
  Object.assign(window.MathWorkspaceAssetsTest, { createObjectAsset, updateObjectAsset, localAssetSnapshot, applyAssetSnapshot, openCanvas, closeCanvas, setSplitView, selectCanvasTab, createAsset, modifyAsset, renderAssetInput });
  function typesetWorkspaceWhenReady() {
    if (!window.MathJax?.typesetPromise) return;
    renderCanvasTabs();
    window.MathJax.typesetPromise([document.body]).then(() => window.MathWorkspaceAssetIcons.typeset(document.body)).catch(() => {});
  }

  function tutorialAssetName(name) {
    const names = new Set(assetState.snapshot.assets
      .flatMap(asset => [canonicalAssetName(asset.name), plainAssetName(asset.name)]));
    let candidate = name;
    for (let index = 2; names.has(canonicalAssetName(candidate)) || names.has(plainAssetName(candidate)); index++) candidate = `${name}_{${index}}`;
    return candidate;
  }

  function focusTutorialPanels(keep = []) {
    const ioCard = $('#workspace-io-card');
    const ioDock = dockedPanels.get('dock:workspace-io-card');
    if (ioDock && ioDock.location !== 'side') placeDockedPanel(ioDock, 'side');
    importExportSlot.visible = assetState.cards.importExport = true;
    for (const panel of objectWorkspace.panels.values()) {
      if (!panel.closed && !keep.includes(panel)) objectWorkspace.setVisible(panel.id, false);
    }
    for (const record of dockedPanels.values()) {
      if (record.location !== 'hidden' && record.node !== ioCard) placeDockedPanel(record, 'hidden');
    }
    for (const slot of assetsCardState.slots.values()) slot.visible = false;
    if (!canvases.has('assets')) openCanvas('assets');
    renderInspector();
    renderCardPicker();
  }

  function showTutorialSplit(left, right) {
    if (!canvases.has('assets')) openCanvas('assets');
    if (splitShown) focusCanvasPane('primary');
    setSplitView(false);
    // Result presets choose their own pair of canvases.
    paneCanvases.secondary = '';
    objectWorkspace.move(left, 'main');
    setSplitView(true);
    focusCanvasPane('secondary');
    objectWorkspace.move(right, 'main');
    focusCanvasPane('primary');
  }

  let tutorialYoungEdits;
  let tutorialVarietyEdits;
  function recordTutorialVarietyEdit(record, next) {
    if (!tutorialVarietyEdits || record.kind !== 'variety' || record.type !== 'complete-intersection'
      || next.type !== record.type) return;
    if (['dimension', 'degrees'].some(field => String(record.data[field]) !== String(next.data[field]))) {
      const key = assetKey(record);
      tutorialVarietyEdits.set(key, (tutorialVarietyEdits.get(key) || 0) + 1);
    }
  }
  function restoreTutorialSelectionMode(multiple) {
    assetState.touchMultiSelect = multiple;
    if (assetState.view) assetState.view.dataset.touchMultiselect = String(multiple);
  }

  window.addEventListener('workspace-mathjax-ready', typesetWorkspaceWhenReady);
  document.addEventListener('DOMContentLoaded', () => {
    initialise();
    // Take the reset template from the freshly initialized workspace.
    const blank = captureWorkspace();
    delete blank.workspace.settings;
    window.MathWorkspaceLoader?.shellReady({ open:openCanvas });
    window.MathWorkspaceTutorialAPI = Object.freeze({
      beginSession() {
        tutorialYoungEdits = new Map();
        tutorialVarietyEdits = new Map();
        restoreTutorialSelectionMode(false);
        restoringWorkspace = true;
        try {
          applyWorkspaceBackup(window.MathWorkspaceIO.clone(blank));
          showImportExportTab('export');
          status('');
        } finally {
          restoringWorkspace = false;
          scheduleDefaultCleanup();
          updateImportExport();
        }
      },
      assetKey,
      panelsFit,
      revision: () => assetState.snapshot.revision,
      youngRowsRevision: key => tutorialYoungEdits?.get(key) || 0,
      varietyRevision: key => tutorialVarietyEdits?.get(key) || 0,
      snapshot: localAssetSnapshot,
      captureWorkspace() {
        return {
          workspace: captureWorkspace(),
          multiple: !!assetState.touchMultiSelect,
          pickerOpen: !$('#workspace-card-picker').hidden
        };
      },
      async restoreWorkspace(checkpoint) {
        await restoreWorkspace(JSON.stringify(checkpoint.workspace));
        restoreTutorialSelectionMode(checkpoint.multiple);
        if (checkpoint.pickerOpen) openCardPicker();
      },
      selected: () => [...assetState.selected],
      select: selectAssetKey,
      create(kind, name, data) {
        return createObjectAsset(kind, { ...(name && { name: tutorialAssetName(name) }), data });
      },
      createVariety(type, data) { return createObjectAsset('variety', { type, data }); },
      commitInput(panel) { flushAssetInputInstance(panel.assetInput); },
      openAssetProperty(type, key) { return bindAssetPropertySlot(type, assetRefFromKey(key), { focus: false }); },
      assetProperty(type, key) {
        const slot = assetsCardState.slots.get(type);
        const instance = assetsCardState.instances.get(slot?.activeInstanceKey);
        return slot?.visible && instance && assetKey(instance.targetRef) === key ? slot.rendererSession : null;
      },
      moveToMain(panel) {
        focusPaneForMove(panel.id);
        objectWorkspace.move(panel, 'main');
      },
      update: updateObjectAsset,
      openPanel: (...args) => objectWorkspace.open(...args),
      panels: () => [...objectWorkspace.panels.values()],
      revealPanel: panel => objectWorkspace.reveal(panel),
      focusPanels: focusTutorialPanels,
      showSplit: showTutorialSplit,
      promoteSidePanel(panel) {
        if (panel.location !== 'side') objectWorkspace.move(panel, 'side');
        promoteInspectorCard(panel.node);
        syncWorkspaceOwnedCardOrder();
        if (panel.collapsed) objectWorkspace.reveal(panel);
      },
      collapseImportExport() {
        importExportSlot.collapsed = true;
        applyWorkspaceOwnedSlotPresentation($('#workspace-io-card'), 'importExport');
      },
      preparePropertyExport(panel) {
        const ioCard = $('#workspace-io-card');
        const dock = dockedPanels.get('dock:workspace-io-card');
        if (dock && !ioCard.checkVisibility()) {
          importExportSlot.visible = assetState.cards.importExport = true;
          placeDockedPanel(dock, 'side');
        }
        importExportSlot.collapsed = false;
        applyWorkspaceOwnedSlotPresentation(ioCard, 'importExport');
        showImportExportTab('export');
        $('#workspace-io-exporter').value = 'property:' + panel.computation.id;
        updateImportExport();
        return $('#workspace-io-download');
      },
      openPicker: openCardPicker,
      closePicker: closeCardPicker,
      closeContextMenu: closeAssetsContextMenu
    });
    if (window.MathJax?.typesetPromise) Promise.resolve(window.MathJax.startup?.promise).then(typesetWorkspaceWhenReady);
  });
}());
