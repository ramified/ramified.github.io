(function () {
  'use strict';

  const copy = {
    result: 'Show me the result', guide: 'Guide me',
    back: '‹ Back', next: 'Next', finish: 'Done', tip: 'Tip', closeTutorial: 'Close tutorial',
    done: action => `Nice — that's done! Press ${action}${action === 'Next' ? ' to continue' : ''}.`,
    showHow: 'Show me how',
    blocked: 'Try the highlighted spot.',
    missingDiagrams: 'The example diagrams are missing. Use Guide me to start from scratch.',
    missingPanels: 'Open a Young diagram display and the Littlewood–Richardson panel, then try again.',
    unknown: 'This tutorial or mode is unavailable.', failed: 'The tutorial could not start.',
    failedStep: 'This step could not be completed. Try it in the workspace or exit.',
    failedBack: 'Could not go back. Try again.'
  };
  const $ = (selector, root = document) => root?.querySelector(selector);
  const contextMenu = '#workspace-assets-context-menu:not([hidden])';
  const addPanel = () => $('#workspace-add-card');
  const picker = () => $('#workspace-card-picker:not([hidden])');
  const assetsContent = () => $('[data-assets-content]');
  const assetsView = () => assetsContent()?.closest('.workspace-assets-view');
  const addTab = () => $('[data-workspace-add-tab]');
  const assetTile = key => $(`[data-asset-key="${CSS.escape(key || '')}"]`);
  const canvasTab = id => $(`[data-canvas-tab="${CSS.escape(id)}"]`);
  const menuItem = (text, owner) => {
    const menu = $(contextMenu);
    if (menu?.dataset.menuOwner === owner) return [...menu.querySelectorAll(':scope > button')]
      .find(button => !button.disabled && button.textContent === text);
  };
  const coarse = () => matchMedia('(pointer: coarse)').matches;
  const activate = () => coarse() ? 'Tap' : 'Click';
  const assetsBackground = path => path.includes(assetsContent())
    && !path.some(node => node.matches?.('[data-asset-key], input, select, button, a'));
  const createDetour = {
    context: assetsBackground,
    menu: () => {
      const menu = $(contextMenu);
      return menu?.dataset.menuOwner === 'asset-background' ? menu : null;
    },
    text: 'Sneaky! 🕵️ We locked this menu before you got here — tap outside to back out.'
  };
  const shown = element => element?.checkVisibility({ visibilityProperty: true }) && !element.closest('[inert]');
  const cue = (element, text, emphasis, allow) => ({ element, text, emphasis, allow });
  const menuCue = (item, text, ...alsoAllow) =>
    ({ ...cue(item, text, undefined, [item, ...alsoAllow]), menu: item.closest(contextMenu) });
  const parts = [
    { role: 'lambda', name: '\\lambda', rows: [3, 1], symbol: 'λ' },
    { role: 'mu', name: '\\mu', rows: [2], symbol: 'μ' }
  ];
  const operandKeys = state => parts.map(part => state.keys[part.role]);
  const asset = (state, part) => state.assets.get(state.keys[part.role]);
  const youngView = (state, key) => state.panels.find(panel => !panel.closed && panel.definition.id === 'young-view'
    && panel.computation.refs.lambda === key);
  const matchingPanel = (state, panel) => {
    const [lambda, mu] = operandKeys(state), refs = panel.computation?.refs;
    return panel.definition.id === 'lr' && refs.lambda === lambda && refs.mu === mu && !refs.nu;
  };
  const lrPanel = state => state.panels.find(panel => !panel.closed && matchingPanel(state, panel));
  const native = (panel, id) => {
    const editor = panel?.propertyRenderer?.editor;
    return editor?.inspectorShadow?.getElementById(id) || editor?.shadow?.getElementById(id);
  };
  const outputEquation = output => output?.querySelector('.decomp-formula');
  const lrOutput = state => native(lrPanel(state), 'schur-out');
  // The stable GL engine keeps this cap private to double_young_diagram.js.
  const MAX_STABLE_LR_BOXES = 15;
  const MAX_LAMBDA_BOXES = MAX_STABLE_LR_BOXES - 1;
  const tooBig = `That's too big to compute — keep λ and μ to ${MAX_STABLE_LR_BOXES} boxes in total.`;
  const lambdaTooBig = `That's too big — keep λ to ${MAX_LAMBDA_BOXES} boxes or fewer.`;
  const goBack = "That's too big — go back and make λ or μ smaller.";
  const boxCount = (state, operands = parts) => operands.reduce((total, part) =>
    total + (asset(state, part)?.data.rows || []).reduce((size, row) => size + row, 0), 0);
  const overBoxLimit = state => boxCount(state) > MAX_STABLE_LR_BOXES;
  const computed = state => lrPanel(state)?.computation.status === 'current' && !!outputEquation(lrOutput(state));
  const operandsSelected = state => state.api.selected().join() === operandKeys(state).join();
  const computeControl = panel => native(panel, 'compute-schur');
  const stableControl = panel => panel?.lrModeButtons?.find(([, fixed]) => !fixed)?.[0];
  const needsStable = panel => panel?.computation.settings.fixedRank && !shown(computeControl(panel));
  const needsSmallerDiagrams = state => {
    const panel = lrPanel(state);
    return !needsStable(panel) && (overBoxLimit(state)
      || (panel?.computation.status === 'current' && !outputEquation(lrOutput(state))));
  };
  const diagramControl = panel => native(panel, 'yd-canvas');
  const canDraw = panel => shown(diagramControl(panel));
  const drawControls = panel => ['yd-canvas', 'grid-rows', 'grid-cols'].map(id => native(panel, id)).filter(Boolean);

  function createYoung(state, part, rows = []) {
    const record = state.api.create('young', part.name, { rows });
    const key = state.api.assetKey(record);
    state.keys[part.role] = key;
    state.seen.add(key);
    return key;
  }

  function openLR(state) {
    const [lambda, mu] = operandKeys(state);
    return state.api.openPanel('lr', '', 'side', { refs: { lambda, mu, nu: '' } });
  }

  function selectBoth(state) {
    const [lambda, mu] = operandKeys(state);
    state.api.select(lambda);
    state.api.select(mu, { ctrlKey: true });
  }

  function compute(state, panel = lrPanel(state)) {
    state.api.closePicker();
    state.api.revealPanel(panel);
    if (needsStable(panel)) stableControl(panel).click();
    computeControl(panel).click();
  }

  function panelCue(panel, control, instruction, label, emphasis) {
    if (!shown(panel.node)) return cue(canvasTab(panel.id), `Select the ${label} tab to continue.`);
    if (panel.node.classList.contains('collapsed')) return cue(panel.head, `Expand ${label} to continue.`);
    return cue(control, instruction, emphasis);
  }

  function computeCue(panel, instruction) {
    const recover = needsStable(panel);
    return panelCue(panel, recover ? stableControl(panel) : computeControl(panel),
      recover ? 'Switch back to Stable (GL) to compute.' : instruction, 'Littlewood–Richardson',
      recover ? 'Stable (GL)' : 'Compute');
  }

  function createCue(part, created) {
    return createObjectCue('young', 'Young', `Young for ${part.symbol}`, part.symbol, part === parts[0], created);
  }

  function createObjectCue(kind, label, choice, name, first, created) {
    const view = assetsView();
    const plus = addTab();
    // The empty-state button disappears on creation. Keep its surrounding work area outlined.
    const placementAnchor = first && shown(view) ? view : plus;
    const outline = placementAnchor === view || (created && !first) ? [view] : [plus, view];
    const workspaceCue = { outline, placementAnchor };
    if (created) return { ...workspaceCue, blockedHint: 'Press Next to continue.' };

    const dialog = $('#workspace-create-dialog[open]');
    if (dialog) {
      const young = $(`[data-create-group] [data-create-kind="${kind}"]`, dialog);
      const list = $('.workspace-create-results', dialog);
      if (shown(young)) {
        const bounds = list.getBoundingClientRect(), row = young.getBoundingClientRect();
        const middle = (row.top + row.bottom) / 2;
        const inView = middle >= bounds.top && middle <= bounds.bottom;
        const scroll = coarse() ? 'Swipe' : 'Scroll';
        return { ...cue(inView ? young : list, inView ? `Now choose ${choice}.`
          : `${scroll} the list to find ${label}.`, undefined, inView ? [young] : []), scrollArea: list,
          areaHint: inView ? undefined : `${scroll} to find ${label} first.` };
      }
      const search = $('[data-create-search]', dialog);
      return shown(search) ? cue(search, `Clear the search or filters to find ${label}.`)
        : cue($('.workspace-create-filter-details > summary', dialog), `Open Filters to find ${label}.`);
    }
    const newObject = menuItem('New object…', 'add-tab') || menuItem('New…', 'asset-background');
    const instruction = `${activate()} New object, then choose ${choice}.`;
    if (newObject) return menuCue(newObject, newObject.textContent === 'New…'
      ? `${activate()} New, then choose ${choice}.` : instruction);
    const button = [...document.querySelectorAll('[data-assets-create], [data-canvas-empty-action="new-object"]')].find(shown);
    const alternative = !button && shown(assetsContent()) ? `, or ${coarse() ? 'long-press' : 'right-click'} empty space in Assets,` : '';
    const primary = button || plus;
    const text = button ? instruction : `${activate()} + next to the tabs${alternative} to create ${name}.`;
    return { ...cue(primary, text, undefined, [button, plus]),
      ...workspaceCue,
      areaHint: alternative ? `${coarse() ? 'Long-press' : 'Right-click'} empty space in Assets.` : undefined,
      context: assetsBackground };
  }

  function assetsCue(name = 'the diagrams') {
    const tab = canvasTab('assets');
    if (tab) return cue(tab, `Open the Assets tab to find ${name}.`);
    const entry = menuItem('Assets', 'add-tab');
    if (entry) return menuCue(entry, `Choose Assets to find ${name}.`);
    return cue(addTab(), 'Open + to bring Assets back.');
  }

  function openDiagramCue(state, key, name, short = false) {
    const tile = assetTile(key);
    if (!shown(tile)) return assetsCue(name);
    const text = short ? `${coarse() ? 'Double-tap' : 'Double-click'} ${name} to open it.`
      : coarse() ? `Double-tap ${name}, or long-press it and choose Open.`
      : `Double-click ${name}, or right-click it and choose Open.`;
    const open = state.api.selected().join() === key && menuItem('Open', 'asset-item');
    return open ? menuCue(open, 'Choose Open.', tile) : cue(tile, text);
  }

  function diagramSteps(part) {
    const [lambda] = parts;
    const drawingLambda = part === lambda;
    const created = state => !!asset(state, part);
    const limitHint = drawingLambda ? lambdaTooBig : tooBig;
    const tooBigToDraw = drawingLambda ? state => boxCount(state, [lambda]) > MAX_LAMBDA_BOXES : overBoxLimit;
    const mustShrinkLambda = state => !drawingLambda && boxCount(state, [lambda]) > MAX_LAMBDA_BOXES;
    const shrinkLambdaHint = 'Leave room for μ — go back and make λ smaller.';
    return [
      {
        done: created,
        detour: createDetour,
        avoid: () => [assetsView()],
        waitingHint: `Create the ${part.symbol} diagram first.`,
        target: state => createCue(part, created(state)),
        perform(state) {
          createYoung(state, part);
          $('#workspace-create-dialog[open]')?.close();
        }
      },
      {
        backTo: 'done',
        done: state => {
          const diagram = asset(state, part);
          return diagram?.type === 'partition' && diagram.data.rows.length > 0 && !tooBigToDraw(state);
        },
        workArea: state => {
          const panel = youngView(state, state.keys[part.role]);
          return canDraw(panel) ? drawControls(panel) : [];
        },
        doneSpotlight: state => diagramControl(youngView(state, state.keys[part.role])),
        avoid(state) {
          const panel = youngView(state, state.keys[part.role]);
          // A display opens into the canvas beside Assets. Use the canvas bounds before that pane exists.
          return panel && canDraw(panel) ? [panel.node] : [canvasPanes()];
        },
        doneText: 'Nice! Keep drawing, or press Next.',
        waitingHint: state => mustShrinkLambda(state) ? shrinkLambdaHint
          : tooBigToDraw(state) ? limitHint : `Draw a non-empty ${part.symbol} diagram first.`,
        target(state, back) {
          if (mustShrinkLambda(state)) return cue(back, shrinkLambdaHint);
          const key = state.keys[part.role], panel = youngView(state, key);
          if (panel) {
            return panelCue(panel, diagramControl(panel),
              tooBigToDraw(state) ? limitHint : `${activate()} cells to draw ${part.symbol}, for example (${part.rows.join(',')}).`,
              `${part.symbol} diagram`);
          }
          return openDiagramCue(state, key, part.symbol);
        },
        perform: state => state.api.update(asset(state, part), {
          data: { rows: part.rows }
        })
      }
    ];
  }

  const resultRows = state => parts.map(part => asset(state, part).data.rows);
  const reshaped = state => operandKeys(state).some((key, index) => state.api.youngRowsRevision(key) !== state.reshapeRevisions[index])
    && resultRows(state).every(row => row.length) && !overBoxLimit(state);
  const walkPanels = state => operandKeys(state).map(key => youngView(state, key));
  // Only the controls the lesson needs (I3).
  const visibleWalkPanels = state => walkPanels(state).filter(canDraw);
  const walkCards = state => visibleWalkPanels(state).flatMap(drawControls);
  const canvasPanes = () => $('#workspace-canvas-panes');
  const operandTabs = state => operandKeys(state).map(key => canvasTab(youngView(state, key)?.id || ''));
  // Two pictures side by side, in either order. No cue means that both are shown.
  function pairCue(state, pair, purpose) {
    const missing = pair.find(([tab]) => !tab.dataset.shownIn);
    if (!missing) return;
    if (singleView().getAttribute('aria-pressed') !== 'true') return cue(singleView(), 'Press Split view.');
    const [other] = pair.find(entry => entry !== missing);
    return dragTab(state, ...missing, other.dataset.shownIn !== 'primary', purpose);
  }
  function dragTab(state, tab, name, left, purpose = '') {
    const side = left ? 'primary' : 'secondary', pane = $('#workspace-canvas-pane-' + side);
    const goal = `the ${name} tab onto the ${left ? 'left' : 'right'} pane`;
    const action = state.tabAction || activate(), verb = action.toLowerCase();
    const text = state.tabClicks >= 4 ? `${action}, ${verb}, ${verb}… 🙃 Drag ${goal}.`
      : state.tabClicks >= 2 ? `Don't ${verb} it: drag ${goal}.` : `Drag ${goal}${purpose}.`;
    return { ...cue(tab, text), dropPane: pane, focusPane: pane, areaHint: `Drag ${goal}.`,
      clickHint(event, path) {
        if (tab.dataset.shownIn !== side && path.some(node => node.dataset?.canvasTab === tab.dataset.canvasTab)) {
          state.tabClicks++;
          state.tabAction = event.pointerType === 'touch' ? 'Tap' : activate();
        }
      } };
  }
  function shapeCue(state) {
    const [lambda, mu] = operandTabs(state);
    if (!lambda || !mu) return cue(null, 'Your result is ready.');
    return pairCue(state, [[lambda, 'λ'], [mu, 'μ']], ' to see both shapes beside the result');
  }
  const splitTip = {
    tip: true,
    when: state => state.api.panelsFit('young-view', 'young-view'),
    enter(state) { state.tabClicks = 0; },
    done: state => !shapeCue(state),
    doneText: 'Nice — both at once!',
    unmasked: state => [lrOutput(state)],
    workArea: state => operandTabs(state).filter(Boolean),
    target(state) {
      return { ...(shapeCue(state) || cue(operandTabs(state)[0], '')),
        avoid: [canvasPanes(), lrOutput(state)].filter(Boolean) };
    }
  };

  function selectCue(state) {
    const selected = state.api.selected(), [lambda, mu] = operandKeys(state);
    const first = assetTile(lambda), second = assetTile(mu);
    if (!shown(first) || !shown(second)) return assetsCue();
    const addSecond = selected[0] === lambda;
    const multiple = first.closest('.workspace-assets-view').dataset.touchMultiselect === 'true';
    const menu = menuItem(multiple ? 'Finish multiple selection' : 'Select multiple', 'asset-item');
    if (menu) return menuCue(menu, multiple ? 'Tap Finish multiple selection.' : 'Tap Select multiple.', first, second);
    if (!addSecond) return cue(first, `${activate()} λ to select it.`);
    if (coarse()) {
      if (!multiple) return cue(first, 'Long-press λ to find Select multiple.');
      return cue(second, 'Tap μ to select both factors.', undefined, [first, second]);
    }
    return { ...cue(second, 'Ctrl/Cmd-click or Shift-click μ to select both factors.', undefined, [first, second]),
      clickHint: (event, path) => path.includes(second) && !event.ctrlKey && !event.metaKey && !event.shiftKey
        && 'Hold Ctrl/Cmd or Shift while clicking μ.' };
  }

  function addLRCue() {
    return addPropertyCue('lr', 'Littlewood–Richardson', 'Littlewood–Richardson Decomposition', `${activate()} Add panel to add the LR decomposition.`);
  }

  function addPropertyCue(type, label, choiceLabel, text, attribute = 'panel-type') {
    const panelPicker = picker();
    const list = $('#workspace-card-options', panelPicker);
    const choice = $(`#workspace-card-options > label input[data-${attribute}="${type}"]`)?.closest('label');
    if (list && choice) {
      const bounds = list.getBoundingClientRect(), row = choice.getBoundingClientRect();
      // Clickable counts as in view: the row's centre is inside the list's visible part.
      const middle = (row.top + row.bottom) / 2;
      const inView = middle >= Math.max(0, bounds.top) && middle <= Math.min(innerHeight, bounds.bottom);
      const scroll = coarse() ? 'Swipe' : 'Scroll';
      return {
        ...cue(inView ? choice : list, inView ? `Tick ${choiceLabel}.`
          : `${scroll} the list to find ${label}.`, undefined, [inView ? choice : null, addPanel()]),
        areaHint: inView ? undefined : `${scroll} to find ${label} first.`,
        scrollArea: list, avoid: [panelPicker, addPanel()], placementAnchor: panelPicker
      };
    }
    const entry = menuItem('Add panel…', 'add-tab');
    if (entry) return menuCue(entry, text);
    const plus = addTab(), button = addPanel();
    return cue(button, text, undefined, [button, plus]);
  }

  const reshapeControl = state => {
    const panels = walkPanels(state).filter(canDraw);
    const panes = canvasPanes();
    return panels.length === 2 && panels.every(panel => panes.contains(panel.node))
      ? panes : diagramControl(panels[0]);
  };

  const walkthroughSteps = [
    {
      backTo: 'done',
      done: reshaped,
      workArea: walkCards,
      avoid: state => visibleWalkPanels(state).map(panel => panel.node),
      doneSpotlight: reshapeControl,
      doneText: 'Nice! Keep reshaping, or press Next.',
      waitingHint: state => overBoxLimit(state) ? tooBig : 'Change a diagram first.',
      target(state) {
        // The spotlight covers both panes; only the work area (cells, rows, cols) is clickable.
        return cue(reshapeControl(state), overBoxLimit(state) ? tooBig : `Your turn — ${activate().toLowerCase()} some boxes to reshape λ or μ.`, undefined, []);
      },
      perform(state) {
        const rows = [resultRows(state)[0].join() === '4,1' ? [3, 1] : [4, 1], parts[1].rows];
        parts.forEach((part, i) => state.api.update(asset(state, part), { data: { rows: rows[i] } }));
      }
    },
    {
      done: computed,
      doneText: 'See how it changed? Try another shape, or press Done.',
      workArea: state => [...walkCards(state), computeControl(lrPanel(state))].filter(Boolean),
      doneSpotlight: state => lrOutput(state)?.closest('.card-body'),
      avoid: state => [lrOutput(state), ...walkCards(state)],
      growingOutput: state => lrPanel(state)?.node,
      waitingHint: state => needsSmallerDiagrams(state) ? tooBig : 'Compute the new result first.',
      target(state) {
        if (needsSmallerDiagrams(state)) return cue(reshapeControl(state), tooBig, undefined, []);
        return computeCue(lrPanel(state), 'Now hit Compute and watch the result change.');
      },
      perform: compute
    }
  ];

  const variety = state => state.assets.get(state.keys.variety);
  const ciInput = state => state.panels.find(panel => !panel.closed && panel.definition.id === 'variety-input'
    && panel.assetKey === state.keys.variety);
  const ciControl = (state, selector) => ciInput(state)?.node.querySelector(selector);
  const ciType = state => ciControl(state, '[data-assets-subtype]');
  const dimension = state => ciControl(state, '[data-assets-field="dimension"]');
  const equations = state => ciControl(state, '[data-assets-ci-count]');
  const degreesText = state => ciControl(state, '[data-assets-field="degrees"]');
  const degrees = state => [...(ciInput(state)?.node.querySelectorAll('[data-assets-ci-degree]') || [])];
  const hodge = state => state.api.assetProperty('hodge', state.keys.variety);
  const diamond = state => hodge(state)?.editor.inspectorShadow?.getElementById('hodge-chart');
  const ciData = state => variety(state)?.data;
  const ciDegrees = state => (ciData(state)?.degrees || '').split(',').map(d => d.trim()).filter(Boolean).map(Number);
  // The whole Input pane stays clear: new Degree sliders appear in it when Equations changes.
  const ciAvoid = state => [ciInput(state)?.node, hodge(state)?.inspectorHost, $('#workspace-split-view').parentElement, assetTile(state.keys.variety), diamond(state), dimension(state), equations(state), ...degrees(state)].filter(Boolean);
  // Above dimension 12 the panel replaces the Hodge table with a note. Keep whichever is there lit.
  const ciResult = state => [shown(diamond(state)) ? diamond(state) : hodge(state)?.inspectorHost].filter(Boolean);
  function createVariety(state, type, data) {
    const record = state.api.createVariety(type, data);
    state.keys.variety = state.api.assetKey(record);
    state.seen.add(state.keys.variety);
    return state.api.openPanel('variety-input', state.keys.variety, 'side');
  }
  function setCI(state, ds, dim = 3) {
    const type = ciType(state);
    if (type.value !== 'complete-intersection') {
      type.value = 'complete-intersection';
      type.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const change = (control, value) => {
      control.value = String(value);
      control.dispatchEvent(new Event('input', { bubbles: true }));
    };
    change(dimension(state), dim);
    change(equations(state), ds.length);
    degrees(state).forEach((slider, i) => change(slider, ds[i]));
    state.api.commitInput(ciInput(state));
  }
  const openHodge = state => {
    state.api.closePicker();
    state.api.openAssetProperty('hodge', state.keys.variety);
  };
  const moveInput = state => state.api.moveToMain(ciInput(state));
  const moveButton = state => ciInput(state)?.moveButton;
  const inputInMain = state => ciInput(state)?.location === 'main';
  const editControls = state => [dimension(state), equations(state), degreesText(state), ...degrees(state)].filter(Boolean);
  const ciEditCue = (state, control, instruction, controls) => {
    const panel = ciInput(state);
    if (!shown(panel?.node)) return cue(canvasTab(panel?.id || ''), 'Select the Input tab to continue.');
    return { ...cue(control, instruction, undefined, []), placementAnchor: panel.node, preferLeft: true, frame: true, outline: controls.filter(Boolean).map(node => node.closest('.workspace-field') || node) };
  };
  const ciUnfinished = state => !!equations(state)?.disabled;
  const finishList = 'Finish the Degrees list, for example 3, 3.';
  // The first thing on the Input card that the learner has to set right again, and how.
  const ciRepair = state => variety(state)?.type !== 'complete-intersection' ? [ciType(state), 'Set Type to Complete intersection.']
    : ciUnfinished(state) ? [degreesText(state), finishList]
    : Number(ciData(state).dimension) !== 3 ? [dimension(state), 'Set Dimension back to 3.'] : undefined;
  const keepExploring = 'See the Hodge numbers change? Keep exploring, or press Done.';
  const ciTutorial = {
    id: 'hodge-ci',
    createKind: 'variety',
    title: 'Hodge numbers of complete intersections',
    blurb: 'Intersect two cubic hypersurfaces in projective 5-space and watch the Hodge numbers change as you drag the degrees.',
    resultTitle: 'A smooth intersection of two cubics in ℙ⁵ has h^{2,1} = 73. ✨',
    resources: ['complex'],
    refresh(state) {
      if (!variety(state)) delete state.keys.variety;
      for (const [key, record] of state.assets) {
        if (!state.keys.variety && !state.seen.has(key) && record.kind === 'variety') state.keys.variety = key;
        state.seen.add(key);
      }
    },
    steps: [
      {
        done: state => !!variety(state),
        detour: createDetour,
        avoid: () => [assetsView()],
        waitingHint: 'Create a Variety first.',
        target: state => createObjectCue('variety', 'Variety', 'Variety', 'a Variety', true, !!variety(state)),
        perform(state) {
          createVariety(state, 'abstract');
          $('#workspace-create-dialog[open]')?.close();
        }
      },
      {
        done: state => variety(state)?.type === 'complete-intersection',
        target: state => ciEditCue(state, ciType(state), 'Set Type to Complete intersection.', [ciType(state)]),
        workArea: state => [ciType(state)],
        doneSpotlight: ciType,
        avoid: ciAvoid,
        // The card grows when the type changes. Reserve that space so the bar does not move.
        growingOutput: state => ciInput(state)?.node,
        waitingHint: 'Set Type to Complete intersection.',
        perform: state => setCI(state, [])
      },
      {
        done: state => !!hodge(state),
        target: state => hodge(state) ? { ...cue(addPanel(), '', undefined, []), outline: [addPanel()] }
          : addPropertyCue('asset:hodge', 'Hodge Numbers', 'Hodge Numbers', `${activate()} Add panel, then tick Hodge Numbers.`),
        doneText: "Those are the Hodge numbers of projective 3-space. Press Next.",
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciResult,
        growingOutput: () => $('#workspace-cards'),
        waitingHint: 'Add the Hodge Numbers panel first.',
        perform: openHodge
      },
      {
        when: state => state.api.panelsFit('assets', 'variety-input'),
        done: inputInMain,
        target(state) {
          if (inputInMain(state)) return { ...cue(ciInput(state).node, '', undefined, []), outline: [ciInput(state).node] };
          return cue(moveButton(state), `${activate()} ↗ on the Input card to move it beside Assets.`);
        },
        workArea: state => inputInMain(state) ? [ciInput(state).node] : [],
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciResult,
        waitingHint: 'Move the Input card beside Assets.',
        perform: moveInput
      },
      {
        backTo: 'done',
        keepFocus: true,
        done: state => !ciRepair(state) && ciDegrees(state).length === 2,
        target(state) {
          state.cubicsReached = false;
          const [control, text] = ciRepair(state) || [equations(state), 'Drag Equations to 2.'];
          return ciEditCue(state, control, text, [control]);
        },
        workArea: state => shown(ciInput(state)?.node) ? [ciType(state), ...editControls(state)] : [],
        doneSpotlight: equations,
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciAvoid,
        doneText: state => ciDegrees(state).join() === '2,2' ? 'Smooth intersection of two quadrics: h^{2,1} = 2. Press Next.'
          : 'Two equations, so two degrees. Press Next.',
        waitingHint: state => ciRepair(state) ? 'Fix the highlighted field first.' : 'Set Equations to 2.',
        perform: state => setCI(state, [2, 2])
      },
      {
        backTo: 'done',
        keepFocus: true,
        // Reaching 3, 3 once is enough: the copy then invites the user to keep changing the degrees.
        done: state => (state.cubicsReached ||= ciDegrees(state).join() === '3,3'),
        target(state) {
          const sliders = degrees(state), firstDone = ciDegrees(state)[0] === 3;
          // An unfinished list, such as "3,", disables the sliders until it is complete.
          const slider = sliders[firstDone ? 1 : 0];
          if (ciUnfinished(state) || sliders.length !== 2) {
            return ciEditCue(state, degreesText(state), 'Type two degrees: 3, 3.', [degreesText(state), ...sliders]);
          }
          return ciEditCue(state, slider, firstDone && ciDegrees(state)[1] !== 3
            ? 'Now Degree 2.' : 'Drag Degree 1 and Degree 2 to 3.', [degreesText(state), ...sliders]);
        },
        // Typing the list is an equivalent path to dragging the sliders.
        workArea: state => shown(ciInput(state)?.node) ? [degreesText(state), ...degrees(state)].filter(Boolean) : [],
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciAvoid,
        doneText: state => ciUnfinished(state) ? finishList
          : ciDegrees(state).join() === '3,3' ? 'Smooth intersection of two cubics: h^{2,1} = 73 ✨ Keep dragging, or press Done.' : keepExploring,
        waitingHint: 'Set both degrees to 3.',
        perform: state => setCI(state, [3, 3])
      }
    ],
    result(state) {
      createVariety(state, 'complete-intersection', { dimension: '3', degrees: '3, 3', ambientDimension: '5' });
      openHodge(state);
    },
    showResult(state) {
      if (state.api.panelsFit('assets', 'variety-input')) moveInput(state);
    },
    readResult: state => ({ output: diamond(state) }),
    prepareWalkthrough(state) {
      if (!variety(state) || !ciInput(state) || !hodge(state)) return 'Open the complete intersection Input and Hodge Numbers panels first.';
      state.ciRevision = state.api.varietyRevision(state.keys.variety);
    },
    walkthroughSteps: [{
      backTo: 'done',
      keepFocus: true,
      done: state => state.api.varietyRevision(state.keys.variety) !== state.ciRevision,
      target: state => ciEditCue(state, dimension(state), 'Your turn — change the degrees, equations or dimension and watch the Hodge numbers.', editControls(state)),
      workArea: state => shown(ciInput(state)?.node) ? editControls(state) : [],
      unmasked: ciResult,
      avoid: ciAvoid,
      protect: ciAvoid,
      growingOutput: state => hodge(state)?.inspectorHost,
      doneText: state => ciUnfinished(state) ? finishList : shown(diamond(state)) ? keepExploring
        : 'The full table stops at dimension 12. Try a smaller one, or press Done.',
      waitingHint: 'Change a degree, the number of equations or the dimension.',
      perform: state => setCI(state, ciDegrees(state), Number(ciData(state).dimension) === 3 ? 2 : 3)
    }]
  };

  const labelOf = control => control?.closest('label') || control;
  const singleView = () => $('#workspace-split-view');
  const assetsClose = () => $('[data-canvas-tab-close="assets"]');
  const identity3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function sceneAngle(before, after) {
    if (!before || !after) return 0;
    // Relative rotation angle for two orthonormal 3D frames, from the trace.
    const trace = before.reduce((sum, row, i) => sum + row.reduce((dot, value, j) => dot + value * after[i][j], 0), 0);
    return Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2))) * 180 / Math.PI;
  }
  function setSceneRange(control, value) {
    control.value = String(value);
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // Resolve by the lesson's asset key on every lookup. Back can replace the entire scene.
  function sceneLesson(role, kind, name, label, early = "Hold on — you'll turn it in a moment.") {
    const key = state => state.keys[role];
    const record = state => state.assets.get(key(state));
    const input = state => state.panels.find(panel => !panel.closed && panel.definition.id === kind + '-input'
      && panel.assetKey === key(state));
    const dimension = state => input(state)?.dimension;
    function view(state) {
      const current = state.panels.find(p => !p.closed && p.definition.id === 'geometry-view'
        && p.computation.refs.nodes?.includes(key(state)));
      const views = state.sceneViews ||= {};
      if (current) views[role] = current;
      return state.panels.find(p => p === views[role] && !p.closed);
    }
    const frame = state => state.assets.get(view(state)?.computation.refs.frame);
    const canvas = state => native(view(state), 'slice-viewport');
    const depth = state => native(view(state), 'move-slice');
    const control = selector => state => view(state)?.propertyRenderer?.editor?.shadow?.querySelector(selector);
    const box = layer => state => control(`[data-scene-asset="${key(state)}"][data-layer-control="${layer}"]`)(state);
    const projection = box('visibleProjection'), slice = box('visibleSlice');
    const layerCue = (state, node, text) => shown(node) ? cue(labelOf(node), text, undefined, [])
      : cue(summary(state), 'Open Display options.', undefined, []);
    const menu = control('.workspace-young-display-options-controls');
    const result = state => [canvas(state)].filter(Boolean);
    const visible = state => shown(view(state)?.node) && shown(canvas(state));
    const earlyDrag = state => path => path.includes(canvas(state)) ? early : undefined;
    const avoid = state => [view(state)?.node, canvas(state), labelOf(depth(state)), menu(state)].filter(Boolean);
    // The guide may cover the options that a step does not use, never the picture or the rows of objects.
    const protect = state => [...result(state), labelOf(depth(state)), summary(state), slice(state)?.closest('[role="group"]')].filter(Boolean);
    const editing = { keepFocus: true, backTo: 'done', avoid, unmasked: result, protect, clearOnPhone: true, placementAnchor: state => view(state)?.node };
    const surface = state => [control('.workspace-native-surface')(state)];
    const collect = control('[data-scene-action="collect"]');
    function options(step, extra) {
      const area = extra ? (state, mask) => [...surface(state), ...extra(state, mask)].filter(Boolean) : surface;
      const cleared = state => {
        const { nodes, asset } = view(state).computation.refs;
        return !nodes.length && !asset;
      };
      const target = state => cleared(state) ? layerCue(state, collect(state), 'Press Collect to bring ' + name + ' back.') : step.target(state);
      return {
        ...editing, ...step, workArea: area, unmasked: state => area(state, true), target,
        done: state => !cleared(state) && step.done(state),
        doneSpotlight: state => target(state).element,
        perform(state) {
          if (cleared(state)) collect(state).click();
          step.perform(state);
        }
      };
    }
    function refresh(state) {
      if (!record(state)) delete state.keys[role];
      for (const [id, asset] of state.assets) {
        if (!key(state) && !state.seen.has(id) && asset.kind === kind) state.keys[role] = id;
        state.seen.add(id);
      }
    }
    function create(state, data = {}) {
      const asset = state.api.create(kind, name, data);
      state.keys[role] = state.api.assetKey(asset);
      state.seen.add(key(state));
    }
    const open = state => state.api.openPanel('geometry-view', key(state), 'main');
    const objectName = kind === 'weyl' ? label : 'a ' + label;
    const createStep = {
      done: state => !!record(state), detour: createDetour,
      avoid: () => [assetsView()],
      target: state => createObjectCue(kind, label, label, objectName, true, !!record(state)),
      waitingHint: 'Create ' + objectName + ' first.',
      perform(state) {
        create(state);
        state.api.openPanel(kind + '-input', key(state), 'side');
        $('#workspace-create-dialog[open]')?.close();
      }
    };
    const dimensionStep = (number = 3) => ({
      done: state => record(state)?.data.ambientDimension === number,
      target: state => ({ ...cue(dimension(state), 'Set Dimension to ' + number + '.', undefined, []), placementAnchor: input(state)?.node }),
      workArea: state => [dimension(state)].filter(Boolean),
      doneSpotlight: dimension,
      avoid: state => [input(state)?.node, dimension(state)],
      waitingHint: 'Set Dimension to ' + number + ' first.',
      perform(state) { const field = dimension(state); field.value = String(number); field.dispatchEvent(new Event('input', { bubbles: true })); }
    });
    const displayName = state => record(state)?.plainName || name;
    const openStep = {
      done: visible,
      target(state) {
        if (visible(state)) return { ...cue(canvas(state), '', undefined, []), outline: [canvas(state)], areaHint: earlyDrag(state) };
        const tile = assetTile(key(state));
        const action = state.api.selected().join() === key(state) && menuItem('Open', 'asset-item');
        return action ? menuCue(action, 'Choose Open.', tile) : cue(tile, (coarse() ? 'Double-tap ' : 'Double-click ') + displayName(state) + ' to open it.');
      },
      avoid: state => [assetsView(), view(state)?.node],
      unmasked: result,
      waitingHint: 'Open ' + name + ' first.',
      perform: open
    };
    const rotation = {
      enter(state, restoredDone) {
        state.basisStart = frame(state)?.data.basis.map(row => [...row]);
        state.turned = restoredDone;
      },
      done: state => (state.turned ||= sceneAngle(state.basisStart, frame(state)?.data.basis) >= 10),
      perform(state) {
        const a = Math.PI / 6, b = 25 * Math.PI / 180;
        const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const f = frame(state);
        const matrix = [[ca, sa * sb, -sa * cb], [0, cb, sb], [sa, -ca * sb, ca * cb]];
        const basis = f.data.basis.map(row => matrix[0].map((_, j) =>
          row.reduce((sum, value, i) => sum + value * matrix[i][j], 0)));
        state.api.update(f, { sliceViewEdit: true, data: { ...f.data, basis } });
      }
    };
    function moveStep(doneText) {
      const missing = state => !projection(state)?.checked ? projection : !slice(state)?.checked && slice;
      return options({
        enter(state, restoredDone) {
          const slider = depth(state);
          let last = Number(slider.value);
          state.sceneMoved = restoredDone;
          // Neither rotating nor moving with one layer off counts.
          const onInput = () => {
            const value = Number(slider.value);
            if (!missing(state) && value !== last) state.sceneMoved = true;
            last = value;
          };
          slider.addEventListener('input', onInput);
          return () => slider.removeEventListener('input', onInput);
        },
        done: state => state.sceneMoved && !missing(state),
        target(state) {
          const layer = missing(state);
          return layer ? layerCue(state, layer(state), 'Tick ' + (layer === slice ? 'Slice' : 'Proj.') + ' again, then drag Move slice.')
            : cue(labelOf(depth(state)), 'Now drag Move slice.', undefined, []);
        },
        doneText, waitingHint: 'Drag Move slice.',
        perform(state) {
          for (const layer of [projection, slice]) if (!layer(state).checked) layer(state).click();
          const slider = depth(state);
          setSceneRange(slider, Number(slider.value) === 0 ? 0.6 : 0);
        }
      });
    }
    const zoom = state => native(view(state), 'screen-zoom');
    const summary = control('.workspace-young-display-options > summary');
    const alone = state => visible(state) && singleView()?.getAttribute('aria-pressed') === 'false';
    function singleStep(subject) {
      return {
        when: state => state.api.panelsFit('assets', 'geometry-view'),
        done: alone,
        target(state) {
          const done = alone(state), controls = done ? [] : [singleView(), assetsClose()].filter(Boolean);
          return { ...cue(done ? canvas(state) : singleView(), `${activate()} Single view, or close Assets, to give the ${subject} more room.`, undefined, controls),
            outline: controls, areaHint: earlyDrag(state), placementAnchor: $('#workspace-canvas-panes') };
        },
        avoid: state => [$('#workspace-canvas-panes'), ...avoid(state)],
        unmasked: result,
        waitingHint: () => `${activate()} Single view first.`,
        perform: () => singleView().click()
      };
    }
    const zoomStep = options({
      enter(state, restoredDone) {
        state.sliderStart = zoom(state).value;
        state.sliderDone = restoredDone;
      },
      done: state => projection(state)?.checked && slice(state)?.checked && (state.sliderDone ||= zoom(state).value !== state.sliderStart),
      target(state) {
        if (!projection(state)?.checked) return layerCue(state, projection(state), 'Tick Proj.');
        if (!slice(state)?.checked) return layerCue(state, slice(state), 'Tick Slice.');
        return coarse() && !shown(menu(state)) ? cue(canvas(state), 'Too small? Pinch to zoom in.', undefined, [])
          : layerCue(state, zoom(state), 'Drag Zoom.');
      },
      waitingHint: 'Change the zoom first.', doneText: 'Zoom in or out any time. Press Next.',
      perform: state => setSceneRange(zoom(state), 1.7)
    });
    function showWithInput(state) {
      state.api.focusPanels([view(state), input(state)]);
      state.api.promoteSidePanel(input(state));
      state.api.revealPanel(view(state));
    }
    return { key, record, displayName, input, dimension, view, canvas, depth, control, projection, slice, menu, summary, layerCue, result, visible, earlyDrag,
      avoid, editing, refresh, create, open, createStep, dimensionStep, openStep, rotation, moveStep, zoom, singleStep, options, zoomStep, showWithInput };
  }

  const cubeScene = sceneLesson('cube', 'polytope', 'P', 'Polytope');
  const { view: cubeView, canvas: cubeCanvas, depth: cubeDepth, projection: cubeProjection, slice: cubeSlice,
    result: cubeResult, visible: cubeShown, editing: cubeEditing } = cubeScene;
  const cubeLayers = [
    cubeScene.options({
      done: state => cubeProjection(state)?.checked && !cubeSlice(state)?.checked,
      target: state => cubeProjection(state)?.checked ? cubeScene.layerCue(state, cubeSlice(state), 'Untick Slice.')
        : cubeScene.layerCue(state, cubeProjection(state), 'Tick Proj.'),
      doneText: 'Projection: the whole cube, flattened onto the screen. Press Next.',
      waitingHint: 'Untick Slice first.',
      perform: state => cubeSlice(state).click()
    }),
    cubeScene.options({
      enter(state) { state.cubeLayerCue = cubeSlice; },
      done: state => cubeSlice(state)?.checked && !cubeProjection(state)?.checked,
      target(state) {
        const sliceOn = cubeSlice(state)?.checked, projectionOn = cubeProjection(state)?.checked;
        if (!sliceOn || projectionOn) state.cubeLayerCue = sliceOn ? cubeProjection : cubeSlice;
        const text = sliceOn ? 'Now untick Proj.' : projectionOn ? 'Now tick Slice and untick Proj.' : 'Tick Slice.';
        return cubeScene.layerCue(state, state.cubeLayerCue(state), text);
      },
      doneText: '2D slice: only what a flat cut goes through. Press Next.',
      waitingHint: state => !cubeSlice(state)?.checked ? 'Tick Slice first.' : 'Untick Proj. first.',
      perform(state) {
        if (!cubeSlice(state).checked) cubeSlice(state).click();
        if (cubeProjection(state).checked) cubeProjection(state).click();
      }
    }),
    cubeScene.moveStep("The slice changes; the projection doesn't. Most geometric objects have both.")
  ];
  const cubeTurn = {
    ...cubeEditing,
    ...cubeScene.rotation,
    target: state => cue(cubeCanvas(state), coarse() && sceneAngle(identity3, state.basisStart) > 0.1
      ? 'Drag the cube to turn it.' : 'A square? Drag it to turn it.', undefined, []),
    workArea: cubeResult,
    waitingHint: 'Turn the cube first.',
    doneText: 'It was a cube all along. Keep turning, or press Next.'
  };
  const cubeTutorial = {
    id: 'cube', createKind: 'polytope',
    title: 'Two ways to see a cube',
    blurb: 'Turn a cube, then compare its projection with a flat slice through it.',
    resultTitle: 'One cube, two ways to see it. ✨',
    resultInstruction: 'Drag the cube to turn it.',
    resources: ['slice'],
    refresh: cubeScene.refresh,
    steps: [
      cubeScene.createStep,
      { ...cubeScene.dimensionStep(), doneText: 'That makes it a cube. Press Next.' },
      cubeScene.openStep,
      cubeScene.singleStep('cube'),
      cubeScene.zoomStep,
      cubeTurn,
      ...cubeLayers
    ],
    result(state) {
      cubeScene.create(state, { ambientDimension: 3 });
      cubeScene.open(state);
    },
    showResult(state) {
      state.api.focusPanels([cubeView(state)]);
      state.api.revealPanel(cubeView(state));
      cubeScene.rotation.perform(state);
      setSceneRange(cubeScene.zoom(state), 1.7);
    },
    // The note must clear the slider under the picture too.
    readResult: state => ({ output: labelOf(cubeDepth(state)) }),
    prepareWalkthrough(state) {
      if (!cubeShown(state)) return 'Open the cube display first.';
      if (!cubeProjection(state).checked || !cubeSlice(state).checked) return 'Turn on Proj. and Slice in Display options first.';
    },
    walkthroughSteps: [{ ...cubeTurn, target: state => cue(cubeCanvas(state), 'Drag the cube to turn it.', undefined, []),
      doneText: 'Keep turning, or press Next.' }, ...cubeLayers]
  };

  const tropical = sceneLesson('tropical', 'tropical', 'T', 'Tropical polynomial');
  const tropicalDimension = tropical.dimensionStep();
  const modifyRoot = state => tropical.input(state)?.activeRenderer?.editor?.inspectorShadow;
  const notation = (state, mode) => modifyRoot(state)?.querySelector(`[data-tropical-notation="${mode}"]`);
  const notations = state => ['u', 'affine', 'tropical'].map(mode => notation(state, mode)).filter(Boolean);
  const polynomialBox = state => modifyRoot(state)?.querySelector('[data-tropical-input]');
  const applyPolynomial = state => modifyRoot(state)?.querySelector('[data-tropical-apply]');
  const polynomialControls = state => [polynomialBox(state), applyPolynomial(state)].filter(Boolean);
  const discoverDepth = {
    ...tropical.editing, place: 'the picture',
    enter(state, restoredDone) {
      const depth = tropical.depth(state);
      state.foundThird = restoredDone;
      const moved = () => { if (Number(depth.value) > 0) state.foundThird = true; };
      depth.addEventListener('input', moved);
      return () => depth.removeEventListener('input', moved);
    },
    done: state => state.foundThird,
    target(state) {
      const depth = tropical.depth(state);
      return { ...cue(labelOf(depth), Number(depth.value) < 0 ? 'Not on this side. Try the other way.'
        : 'Four terms, but only three colours. Drag Move slice to find x₃.', undefined, []), areaHint: tropical.earlyDrag(state) };
    },
    workArea: state => [labelOf(tropical.depth(state))],
    doneText: state => Number(tropical.depth(state).value) > 0
      ? 'There is x₃, in place of 0. Keep sliding, or press Next.' : 'Slide right to see x₃ again, or press Next.',
    waitingHint: 'Drag Move slice to the right.',
    perform: state => setSceneRange(tropical.depth(state), 0.84)
  };

  const signedVariables = [
    ['x_1', '1,0,0'], ['x_2', '0,1,0'], ['x_3', '0,0,1'],
    ['-x_1', '-1,0,0'], ['-x_2', '0,-1,0'], ['-x_3', '0,0,-1']
  ];
  const polynomialText = constant => `max{${constant}, ${signedVariables.map(([name]) => name).join(', ')}}`;
  // The parser merges duplicate exponents. Compare the resulting terms, including
  // coefficients and convention, without depending on spelling or list order.
  function polynomialMatch(state, text, constant) {
    const asset = tropical.record(state);
    const { ambientDimension, tropicalConvention } = asset.data;
    const cache = state.polynomialCache ||= new Map();
    const key = JSON.stringify([constant, ambientDimension, tropicalConvention, text]);
    if (cache.has(key)) return cache.get(key);
    let match;
    try {
      const parsed = window.MathWorkspaceSlicing.math('validate', { asset: { ...asset, data: { ...asset.data, tropicalInput: text } } });
      const terms = new Map(parsed.terms.map(term => [term.exponent.join(), term.coefficient]));
      const expected = [[String(constant), '0,0,0', constant], ...signedVariables];
      const missing = expected.filter(([, exponent, value = 0]) => terms.get(exponent) !== value);
      const subset = parsed.tropicalConvention === 'max' && terms.size + missing.length === expected.length;
      match = { correct: subset && !missing.length, other: !subset,
        missing: parsed.tropicalConvention === 'max' ? missing.map(([name]) => name).filter(name => name !== String(constant)) : [] };
    } catch {
      match = { unreadable: true };
    }
    // Keep only recent drafts and the stored value.
    if (cache.size >= 8) cache.delete(cache.keys().next().value);
    cache.set(key, match);
    return match;
  }
  function pictureHint(state, scene) {
    const rect = scene.canvas(state)?.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const bottom = top + (viewport?.height ?? window.innerHeight);
    if (rect && Math.min(bottom, rect.bottom) - Math.max(top, rect.top) < rect.height / 2) {
      return coarse() ? ' Swipe down to the picture.' : ' Scroll up to the picture.';
    }
    return '';
  }
  function polynomialStep(constant) {
    const stored = state => polynomialMatch(state, tropical.record(state).data.tropicalInput, constant);
    const instruction = () => constant
      ? `Change 0 to 1, then ${activate().toLowerCase()} apply tropical.`
      : `Add -x_1, -x_2, -x_3 to the list, then ${activate().toLowerCase()} apply tropical.`;
    const step = {
      ...tropical.editing,
      placementAnchor: state => tropical.input(state)?.node,
      protect: state => [...polynomialControls(state), ...tropical.result(state)],
      clearOnPhone: true,
      showDoneOffscreen: true,
      place: 'the polynomial',
      escapeTarget: polynomialBox,
      enter(state, restoredDone) {
        state.openedCube = restoredDone;
        state.polynomialFeedback = '';
        // Observe the product's apply gestures before it can replace the form.
        // Draft text, composition, caret and Escape restoration belong to the editor.
        const root = modifyRoot(state);
        const observe = event => {
          const box = polynomialBox(state);
          const apply = event.type === 'click' && event.target === applyPolynomial(state)
            || event.type === 'keydown' && event.target === box && event.key === 'Enter' && (event.ctrlKey || event.metaKey);
          if (apply) {
            const match = polynomialMatch(state, box.value, constant);
            state.polynomialFeedback = match.unreadable ? "That can't be read yet. Check the commas and braces."
              : match.missing.length && !state.openedCube
                ? 'Still missing: ' + match.missing.join(', ') + '.' + (match.other ? ' Check the commas.' : '') : '';
          } else if (event.target === box && (event.type === 'input' || event.key === 'Escape')) {
            state.polynomialFeedback = '';
          }
        };
        const events = ['click', 'keydown', 'input'];
        for (const type of events) root.addEventListener(type, observe, true);
        return () => { for (const type of events) root.removeEventListener(type, observe, true); };
      },
      done(state) {
        const correct = stored(state).correct;
        if (constant && correct) state.openedCube = true;
        return !!correct || !!(constant && state.openedCube);
      },
      target(state) {
        const box = polynomialBox(state);
        const ready = polynomialMatch(state, box?.value, constant).correct;
        const text = ready ? `Now ${activate().toLowerCase()} apply tropical.` : state.polynomialFeedback || instruction();
        return { ...cue(ready ? applyPolynomial(state) : box, text, undefined, []), areaHint: tropical.earlyDrag(state) };
      },
      workArea: polynomialControls,
      doneSpotlight: state => step.target(state).element,
      unmasked: state => [...tropical.result(state), ...polynomialControls(state)],
      doneText(state) {
        if (state.polynomialFeedback) return state.polynomialFeedback;
        if (constant && state.openedCube && !stored(state).correct) return 'See it change? Keep trying, or press Next.';
        return (constant ? 'The point opens into a cube. Inside it, 1 is the largest.'
          : 'Seven terms now, but no slice shows them all.') + pictureHint(state, tropical);
      },
      waitingHint: state => step.target(state).text,
      perform(state) {
        polynomialBox(state).value = polynomialText(constant);
        applyPolynomial(state).click();
      }
    };
    return step;
  }

  const turnTropical = tropical.options({
    place: 'the picture',
    enter(state, restoredDone) {
      tropical.rotation.enter(state, restoredDone);
      if (!restoredDone) state.turnCue = 'slice';
    },
    done(state) {
      const turned = tropical.rotation.done(state);
      return turned && tropical.projection(state)?.checked && !tropical.slice(state)?.checked;
    },
    target(state) {
      if (!tropical.projection(state)?.checked) return tropical.layerCue(state, tropical.projection(state), 'Tick Proj.');
      const slice = tropical.slice(state);
      // A turn before the untick is equally valid. Retain the last ring on completion.
      if (slice.checked || !state.turned) state.turnCue = slice.checked ? 'slice' : 'canvas';
      return state.turnCue === 'slice'
        ? tropical.layerCue(state, slice, state.turned ? 'Now untick Slice.' : 'Untick Slice, then drag to turn it.')
        : cue(tropical.canvas(state), 'Now drag to turn it.', undefined, []);
    },
    doneText: 'On each line, three terms tie. At the centre, all seven do.',
    waitingHint: state => tropical.slice(state)?.checked ? 'Untick Slice.' : 'Drag the picture to turn it.',
    perform(state) {
      if (tropical.slice(state).checked) tropical.slice(state).click();
      if (!state.turned) tropical.rotation.perform(state);
    }
  });
  const moveTropical = tropical.moveStep('The corners of the slice slide along the edges. ✨');
  const tropicalTutorial = {
    id: 'tropical', createKind: 'tropical',
    title: 'Regions of a tropical polynomial',
    blurb: 'See which term is the largest where, then open a point into a cube.',
    resultTitle: 'Where 1 is the largest: a cube. ✨',
    resultInstruction: 'Drag the picture to turn it.',
    resources: ['slice'],
    refresh: tropical.refresh,
    steps: [
      tropical.createStep,
      {
        ...tropicalDimension,
        target(state) {
          const instruction = tropicalDimension.target(state);
          // Typing without selecting the old value gives 43.
          return Number(tropical.dimension(state)?.value) > 9 ? { ...instruction, text: 'Just 3. Delete the other digit.' } : instruction;
        },
        doneText: 'Now it has three variables. Press Next.'
      },
      {
        done: state => tropical.record(state)?.data.tropicalNotationMode === 'affine',
        target: state => ({ ...cue(notation(state, 'affine'), `${activate()} affine to read it as a maximum.`, undefined, []),
          areaHint: 'Just read it. You will change it soon.' }),
        workArea: notations,
        doneSpotlight: state => notation(state, 'affine'),
        placementAnchor: state => tropical.input(state)?.node,
        unmasked: state => [...notations(state), polynomialBox(state)],
        protect: state => [...notations(state), polynomialBox(state)],
        clearOnPhone: true,
        waitingHint: 'Choose affine first.',
        doneText: 'Its value is the largest of 0, x₁, x₂ and x₃. Press Next.',
        perform: state => notation(state, 'affine').click()
      },
      { ...tropical.openStep, protect: tropical.result, clearOnPhone: true, place: 'T in Assets',
        doneText: 'At x₃ = 0, each colour shows which term is the largest. Press Next.' },
      discoverDepth,
      polynomialStep(0),
      turnTropical,
      polynomialStep(1),
      moveTropical
    ],
    result(state) {
      tropical.create(state, { ambientDimension: 3, tropicalNotationMode: 'affine', tropicalInput: polynomialText(1) });
      state.api.openPanel('tropical-input', tropical.key(state), 'side');
      tropical.open(state);
    },
    showResult(state) {
      tropical.showWithInput(state);
      tropical.rotation.perform(state);
    },
    readResult: state => ({ output: labelOf(tropical.depth(state)) }),
    prepareWalkthrough(state) {
      if (!tropical.visible(state)) return 'Open the tropical polynomial display first.';
      if (!tropical.projection(state).checked || !tropical.slice(state).checked) return 'Turn on Proj. and Slice in Display options first.';
    },
    walkthroughSteps: [{ ...turnTropical, doneText: 'On each line, three terms tie. At each dot, four do.' }, moveTropical]
  };

  const fan = sceneLesson('fan', 'fan', 'Σ', 'Fan', 'Press Next to open the polytope.');
  const poly = sceneLesson('poly', 'polytope', 'P', 'Polytope');
  const pictures = [fan, poly];
  const fanPreset = s => fan.input(s)?.activeRenderer?.editor?.inspectorShadow?.querySelector('#toric-fan-preset');
  const createPoly = panel => panel?.controls.querySelector('[aria-label="Create polytope"]');
  const bothFit = s => s.api.panelsFit('geometry-view', 'geometry-view');
  const tabOf = (s, scene) => canvasTab(scene.view(s)?.id);
  const screens = s => [...pictures.flatMap(scene => scene.result(s)),poly.control('#tropical-projection-note')(s)].filter(Boolean);
  function openPair(first, second, fit = bothFit) {
    const pair = [first, second], area = s => pair.flatMap(scene => scene.result(s));
    function needed(s) {
      const missing = pair.find(scene => !scene.view(s));
      if (missing) return shown(assetTile(missing.key(s))) ? missing.openStep.target(s) : assetsCue(missing.displayName(s));
      if (fit(s)) return pairCue(s, pair.map(scene => [tabOf(s, scene), scene.tabName || scene.displayName(s)]));
      if (!second.visible(s)) return panelCue(second.view(s), second.canvas(s), '', second.displayName(s));
    }
    return {
      ...second.openStep, clearOnPhone: true, protect: area, unmasked: area, done: s => !needed(s),
      target: s => needed(s) || { ...cue(second.canvas(s), '', undefined, []), outline: [] },
      enter(s) { s.tabClicks = 0; },
      doneText: s => fit(s) ? first.displayName(s) + ' and ' + second.displayName(s) + ', side by side. Press Next.'
        : second.displayName(s) + ' is open in its own tab. Press Next.',
      waitingHint: s => needed(s)?.text,
      perform(s) {
        const [left, right] = pair.map(scene => scene.view(s) || scene.open(s));
        if (fit(s)) s.api.showSplit(left, right);
        else s.api.revealPanel(right);
      }
    };
  }
  const weighted = 'weighted-projective-space';
  const fanEditor = s => fan.view(s).propertyRenderer.editor;
  const fanPick = s => fanEditor(s).objectIO('toric-pick');
  function beginPicks(s,pick) {
    s.lastPick=pick; s.picks=new Set(); s.fact=''; s.hintUntil=0; s.found=false;
  }
  function another(s,what) { return s.fact+' Now '+activate().toLowerCase()+' another '+what+'.'; }
  const conclude = summary => s => s.fact+'\n'+summary+' Press Next.';
  const clickMode = (s, mode) => fanEditor(s).objectIO('toric-mode',{id:fan.key(s),mode});
  function modeCue(s,mode,scenes) {
    const button = scene => pictureLayers(s,scene)[0]?.closest('.workspace-scene-choice-row')
      ?.querySelector('[data-choice="toricMode"][value="'+mode+'"]');
    const segment=scenes.map(button).find(shown);
    return segment ? {...cue(segment,'Set Click shows to '+segment.textContent+'.'),place:'Click shows'}
      : cue(scenes[0].summary(s),'Open Display options.');
  }
  function pictureLayers(s, scene) {
    const visible = scene.control('[data-scene-asset="' + scene.key(s) + '"][data-layer-control="visible"]')(s);
    const labels = (visible || scene.slice(s))?.closest('.workspace-scene-choice-row')?.querySelector('[data-layer-control="labels"]');
    return [visible, scene.slice(s), labels].filter(Boolean);
  }
  function fanStep(mode, facts, summary) {
    const singular = !mode;
    const needsPreset = s => singular && fan.record(s).data.preset !== weighted;
    const extras = s => [singular && fanPreset(s), ...pictures.map(p => !bothFit(s) && tabOf(s,p))].filter(Boolean);
    const area = s => [...extras(s), ...pictures.map(p => p.control('.workspace-native-surface')(s))].filter(Boolean);
    function target(s) {
      if (needsPreset(s)) {
        return { ...panelCue(fan.input(s), fanPreset(s), 'Set fan preset to weighted P(1,1,2).', fan.displayName(s) + ' · Modify'), place: 'fan preset' };
      }
      const focus = s.fact && !bothFit(s) && poly.visible(s) ? poly : fan;
      for (const scene of pictures) {
        if (!scene.visible(s)) {
          if (scene === focus || bothFit(s)) return panelCue(scene.view(s), scene.canvas(s), '', scene.displayName(s));
          continue;
        }
        const layer = pictureLayers(s, scene).find(box => !box.checked);
        if (layer) return scene.layerCue(s, layer, 'Tick ' + ({ visible: scene.displayName(s), visibleSlice: 'Slice', labels: 'Labels' })[layer.dataset.layerControl] + '.');
      }
      if (mode && clickMode(s)!==mode) return modeCue(s,mode,pictures);
      const text = Date.now()<s.hintUntil ? s.wrongFace
        : singular ? 'One corner chart is not ℂ² now. Find its region in Σ.'
        : s.fact ? another(s,'cone') : activate()+' any cone of Σ: a region, a ray or the origin.'+
          (mode==='orbit' && bothFit(s) && pictures.every(p=>p.visible(s)) ? ' Watch P.' : '');
      return cue(focus.canvas(s),text);
    }
    return {
      ...fan.editing, backTo: 'start', place: 'the picture',
      enter(s) {
        // Workspace snapshots deliberately omit the shared display setting.
        const modes = s.fanModes ||= {};
        modes[mode] ??= clickMode(s);
        if (modes[mode] !== clickMode(s)) clickMode(s, modes[mode]);
        beginPicks(s,fanPick(s));
      },
      protect: s => [...screens(s), ...pictures.flatMap(p => [p.summary(s), p.menu(s)]), singular && fanPreset(s)].filter(Boolean),
      workArea: area, unmasked: s => [canvasPanes(), ...extras(s)], doneSpotlight: s => pictures.find(scene => scene.visible(s))?.canvas(s),
      done(s) {
        const pick = fanPick(s), face = pick?.face;
        const ready = !needsPreset(s) && (!mode || clickMode(s) === mode);
        if (!ready) beginPicks(s,pick);
        else if (face && pick!==s.lastPick && (!mode || pick.mode===mode)) {
          if (singular) {
            s.found=face.dimension===2 && !face.smooth;
            s.wrongFace=face.dimension===2 ? 'This chart is ℂ². Try another region.'
              : 'That is '+(face.dimension?'a ray':'the origin')+'. '+activate()+' a region of Σ.';
            s.hintUntil=s.found?0:Date.now()+2000;
          } else {
            s.picks.add(face.key);
            s.fact=facts[face.dimension];
          }
        }
        s.lastPick=pick;
        return ready && pictures.every(scene=>pictureLayers(s,scene).every(box=>box.checked)) && (singular?s.found:s.picks.size>=2);
      },
      target, waitingHint:s=>target(s).text, doneText:singular?facts:conclude(summary),
      perform(s) {
        if (needsPreset(s)) s.api.update(fan.record(s), { data: { ...fan.record(s).data, preset: weighted } });
        for (const scene of pictures) for (const box of pictureLayers(s, scene)) if (!box.checked) box.click();
        if (mode && clickMode(s) !== mode) clickMode(s, mode);
        if (!singular) { clickChart(s,fan,0,0); this.done(s); }
        clickChart(s,fan,1,singular?-1:1);
      }
    };
  }
  const toric = {
    id: 'toric', title: 'Toric varieties', createKind: 'fan', resources: ['slice'],
    refresh(s) {
      fan.refresh(s);
      if (!poly.record(s)) s.keys.poly = [...s.assets].find(([,a]) => a.type === 'fan-polytope' && a.data.fan === fan.key(s))?.[0];
    },
    blurb: 'Click the cones of a fan and see the orbits and charts of the projective plane.',
    resultTitle: 'P² has 7 orbits, one for each cone. ✨',
    get resultInstruction() { return activate() + ' any cone: a region, a ray or the origin.'; },
    finishedTitle: 'Now you can read a fan. ✨',
    steps: [
      { ...fan.createStep, doneText: s => fan.displayName(s) + ' is a fan. Press Next.' },
      { ...fan.dimensionStep(2), doneText: 'This is the fan of the projective plane P². Press Next.' },
      { ...fan.openStep, protect: fan.result, clearOnPhone: true, place: 'Σ in Assets',
        doneText: 'Seven cones that fit together: 3 regions, 3 rays and the origin. Press Next.' },
      {
        done: s => !!poly.record(s),
        target: s => ({ ...panelCue(fan.input(s), createPoly(fan.input(s)), 'Press Create polytope.', fan.displayName(s) + ' · Modify'), ...(poly.record(s) && {allow: []}) }),
        doneSpotlight: s => createPoly(fan.input(s)), clearOnPhone: true, place: 'Create polytope', protect: fan.result,
        unmasked: s => [assetsView(), ...fan.result(s)], avoid: () => [assetsView()],
        doneText: s => poly.displayName(s) + ' is the polytope of ' + fan.displayName(s) + '. Press Next.',
        waitingHint: 'Press Create polytope first.', perform: s => createPoly(fan.input(s)).click()
      },
      openPair(fan, poly),
      fanStep('orbit',['The inside of P has dimension 2: the orbit is (ℂ*)².', 'This side of P has dimension 1: the orbit is ℂ*.',
        'This corner of P has dimension 0: the orbit is a point.'],'Dimension k in P, codimension k in Σ: the orbit is (ℂ*)ᵏ.'),
      fanStep('closure',['The closure is all of P².', 'The closure adds both ends: this is a P¹.', 'A point is already closed.'],
        'The closure adds the boundary of the face in P.'),
      fanStep('chart',['The inside of P has the chart (ℂ*)².', 'This side of P has the chart ℂ × ℂ*.', 'This corner of P has the chart ℂ².'],
        'The three corner charts ℂ² cover all of P².'),
      fanStep(null, 'The first lattice points on its two rays span a parallelogram of area 2, not 1: a singular corner. ✨')
    ],
    get walkthroughSteps() { return this.steps.slice(5); },
    result(s) {
      fan.create(s, { ambientDimension: 2 });
      createPoly(s.api.openPanel('fan-input', fan.key(s), 'side')).click();
      fan.open(s);
    },
    showResult(s) {
      this.refresh(s);
      const left = fan.view(s), right = poly.open(s), input = fan.input(s);
      s.api.focusPanels([left, right, input]);
      if (bothFit(s)) s.api.showSplit(left, right);
      else s.api.revealPanel(left);
      s.api.promoteSidePanel(input);
    },
    readResult: s => ({ output: fan.canvas(s), above: true }),
    prepareWalkthrough(s) {
      if (!fan.view(s) || !poly.view(s) || !fan.input(s) || fan.record(s)?.data.preset !== 'projective-space' || fan.record(s).data.ambientDimension !== 2)
        return 'This lesson needs the original example.';
    }
  };

  const cone = sceneLesson('cone','cone','σ','Rational cone'), dual = sceneLesson('dual','cone','σ∨','Rational cone');
  const createDual = panel => panel.controls.querySelector('[aria-label="Create dual cone"]');
  const coneControl = (s,id) => cone.input(s)?.activeRenderer?.editor?.inspectorShadow?.querySelector('#toric-cone-'+id);
  const presetBox = s => coneControl(s,'preset'), applyPreset = s => coneControl(s,'apply-preset');
  const dualGeometry = s => dual.view(s)?.propertyRenderer.editor.objectIO('geometry');
  const singular = 'singular-simplicial', coneDimension = cone.dimensionStep(2);
  const generators = s => cone.record(s).data.generators.map(g => g.coordinates);
  const raysOf = s => generators(s).join('|');
  const matrix = s => coneControl(s,'generators');
  const entries = s => Array.from(matrix(s)?.querySelectorAll('[data-toric-coordinate]') || []);
  const manual = s => coneControl(s,'apply-manual');
  const coneScreens = s => [cone.canvas(s), dual.canvas(s), dual.control('#tropical-projection-note')(s)].filter(Boolean);
  const latticePoints = dual.control('[data-layer-control="functions"]');
  const rayInstruction = s => (s ? bothFit(s) : !matchMedia('(max-width: 620px)').matches)
    ? activate() + ' a ray of σ.' : activate() + ' a side of σ∨.';
  const chartOf = s => dual.view(s).propertyRenderer.editor.objectIO('toric-chart');
  const applied = s => cone.input(s).activeRenderer.editor.objectIO('toric-apply');
  function coneAngle(chart) {
    if (!chart) return;
    const [[a,b],[c,d]]=chart.rays.map(r=>r.map(BigInt)), cross=a*d-b*c;
    return {key:chart.rays.slice().sort().join('|'),cross:cross<0n?-cross:cross,dot:a*c+b*d};
  }
  function angleText(before,after) {
    const change = after.cross*before.dot - before.cross*after.dot;
    return change < 0n ? 'A narrower σ gives a wider σ∨. ✨' : change > 0n ? 'A wider σ gives a narrower σ∨. ✨' : 'σ∨ changes with σ. ✨';
  }
  function ringText({relations,names}) {
    if (!relations.length) return 'Now no relation is left: the chart is ℂ². ✨';
    return 'Now '+(relations.length===1 ? relations[0] : names.length+' generators and '+relations.length+' relations')+': each cone has its own ring. ✨';
  }
  function rayStep(action, doneText) {
    const change=action==='angle', edit=change||action==='ring';
    const dimension=s=>action==='dimension'&&!coneDimension.done(s);
    const area=s=>dimension(s)?[labelOf(cone.dimension(s))]:edit
      ? [...entries(s),manual(s).parentElement,cone.canvas(s),dual.canvas(s)] : [presetBox(s).closest('.slice-row')];
    const lit=s=>{
      if (!edit) return [...area(s),...coneScreens(s)];
      const panel=coneControl(s,'manual-panel');
      return [...coneScreens(s),pictureRing(panel,()=>({
        ...panel.getBoundingClientRect().toJSON(),top:entries(s)[0].getBoundingClientRect().top
      }))];
    };
    function edited(s) {
      const rays=generators(s);
      return entries(s).some((field,i)=>field.value.trim()!==rays[i%rays.length]?.[Math.floor(i/rays.length)]);
    }
    function target(s) {
      if (dimension(s)) return coneDimension.target(s);
      let control=presetBox(s), text='Set preset to singular simplicial.';
      if (edit) {
        const ready=edited(s);
        control=ready ? manual(s) : entries(s)[3];
        text=ready?'Press apply manual.':s.feedback||'Set the 2 in v₂ to '+(change?'1':'3')+', or try your own numbers.';
      } else if (control.value===singular) { control=applyPreset(s); text='Press apply.'; }
      return panelCue(cone.input(s),control,text,cone.displayName(s)+' · Modify');
    }
    return {
      ...cone.editing,backTo:'start',placementAnchor:s=>cone.input(s).node,target,waitingHint:s=>target(s).text,
      workArea:area,unmasked:lit,protect:lit,avoid:lit,doneSpotlight:edit?manual:applyPreset,
      enter(s) {
        if (edit) { s.initialAngle=coneAngle(chartOf(s)); s.initialApply=applied(s); s.found=false; s.feedback=''; }
      },
      done(s) {
        if (!edit) return coneDimension.done(s)&&raysOf(s)==='1,0|1,2';
        const chart=chartOf(s), angle=coneAngle(chart);
        if (!angle) s.feedback='Give σ two rays that are not on one line.';
        else if (angle.key===s.initialAngle.key) s.feedback=applied(s)===s.initialApply?'':'A multiple spans the same ray, so σ is the same.';
        else { s.found=true; s.feedback=change?angleText(s.initialAngle,angle):ringText(chart); }
        return s.found;
      },
      doneText:edit?s=>edited(s)?'Press apply manual.':s.feedback:doneText,
      perform(s) {
        if (dimension(s)) coneDimension.perform(s);
        if (!edit) { presetBox(s).value=singular; applyPreset(s).click(); }
        else { entries(s).forEach((field,i)=>field.value=[1,1,0,change?1:3][i]??0); manual(s).click(); }
      }
    };
  }
  function pointBox(s) {
    const canvas=dual.canvas(s), r=canvas.getBoundingClientRect();
    const p=dualGeometry(s).picks.find(p=>p.objectId===dual.key(s) && p.vertexKey==='function:2,0');
    if (!p) return {};
    const x=r.left+p.x*r.width/canvas.width, y=r.top+p.y*r.height/canvas.height;
    return {left:x-14,top:y-14,right:x+14,bottom:y+14};
  }
  function chartStep(action, summary) {
    const ray=action==='ray', relation=action==='relation';
    const scene=s=>ray&&bothFit(s)?cone:dual;
    const choice=s=>ray?cone.view(s).propertyRenderer.editor.objectIO('toric-pick'):dualGeometry(s).selection;
    function target(s) {
      const picture=scene(s), canvas=picture.canvas(s);
      const text=ray ? s.fact||rayInstruction(s) : relation
        ? (Date.now()<s.hintUntil?'Try the circled dot at (2, 0).':activate()+' the dashed circle.')
        : s.fact ? another(s,'point') : activate()+' a lattice point of σ∨.';
      const next=panelCue(picture.view(s),canvas,text,picture.displayName(s));
      if (relation && next.element===canvas) next.outline=s.found?[]:[pictureRing(canvas,()=>pointBox(s))];
      return next;
    }
    return {
      ...dual.editing,backTo:'start',target,doneText:ray||relation?summary:conclude(summary),waitingHint:s=>target(s).text,place:'the picture',
      workArea:s=>[ray&&cone.canvas(s),dual.canvas(s)].filter(Boolean),unmasked:coneScreens,protect:coneScreens,avoid:coneScreens,doneSpotlight:s=>scene(s).canvas(s),
      enter:s=>beginPicks(s,choice(s)),
      done(s) {
        const pick=choice(s);
        if (pick && pick!==s.lastPick) {
          const face=pick.face, key=pick.objectId===dual.key(s)&&pick.vertexKey;
          if (ray && face) {
            const v=face.rayLabels[0];
            if (face.dimension===1) s.picks.add(face.key);
            s.fact=['The dual of the origin is the whole plane.', 'The dual of '+v+' is the half-plane ⟨u, '+v+'⟩ ≥ 0, edge included.',
              'The dual of all of σ is σ∨.'][face.dimension]+' Now '+activate().toLowerCase()+(s.picks.size?' the other ':' a ')+(bothFit(s)?'ray.':'side.');
          } else if (relation) {
            s.found=key==='function:2,0';
            s.hintUntil=s.found?0:Date.now()+2000;
          } else if (key && key.startsWith('function:')) {
            s.picks.add(key);
            s.fact='The point '+dual.view(s).propertyRenderer.editor.objectIO('toric-element',key.slice(9).split(',').map(Number));
          }
        }
        s.lastPick=pick;
        return relation?s.found:s.picks.size>=2;
      },
      perform(s) {
        if (!relation) { clickChart(s,dual,0,ray?2:0); this.done(s); }
        clickChart(s,dual,2,ray?-1:0);
      }
    };
  }
  function clickChart(s,scene,a,b) {
    const c=scene.canvas(s), r=c.getBoundingClientRect(), scale=Math.min(r.width,r.height)/9.2*scene.view(s).propertyRenderer.editor.objectIO('view').viewport.zoom;
    c.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width/2+a*scale,clientY:r.top+r.height/2-b*scale}));
  }
  function coneExample(orthant = false) {
    return {
      result(s) {
        const rays = [[1,0],orthant ? [0,1] : [1,2]];
        cone.create(s,{ambientDimension:2,generators:rays.map(coordinates=>({coordinates}))});
        s.keys.dual = s.api.assetKey(s.api.create('cone','',{constructionMode:'dual',cone:cone.key(s)}));
      },
      showResult(s) {
        const input = s.api.openPanel('cone-input',cone.key(s),'side'), left = cone.open(s), right = dual.open(s);
        s.api.focusPanels([left,right,input]);
        if (bothFit(s)) s.api.showSplit(left,right);
        else s.api.revealPanel(right);
        s.api.promoteSidePanel(input);
        s.panels = s.api.panels();
      }
    };
  }
  const coneLesson = {
    parent:toric.id, resources:toric.resources, ...coneExample(),
    refresh(s) {
      cone.refresh(s);
      s.keys.dual=[...s.assets].find(([,a])=>a.kind==='cone'&&a.data.cone===cone.key(s)&&a.data.constructionMode==='dual')?.[0];
    },
    readResult:s=>({output:bothFit(s) ? cone.canvas(s) : dual.canvas(s),above:true}),
    prepareWalkthrough(s) {
      if (!cone.view(s) || !dual.view(s) || !cone.input(s) || raysOf(s) !== '1,0|1,2') return 'This lesson needs the original example.';
    }
  };
  const dualCones = {
    ...coneLesson, id:'dual-cones', title:'Dual cones', startBlank:true, createKind:'cone',
    resultTitle:'A cone and its dual cone. ✨', mathInstruction:true, get resultInstruction() { return rayInstruction(); },
    steps:[
      {...cone.createStep,doneText:'σ is a cone. Press Next.'},
      rayStep('dimension','σ now has two rays, v₁ and v₂. Press Next.'),
      {...cone.openStep,protect:cone.result,clearOnPhone:true,place:'σ in Assets',
        doneText:'σ is everything between v₁ and v₂. Press Next.'},
      {...toric.steps[3],done:s=>!!dual.record(s),doneSpotlight:s=>createDual(cone.input(s)),
        place:'Create dual cone',protect:cone.result,unmasked:s=>[assetsView(),...cone.result(s)],
        target:s=>({...panelCue(cone.input(s),createDual(cone.input(s)),'Press Create dual cone.','σ · Modify'),...(dual.record(s)&&{allow:[]})}),
        waitingHint:'Press Create dual cone first.',perform:s=>createDual(cone.input(s)).click(),
        doneText:'σ∨ is the dual cone of σ. Press Next.'},
      openPair(cone,dual),
      chartStep('ray','σ∨ = { u ∈ ℝ² | ⟨u, v⟩ ≥ 0 for all v ∈ σ }\nIt is where the two half-planes overlap. Press Next.'),
      rayStep('angle')
    ],
    get walkthroughSteps() { return this.steps.slice(5); }
  };
  const affineCharts = {
    ...coneLesson, id:'affine-charts', title:'Affine charts', example:coneExample(true),
    resultTitle:'Each lattice point of σ∨ represents a basis element. ✨', get resultInstruction() { return activate()+' a lattice point.'; },
    showResult(s) {
      coneLesson.showResult(s);
      if (!latticePoints(s).checked) latticePoints(s).click();
    },
    prepareWalkthrough(s) {
      if (s.keys.fan) { this.example.result(s); this.example.showResult(s); return; }
      if (coneLesson.prepareWalkthrough(s) || !latticePoints(s)?.checked || !dualGeometry(s).picks.some(p=>p.vertexKey==='function:2,0'))
        return 'This lesson needs the original example.';
    },
    steps:[
      {...dual.editing, backTo:'start',workArea:s=>[dual.summary(s),labelOf(latticePoints(s)),dual.canvas(s)],
        unmasked:s=>[cone.canvas(s),dual.control('.workspace-native-surface')(s)],protect:s=>[...coneScreens(s),dual.summary(s),dual.menu(s)],
        done:s=>latticePoints(s).checked,doneSpotlight:s=>labelOf(latticePoints(s)),
        target:s=>({...dual.layerCue(s,latticePoints(s),'Tick Lattice points.'),place:'Lattice points'}),
        waitingHint:'Tick Lattice points first.',perform:s=>latticePoints(s).click(),
        doneText:'The dots are σ∨ ∩ N*, where N* = ℤe₁* ⊕ ℤe₂* is the lattice of σ∨. Press Next.'},
      chartStep('point','ℂ[σ∨ ∩ N*] is the ring of all sums of basis elements, like 5 + 2x₁ − x₁³x₂². Here it is ℂ[x₁, x₂], so the chart is ℂ².'),
      rayStep('preset','Now three points are needed: x₁²/x₂, x₁ and x₂ are the minimal generators. Press Next.'),
      chartStep('relation','2e₁* = e₁* + e₁* = (2e₁* − e₂*) + e₂*, so x₁ · x₁ = (x₁²/x₂) · x₂.\nCall the generators z₁, z₂, z₃: z₂² = z₁z₃. Press Next.'),
      rayStep('ring')
    ],
    get walkthroughSteps() { return this.steps.slice(3); }
  };

  const coords=s=>pictureLayers(s,poly)[0]?.closest('.workspace-scene-choice-row')?.querySelector('[data-layer-control="coordinates"]');
  const polyPick=s=>poly.view(s).propertyRenderer.editor.objectIO('toric-pick');
  function glueStep(action,summary) {
    const setup=action==='setup', last=action==='weighted', corner=action==='corner';
    const preset=last?weighted:'projective-space';
    const prompt=()=>activate()+(last?' a corner or a side':corner?' a corner':' a side')+' of P.';
    function target(s) {
      if (fan.record(s).data.preset!==preset) return {...panelCue(fan.input(s),fanPreset(s),
        'Set fan preset to '+(last?'weighted P(1,1,2).':'projective space P^n.'),fan.displayName(s)+' · Modify'),place:'fan preset'};
      if (!poly.visible(s)) return panelCue(poly.view(s),poly.canvas(s),'',poly.displayName(s));
      const layer=pictureLayers(s,poly).find(box=>!box.checked);
      if (layer) return poly.layerCue(s,layer,'Tick '+(layer.dataset.layerControl==='labels'?'Labels':poly.displayName(s))+'.');
      if (clickMode(s)!=='chart') return modeCue(s,'chart',[poly]);
      if (!coords(s)?.checked) return {...poly.layerCue(s,coords(s),'Tick Coordinates.'),place:'Coordinates'};
      return cue(poly.canvas(s),Date.now()<s.hintUntil?s.wrongFace:s.fact?another(s,action):prompt());
    }
    const base=fanStep(last||setup?null:'chart');
    return {...base,target,waitingHint:s=>target(s).text,placementAnchor:s=>poly.view(s).node,doneSpotlight:poly.canvas,
      doneText:setup||last?summary:conclude(summary),
      enter(s) {
        const modes=s.glueModes||={};
        modes[action]??=clickMode(s);
        if (modes[action]!==clickMode(s)) clickMode(s,modes[action]);
        beginPicks(s,polyPick(s));
      },
      done(s) {
        const pick=polyPick(s), face=pick?.face, chart=pick?.coordinates;
        const ready=fan.record(s).data.preset===preset && clickMode(s)==='chart' && coords(s)?.checked && pictureLayers(s,poly).every(b=>b.checked);
        if (!ready) beginPicks(s,pick);
        else if (!setup && pick!==s.lastPick && face && pick.mode==='chart') {
          s.hintUntil=0;
          if (!chart || !last && face.dimension!==(corner?2:1)) {
            s.found=false;
            s.wrongFace='That is '+['the inside','a side','a corner'][face.dimension]+'. '+prompt();
            s.hintUntil=Date.now()+2000;
          } else if (last) {
            s.found=chart.summary.includes('²');
            if (!s.found) {s.wrongFace='This chart is still ℂ[x₁, x₂]. Try another one.';s.hintUntil=Date.now()+2000;}
          } else {
            s.picks.add(face.key);
            s.fact=corner?'The chart of this corner is ℂ² with the coordinates '+chart.names.join(' and ')+'.'
              :'This side is where two charts overlap: '+chart.glue+' ≠ 0.';
          }
        }
        s.lastPick=pick;
        return !!ready && (setup||s.found||s.picks.size>=2);
      },
      perform(s) {
        if (fan.record(s).data.preset!==preset) s.api.update(fan.record(s),{data:{...fan.record(s).data,preset}});
        clickMode(s,'chart');
        for (const box of [...pictureLayers(s,poly),coords(s)]) if (!box.checked) box.click();
        if (!setup && !last) { clickChart(s,poly,...(corner?[2,-1]:[-1,0])); this.done(s); }
        if (!setup) clickChart(s,poly,corner?-1:0,-1);
      }
    };
  }
  const gluingCharts = {
    id:'gluing-charts',title:'Gluing charts',parent:toric.id,resources:toric.resources,refresh:toric.refresh,result:toric.result,
    resultTitle:'A side of P glues two charts. ✨',get resultInstruction(){return activate()+' another side.';},
    steps:[
      glueStep('setup','Every chart is written in the same x₁ and x₂, as in Affine charts. Press Next.'),
      glueStep('corner','Every chart of P² is ℂ², with its own two coordinates.'),
      glueStep('side','The same function has the same name in both charts: that is the gluing.'),
      glueStep('weighted','Now x₁² appears: a different variety. ✨')
    ],
    get walkthroughSteps(){return this.steps.slice(1);},
    showResult(s) {
      toric.showResult(s);
      s.panels=s.api.panels();
      if (!bothFit(s)) s.api.revealPanel(poly.view(s));
      clickMode(s,'chart');
      if (!coords(s).checked) coords(s).click();
      poly.view(s).propertyRenderer.editor.objectIO('toric-face',{id:poly.key(s),dimension:1});
    },
    prepareWalkthrough(s) { if (!fan.view(s)||!poly.view(s)||!fan.input(s)||fan.record(s).data.ambientDimension!==2) return 'This lesson needs the original example.'; },
    readResult:s=>({output:poly.canvas(s),above:true})
  };

  const verma = sceneLesson('verma', 'character', 'χ', 'Formal character', "Hold on — you'll click a weight in a moment.");
  const weyl = sceneLesson('weyl', 'weyl', 'W', 'Weyl chambers', 'Press Next to choose a chamber.');
  const dynkin = sceneLesson('dynkin', 'dynkin', 'Δ', 'Dynkin');
  const bound = verma.control('[aria-label="Point bound"]'), range = verma.control('#box-radius-slider');
  const tickCharacter = state => verma.control(`[data-scene-asset="${verma.key(state)}"]`)(state);
  const lieKey = state => weyl.record(state)?.data.lie || dynkin.record(state)?.data.lie || state.assets.get(verma.record(state)?.data.lattice)?.data.lie;
  const lieType = state => state.assets.get(lieKey(state))?.data;
  const tickW = state => verma.control(`[data-scene-asset^="weyl:"][data-helper-lie="${lieKey(state)}"]`)(state);
  const shift = verma.control('[data-choice="wallsThrough"][value="−ρ"]');
  const pointSize = verma.control('[aria-label="Point size"]');
  const pressDots = verma.control('[data-choice="weightMode"][value="dots"]');
  const pressNumbers = verma.control('[data-choice="weightMode"][value="numbers"]');
  const phone = () => window.innerWidth <= 620;
  const six = [[1, 2], [-3, 4], [4, -4], [-6, 1], [2, -6], [-4, -3]].map((weight, i) =>
    ({ weight, coefficient: [1, -1, -1, 1, 1, -1][i], module: 'M', on: true }));
  const chi = state => verma.record(state) ? window.MathWorkspaceSlicing.characterTerms(verma.record(state), [...state.assets.values()]) : { terms: [] };
  const terms = state => chi(state).terms;
  const initialCharacter = { expression: 'V(1, 2)', diagrams: [], basis: 'V', shown: {} };
  const sameWeight = (t, u) => u.module === t.module && String(u.weight) === String(t.weight);
  const rows = state => six.map(t => terms(state).find(u => sameWeight(t, u)));
  const fullList = state => terms(state).length === six.length && rows(state).every(Boolean);
  const completeList = (state, n) => terms(state).length === six.length && rows(state).every((t, i) =>
    (t?.shown ?? t?.coefficient) === six[i].coefficient && (n === undefined || t.on === (i < n)));
  const modify = state => verma.input(state)?.controls;
  const formula = state => $('input[aria-label="Formula"]', modify(state));
  const picture = { ...verma.editing, clearOnPhone: true, protect: verma.result, place: 'the picture' };
  const termLabel = i => i < 0 ? 'Terms' : `M(${six[i].weight.join(', ')})`;
  const checkbox = (state, i) => $(`input[aria-label="${termLabel(i)}"]`, modify(state));
  const termBlock = state => modify(state)?.querySelector('.workspace-character-terms');
  const termControls = state => Array.from(termBlock(state)?.querySelectorAll('.workspace-check label, .workspace-check input, button[aria-pressed="false"], button[aria-disabled="true"], .workspace-card-options') || []);
  const display = state => [...verma.result(state), termBlock(state)].filter(Boolean);
  const withTerms = { ...picture, unmasked: display, protect: display };
  const highest = { ...six[0], module: 'V' };
  const inV = state => terms(state).length === 1 && terms(state).some(t => t.on && (t.shown ?? t.coefficient) === 1 && sameWeight(t, highest));
  function weightBox(state, [a, b]) {
    const canvas = verma.canvas(state), r = canvas.getBoundingClientRect();
    const editor = verma.view(state).propertyRenderer.editor, { p, frame } = editor.objectIO('geometry');
    const scale = Math.min(canvas.width, canvas.height) / 9.2 * editor.objectIO('view').viewport.zoom;
    const u = (a + b) / Math.SQRT2, v = (b - a) / Math.sqrt(6);
    const project = j => scale * ((u - p[0]) * frame[0][j] + (v - p[1]) * frame[1][j]);
    const x = r.left + r.width * (0.5 + project(0) / canvas.width), y = r.top + r.height * (0.5 - project(1) / canvas.height);
    if (x < r.left || x > r.right || y < r.top || y > r.bottom || Math.hypot(u, v) > Number(bound(state).value)
      || Math.max(Math.abs(project(0)), Math.abs(project(1))) > scale * Number(range(state).value)) return {};
    return { left: x - 14, right: x + 14, top: y - 14, bottom: y + 14 };
  }
  const pictureRing = (canvas, box, visible = () => true) => ({ parentElement: canvas, circle: true,
    checkVisibility: () => shown(canvas) && visible(), getBoundingClientRect: box });
  const weightRing = (state, weight, always) => pictureRing(verma.canvas(state), () => weightBox(state, weight),
    () => always || ![...terms(state).filter(t => t.on), verma.input(state)?.pointedTerm].some(t => String(t?.weight) === String(weight)));
  const dominant = state => terms(state).find(t => t.on && t.coefficient === 1 && t.weight.every(x => x >= 0));
  function weightCue(state, weight, instruction) {
    const items = terms(state), top = dominant(state);
    const wrong = top && items.length === (top.module === 'V' ? 1 : 6) && String(top.weight) !== String(highest.weight);
    const text = (wrong ? `That was V(${top.weight.join(', ')}). ` : '') + activate() + ` the dashed circle, (${weight.join(', ')})${weight === highest.weight ? ' = ω₁ + 2ω₂' : ''}.`;
    return { ...cue(verma.canvas(state), instruction || text, undefined, instruction ? undefined : []),
      outline: [weightRing(state, weight, !!instruction)] };
  }
  // A click on a weight changes one term, so a sum or a product cannot become one V( ).
  function oneTermCue(state) {
    const { tree } = chi(state);
    if (tree?.op === 'M') return cue(formula(state), 'Write V(1, 0) in the highlighted box.');
    if (tree && !tree.weight && verma.record(state).data.expression)
      return cue(formula(state), 'Leave only one V( ) in the highlighted box.');
  }
  const pickWeight = {
    ...withTerms,
    enter(state) { state.termCue = null; },
    done: state => inV(state) || completeList(state, 6),
    target(state) {
      if (fullList(state) && (state.termCue || !completeList(state, 6))) return termCue(state, 6);
      state.termCue = null;
      return oneTermCue(state) || weightCue(state, highest.weight);
    },
    workArea: state => [...verma.result(state), ...termControls(state)],
    doneSpotlight: state => state.termCue?.element || verma.canvas(state),
    waitingHint: state => state.termCue?.hint || oneTermCue(state)?.text || activate() + ' the dashed circle first.',
    doneText: 'V(1, 2) has highest weight ω₁ + 2ω₂. Numbers are dimensions. Press Next.',
    perform(state) {
      const asset = verma.record(state);
      state.api.update(asset, { data: { ...asset.data, ...initialCharacter } });
    }
  };
  function hiddenWeight(state) {
    const r = verma.canvas(state).getBoundingClientRect();
    for (const { weight } of six) {
      const dot = weightBox(state, weight);
      if (!(dot.left >= r.left && dot.top >= r.top && dot.bottom <= r.bottom && dot.right <= r.right)) return verma.zoom;
    }
  }
  function vermaSlider(slider, doneText) {
    const zoom = slider === verma.zoom, walls = slider === shift;
    function needed(state) {
      if (!tickCharacter(state)?.checked) return tickCharacter;
      if (slider === tickW) return !tickW(state)?.checked && tickW;
      if (slider === pressDots || slider === pressNumbers) {
        if (slider === pressDots) state.sliderDone ||= Number(pointSize(state)?.value) <= 2;
        if (slider(state)?.ariaPressed !== 'true') return slider;
        if (slider === pressDots && !state.sliderDone) return pointSize;
        return;
      }
      // (-4, -3) is farthest from zero, and has the largest absolute frame coordinate.
      if (Number(bound(state).value) < Math.sqrt(74 / 3)) return bound;
      if (slider === bound) return;
      const extent = range(state);
      if (slider === range && !(state.sliderDone ||= extent.value === extent.max) || Number(extent.value) < 7 / Math.SQRT2) return range;
      if ((zoom || walls || !phone()) && hiddenWeight(state)) return verma.zoom;
      if (walls && !tickW(state)?.checked) return tickW;
      if (walls && shift(state)?.ariaPressed !== 'true') return shift;
    }
    function instruction(control) {
      if (control === tickCharacter) return 'Tick χ to bring it back.';
      if (control === tickW) return walls ? 'Why these six? Tick Chambers.' : 'Tick Chambers, the Weyl chambers of 𝔤.';
      if (control === pressDots) return 'Press Dots.';
      if (control === pointSize) return 'Lattice points look like weights. Drag Size left.';
      if (control === pressNumbers) return 'Press Numbers.';
      if (control === shift) return 'Put the walls through −ρ = (-1, -1).';
      if (control === verma.zoom) return 'Now drag Zoom left.';
      return control === bound ? 'Drag Point bound right.' : 'Drag Range all the way right.';
    }
    return verma.options({
      showDoneOffscreen: [shift, tickW, pressDots, pressNumbers].includes(slider),
      protect: state => [...verma.result(state), verma.summary(state), verma.menu(state)],
      enter(state, restoredDone) { state.sliderDone = restoredDone; state.sliderTarget = slider; },
      done: state => !needed(state),
      target(state) {
        const control = state.sliderTarget = needed(state) || state.sliderTarget;
        if (shown(verma.menu(state)) && shown(control(state))) return cue(control(state), instruction(control), undefined, []);
        if (zoom && coarse() && control === verma.zoom) return cue(verma.canvas(state),
          Number(control(state).value) < 1 ? 'Pinch in a bit more.' : 'Pinch in to see more on the left.', undefined, []);
        if (slider === pressNumbers) return cue(verma.summary(state), 'To read the dimensions, open Display options.', undefined, []);
        return cue(verma.summary(state), (walls ? 'Why these six? ' : slider === pressDots ? 'Now see it without numbers. ' : '') + 'Open Display options.', undefined, []);
      },
      waitingHint: state => !shown(verma.menu(state)) ? 'Open Display options first.'
        : needed(state) === bound ? 'Increase Point bound first.' : instruction(needed(state)), doneText,
      perform(state) {
        for (const control of [tickCharacter, bound, range, verma.zoom, tickW, shift, pressDots, pressNumbers, pointSize]) {
          if (needed(state) !== control) continue;
          const node = control(state);
          if (node.type === 'range') setSceneRange(node, control === verma.zoom ? 0.8 : control === pointSize ? 2 : node.max);
          else node.click();
        }
      }
    });
  }
  const zoomOut = { ...vermaSlider(verma.zoom, 'To the left, a Verma module never ends. Press Next.'), when: phone };
  function termCue(state, n, instruction) {
    const list = rows(state);
    const wrong = list.findIndex((t, i) => (t.shown ?? t.coefficient) !== six[i].coefficient);
    const extra = list.findIndex((t, i) => i >= n && t.on);
    const missing = list.findIndex((t, i) => i < n && !t.on);
    // Keep the last pair of rings on completion. Back can enter an already complete step.
    if (wrong >= 0 || extra >= 0 || missing >= 0 || !state.termCue) {
      let i = missing < 0 ? n - 1 : missing;
      if (extra >= 0) i = n === 1 && list.every(t => t.on) ? -1 : extra;
      if (wrong >= 0) i = wrong;
      const name = termLabel(i), box = checkbox(state, i);
      const control = wrong >= 0 ? box.nextElementSibling : box;
      const action = wrong >= 0 ? `Set ${name} back to ${six[i].coefficient}` : (extra >= 0 ? 'Untick ' : 'Tick ') + name;
      const start = n === 6 ? i === 5 : i === n - 2 && !list[n - 1].on;
      let text = wrong >= 0 || extra >= 0 ? action + '.' : `Now tick ${name}.`;
      if (instruction && (i < 0 || n > 1 && wrong < 0 && extra < 0 && start)) text = instruction;
      state.termCue = { ...cue(control, text, undefined, []), name, hint: action + ' first.', place: 'the Terms list',
        areaHint: path => path.includes(verma.canvas(state)) ? action + ' first.' : undefined,
        outline: i < 0 ? [control] : [control, weightRing(state, six[i].weight)] };
    }
    const { element, name } = state.termCue, scroller = element.closest('.workspace-card-options');
    if (scroller) {
      const r = element.getBoundingClientRect(), b = scroller.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) return { ...state.termCue, element: scroller, scrollArea: scroller,
        text: `${coarse() ? 'Swipe' : 'Scroll'} the list to find ${name}.`, outline: [scroller, state.termCue.outline[1]] };
    }
    return state.termCue;
  }
  function tickStep(n, instruction, conclusion, write = false) {
    return {
      ...withTerms, showDoneOffscreen: true, growingOutput: write ? termBlock : undefined,
      enter(state) { state.termCue = null; },
      workArea: state => fullList(state) || inV(state) ? termControls(state) : pickWeight.workArea(state),
      done: state => completeList(state, n),
      target(state) {
        if (inV(state) || write && !state.termCue?.outline && completeList(state, n)) {
          const button = $('button[aria-label="Write in Verma modules M"]', modify(state));
          return state.termCue = { ...cue(button, write ? instruction : 'Press M to see the Verma modules.', undefined, []),
            hint: 'Press M first.', place: 'the Terms list' };
        }
        return fullList(state) ? termCue(state, n, write ? '' : instruction) : pickWeight.target(state);
      },
      doneSpotlight: state => state.termCue?.element,
      waitingHint: pickWeight.waitingHint,
      doneText: state => write ? conclusion : conclusion + (pictureHint(state, verma) || ' Press Next.'),
      perform(state) {
        const asset = verma.record(state);
        state.api.update(asset, { data: { ...asset.data, ...initialCharacter, basis: 'M',
          shown: Object.fromEntries(six.slice(n).map(t => ['M' + t.weight, { on: false, coefficient: t.coefficient }])) } });
      }
    };
  }
  const rebuild = [
    tickStep(1, 'Untick Terms, then tick M(1, 2).', 'A Verma module, M(1, 2). Is that all of it?'),
    tickStep(3, 'Subtract the two that start just outside the hexagon.', 'The hexagon is back. The left is negative.'),
    tickStep(5, 'Their overlap was subtracted twice. Add it back.', 'Almost. One extra Verma module remains.'),
    tickStep(6, 'These two overlap as well. Subtract that once.', 'Only the hexagon is left: V(1, 2).')
  ];
  const pictureConclusion = (text, scene = verma) => state => pictureHint(state, scene).trim() || (text.call ? text(state) : text);
  const weight = state => dominant(state)?.weight;
  const oneV = state => terms(state).length === 1 && dominant(state)?.module === 'V';
  const suggestion = state => state.startWeight === '1,1' ? highest.weight : [1, 1];
  const anotherWeight = {
    ...picture, backTo: 'start',
    enter(state, restoredDone) { state.startWeight = String(weight(state)); state.changedWeight = restoredDone; },
    done: state => (state.changedWeight ||= oneV(state) && String(weight(state)) !== state.startWeight),
    target(state) {
      const extra = oneTermCue(state);
      if (extra) return extra;
      if (terms(state).some(t => t.module === 'M')) return cue(
        $('button[aria-label="Write in irreducibles V"]', modify(state)), 'Press V in Terms to write it as one term.');
      const c = weightCue(state, suggestion(state));
      return { ...c, text: 'Now another weight: ' + activate().toLowerCase() + ' the dashed circle.', outline: anotherWeight.done(state) ? [] : c.outline };
    },
    workArea: verma.result, doneSpotlight: verma.canvas, waitingHint: pickWeight.waitingHint,
    doneText: 'Same mirrors. Every λ lies in this chamber. Press Next.',
    perform(state) {
      const asset = verma.record(state);
      state.api.update(asset, { data: { ...asset.data, ...initialCharacter, expression: 'V(' + suggestion(state).join(', ') + ')' } });
    }
  };
  const lieEditor = state => state.panels.find(p => !p.closed && p.definition.id === 'lie-input' && p.assetKey === lieKey(state));
  function lieCue(state, scene, family, rank, prefix = '') {
    const panel = lieEditor(state);
    if (!panel) return cue($('[aria-label="Edit Lie type"]', scene.input(state)?.node), prefix + 'Press Edit in the Lie type row.');
    return lieType(state).family === family && lieType(state).rank !== rank ? cue(panel.rank, 'Set Rank to ' + rank + '.')
      : cue(panel.family, 'Choose type ' + family + '.');
  }
  function assetPropertyCue(s, key, name, type, title) {
    const tile = assetTile(key), menu = $(contextMenu);
    const item = [...menu?.querySelectorAll('.workspace-assets-submenu button') || []].find(b => b.textContent === title);
    if (item) {
      const properties = item.parentElement.previousElementSibling;
      return shown(item) ? menuCue(item, 'Choose ' + title + '.', properties) : menuCue(properties, 'Choose Properties.', item);
    }
    if (s.api.selected().join() !== key) return shown(tile) ? cue(tile, activate() + ' ' + name + ' to select it.') : assetsCue(name);
    return { ...addPropertyCue(type, title, title, activate() + ' Add panel, then tick ' + title + '.'), context: path => path.includes(tile) };
  }

  function arQuiverLesson() {
    const { record, key, refresh, input } = dynkin;
    const type = 'dynkin-starting', title = 'Starting Function / AR Quiver';
    const panel = (s, id = type) => s.panels.find(p => !p.closed && p.definition.id === id && p.computation.refs.dynkin === key(s));
    const control = (s, id) => native(panel(s), 'dynkin-' + id);
    const ar = s => control(s, 'starting-ar-mode'), coordinates = s => control(s, 'ar-coordinates');
    const headerBox = s => control(s, 'starting-header'), options = s => headerBox(s)?.closest('details');
    const diagram = s => panel(s, 'dynkin-view');
    const chart = s => control(s, 'starting-function'), marked = s => record(s).data.vertices;
    // The result runs several actions before the next tutorial snapshot.
    const liveData = s => panel(s).propertyRenderer.editor.collectAssets().data;
    const labels = s => [...chart(s).querySelectorAll('[data-starting-vertex]')];
    const edit = s => [lieEditor(s)?.family, lieEditor(s)?.rank].filter(Boolean);
    const smallExample = () => coarse() || phone();
    const chooseType = () => smallExample() ? 'Choose a type, such as D₄.' : 'Choose a type, such as E₆.';
    const rankHint = 'Choose a larger rank, up to 8.';
    function typeHint(s) {
      if (!input(s)) return 'Create a Dynkin diagram first.';
      if (!lieEditor(s)) return 'Press Edit in the Lie type row.';
      const { family, rank } = lieType(s);
      if (!['A','D','E6','E7','E8'].includes(family)) return 'Choose A, D or E.';
      if (rank < (family === 'D' ? 3 : 2) || rank > 8 || lieEditor(s).rank.valueAsNumber !== rank) return rankHint;
      return s.chosen ? '' : chooseType();
    }
    const make = {
      enter(s) {
        s.example = s.chosen = false;
        const changed = e => { if (edit(s).includes(e.target)) s.chosen = true; };
        document.addEventListener('input', changed, true);
        return () => document.removeEventListener('input', changed, true);
      },
      done: s => !!record(s) && (s.example || !typeHint(s)),
      target(s) {
        if (!record(s)) return createObjectCue('dynkin', 'Dynkin', 'Dynkin', 'a Dynkin diagram', true, false);
        if (!lieEditor(s)) return lieCue(s, dynkin);
        const hint = typeHint(s);
        return cue(hint === rankHint ? lieEditor(s).rank : lieEditor(s).family, hint || chooseType());
      },
      workArea: s => [lieEditor(s)?.node], doneSpotlight: s => lieEditor(s)?.family, keepFocus: true, showDoneOffscreen: true,
      unmasked: s => [lieEditor(s)?.node || input(s)?.selectors.find(entry => entry.spec.id === 'lie')?.row],
      protect: edit, avoid: s => record(s) ? [] : [assetsView()],
      doneText(s) {
        const t = lieType(s);
        return t && t.rank <= 8 && 'Δ has type ' + t.family[0] + '₀₁₂₃₄₅₆₇₈'[t.rank] + '.';
      },
      waitingHint: typeHint,
      perform(s) {
        $('#workspace-create-dialog[open]')?.close();
        const d = record(s) || s.api.create('dynkin');
        s.keys.dynkin = s.api.assetKey(d);
        const lie = s.api.snapshot().assets.find(a => s.api.assetKey(a) === d.data.lie);
        s.api.update(lie, { data: smallExample() ? { family: 'D', rank: 4 } : { family: 'E6', rank: 6 } });
        s.example = true;
      }
    };
    // On the main canvas the chart uses display: contents. Its scroll box has the visible bounds.
    const scrollBox = s => chart(s)?.querySelector('.ar-chart-wrap');
    const area = s => [chart(s), options(s), diagram(s)?.node].filter(Boolean);
    const light = s => [panel(s)?.node, diagram(s)?.node].filter(Boolean);
    const summary = s => options(s)?.querySelector('summary');
    const option = (s, box, text) => options(s).open ? cue(labelOf(box), text) : cue(summary(s), 'Open Display options.');
    const common = { clearOnPhone: true, keepFocus: true, unmasked: light, protect: light, workArea: area,
      priority: s => [...area(s), scrollBox(s)], placementAnchor: summary, showDoneOffscreen: true };
    const on = s => !!ar(s)?.checked, enable = s => option(s, ar(s), 'Tick AR quiver.');
    const open = {
      ...common, done: on, doneSpotlight: s => enable(s).element, growingOutput: () => $('#workspace-cards'),
      unmasked: s => panel(s) ? light(s) : [assetsView()],
      target: s => panel(s) ? enable(s) : assetPropertyCue(s, key(s), 'Δ', type, title),
      doneText: s => 'Each vector is an indecomposable representation.' + ($('.ar-arrow-lines .is-dashed', chart(s)) ? ' Dashed arrows are the Auslander–Reiten translation τ.' : ''),
      waitingHint: s => panel(s) ? enable(s).text : 'Add ' + title + ' first.',
      perform(s) {
        s.api.closePicker();
        const p = panel(s) || s.api.openPanel(type, key(s), 'side');
        const box = native(p, 'dynkin-starting-ar-mode');
        if (!box.checked) box.click();
      }
    };
    const beside = () => $('.workspace-inspector')?.getBoundingClientRect().left >= canvasPanes()?.getBoundingClientRect().right;
    const expand = 'Press ↗ to give the picture more room.';
    const alone = () => singleView().getAttribute('aria-pressed') === 'false';
    const tip = {
      ...common, tip: true, when: beside, done: s => panel(s).location === 'main' && alone(),
      target(s) {
        if (panel(s).location !== 'main') return cue(panel(s).moveButton, expand);
        const controls = alone() ? [] : [singleView(), assetsClose()].filter(Boolean);
        return { ...cue(alone() ? chart(s) : singleView(), activate() + ' Single view, or close Assets.', undefined, controls), outline: controls };
      },
      waitingHint: s => tip.target(s).text, doneText: 'More room for the quiver.',
      perform(s) {
        if (panel(s).location !== 'main') s.api.moveToMain(panel(s));
        if (!alone()) singleView().click();
      }
    };
    const orientation = s => control(s, 'starting-direction');
    const vertical = s => orientation(s).value === 'vertical';
    const resizer = () => $('#workspace-canvas-resizer');
    const height = () => Number(resizer().getAttribute('aria-valuenow'));
    const resize = {
      ...common, tip: true, when: () => !smallExample(), skip: s => panel(s)?.location !== 'main',
      enter(s) {
        s.initialHeight = height();
        const handle = resizer();
        s.noResize = handle.getAttribute('aria-disabled') === 'true' || s.initialHeight >= Number(handle.getAttribute('aria-valuemax'));
      },
      done: s => on(s) && vertical(s) && (s.noResize || height() > s.initialHeight),
      protect: s => [...light(s), resizer()],
      target(s) {
        if (!on(s)) return enable(s);
        if (!vertical(s) || s.noResize) return option(s, orientation(s), 'Set Direction to Vertical.');
        return cue(resizer(), 'Drag the line below the picture down.');
      },
      waitingHint: s => resize.target(s).text, doneText: 'The same quiver, from top to bottom.'
    };
    const viewTitle = 'Marked Dynkin diagram', hasDiagram = s => !!diagram(s);
    const read = {
      // when runs at launch, skip also checks for a diagram opened during the guide.
      ...common, when: s => !diagram(s), skip: hasDiagram, done: hasDiagram, doneSpotlight: s => diagram(s).node,
      target: s => diagram(s) ? { element: diagram(s).node, outline: [] }
        : addPropertyCue('dynkin-view', viewTitle, viewTitle, 'Press Add panel and choose Marked Dynkin diagram.'),
      waitingHint: s => read.target(s).text, doneText: 'Each number stands where its vertex stands in Δ.',
      perform: s => s.api.openPanel('dynkin-view', key(s), 'side')
    };
    const header = s => !on(s) ? enable(s) : !headerBox(s).checked ? option(s, headerBox(s), 'Tick Dynkin diagram.') : null;
    const goal = s => Math.min(3, lieType(s).rank);
    function verticesCue(s, mode) {
      const restore = header(s);
      if (restore) return restore;
      const single = mode === 'one';
      if (coordinates(s).value !== mode) return option(s, coordinates(s), single ? 'Set Coordinates to One vertex.' : 'Set Coordinates to Several vertices.');
      const missing = labels(s).filter(b => !b.classList.contains('is-selected'));
      const left = goal(s) - marked(s).length;
      if (!missing.length || (single ? s.switched : left <= 0)) return { element: chart(s), outline: [] };
      const text = single ? activate() + ' another vertex.' : left === 1 ? 'Mark one more vertex.' : 'Mark two more vertices.';
      return { ...cue(missing[0], text), outline: missing };
    }
    function showHeader(s) {
      if (!on(s)) ar(s).click();
      if (!headerBox(s).checked) headerBox(s).click();
    }
    const one = {
      ...common,
      enter(s) { s.firstVertex = null; s.switched = false; },
      done(s) {
        if (!on(s) || coordinates(s).value !== 'one' || marked(s).length !== 1) { s.firstVertex = null; return false; }
        // Selecting One keeps the focused vertex. Wait for a second starting function.
        s.firstVertex ??= marked(s)[0];
        return headerBox(s).checked && (s.switched ||= marked(s)[0] !== s.firstVertex);
      },
      target: s => verticesCue(s, 'one'), waitingHint: s => one.target(s).text,
      doneText(s) {
        if (!on(s)) return '';
        const i = marked(s)[0], areas = [scrollBox(s), panel(s).node.closest('.workspace-canvas-pane')].filter(Boolean);
        const start = $('[data-ar-vertex="' + i + '"] .ar-vector-label', chart(s));
        const bottom = a => a.getBoundingClientRect().top + a.clientTop + a.clientHeight;
        if (start?.getBoundingClientRect().bottom > Math.min(innerHeight, ...areas.map(bottom)))
          return (coarse() ? 'Swipe up' : 'Scroll down') + ' to see P(' + i + ').';
        const axis = vertical(s) ? 'column' : 'row';
        return `Coordinate ${i} is dim Hom(P(${i}), M), the starting function of P(${i}), the first vector in ${axis} ${i}.`;
      },
      perform(s) {
        showHeader(s);
        choose(coordinates(s), 'one');
        const data = liveData(s);
        s.firstVertex = data.vertices[0];
        data.vertices = [s.firstVertex === 1 ? 2 : 1];
        s.api.update(record(s), { data });
      }
    };
    const together = {
      ...common, done: s => on(s) && headerBox(s).checked && coordinates(s).value === 'several' && marked(s).length >= goal(s),
      target: s => verticesCue(s, 'several'), waitingHint: s => together.target(s).text, doneText: 'Every coordinate is one starting function.',
      perform(s) {
        showHeader(s);
        choose(coordinates(s), 'several');
        const vertices = Array.from({ length: goal(s) }, (_, i) => i + 1);
        s.api.update(record(s), { data: { ...liveData(s), vertices } });
      }
    };
    const direction = s => record(s).data.quiver;
    const reverse = {
      ...common,
      enter(s) { s.initial = { ...direction(s) }; s.reversed = false; },
      done: s => on(s) && headerBox(s).checked && (s.reversed ||= Object.keys(s.initial).some(k => direction(s)[k] !== s.initial[k])),
      target(s) {
        const restore = header(s);
        if (restore) return restore;
        const vertices = labels(s);
        return { ...cue(vertices[0], activate() + ' an arrow between two vertices.'), outline: vertices, frame: true };
      },
      doneSpotlight: s => labels(s)[0], waitingHint: s => reverse.target(s).text,
      doneText: 'The starting functions keep their shape. Only their starts P(i) move.',
      perform(s) {
        showHeader(s);
        const data = liveData(s), edge = Object.keys(data.quiver)[0];
        data.quiver[edge] *= -1;
        s.api.update(record(s), { data });
      }
    };
    return {
      id: 'ar-quiver', title: 'Auslander–Reiten quiver', createKind: 'dynkin', resources: ['dynkin'], refresh,
      blurb: 'Build the Auslander–Reiten quiver of a Dynkin quiver and see where its dimension vectors come from.',
      steps: [make, open, tip, resize, read, one, together, reverse], walkthroughSteps: [one, together, reverse],
      resultTitle: 'Every coordinate is one starting function.',
      resultInstruction: 'Set Coordinates to One vertex and reverse an arrow again: one pattern, only moved.',
      result: make.perform,
      showResult(s) {
        open.perform(s);
        s.panels = s.api.panels();
        together.perform(s);
        reverse.perform(s);
        if (beside()) tip.perform(s);
        read.perform(s);
      },
      readResult: s => ({ output: scrollBox(s) || chart(s) }),
      prepareWalkthrough: s => !panel(s) ? 'Reset to bring back the example.' : !on(s) && enable(s).text
    };
  }

  function stableCurveLessons() {
    const kind = 'dual-graph', type = kind + '-divisors', title = 'Boundary Divisors';
    const { key, record, input, refresh } = sceneLesson('G', kind, 'G', 'Graph');
    const views = s => s.panels.filter(p => !p.closed && p.definition.id === kind + '-view');
    const view = (s, k = key(s)) => views(s).find(p => p.computation.refs.asset === k);
    const surface = p => p?.propertyRenderer?.editor.shadow.querySelector('[data-dual-graph-view="rs"]');
    const panel = s => s.panels.findLast(p => !p.closed && p.definition.id === type);
    const box = s => panel(s)?.references.querySelector('select');
    const current = s => panel(s)?.computation.refs.asset;
    const graph = s => s.assets.get(current(s));
    const info = asset => window.MathWorkspaceTopology.graphInfo(asset.data);
    const grid = s => native(panel(s), 'dual-graph-degenerations-grid');
    const action = s => panel(s)?.propertyRenderer.editor.inspectorShadow.querySelector('[data-degeneration-add]');
    // The picture wrapper includes the three view buttons as well as the canvases.
    const pictures = s => views(s).map(p => native(p, 'dual-graph-canvas-wrap')).filter(shown);
    const newest = s => view(s, current(s));
    const picture = s => native(newest(s), 'dual-graph-canvas-wrap');
    const displays = s => views(s).map(p => p.body).filter(shown);
    const open = s => openDiagramCue(s, key(s), 'G');
    function display(s) {
      if (view(s)) return view(s);
      const p = s.api.openPanel(kind + '-view', key(s), 'hidden');
      s.api.moveToMain(p); // As with Open, keep Assets beside the graph where they fit.
      return p;
    }
    const parameters = s => [...input(s)?.controls.querySelectorAll('[data-topology-preset-g],[data-topology-preset-n]') || []];
    const row = s => parameters(s)[0]?.parentElement;
    function create(g, n, doneText) {
      const text = 'Choose g = ' + g + ' and n = ' + n + '.';
      return {
        keepFocus: true, clearOnPhone: true, doneText, doneSpotlight: row,
        workArea: s => [...parameters(s), ...pictures(s)],
        protect: s => [row(s), input(s)?.message, ...pictures(s)],
        unmasked: s => [assetTile(key(s)), input(s)?.message, ...displays(s)],
        done(s) {
          const d = record(s)?.data, [genus, marks] = parameters(s);
          return d?.genera[0] === g && d.legs[0].length === n && +genus?.value === g && +marks?.value === n;
        },
        target(s) {
          if (!record(s)) return createObjectCue(kind, 'Graph', 'Graph', 'a graph', true, false);
          return editorCue(s, key(s), 'G', input(s), row(s), text);
        },
        waitingHint: s => record(s) ? text : 'Create a graph first.',
        perform(s) {
          $('#workspace-create-dialog[open]')?.close();
          s.keys.G ||= s.api.assetKey(s.api.create(kind));
          const form = input(s) || s.api.openPanel(kind + '-input', key(s), 'side');
          choose($('[data-topology-preset-g]', form.controls), g);
          choose($('[data-topology-preset-n]', form.controls), n);
        }
      };
    }
    const two = {
      clearOnPhone: true, protect: pictures, workArea: pictures, unmasked: s => view(s) ? displays(s) : [assetsView()],
      done: s => surface(view(s))?.getAttribute('aria-pressed') === 'true',
      target: s => view(s) ? panelCue(view(s), surface(view(s)), 'Press Surface to see the curve too.', 'G') : open(s),
      doneSpotlight: s => surface(view(s)), doneText: 'A vertex is a component, an edge is a node.',
      waitingHint: s => two.target(s).text, perform: s => surface(display(s)).click()
    };
    const protect = s => [...pictures(s), box(s), grid(s), action(s), native(panel(s), 'dual-graph-degenerations-status')];
    const common = {
      clearOnPhone: true, keepFocus: true, protect, placementAnchor: box,
      unmasked: s => [...displays(s), panel(s)?.node || assetsView()],
      workArea: s => [grid(s), ...pictures(s)], doneSpotlight: picture,
      enter(s) {
        s.from = graph(s);
        // An early choice is fine. The double-click shortcut must not add the next edge before Next.
        const guard = e => { if (this.done(s) && e.composedPath().includes(grid(s))) e.stopPropagation(); };
        document.addEventListener('dblclick', guard, true);
        return () => document.removeEventListener('dblclick', guard, true);
      }
    };
    function boundary(doneText) {
      return {
        ...common, doneText, done: s => !!panel(s), doneSpotlight: grid,
        growingOutput: () => $('#workspace-cards'),
        target: s => !view(s) ? open(s) : panel(s) ? { ...cue(grid(s), ''), outline: [], place: 'see the graphs' }
          : assetPropertyCue(s, key(s), 'G', type, title),
        waitingHint: s => view(s) ? 'Add Boundary Divisors first.' : 'Open G first.',
        perform(s) {
          s.api.closePicker();
          display(s);
          s.api.openPanel(type, key(s), 'side');
        }
      };
    }
    const tiles = s => [...grid(s).querySelectorAll('[data-degeneration-index]')];
    function advance(s, tile) {
      if (tile || action(s).disabled) (tile || tiles(s)[0]).click();
      action(s).click();
    }
    function degeneration(doneText, point = false) {
      const step = {
        ...common, doneText,
        done: s => graph(s).data.edges.length === s.from.data.edges.length + 1,
        target(s) {
          if (step.done(s)) return { ...cue(grid(s), ''), outline: [] };
          const button = action(s);
          if (!button.disabled) return cue(button, 'Press ' + button.textContent + '.');
          return cue(grid(s), point ? 'This divisor has 3 boundary points. ' + activate() + ' one.' : activate() + ' a graph.');
        },
        waitingHint: s => step.target(s).text,
        perform: s => advance(s)
      };
      return step;
    }
    const degenerate = degeneration(s => {
      const from = nameOf(s.from), to = graph(s);
      return `${nameOf(to)} is a degeneration of ${from}. Its moduli space is a divisor in that of ${from}: dimension ${info(s.from).dimension} → ${info(to).dimension}.`;
    });
    const divisor = degeneration(s => nameOf(graph(s)) + ' is a divisor: the points split into 2 + 3.');
    const point = degeneration('Three spheres in a chain: a point of 𝓜̄₀,₅. It lies on 2 of the 10 divisors.', true);
    const make = create(2, 0, 'G is a smooth curve of genus 2: one vertex, no edges.');
    const add = boundary('One node can appear in two ways: a loop, or an edge between two parts.');
    const five = create(0, 5, 'A sphere with five marked points.');
    const ten = boundary('Ten graphs: one for each way to split 5 points into 2 + 3.');
    function showGraphs(s) {
      add.perform(s);
      s.panels = s.api.panels();
      const first = view(s);
      s.api.focusPanels([first, panel(s)]);
      // Each degeneration inherits its source's views.
      for (const button of first.propertyRenderer.editor.shadow.querySelectorAll('[data-dual-graph-view]'))
        if (button.getAttribute('aria-pressed') !== 'true') button.click();
    }
    const canvas = s => native(newest(s), 'dual-graph-canvas');
    const compute = s => native(newest(s), 'compute-layout');
    const options = s => compute(s).closest('details');
    const graphButton = s => $('[data-dual-graph-view="dual"]', newest(s).propertyRenderer.editor.shadow);
    const vertices = s => newest(s).propertyRenderer.editor.objectIO('graph-geometry').vertices;
    const layout = {
      tip: true, clearOnPhone: true, keepFocus: true, showDoneOffscreen: true,
      unmasked: displays, workArea: s => [...pictures(s), options(s)], protect: s => [picture(s), options(s)],
      placementAnchor: picture,
      enter(s) {
        s.computedLayout = s.draggedVertex = false;
        const graph = canvas(s), button = compute(s);
        let start;
        const run = () => { s.computedLayout = true; };
        // Only a vertex hit puts the native dual graph canvas into its grabbing state.
        const down = e => { start = s.computedLayout && graph.style.cursor === 'grabbing' && e; };
        const move = e => {
          if (start && e.pointerId === start.pointerId && graph.style.cursor === 'grabbing' &&
              (e.clientX !== start.clientX || e.clientY !== start.clientY)) s.draggedVertex = true;
        };
        button.addEventListener('click', run);
        graph.addEventListener('pointerdown', down);
        graph.addEventListener('pointermove', move);
        return () => {
          button.removeEventListener('click', run);
          graph.removeEventListener('pointerdown', down);
          graph.removeEventListener('pointermove', move);
        };
      },
      done: s => s.draggedVertex,
      target(s) {
        if (!shown(canvas(s))) return cue(graphButton(s), 'Press Graph.');
        if (!s.computedLayout) return options(s).open ? cue(compute(s), 'Press Compute layout.')
          : cue($('summary', options(s)), 'Open Display options.');
        const graph = canvas(s);
        return { ...cue(graph, 'Drag a vertex.'), outline: vertices(s).map(([u,v]) => pictureRing(graph, () => {
          const r = graph.getBoundingClientRect(), x = r.left + u*r.width, y = r.top + v*r.height;
          return { left: x-14, right: x+14, top: y-14, bottom: y+14 };
        })) };
      },
      waitingHint: s => layout.target(s).text,
      doneText: s => 'The other views follow. ' + nameOf(graph(s)) + ' is still the same graph.'
    };
    const base = {
      createKind: kind, resources: ['mosaic', 'knot', 'link'], refresh, keepInstruction: true,
      readResult: s => ({ output: pictures(s)[0] || panel(s).node, above: true }),
      prepareWalkthrough(s) {
        const d = graph(s) && info(graph(s)), marked = this.id === 'marked-points';
        if (!d?.stable || d.components !== 1 || d.dimension !== 1 || d.genus !== (marked ? 0 : 2) || d.markings !== (marked ? 5 : 0))
          return 'Reset to bring back the example.';
      }
    };
    return [{
      ...base, id: 'stable-curves', title: 'Degenerations of stable curves',
      blurb: 'Degenerate a curve of genus 2 one node at a time: each time a divisor in the moduli space before.',
      steps: [make, two, add, degenerate, degenerate, degenerate, layout], walkthroughSteps: [degenerate, layout],
      resultTitle: 'Genus 2 has 7 types: 1, 2, 2, 2 with 0, 1, 2, 3 nodes. ✨',
      get resultInstruction() { return (coarse() ? 'Double-tap' : 'Double-click') + ' G or G₂ to compare.'; },
      result: make.perform,
      showResult(s) {
        showGraphs(s);
        advance(s);
        advance(s, tiles(s).find(t => t.textContent === '×2'));
      }
    }, {
      ...base, id: 'marked-points', parent: 'stable-curves', startBlank: true, title: 'Marked points',
      blurb: 'The boundary of 𝓜̄₀,₅: ten divisors and fifteen points.',
      steps: [five, ten, divisor, point], walkthroughSteps: [point],
      resultTitle: '𝓜̄₀,₅ has 10 boundary divisors and 15 boundary points. ✨',
      resultInstruction: 'Each divisor contains 3 of the points, each point lies on 2 divisors.',
      result: five.perform,
      showResult(s) {
        showGraphs(s);
        // Locate 12 | 345 by its marked legs, independently of the tile order.
        const { divisors, decorations } = JSON.parse(panel(s).propertyRenderer.editor.objectIO('export'));
        const i = divisors.findIndex(({ graph }) => JSON.parse(graph.match(/\[\[.*?\]\]/)[0])
          .some(row => row.map(h => decorations[h]).filter(Boolean).sort().join('') === '12'));
        advance(s, tiles(s)[i]);
      }
    }];
  }

  const typeB = {
    ...picture, protect: display, showDoneOffscreen: true, place: 'Lie type',
    done: state => lieType(state)?.family === 'B' && lieType(state).rank === 2,
    target(state) {
      if (!lieEditor(state) && typeB.done(state)) return cue(verma.canvas(state), typeB.doneText(state));
      return lieCue(state, verma, 'B', 2, 'Chambers depend on 𝔤. ');
    },
    workArea: state => [lieEditor(state)?.family, lieEditor(state)?.rank, ...(typeB.done(state)
      ? [...display(state), verma.control('#tropical-projection-note')(state)] : [])].filter(Boolean),
    unmasked: state => typeB.done(state) ? typeB.workArea(state) : [...verma.result(state), ...typeB.workArea(state)],
    doneSpotlight: state => typeB.target(state).element,
    doneText: pictureConclusion('Type B2: four mirrors, eight chambers. ✨'),
    waitingHint: state => lieEditor(state) ? 'Choose B with Rank 2.' : 'Press Edit first.',
    perform: state => state.api.update(state.assets.get(lieKey(state)), { data: { family: 'B', rank: 2 } })
  };
  function dots(state) {
    pressDots(state).click();
    setSceneRange(pointSize(state), 2);
  }
  function lieLesson(scene, kind, data, displayResult) {
    return {
      createKind: kind, resources: ['slice'], refresh: scene.refresh,
      result(state) {
        scene.create(state, data);
        state.api.openPanel(kind + '-input', scene.key(state), 'side');
        scene.open(state);
      },
      showResult(state) { scene.showWithInput(state); displayResult(state); },
      readResult: state => ({ output: scene.canvas(state), above: true }),
      prepareWalkthrough(state, picture = scene.visible(state)) {
        const lie = lieType(state);
        if (!picture || !shown(scene.input(state)?.controls) || lie?.family !== 'A' || lie.rank !== 2)
          return 'This lesson needs the original example.';
      }
    };
  }
  const character = lieLesson(verma, 'character', initialCharacter, dots);
  const irreducible = {
    ...character, id: 'irreducible', title: 'Irreducible representations',
    blurb: 'The irreducible representation V(1, 2) of type A2, with highest weight ω₁ + 2ω₂: its weights and their dimensions.',
    resultTitle: 'V(1, 2): highest weight ω₁ + 2ω₂, dimension 15. ✨', finishedTitle: 'Now you can read any irreducible representation of A2. ✨',
    resultInstruction: 'Click another weight to see its representation.',
    steps: [
      verma.createStep,
      { ...verma.openStep, protect: verma.result, clearOnPhone: true, place: 'χ in Assets', doneText: 'Each dot is a weight (a, b) = aω₁ + bω₂. Press Next.' },
      verma.singleStep('picture'), pickWeight,
      vermaSlider(pressDots, pictureConclusion('Bigger dots, larger dimensions. ✨'))
    ],
    walkthroughSteps: [
      { ...anotherWeight, doneText: 'V(a, b) has highest weight aω₁ + bω₂, for any a, b ≥ 0. Press Next.' },
      vermaSlider(pressNumbers, pictureConclusion('Each number is the dimension of that weight space. ✨'))
    ]
  };
  const mirrors = {
    ...character, id: 'mirrors', title: 'Weyl group symmetry', parent: irreducible.id,
    resultTitle: 'Three mirrors, six chambers. ✨', resultInstruction: 'Mirrored weights have the same dimension.',
    steps: [
      vermaSlider(tickW, pictureConclusion('Each wall is a mirror: the dimensions match. Press Next.')),
      anotherWeight, typeB
    ],
    showResult(state) {
      character.showResult(state);
      tickW(state).click();
    },
    walkthroughSteps: [anotherWeight, typeB]
  };
  const vermaTutorial = {
    ...character, id: 'verma', title: 'Verma modules', parent: irreducible.id,
    resultTitle: 'Six Verma modules make a hexagon. ✨', resultInstruction: 'Untick a term to see what it does. Weights:\u00a0w(λ+ρ)\u00a0−\u00a0ρ.\u00a0Signs:\u00a0det\u00a0w.',
    steps: [
      tickStep(6, 'How is it built? Press M.', 'The same χ, written in six Verma modules. Press Next.', true), rebuild[0],
      vermaSlider(bound, 'More weights, but they stop at the frame. Press Next.'),
      vermaSlider(range, 'Point bound: how far we compute. Range: how much we show. Press Next.'),
      zoomOut, ...rebuild.slice(1),
      vermaSlider(shift, pictureConclusion('One start in each chamber. Each wall you cross changes the sign. ✨'))
    ],
    showResult(state) {
      mirrors.showResult(state);
      $('button[aria-label="Write in Verma modules M"]', modify(state)).click();
      for (const slider of [bound(state), range(state)]) setSceneRange(slider, slider.max);
      if (phone()) setSceneRange(verma.zoom(state), 0.8);
      shift(state).click();
    },
    walkthroughSteps: rebuild
  };
  const diagram = state => state.assets.get(verma.record(state)?.data.diagrams?.[0])
    || [...state.assets.values()].find(a => a.kind === 'young' && a.type === 'partition');
  const drawing = state => diagram(state) && diagramControl(youngView(state, state.api.assetKey(diagram(state))));
  const fits = state => state.api.panelsFit('geometry-view', 'young-view');
  const makeDiagram = created => createObjectCue('young', 'Young', 'Young', 'a Young diagram', true, created);
  const nameOf = asset => asset?.plainName || asset?.name || 'λ';
  const counting = verma.control('[data-layer-control="count"]');
  const v = a => 'V(' + a + ', 0)', zeroPair = 'V(0, 0) ⊗ V(0, 0)';
  const isV = (node, a) => node?.op === 'V' && String(node.weight) === a + ',0';
  const productWeights = root => root.op === '⊗' && root.args.map(t => t.weight).join('|');
  function powerText(op, weight, n = 2) {
    const term = 'V(' + weight.join(', ') + ')';
    if (op === '⊗ⁿ') return term + String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]) +
      (n === 2 ? ` means ${term} ⊗ ${term}.` : ` is a tensor power of ${term}.`) + ' Press Next.';
    if (op === 'S') return `χ is ${n === 2 ? 'the symmetric square' : 'a symmetric power'} of ${term}. Press Next.`;
    return `χ is ${n === 2 ? 'the exterior square' : 'an exterior power'} of ${term}.` +
      (n === 2 ? ' Together, S² and Λ² make V ⊗ V.' : '') + ' ✨';
  }
  function productStep(n, doneText, schur = false) {
    const why = n === 'why' || n === 'off', draw = schur && n >= 3, a = schur ? 2 : 0;
    const pair = draw || schur && why;
    const power = { '⊗ⁿ': '⊗ⁿ', S: 'Sⁿ', Λ: 'Λⁿ' }[n];
    const parse = state => window.MathWorkspaceSlicing.parseCharacter(formula(state).value, lieType(state), [...state.assets.values()]);
    const area = state => [...(pair ? [drawing(state)] : []), ...(why ? [...verma.result(state), verma.summary(state), verma.menu(state)] : display(state))];
    function needed(state) {
      const field = formula(state), asset = schur && diagram(state);
      const key = pair && asset && state.api.assetKey(asset), panel = key && youngView(state, key);
      const canvas = diagramControl(panel), name = nameOf(asset);
      if (panel && fits(state)) {
        if (shown(panel.node) && !shown(canvas)) return panelCue(panel, canvas, '', name);
        const drag = pairCue(state, [[canvasTab(panel.id), name], [canvasTab(verma.view(state).id), 'χ']]);
        if (drag) return drag;
      }
      if (why) {
        if (!verma.visible(state)) return cue(canvasTab(verma.view(state).id), 'Select the χ tab to continue.');
        const box = counting(state), on = box?.checked;
        if (n === 'off' ? !on : verma.view(state).propertyRenderer.editor.objectIO('asked', { id: verma.key(state) })) return;
        if (n !== 'off' && on) return cue(verma.canvas(state), 'Now ' + activate().toLowerCase() + ' a dot.');
        return shown(box) ? { ...cue(box, n === 'off' ? 'Untick Count. Then clicks change χ again.' : 'Tick Count.'), place: 'Count' }
          : cue(verma.summary(state), (n === 'off' ? '' : 'Where do dimensions come from? ') + 'Open Display options.');
      }
      if (schur && !asset) return makeDiagram(false);
      const root = parse(state);
      const write = text => cue(field, 'Write ' + text + ' in the highlighted box.');
      const press = label => {
        const button = $('button[aria-label="' + label + '"]', termBlock(state));
        return shown(button) ? cue(button, 'Press ' + label + '.') : cue(field, activate() + ' the highlighted box to edit χ.');
      };
      const any = () => cue(verma.canvas(state), 'Now ' + activate().toLowerCase() + ' any weight.');
      if (power) {
        const base = root.n ? root.args[0] : root;
        if (base.op === 'V' && (!state.reached || root.op === n)) state.powerText = powerText(n, base.weight, root.n);
        if (state.reached || root.op === n && base.op === 'V') return;
        if (root.expression === '') return any();
        return base.op === 'V' ? press(power) : cue(field, 'Empty the highlighted box to start again.');
      }
      const factors = root.op === '⊗' && (n <= 2 || root.args.length === 2) ? root.args : [];
      const singles = factors.length && factors.every(t => t.op === 'V');
      if (!schur && state.reached && (n === 1 || singles)) return;
      if (n === 1) {
        if (singles) return;
        if (root.op === 'V') return press('⊗');
        if (root.expression === '' || /[⊗*]\s*$/.test(field.value)) return any();
      }
      if (!schur) {
        if (!singles) return write(n <= 2 ? 'V(1, 0) ⊗ V(0, 1)' : zeroPair);
        const sides = n === 2 ? factors : factors.filter(t => isV(t, a));
        if (n === 2 ? productWeights(root) !== state.startProduct : sides.length < 5 - n) return;
        const which = n === 2 ? 'either side of ⊗' : n === 3 ? 'either V(0, 0)' : 'the other V(0, 0)';
        return document.activeElement === field && sides.some(t => field.selectionStart >= t.start && field.selectionEnd <= t.end)
          ? cue(verma.canvas(state), 'Now ' + activate().toLowerCase() + ' any other weight.')
          : cue(field, `${activate()} ${which} in the highlighted box.`);
      }
      if (!(root.op === 'S_λ' && root.args[0].op === 'V')) {
        if (!root.op) return cue(field, 'Finish typing, or write ' + v(a) + '.');
        if (root.expression && root.op !== 'V') return root.weight ? write(v(a)) : oneTermCue(state);
        if (!isV(root, a)) return verma.visible(state) ? weightCue(state, [a, 0], activate() + ' the dashed circle, (' + a + ', 0).')
          : cue(canvasTab(verma.view(state).id), 'Select the χ tab to continue.');
        return press('S_λ');
      }
      if (!draw) return;
      if (!panel) return openDiagramCue(state, key, name);
      if (!shown(canvas)) return panelCue(panel, canvas, '', name);
      const shape = String(asset.data.rows);
      if (n === 3 || state.reached) return;
      if (n === 5) return ['', '1', '2', '1,1'].includes(shape) ? cue(canvas, 'Now give ' + name + ' three or more boxes, in any shape.') : undefined;
      state.shapes.add(shape);
      const seen = state.shapes.has('2');
      if (seen && shape === '1,1') return;
      const fact = { 1: '(1): χ is V(' + root.args[0].weight.join(', ') + ') itself. ',
        2: '(2): χ is the symmetric square. ', '1,1': '(1, 1): χ is the exterior square. ' }[shape];
      return cue(canvas, (fact ? name + ' = ' + fact : '') + activate() + ' boxes until ' + name + ' looks like □' + (seen ? '(1, 1).' : '(2).'));
    }
    return {
      ...withTerms, why, workArea: area,
      unmasked: area, protect: area, escapeTarget: formula, showDoneOffscreen: true,
      enter(state, restored) {
        state.reached = restored;
        state.shapes = new Set();
        if (pair) state.tabClicks = 0;
        if (!schur && n === 2) state.startProduct = productWeights(parse(state));
        if (power) state.powerText = '';
      },
      done: state => !needed(state) && (state.reached = true),
      doneText: doneText || (state => state.powerText),
      target(state) {
        const next = needed(state);
        if (!next) return draw ? cue(drawing(state)) : { element: verma.canvas(state), outline: [] };
        return { place: modify(state)?.contains(next.element) ? 'χ · Modify' : next.element === drawing(state) ? nameOf(diagram(state)) : '', ...next };
      },
      waitingHint: state => needed(state)?.text,
      perform(state, expression) {
        const asset = verma.record(state);
        expression ||= schur ? 'S_{0}(V(2, 0))' : {
          1: 'V(1, 2) ⊗ V(1, 0)', 2: 'V(1, 1) ⊗ V(1, 0)', 3: 'V(0, 0) ⊗ V(1, 0)', 4: 'V(1, 0) ⊗ V(1, 0)',
          '⊗ⁿ': 'V(1, 0)²', S: 'S²(V(1, 0))', Λ: 'Λ²(V(1, 0))'
        }[n];
        const d = schur && (diagram(state) || state.api.create('young', '', { rows: [] }));
        state.api.update(asset, { data: { ...asset.data, ...initialCharacter, expression, diagrams: d ? [state.api.assetKey(d)] : [] } });
        if (!schur && n === 2) state.reached = true;
        if (draw) {
          if (n > 3) state.api.update(d, { data: { rows: n === 4 ? [1, 1] : [2, 1] } });
          const panel = state.api.openPanel('young-view', state.api.assetKey(d), 'main');
          if (fits(state)) state.api.showSplit(verma.view(state), panel);
          if (n === 4) state.shapes.add('2');
        }
      }
    };
  }
  const countPaths = productStep('why', 'Each path adds a weight of the left and one of the right. Count the paths for the dimension.');
  const tensorProducts = {
    ...character, parent: irreducible.id, id: 'tensor-products', title: 'Tensor products', resultTitle: 'V(0, 0) ⊗ V(0, 0). Change either side. ✨',
    resultInstruction: 'Click a V(0, 0) in χ · Modify, then a weight in the picture.',
    steps: [
      productStep(1, 'Terms lists the irreducible pieces of the product. Press Next.'),
      productStep(2, 'Change either side, and χ follows. Press Next.'),
      countPaths, productStep('off', 'Clicks change χ again. Press Next.'),
      productStep('⊗ⁿ'), productStep('S'), productStep('Λ')
    ],
    walkthroughSteps: [
      productStep(3, 'Multiplying by V(0, 0) changes nothing. Press Next.'),
      productStep(4, 'Change either side, and χ follows. ✨'),
      countPaths, productStep('off', 'Clicks change χ again. ✨')
    ],
    showResult(state) { character.showResult(state); this.steps[0].perform(state, zeroPair); }
  };
  const plethysm = {
    ...character, parent: irreducible.id, id: 'plethysm', title: 'Plethysm', createKind: 'young', resources: ['slice', 'young'],
    resultTitle: 'λ = (1): χ is V(2, 0) itself. ✨', resultInstruction: 'Click boxes of λ and watch χ change.',
    steps: [
      { ...diagramSteps(parts[0])[0], when: state => !diagram(state), done: state => !!diagram(state),
        target: state => makeDiagram(!!diagram(state)), doneText: 'λ is an empty Young diagram. Press Next.' },
      productStep(2, state => diagram(state)?.data.rows.length ? 'Now χ follows ' + nameOf(diagram(state)) + '. Press Next.'
        : 'An empty ' + nameOf(diagram(state)) + ' gives one dot. Press Next.', true),
      productStep(3, state => nameOf(diagram(state)) + (fits(state)
        ? ' and χ, side by side. Press Next.' : ' is open. Terms below show χ. Press Next.'), true),
      productStep(4, 'λ = (1, 1): χ is the exterior square. Press Next.', true),
      productStep(5, 'Every shape of λ gives its own χ. ✨', true),
      ...['Each filling of λ at the bottom adds up to this dot. Count them for the dimension.',
        state => 'The letters are the weights of V(' + chi(state).tree.args[0].weight.join(', ') + '), in an order we chose.',
        'Rows may repeat a letter but never go back. Columns must go up.'
      ].map(text => productStep('why', text, true)), productStep('off', 'Clicks change χ again. ✨', true)
    ],
    get walkthroughSteps() { return this.steps.slice(3); },
    prepareWalkthrough: state => character.prepareWalkthrough(state, verma.visible(state) || !fits(state) && shown(drawing(state))),
    result(state) { character.result(state); state.api.create('young', '', { rows: [1] }); },
    showResult(state) { character.showResult(state); this.steps[2].perform(state); },
    readResult: () => ({ output: canvasPanes(), above: true })
  };

  const geometry = state => weyl.view(state).propertyRenderer.editor.objectIO('geometry');
  const chamberAt = (state, word) => geometry(state).chambers.find(c => c.objectId === weyl.key(state) && String(c.word) === word);
  function chamberPoints(state, word) {
    const canvas = weyl.canvas(state), r = canvas.getBoundingClientRect();
    return (chamberAt(state, word)?.polygon || []).map(([x, y]) =>
      [r.left + x * r.width / canvas.width, r.top + y * r.height / canvas.height]);
  }
  function clickChamber(state, word) {
    const points = chamberPoints(state, word), mean = i => points.reduce((sum, p) => sum + p[i], 0) / points.length;
    if (!points.length) throw new Error('Chamber not visible: ' + word);
    weyl.canvas(state).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: mean(0), clientY: mean(1) }));
  }
  const tickWeyl = state => weyl.control(`[data-scene-asset="${weyl.key(state)}"]:not([data-layer-control="visibleProjection"])`)(state);
  const inRow = (state, selector) => tickWeyl(state)?.closest('.workspace-scene-choice-row')?.querySelector(selector);
  const labels = state => inRow(state, 'select');
  const density = (state, value) => inRow(state, `[data-choice="weylLabelDensity"][value="${value}"]`);
  function setLabels(state, mode, amount) {
    const select = labels(state);
    select.value = mode;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    if (amount) density(state, amount).click();
  }
  const specialWord = '1,2,3,2,1';
  function chamberStep(mode, amount, doneText, pick) {
    const last = pick === 'the highlighted chamber', another = pick === 'another chamber', space = pick === 'more chambers';
    const editors = state => last ? [weyl.input(state)?.controls, lieEditor(state)?.controls] : [];
    function needed(state) {
      const canvas = weyl.canvas(state), clicked = geometry(state).chamber;
      const option = (element, text) => shown(weyl.menu(state)) && shown(element) ? cue(element, text)
        : cue(weyl.summary(state), 'Open Display options.');
      if (!tickWeyl(state)?.checked) return option(tickWeyl(state), 'Tick W to bring it back.');
      if (labels(state)?.value !== mode) return option(labels(state), 'Set Labels to ' + (mode === 'kl' ? 'KL (Kazhdan–Lusztig)' : mode) + '.');
      if (amount && density(state, amount)?.ariaPressed !== 'true')
        return option(density(state, amount), amount === 'all' ? 'Press All.' : 'Press On click.');
      if (!pick) return;
      if (space) return (state.sliceMoved ||= Math.abs(weyl.depth(state).value - state.startDepth) >= 0.5) ? undefined
        : cue(labelOf(weyl.depth(state)), 'Each chamber of A3 is a cone in space. Drag Move slice to see ' + pick + '.');
      const text = activate() + ' ' + pick + '.';
      if (last) {
        if (lieType(state)?.family !== 'A' || lieType(state).rank !== 3) return lieCue(state, weyl, 'A', 3);
        if (clicked?.objectId === weyl.key(state) && String(clicked.word) === specialWord) return;
        if (!chamberAt(state, specialWord)) return Number(weyl.depth(state)?.value) ? cue(weyl.depth(state), 'Drag Move slice back to the middle.')
          : cue(canvas, 'Turn the slice to find the highlighted chamber.');
        const points = () => chamberPoints(state, specialWord);
        return { ...cue(canvas, text), outline: [{ points, ...pictureRing(canvas, () => {
          const [xs, ys] = [0, 1].map(i => points().map(p => p[i]));
          return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
        }) }] };
      }
      // A click makes a fresh target even if the user picks the same word again.
      if (clicked?.objectId !== weyl.key(state) || clicked === state.startChamber
        || another && clicked.chamberKey === state.startChamber?.chamberKey) return cue(canvas, text);
    }
    return weyl.options({
      backTo: pick ? 'start' : 'done', showDoneOffscreen: true,
      protect: state => [...weyl.result(state), labelOf(weyl.depth(state)), weyl.summary(state), weyl.menu(state), ...editors(state)],
      enter(state) {
        Object.assign(state, { startChamber: geometry(state).chamber, chamberCue: null, startDepth: Number(weyl.depth(state)?.value), sliceMoved: false });
      },
      done: state => !needed(state), doneText: pictureConclusion(doneText, weyl),
      target(state) {
        const next = needed(state);
        if (next) return state.chamberCue = next;
        return !last && shown(state.chamberCue?.element) ? state.chamberCue : { element: weyl.canvas(state), outline: [] };
      },
      waitingHint: state => needed(state)?.text || 'Press Collect to bring W back.',
      perform(state) {
        if (!tickWeyl(state).checked) tickWeyl(state).click();
        setLabels(state, mode, amount);
        if (last) state.api.update(state.assets.get(lieKey(state)), { data: { family: 'A', rank: 3 } });
        if (space) setSceneRange(weyl.depth(state), state.startDepth > 0 ? 0 : 1);
        else if (pick) clickChamber(state, last ? specialWord : another && !state.startChamber?.length ? '1' : '');
      }
    }, editors);
  }
  const chambers = {
    ...lieLesson(weyl, 'weyl', {}, state => setLabels(state, 'word', 'all')), id: 'weyl-chambers', title: 'Weyl chambers',
    blurb: 'Each Weyl chamber of type A2 is an element of the Weyl group. Read the labels as words and as permutations.',
    resultTitle: 'Six chambers, six elements of the Weyl group. ✨', finishedTitle: 'Now you can name every chamber. ✨',
    resultInstruction: 'Open Display options to change the labels.',
    steps: [
      { ...weyl.createStep, doneText: 'W holds the Weyl chambers of type A2. Press Next.' },
      { ...weyl.openStep, protect: weyl.result, clearOnPhone: true, place: 'W in Assets', doneText: 'Three mirrors cut the plane into six chambers. Press Next.' },
      chamberStep('word', 'active', state => {
        const word = geometry(state).chamber?.word.map(i => 's' + '₀₁₂₃₄₅₆₇₈'[i]).join('');
        return 'This chamber is ' + (word ? word + ', an element' : 'e, the identity') + ' of the Weyl group. Press Next.';
      }, 'a chamber'),
      chamberStep('word', 'all', 'We chose which chamber is e. s₁ and s₂ are the mirrors next to it. Press Next.'),
      chamberStep('permutation', 'all', '(2 3 1) sends 1 to 2, 2 to 3, 3 to 1. So (1 2 3) is e. ✨')
    ],
    get walkthroughSteps() { return this.steps.slice(2); }
  };
  const kl = {
    ...chambers, id: 'kl-polynomials', title: 'Kazhdan–Lusztig polynomials', parent: chambers.id,
    resultTitle: 'x = s₁s₂s₁: every chamber shows a power of v. ✨', resultInstruction: 'Click another chamber to change x.',
    steps: [
      chamberStep('length', 'all', 'The length ℓ(w) counts the walls between chamber w and e. Press Next.'),
      chamberStep('kl', null, 'The chamber you clicked is x. Each chamber w shows its coefficient in the KL basis element of x. Press Next.', 'a chamber'),
      chamberStep('kl', null, 'In A2, chamber w shows v^{ℓ(x)−ℓ(w)}, or 0 if w is not below x. Press Next.', 'another chamber'),
      chamberStep('kl', null, 'Two terms: v⁵ + v³. That never happens in A2. Press Next.', 'the highlighted chamber'),
      chamberStep('kl', null, 'A3 has 24 chambers. Each slice shows only some of them. ✨', 'more chambers')
    ],
    get walkthroughSteps() { return this.steps.slice(2); },
    showResult(state) { weyl.showWithInput(state); setLabels(state, 'kl'); clickChamber(state, '1,2,1'); }
  };

  function surfaceLessons() {
    const kind = 'mosaic-space', id = 'closed-surfaces';
    const view = 'mosaic-view', modify = 'mosaic-space-input', stats = 'mosaic-statistics', homology = 'mosaic-homology';
    const cover = 'mosaic-poincare';
    const titles = { [stats]: 'Background Statistics', [homology]: 'Cellular Homology',
      [cover]: 'Universal Cover', [view]: 'Mosaic Canvas' };
    const panel = (s, type) => s.panels.find(p => !p.closed && p.definition.id === type &&
      (type === modify ? p.assetKey : p.computation.refs.asset) === s.keys.S);
    const editor = p => (p?.activeRenderer || p?.propertyRenderer)?.editor;
    const control = (s, type, name) => editor(panel(s, type))?.environment.document.getElementById(name);
    const input = (s, name) => control(s, view, name);
    const canvas = s => input(s, 'mosaic-canvas');
    const action = s => input(s, 'background-action');
    const chain = s => input(s, 'background-begin-second-chain');
    const lattice = s => panel(s, modify)?.controls.querySelector('[data-mosaic-field="lattice"]');
    const data = s => s.assets.get(s.keys.S);
    const common = {
      resources: ['mosaic'], createKind: kind,
      refresh(s) {
        for (const [key, a] of s.assets) if (a.kind === kind) s.keys.S ||= key;
        s.surface = editor(panel(s, view))?.objectIO('mosaic-surface');
        s.loops = editor(panel(s, homology))?.objectIO('mosaic-loops');
        s.ball = editor(panel(s, cover))?.objectIO('mosaic-ball');
      },
      captureTransient(s) {
        return s.api.panels().filter(p => !p.closed && [view, homology, cover].includes(p.definition.id)
          && p.computation.refs.asset === s.keys.S)
          .filter(p => editor(p)).map(p => [p.id, editor(p).objectIO('mosaic-checkpoint')]);
      },
      restoreTransient(s, saved) {
        for (const [key, value] of saved) editor(s.api.panels().find(p => p.id === key))?.objectIO('mosaic-resume', value);
      }
    };
    function boardCue(s) {
      const p = panel(s, view);
      if (!p) return openDiagramCue(s, s.keys.S, 'S');
      if (!shown(p.node)) return cue(canvasTab(p.id), 'Select the S · Mosaic Canvas tab.');
      if (p.collapsed) return cue(p.head, 'Expand S · Mosaic Canvas.');
    }
    function selectAction(s, value) {
      const field = action(s);
      if (field.value === value) return;
      const name = field.querySelector('[value="' + value + '"]').textContent;
      return cue(field, 'Set Click action to ' + name + '.');
    }
    function openCue(s, type) {
      const p = panel(s, type), name = titles[type];
      if (!p) {
        if (!panel(s,view)) return boardCue(s);
        const c = assetPropertyCue(s, s.keys.S, 'S', type, name);
        if (c.element === addPanel()) {
          const board = boardCue(s);
          if (board) return board;
          c.text = activate() + ' Add panel to open ' + name + ' of S.';
        }
        return c;
      }
      if (!shown(p.node)) return cue(canvasTab(p.id), 'Select the ' + name + ' tab.');
      if (p.collapsed) return cue(p.head, 'Expand ' + name + '.');
      return boardCue(s);
    }
    function show(s, type) {
      const p = s.api.openPanel(type, s.keys.S, type === view ? 'main' : 'side');
      s.panels = s.api.panels();
      return p;
    }
    // A real click is always handled by the board. The ring marks only one possible next move.
    const edge = (index, dir) => ({ index, dir });
    const delta = [[1,0],[0,1],[-1,0],[0,-1]];
    function project(s, index, dir) {
      const r = canvas(s).getBoundingClientRect(), g = editor(panel(s, view)).objectIO('mosaic-geometry');
      const [x,y] = g.cells[index], [dx,dy] = delta[dir] || [0,0];
      return [r.left + r.width * (x + dx*g.radius), r.top + r.height * (y + dy*g.radius), r.width*g.radius];
    }
    function mark(s, point, text) {
      const board = canvas(s);
      if (!shown(board) || !point) return cue(board, text);
      const ring = pictureRing(board, () => {
        const [x,y,r] = project(s, point.index, point.dir), d = Math.max(8, r*.4);
        return { left: x-d, right: x+d, top: y-d, bottom: y+d };
      });
      return { ...cue(board, text), outline: [ring], areaHint: text };
    }
    const here = () => activate() + ' the side in the dashed circle.';
    const same = (a,b) => a.index === b.index && a.dir === b.dir;
    const ends = p => [p.first, p.second];
    const has = (pairs, e) => pairs.some(p => ends(p).some(x => same(x,e)));
    const outer = (f, e) => [e.index % f.cols === f.cols-1, e.index >= (f.rows-1)*f.cols,
      e.index % f.cols === 0, e.index < f.cols][e.dir];
    const inside = (f, i) => delta.every((_,dir) => !outer(f, edge(i,dir)));
    const hole = f => f.removed.find(i => inside(f,i) && has(f.pairs,edge(i-1,0))) ??
      f.removed.find(i => inside(f,i));
    const torus = f => f.closedSurface && f.genus === 1;
    const genusTwo = f => f.closedSurface && f.genus === 2 && f.eulerCharacteristic === -2 && f.cusps === 1;
    const reversed = f => f.pairs.find(p => p.reversed);
    const turn = (s, point, text) => selectAction(s, 'reverse-glue') || mark(s, point, text);
    function reverseAgain(s) {
      const pair = reversed(s.surface);
      return turn(s, pair.firstArrowReversed ? pair.first : pair.second, activate() + ' the same side again.');
    }

    // Order each edge of the square as the native boundary walk does. Its partner
    // starts at the other end, since Finish pairs the chains in opposite order.
    function seams({ rows, cols }, h) {
      const line = (n, start, step, dir) => Array.from({length:n}, (_,i) => edge(start+i*step, dir));
      const last = rows*cols-1;
      const list = [[line(rows,last-cols+1,-cols,2), line(rows,cols-1,cols,0)],
        [line(cols,0,1,3), line(cols,last,-1,1)]];
      if (h != null) list.push([[edge(h-cols,1)], [edge(h+cols,3)]], [[edge(h-1,0)], [edge(h+1,2)]]);
      return list;
    }
    function example(count = 4, h = 12, flip = false) {
      const grid = { rows: 5, cols: 5, lattice: 'square', boundary: 'glued' };
      const gluedEdges = seams(grid,h).slice(0,count).flatMap(([a,b],group) =>
        a.map((first,i) => ({ first, second: flip && !group ? b[i] : b.at(-1-i), group, reversed: flip && !group })));
      return { ...grid, gluedEdges, removedTiles: h == null ? [] : [h] };
    }
    const replace = (s, ...args) => s.api.update(data(s), { data: example(...args) });
    function recoverTile(s, i) {
      return selectAction(s, 'tile') || mark(s, edge(i), activate() + ' the missing tile to recover it.');
    }
    function undoPair(s, pair) {
      return selectAction(s, 'glue-boundary') || mark(s, pair.first, activate() + ' the marked side to unglue it.');
    }
    function glue(s, goal) {
      const f = s.surface, { pairs, chains } = f;
      const h = goal === 'hole' ? hole(f) : undefined;
      const extra = f.removed.find(i => i !== h);
      if (extra != null) return recoverTile(s, extra);
      if (f.cuts.length) {
        const {left,right} = f.cuts[0];
        return selectAction(s, 'boundary') || mark(s, edge(left.index,right.index-left.index === 1 ? 0 : 1),
          activate() + ' the cut to join the tiles again.');
      }
      if (reversed(f)) return reverseAgain(s);
      const needed = selectAction(s, 'glue-boundary');
      if (needed) return needed;
      const multi = input(s,'background-multi-edges');
      const lines = seams(f,h), first = chains?.first || [], second = chains?.second || [];
      const match = (p, [a,b]) => ends(p).some((e,i) => a.some((x,j) => same(e,x) && same(ends(p)[1-i],b.at(-1-j))));
      const wrong = pairs.find(p => !lines.some(line => match(p,line)));
      const cancel = () => cue(multi, 'Turn off Multi-edges to cancel this chain.');
      if (wrong) return first.length ? cancel() : undoPair(s,wrong);
      const active = first[0] || f.pending;
      let line = lines.find(set => active && set.flat().some(e => same(active,e))) ||
        lines.find(([a]) => a.some(e => !has(pairs,e)));
      if (!line) return pairs.length ? undoPair(s,pairs.at(-1)) : cue(canvas(s),here());
      if (active && line[1].some(e => same(e,active))) line = [line[1],line[0]];
      const [a,b] = line.map(path => path.filter(e => !has(pairs,e)));
      const inner = h != null && a.length === 1 && !outer(f,a[0]);
      if (inner && !first.length) {
        if (multi.checked) return cue(multi,'Turn off Multi-edges: then two clicks glue a pair.');
        return f.pending ? mark(s,b[0],activate() + ' the opposite side.')
          : mark(s,a[0],activate() + ' a side of the hole.');
      }
      if (!multi.checked) return cue(multi,'Turn on Multi-edges.');
      const names = ['right','bottom','left','top'], from = names[a[0]?.dir], to = names[b[0]?.dir];
      const button = chain(s);
      const path = (chains?.firstReversed ?? f.backgroundChainReversed) ? a.slice().reverse() : a;
      if (first.length && !first.every(e => a.some(x => same(x,e)))) {
        if (chains.phase === 'second') return cancel();
        // A click beside the start flips direction, and a click on the tail shortens
        // the chain. Start on the opposite edge instead to avoid both gestures.
        if (a.length === 5 && first.length === 5)
          return mark(s,chains.firstReversed ? b.at(-1) : b[0],activate() + ' the circled side to start a straight chain.');
        return mark(s,first.at(-1),activate() + ' the last side to shorten the chain.');
      }
      if (chains?.phase === 'second') {
        const partner = b[a.length-1-a.findIndex(e => same(e,first.at(-1)))];
        if (!partner) return cancel();
        if (first.length > 1 && chains.secondReversed !== chains.firstReversed)
          return cue(input(s,'background-chain-reversed'),'Toggle reversed to match the first chain.');
        if (second.length && !same(second[0],partner)) return cancel();
        if (second.length && !button.disabled) return cue(button, 'Press Finish.');
        return mark(s, partner, inner ? activate() + ' the opposite side.' : activate() + ' the circled side on the ' + to + '.');
      }
      const tail = first.at(-1), next = tail ? path[path.findIndex(e => same(e,tail))+1] : path[0];
      if (tail && (!next || first.length === a.length) && !button.disabled)
        return cue(button, 'Press Begin second.');
      return mark(s, next, first.length ? here() : goal === 'annulus' && a.length === 5
        ? activate() + ' the five sides on the ' + from + ', or set length to 5 and ' + activate().toLowerCase() + ' the circled side.'
        : 'Glue the ' + from + ' to the ' + to + '.');
    }

    const readStats = s => control(s,stats,'out-genus')?.closest('.card-body');
    const boardArea = s => canvas(s)?.closest('.workspace-native-surface') || canvas(s);
    const work = s => [boardArea(s)];
    const space = s => [boardArea(s),readStats(s)];
    const onSpace = { clearOnPhone:true, keepFocus:true, workArea:work, unmasked:space, protect:space,
      placementAnchor:canvas, doneSpotlight:canvas, showDoneOffscreen:true };
    const create = {
      done:s => !!data(s) && shown(canvas(s)), detour:createDetour, avoid:() => [assetsView()],
      target:s => data(s) ? boardCue(s) || cue(canvas(s),'',undefined,[]) : createObjectCue(kind,'Mosaic Space','Mosaic Space','S',true,false),
      doneSpotlight:canvas, clearOnPhone:true, unmasked:work, protect:work,
      doneText:'S is a new Mosaic Space. Press Next.', waitingHint:'Choose Mosaic Space.',
      perform(s) {
        $('#workspace-create-dialog[open]')?.close();
        s.keys.S = s.api.assetKey(s.api.create(kind));
        show(s,modify);
        show(s,view);
      }
    };
    const form = s => [boardArea(s),panel(s,modify)?.controls];
    const square = {
      clearOnPhone:true, done:s => shown(canvas(s)) && s.surface?.lattice === 'square',
      workArea:s => [lattice(s)], unmasked:form, protect:form,
      target:s => boardCue(s) || editorCue(s,s.keys.S,'S',panel(s,modify),lattice(s),'Set Lattice to Square.'),
      doneText:'S is a square board.', waitingHint:'Choose Square.', perform:s => choose(lattice(s),'square')
    };
    const statistics = {
      ...onSpace, workArea:() => [], unmasked:s => [...space(s), assetTile(s.keys.S)], doneSpotlight:readStats,
      done:s => !openCue(s,stats) && s.surface.genus === 0 && s.surface.boundaryComponents === 1,
      target:s => openCue(s,stats) || cue(readStats(s),'Open Background Statistics of S.',undefined,[]),
      doneText:'S is a disc: genus 0, one boundary component.', waitingHint:'Open Background Statistics of S.',
      perform:s => show(s,stats)
    };
    function change(test, instruction, doneText, perform, type = stats) {
      const step = {
        ...onSpace, done:s => !openCue(s,type) && test(s.surface,s), doneText, perform,
        target:s => openCue(s,type) || (test(s.surface,s) ? { ...cue(canvas(s),'',undefined,[]), outline:[] } : instruction(s)),
        waitingHint:s => step.target(s).text
      };
      if (type !== stats) step.unmasked = step.protect = s => [boardArea(s),card(s,type)];
      return step;
    }
    const annulus = change(f => f.genus === 0 && f.boundaryComponents === 2, s => glue(s,'annulus'),
      'S is an annulus: two boundary components.', s => replace(s,1,null));
    const close = change(torus,s => glue(s,'torus'),'S is a torus: genus 1, χ = 0, no boundary.',s => replace(s,2,null));
    const flip = change(f => f.closedSurface && !f.orientable,
      s => torus(s.surface) ? turn(s,s.surface.pairs[0].first,activate() + ' a side to reverse its arrows.') : glue(s,'torus'),
      s => s.surface?.eulerCharacteristic === 0 ? 'S is a Klein bottle: χ = 0, not orientable.'
        : s.surface?.eulerCharacteristic === 1 ? 'S is a projective plane: χ = 1, not orientable.'
        : 'S is ' + s.surface?.surfaceType + '.', s => replace(s,2,null,true));
    const backToTorus = change(torus, s => reversed(s.surface)
      ? reverseAgain(s) : glue(s,'torus'),
      'S is a torus again.', s => replace(s,2,null));
    function remove(s) {
      const f = s.surface;
      if (f.removed.length) return recoverTile(s,f.removed.find(i => i !== hole(f)) ?? hole(f));
      if (!torus(f)) return glue(s,'torus');
      return selectAction(s,'tile') || mark(s,edge(Math.floor(f.rows/2)*f.cols+Math.floor(f.cols/2)),
        activate() + ' a tile that touches no side of the board.');
    }
    const puncture = change(f => f.removed.length === 1 && hole(f) != null && f.genus === 1 && f.boundaryComponents === 1,
      remove,'S is a torus with one boundary component.',s => replace(s,2,12));
    const finish = change(genusTwo,s => s.surface.removed.length ? glue(s,'hole') : remove(s),
      'S has genus 2: χ = −2, and one cusp of angle 6π.',s => replace(s,4, hole(s.surface) ?? 12));
    function resultPanels(s,type) {
      // Move from parking so the normal Open placement leaves Assets on the left.
      const board = s.api.openPanel(view,s.keys.S,'hidden');
      s.api.moveToMain(board);
      const side = show(s,type);
      s.api.focusPanels([board,side]);
      s.api.promoteSidePanel(side);
      return editor(side);
    }
    const main = {
      ...common, id, title:'Closed surfaces', blurb:'Glue the sides of a square board and read off which surface you get.',
      steps:[create,square,statistics,annulus,close,flip,backToTorus,puncture,finish],
      finishedTitle:'Now you can glue a surface. ✨', resultTitle:'A torus.',
      resultInstruction:'Set Click action to Reverse arrows, then click a side.',
      result(s) { s.keys.S = s.api.assetKey(s.api.create(kind,'',example(2,null))); },
      showResult(s) { resultPanels(s,stats); },
      readResult:s => ({output:canvas(s),above:true}),
      prepareWalkthrough(s) {
        common.refresh(s);
        if (!data(s)) return 'Reset to bring back the example.';
      },
      walkthroughSteps:[flip,backToTorus]
    };

    function post(suffix, title, blurb, steps, type, resultTitle, walkthroughSteps) {
      return {
        ...common, parent:id, example:main, id:id+'-'+suffix, title, blurb, steps, finishedTitle:title,
        resultTitle, resultInstruction:type === homology ? 'Drag a loop.' : 'Press Play.', walkthroughSteps,
        result(s) { s.keys.S = s.api.assetKey(s.api.create(kind,'',example())); },
        showResult(s) {
          const side = resultPanels(s,type);
          if (type !== homology) return side.objectIO('mosaic-example-ball',suffix === 'cover' ? 'cover' : 'board');
          common.refresh(s);
          exampleLoop(s,true);
          relaxButton(s).click();
          computeH(s).click();
        },
        prepareWalkthrough(s) {
          common.refresh(s);
          if (!s.surface?.closedSurface || !panel(s,type) ||
              (type === homology && (!s.loops?.drawn || s.loops.drawing || s.loops.vanished)))
            return 'This lesson needs the original example.';
        },
        prepare(s) {
          common.refresh(s);
          if (!data(s)) {
            s.keys.S = s.api.assetKey(s.api.create(kind,'',example()));
            show(s,view);
          } else {
            // A closed canvas still owns its last projection. Keep the learner's
            // surface, including a reversed seam, when it has a hole and a cusp.
            const board = editor(panel(s,view) || s.panels.find(p => p.definition.id === view && p.computation.refs.asset === s.keys.S));
            const f = s.surface || board?.objectIO('mosaic-surface');
            if (f?.lattice !== 'square' || hole(f) == null || !f.cusps ||
                type === homology && (!f.closedSurface || board.objectIO('mosaic-small-cusp'))) replace(s);
          }
        },
        readResult:main.readResult
      };
    }
    const inset = s => control(s,homology,'homology-disc');
    const disk = s => control(s,cover,'cover-canvas');
    const play = s => control(s,cover,'cover-play');
    const restart = s => control(s,cover,'cover-restart');
    const motion = s => control(s,cover,'cover-motion');
    const draw = s => control(s,homology,'draw-homology-loop');
    const relaxButton = s => control(s,homology,'relax-homology-cords');
    const picture = s => control(s,cover,'cover-picture');
    // On a narrow panel the card scrolls below the picture even when the
    // whole panel fits on the page. Point out that inner scroll separately.
    function inPanel(s, type, c) {
      const el = c.element, p = panel(s,type);
      if (!p || c.menu || c.scrollArea || !el?.getRootNode?.().host) return c;
      const r = el.getBoundingClientRect();
      for (const box of [el.getRootNode().host,p.body]) {
        if (box.scrollHeight <= box.clientHeight || getComputedStyle(box).overflowY !== 'auto') continue;
        const bounds = box.getBoundingClientRect();
        const seen = Math.min(r.bottom,bounds.bottom) - Math.max(r.top,bounds.top);
        if (seen >= Math.min(bounds.height,r.height)/2) continue;
        const up = r.top < bounds.top;
        const verb = coarse() ? (up ? 'Swipe down' : 'Swipe up') : (up ? 'Scroll up' : 'Scroll down');
        return { ...cue(box,verb + ' inside ' + titles[type] + '.',undefined,[el]), scrollArea:box };
      }
      return c;
    }
    const card = (s,type) => (type === homology ? control(s,type,'homology-group') : disk(s))?.closest('.card-body');
    function task(type, areas, done, target, doneText, perform) {
      const area = s => [
        action(s)?.value === (type === homology ? 'loops' : 'billiard') && canvas(s), ...areas(s)
      ].filter(Boolean);
      const bright = s => [boardArea(s), card(s,type), !panel(s,type) && assetTile(s.keys.S)].filter(Boolean);
      const next = s => openCue(s,type) || inPanel(s,type,target(s));
      return { clearOnPhone:true, keepFocus:true, showDoneOffscreen:true, workArea:area, unmasked:bright,
        protect:bright, priority:area, done:s => !openCue(s,type) && done(s), doneText, perform, target:next,
        doneSpotlight:s => next(s).element, waitingHint:s => next(s).text };
    }
    const computeH = s => control(s,homology,'compute-homology');
    const computeStep = task(homology, s => [computeH(s)], s => !!s.loops.group && !!s.loops.classText,
      s => s.loops.group ? cue(control(s,homology,'homology-group'),'')
        : computeH(s).disabled ? cue(canvas(s),'Wait for H₁.') : cue(computeH(s),'Press Compute H₁.'),
      s => s.loops?.group && s.loops.classText
        ? s.loops.group.replace('H₁','H₁(S)') + ', and your loop has the class ' + s.loops.classText + '.' : '',
      s => computeH(s).click());
    const showCusps = s => input(s,'show-cusps');
    const dragText = 'Drag a loop past the centre of the small picture, then let go.';
    const tooShort = 'Not across yet. Drag past the centre.';
    function dragAcross(s, board = false) {
      const ring = board ? canvas(s) : inset(s), view = editor(panel(s,homology));
      s.crossing = null;
      s.shortDrag = 0;
      let grab;
      function down(e) {
        const {held,lengths} = view.objectIO('mosaic-loops',{measure:true});
        s.shortDrag = 0;
        if (held < 0) return;
        const r = ring.getBoundingClientRect();
        const x = r.left+r.width/2, y = r.top+r.height/2;
        grab = { pointer:e.pointerId, held, before:lengths[held], x, y, u:e.clientX-x, v:e.clientY-y };
      }
      function move(e) {
        if (e.pointerId !== grab?.pointer) return;
        const x = e.clientX-grab.x, y = e.clientY-grab.y;
        grab.passed = board ? Math.hypot(x-grab.u,y-grab.v)>2 : x*grab.u+y*grab.v<0;
        // The guide freezes layout during pointer capture. Change only its live line.
        const line = !board && $('#workspace-tutorial-guide [aria-live]');
        const text = grab.passed ? 'Now let go.' : dragText;
        if (line && line.textContent !== text) line.textContent = text;
      }
      function up(e) {
        if (e.pointerId !== grab?.pointer) return;
        move(e);
        if (grab.passed) s.crossing = grab;
        else if (!board) s.shortDrag = performance.now()+2000;
        grab = null;
      }
      const events = { pointerdown:down, pointermove:move, pointerup:up, pointercancel:() => { grab = null; } };
      for (const [type,fn] of Object.entries(events)) ring.addEventListener(type,fn);
      return () => { for (const [type,fn] of Object.entries(events)) ring.removeEventListener(type,fn); };
    }
    function cuspCue(s) {
      if (!showCusps(s).checked) return cue(showCusps(s),'Tick Show cusps.');
      if (!s.loops.cusp) {
        const board = canvas(s), text = activate() + ' the cusp.';
        const ring = pictureRing(board, () => {
          const [u,v] = editor(panel(s,view)).objectIO('mosaic-cusp');
          const r = board.getBoundingClientRect(), x = r.left+u*r.width, y = r.top+v*r.height;
          return {left:x-13,right:x+13,top:y-13,bottom:y+13};
        });
        return { ...cue(board,text), outline:[ring], areaHint:text,
          clickHint:(_,path) => path.includes(board) && !shown(inset(s)) && activate() + ' a corner of the hole.' };
      }
      const text = s.crossing ? 'Let the loop settle.' : s.shortDrag > performance.now() ? tooShort : dragText;
      return { ...cue(inset(s),text), clickHint:(_,path) => !s.crossing && path.includes(inset(s)) &&
        (s.shortDrag ? tooShort : 'Start on a curve and drag past the centre.') };
    }
    const settledDrag = s => !!s.crossing && s.loops.settled;
    const dragCusp = task(homology,s => [showCusps(s),inset(s)],s => s.loops.cusp && settledDrag(s),
      cuspCue, s => {
        if (!settledDrag(s)) return 'It shrinks back. Its class is the same.';
        const {held,before} = s.crossing;
        const now = editor(panel(s,homology)).objectIO('mosaic-loops',{measure:true}).lengths[held];
        return Math.abs(now-before) < .001 ? 'It shrinks back. Its class is the same.'
          : 'It settles on another geodesic of the same class.';
      },
      s => {
        if (!showCusps(s).checked) showCusps(s).click();
        const board = editor(panel(s,view));
        board.objectIO('mosaic-cusp',true);
        s.crossing = board.objectIO('mosaic-example-drag',true);
      });
    dragCusp.enter = s => dragAcross(s);
    const dragBoard = task(homology,() => [],settledDrag,
      s => cue(canvas(s),s.crossing ? 'Let the loop settle.' : 'Drag a loop on the board.'),
      'The loop settles in the same class.',
      s => { s.crossing = editor(panel(s,view)).objectIO('mosaic-example-drag'); });
    dragBoard.enter = s => dragAcross(s,true);

    // On a reversed left/right seam the top row returns
    // to the bottom row. Use the other pair of sides to close the stroke.
    const vertical = f => f.pairs.some(p => p.reversed && outer(f,p.first) && p.first.dir % 2 === 0);
    function pathBand(s, around) {
      const board = canvas(s);
      const points = () => {
        const h = hole(s.surface), [x,y,r] = project(s,around ? h : 0);
        if (!around) return vertical(s.surface)
          ? [[[x,y-r],[x,y+(2*s.surface.rows-1)*r]]] : [[[x-r,y],[x+(2*s.surface.cols-1)*r,y]]];
        return [Array.from({length:65},(_,i) => [x+2*r*Math.cos(i*Math.PI/32),y+2*r*Math.sin(i*Math.PI/32)])];
      };
      const band = () => project(s,0)[2]*.42;
      return {points,band,...pictureRing(board,() => {
        const path = points()[0], xs = path.map(p => p[0]), ys = path.map(p => p[1]), pad = band()/2;
        return {left:Math.min(...xs)-pad, right:Math.max(...xs)+pad, top:Math.min(...ys)-pad, bottom:Math.max(...ys)+pad};
      })};
    }
    function penCue(s,around,hint) {
      const instruction = around ? 'around the hole.' : 'a closed curve across the board.';
      const band = pathBand(s,around), button = draw(s);
      return s.loops.drawing
        ? { ...cue(canvas(s),s.loops.resume ? 'Go on from the white dot.' : 'Draw ' + instruction), outline:[band] }
        : { ...cue(button,hint || 'Press Draw a loop, then draw ' + instruction), outline:[button,band] };
    }
    const exampleLoop = (s,around) => editor(panel(s,homology)).objectIO('mosaic-example-loop',
      {around,hole:hole(s.surface),vertical:vertical(s.surface)});
    const closedLoop = s => !!s.loops.drawn && !s.loops.drawing;
    const settledLoop = s => closedLoop(s) && s.loops.relaxed && s.loops.still && !s.loops.vanished;
    const firstLoop = task(homology,s => [draw(s),s.loops?.relaxed && relaxButton(s)],
      s => closedLoop(s) && !s.loops.relaxed,
      s => s.loops.relaxed ? cue(relaxButton(s),'Press Reset to restore your drawing.')
        : closedLoop(s) ? { ...cue(canvas(s),''), outline:[] } : penCue(s,false),
      'Your loop stays as you drew it.',s => {
        if (!panel(s,homology) || !s.surface) {
          show(s,homology);
          common.refresh(s);
        }
        if (s.loops?.relaxed) relaxButton(s).click();
        exampleLoop(s,false);
      });
    firstLoop.backTo = 'done';
    const relax = task(homology,s => [relaxButton(s),draw(s),inset(s)],s => {
      // Skip can start before we know whether the learner's stroke survives.
      if (s.skippingRelax && s.loops.vanished) {
        s.skippingRelax = false;
        exampleLoop(s,false);
      }
      return settledLoop(s);
    },
      s => s.loops.drawing || s.loops.vanished
        ? penCue(s,false,'It shrinks to a point. Draw one that leaves the board through a side.')
        : cue(relaxButton(s),s.loops.relaxed ? 'Let the loop settle.' : 'Press Relax.'),
      'It stops at a geodesic, so it is not trivial in π₁(S).',s => {
        if (!s.loops.relaxed) relaxButton(s).click();
        if (!closedLoop(s) || s.loops.vanished) exampleLoop(s,false);
        else s.skippingRelax = true;
      });
    relax.enter = s => { s.skippingRelax = false; };
    const aroundHole = task(homology,s => [draw(s),inset(s)],
      s => s.loops.strokes !== s.previousStrokes && settledLoop(s) && s.loops.classText === '0',
      s => {
        const l = s.loops;
        if (l.drawing || l.strokes === s.previousStrokes) return penCue(s,true);
        if (l.vanished) return penCue(s,true,'That loop shrank to a point. Draw around the hole.');
        if (l.classText !== '0') return penCue(s,true,'Try again around the hole.');
        return { ...cue(canvas(s),'Let the loop settle.'), outline:[] };
      },'It is not trivial in π₁(S), but its class is 0.',s => exampleLoop(s,true));
    // Strokes count edits in this session. Back restores the finished curve itself.
    aroundHole.enter = (s,restored) => { s.previousStrokes = restored ? -1 : s.loops.strokes; };
    aroundHole.backTo = 'done';
    const geodesics = post('geodesics','Geodesics','Draw a loop, shorten it and find its homology class.',
      [firstLoop,relax,computeStep,aroundHole,dragCusp],homology,'A nontrivial geodesic of class 0.',[dragBoard]);

    const wall = f => f.pairs.find(p => p.reversed && outer(f,p.first));
    const aim = s => selectAction(s,'billiard') || cue(canvas(s), s.ball.hitCusp ? 'The ball hit a cusp. Choose another direction.'
      : !s.ball.placed || s.ball.playing ? activate() + ' a tile to place the ball.'
      : activate() + ' another point to choose the direction, then press Play.');
    const launch = (s,aimed) => editor(panel(s,cover)).objectIO('mosaic-example-ball',aimed);
    const place = task(cover,() => [],s => s.ball.placed && !s.ball.playing,
      aim,
      s => s.ball?.aimed ? 'The ball has a direction.' : 'The ball waits for a direction.',
      s => { show(s,cover); launch(s,false); });
    const run = task(cover,s => [play(s)],s => s.ball.playing,
      s => s.ball.aimed && !s.ball.hitCusp ? cue(play(s),'Press Play.') : aim(s),
      'The ball never bounces: S has no boundary.', s => launch(s,true));
    const reverse = change(f => f.closedSurface && !f.orientable && !!wall(f),s => {
      const f = s.surface;
      if (!f.closedSurface) return glue(s,'hole');
      if (reversed(f)) return reverseAgain(s);
      return turn(s,f.pairs.find(p => outer(f,p.first))?.first,activate() + ' an outer side to reverse its arrows.');
    },'S is not orientable now.',s => replace(s,4,hole(s.surface),true),cover);
    const cross = task(cover,s => [play(s),restart(s)],
      s => s.crossed ||= s.ball.lastReversedGroup != null && s.surface.pairs.some(p => p.reversed &&
        outer(s.surface,p.first) && p.group === s.ball.lastReversedGroup),
      s => {
        if (action(s).value !== 'billiard') return selectAction(s,'billiard');
        if (!s.ball.playing) s.started = null;
        if (!s.ball.aimed || s.ball.hitCusp) return aim(s);
        if (!s.ball.playing) return s.retryAim ? aim(s) : cue(play(s),'Press Play.');
        s.started ??= performance.now();
        return performance.now()-s.started >= 10000
          ? cue(restart(s),'Press Restart, then choose another direction.')
          : cue(canvas(s),'Watch the ball cross the reversed side.');
      },'The trail changes colour where the ball crosses the reversed side.',
      s => { choose(action(s),'billiard'); launch(s,true); s.crossed = true; });
    cross.enter = s => {
      s.started = null;
      s.crossed = s.retryAim = false;
      const button = restart(s), board = canvas(s);
      const retry = () => { s.retryAim = true; }, aim = () => { s.retryAim = false; };
      button.addEventListener('click',retry);
      board.addEventListener('pointerup',aim);
      return () => { button.removeEventListener('click',retry); board.removeEventListener('pointerup',aim); };
    };
    const game = post('billiards','Billiards on a closed surface','Let a ball run on a surface without boundary.',
      [place,run,reverse,cross],cover,'A straight path on the board and its lift.',[run,reverse,cross]);

    const waiting = s => cue(disk(s),'Wait for the cover.');
    const openDisk = task(cover,() => [],s => s.ball.ready,waiting,
      'The disc 𝔻 covers S. Each tile has infinitely many copies.', s => show(s,cover));
    const placeLift = task(cover, s => [control(s,cover,'cover-place')],s => s.ball.placed && !s.ball.playing,
      s => selectAction(s,'billiard') || cue(canvas(s),activate() + ' a tile to place the ball.'),
      'The board shows the ball. The cover shows its lift.',
      s => launch(s,false));
    const lift = task(cover,s => [play(s)],s => s.ball.playing,
      s => s.ball.ready ? cue(play(s),'Press Play.') : waiting(s),
      'The lift runs too: one path, two pictures.',s => play(s).click());
    const inCover = s => s.ball.ready && s.ball.motion === 'cover';
    const setMotion = s => s.ball.ready ? cue(motion(s),'Set Motion to Straight in the cover.') : waiting(s);
    const straighten = task(cover,s => [motion(s)],inCover,setMotion,
      'Now the lift is a geodesic of 𝔻, and the path on the board bends.',s => choose(motion(s),'cover'));
    const pan = task(cover,s => [disk(s)],s => s.panned,
      s => s.ball.ready ? cue(disk(s),'Drag the disc.') : waiting(s),
      'Dragging turns off Follow ball in Display options.',s => {
        if (s.ball.follow) control(s,cover,'cover-follow').click();
        s.panned = true;
      });
    pan.enter = s => {
      s.panned = false;
      const el = disk(s), view = editor(panel(s,cover));
      const position = () => view.objectIO('mosaic-ball').pan;
      let start;
      const down = () => { start = position(); };
      const move = () => {
        const p = position();
        if (p && start && (p.x !== start.x || p.y !== start.y)) s.panned = true;
      };
      el.addEventListener('pointerdown',down);
      el.addEventListener('pointermove',move);
      return () => { el.removeEventListener('pointerdown',down); el.removeEventListener('pointermove',move); };
    };
    const spareTile = f => Array.from({length:f.rows*f.cols},(_,i) => i)
      .find(i => inside(f,i) && !f.removed.includes(i)) ?? 0;
    const removeTile = change((f,s) => f.boundaryComponents > 0 && s.ball.ready,s =>
      s.surface.boundaryComponents ? waiting(s) :
      selectAction(s,'tile') || mark(s,edge(spareTile(s.surface)),activate() + ' a tile to remove it.'),
      'S has a boundary now. Picture shows the metric in which it is a geodesic.',s => {
        if (s.surface.boundaryComponents) return;
        const a = data(s), i = spareTile(s.surface);
        s.api.update(a,{data:{...a.data,removedTiles:[...a.data.removedTiles,i]}});
      },cover);
    removeTile.workArea = s => [action(s),action(s)?.value === 'tile' && canvas(s),picture(s)];
    const controls = s => [motion(s),picture(s),play(s)];
    const placeBall = s => control(s,cover,'cover-place');
    const bounce = task(cover,s => [...controls(s),placeBall(s)],
      s => inCover(s) && s.ball.picture === 'geodesic' && (s.ball.reflected || s.skippedBounce),
      s => {
        const b = s.ball;
        if (!inCover(s)) return setMotion(s);
        if (b.picture !== 'geodesic') return cue(picture(s),'Set Picture to Geodesic boundary.');
        if (b.placing) return cue(canvas(s),activate() + ' a tile next to the hole.');
        if (b.placed && !b.aimed) return cue(canvas(s),activate() + ' towards the hole to aim.');
        if (!b.playing) return cue(play(s),'Press Play.');
        if (b.waitSeconds >= 8) return cue(placeBall(s),'Try Place ball near the hole and aim towards it.');
        return cue(canvas(s),'Wait until the ball reaches the boundary.',undefined,[]);
      },'The boundary is at finite distance, so the ball bounces.',s => {
        if (!inCover(s)) choose(motion(s),'cover');
        if (s.ball.picture !== 'geodesic') choose(picture(s),'geodesic');
        if (!s.ball.playing) play(s).click();
        s.skippedBounce = true;
      });
    bounce.enter = s => { s.skippedBounce = false; };
    const conformal = task(cover,controls,s => inCover(s) && s.ball.picture === 'conformal',
      s => inCover(s) ? cue(picture(s),'Set Picture to Conformal.') : setMotion(s),
      'Both metrics have curvature −1 and the same angles. Here the boundary is infinitely far away, so the ball never reaches it.',
      s => { if (!inCover(s)) choose(motion(s),'cover'); choose(picture(s),'conformal'); });
    const universal = post('cover','The universal cover','Lift a ball’s path from S to its universal cover.',
      [openDisk,placeLift,lift,straighten,pan,removeTile,bounce,conformal],cover,
      'A geodesic and its lift to the disc 𝔻.',[lift,pan,removeTile,bounce,conformal]);
    return [main,geodesics,game,universal];
  }

  function knotLessons() {
    const mosaicKind = 'mosaic-diagram', infoLabel = 'Knot / Link Information';
    const pdCode = 'PD[X[1,5,2,4], X[3,1,4,6], X[5,3,6,2]]';
    const knotPanel = (s, type, key = type.startsWith('knot') ? s.keys.K : s.keys.M) => s.panels.find(p => !p.closed && p.definition.id === type
      && (p.definition.input ? p.assetKey : p.computation.refs.asset) === key);
    const knot = s => s.assets.get(s.keys.K), board = s => s.assets.get(s.keys.M);
    const info = s => knotPanel(s, 'knot-info'), kView = s => knotPanel(s, 'knot-view');
    const picture = s => kView(s)?.renderArea.querySelector('[data-knot-drawing]');
    const kInput = s => knotPanel(s, 'knot-input'), dInput = s => knotPanel(s, 'mosaic-diagram-input');
    const dView = s => knotPanel(s, 'mosaic-view');
    const tools = s => dView(s)?.propertyRenderer?.editor.environment.document;
    const tool = (s, id) => tools(s)?.getElementById(id);
    const canvas = s => tool(s, 'mosaic-canvas'), clear = s => tool(s, 'clear-board');
    const summary = s => tools(s)?.querySelector('.workspace-young-display-options > summary');
    const modeControl = s => tool(s, 'input-mode'), palette = s => tool(s, 'tile-palette');
    const generate = s => tools(s)?.querySelector('[data-mosaic-generate="knot"]');
    const clickAction = s => tool(s, { draw: 'draw-action', tiling: 'edit-mode' }[modeControl(s)?.value]);
    const openEnds = s => tool(s, 'status-line')?.textContent.match(/^[1-9]\d* open ends?/)?.[0];
    const preset = s => $('[data-mosaic-preset]', dInput(s)?.controls);
    const boardArea = s => dView(s)?.renderArea;
    const besideBoard = {
      protect: s => [canvas(s), clear(s), summary(s), modeControl(s), palette(s), preset(s), generate(s), clickAction(s)],
      clearOnPhone: true
    };
    const onBoard = {
      ...besideBoard, workArea: s => [boardArea(s)], unmasked: s => [boardArea(s), info(s)?.renderArea]
    };
    const boardCue = (s, control, text) => panelCue(dView(s), control, text, 'M · Mosaic Canvas');
    function toolCue(s, needed) {
      const mode = modeControl(s), action = clickAction(s);
      if (!shown(mode)) return boardCue(s, summary(s), 'Open Drawing tools.');
      if (needed === 'tiling') return boardCue(s, mode, 'Set Mode to Tiling.');
      if (needed === 'draw' || !action) return boardCue(s, mode, 'Set Mode to Draw.');
      const label = { rotate: 'Rotate tile', reorder: 'Reorder strands', randomize: 'Reconnect strands', vertex: 'Add junctions', edge: 'Draw edge' }[needed];
      return boardCue(s, action, `Set Click action to ${label}.`);
    }
    function undoBoard(s, back) {
      const ends = openEnds(s);
      return { ...cue(back, (ends ? ends + '. ' : '') + 'Press Back to undo.'), retry: true };
    }
    const nowThe = name => (/rings$/.test(name) ? 'Now these are the ' : 'Now it is the ') + name;
    const knotName = s => {
      const name = info(s)?.computation.result?.identification;
      return name && !/^(Not identified|\d+ component link$)/.test(name) ? name.replace(/ \([^()]+\)$/, '') : '';
    };
    const identification = s => info(s)?.renderArea.querySelector('.stat-row:nth-child(3)') || info(s)?.renderArea;
    const knotResult = s => [picture(s), identification(s)];
    const switchText = 'Click a crossing to switch it.', discardText = 'Press Discard to leave this preview.';
    const discard = s => kView(s)?.renderArea.querySelector('[data-knot-discard-preview]');
    const viewCue = (s, target, text) => panelCue(kView(s), target, text, 'K · Knot / Link Diagram');
    // The preview banner moves the picture, so the bar keeps to the whole panel.
    const besideView = { placementAnchor: s => kView(s)?.renderArea, avoid: s => [kView(s)?.renderArea || assetsView()], protect: knotResult, clearOnPhone: true };
    const removable = new WeakMap();
    const previewCount = s => picture(s)?.querySelectorAll('[data-knot-crossing-hit]').length ?? knot(s).data.pd.length;
    const simplifyButton = s => kView(s)?.renderArea.querySelector('[data-knot-simplify]');
    const simplifyTip = {
      ...besideView, tip: true,
      skip(s) {
        // The guide checks the next step every frame. Only simplify a new snapshot once.
        const data = knot(s).data;
        if (!removable.has(data)) removable.set(data, window.MathWorkspaceKnotOperations.simplify(data).removed);
        return !removable.get(data);
      },
      done: s => !!discard(s) && previewCount(s) < knot(s).data.pd.length,
      doneText: s => `${knot(s).data.pd.length} → ${previewCount(s)} crossings, the same knot. ✨`,
      target(s) {
        if (!openK.done(s)) return openK.target(s);
        if (this.done(s)) return cue(picture(s), '', undefined, []);
        return viewCue(s, simplifyButton(s), 'Press Try simplifying to remove crossings.');
      },
      unmasked: knotResult,
      perform(s) {
        if (!openK.done(s)) openK.perform(s);
        simplifyButton(s).click();
      }
    };
    const switchStep = {
      ...besideView,
      enter(s) { s.initialPD = String(knot(s).data.pd); s.initialName = knotName(s); },
      done: s => String(knot(s).data.pd) !== s.initialPD,
      doneText(s) {
        const name = knotName(s);
        return !name ? 'Switched. This one is not in the table. ✨' : name === s.initialName
          ? `Still the ${name}. Try another crossing. ✨` : `${nowThe(name)}.${simplifyTip.skip(s) ? ' ✨' : ' Press Next.'}`;
      },
      // Clicks in an unsaved preview do not change K.
      target: s => discard(s) ? viewCue(s, discard(s), discardText) : viewCue(s, picture(s), switchText),
      waitingHint: s => discard(s) ? discardText : switchText,
      workArea: s => [discard(s) || picture(s)], unmasked: s => [discard(s) ? picture(s) : info(s)?.renderArea],
      perform(s) { discard(s)?.click(); $('[data-knot-crossing-hit]', picture(s)).dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    };
    const nameStep = {
      done: s => shown(info(s)?.renderArea) && info(s).computation.status === 'current',
      doneText: s => knotName(s) ? `This is the ${knotName(s)}. Press Next.` : 'This one is not in the table. Press Next.',
      target: s => info(s) ? panelCue(info(s), info(s).renderArea, '', infoLabel)
        : addPropertyCue('knot-info', infoLabel, infoLabel, 'Click Add panel to see its name.'),
      doneSpotlight: identification, waitingHint: 'Tick Knot / Link Information.',
      unmasked: s => [picture(s), info(s)?.renderArea], protect: knotResult, clearOnPhone: true,
      perform(s) { s.api.openPanel('knot-info', s.keys.K, 'side'); }
    };
    const generated = s => !!knot(s) && knot(s).data.source === s.keys.M && nameStep.done(s);
    const canGenerate = s => !!s.crossings && !openEnds(s);
    const generateStep = {
      ...onBoard, done: s => canGenerate(s) && generated(s),
      doneText: nameStep.doneText, waitingHint: s => generateStep.target(s).text,
      target: (s, back) => canGenerate(s) ? boardCue(s, generate(s), 'Click Generate Knot / Link.') : undoBoard(s, back),
      doneSpotlight: identification,
      protect: s => [canvas(s), generate(s), identification(s)],
      perform(s) { generate(s).click(); }
    };
    function knotStart(mosaic, follow) {
      const kind = mosaic ? mosaicKind : 'knot', label = mosaic ? 'Mosaic Diagram' : 'Knot / Link', name = mosaic ? 'M' : 'K';
      const created = s => !!s.keys[name];
      return {
        done: s => created(s) && (!follow || follow.done(s)), detour: createDetour, avoid: () => [assetsView()],
        ...(mosaic && { ...besideBoard, workArea: onBoard.workArea, doneSpotlight: boardArea }),
        target: s => mosaic && created(s) ? follow?.target(s) || cue(boardArea(s), '', undefined, []) : createObjectCue(kind, label, label, name, true, created(s)),
        waitingHint: s => follow && created(s) ? follow.target(s).text : 'Choose ' + label + '.',
        doneText: mosaic ? 'M is an empty board. Press Next.' : 'K is a plain circle. Press Next.',
        perform(s) {
          const key = s.keys[name] || s.api.assetKey(s.api.create(kind));
          const input = s.api.openPanel(kind + '-input', key, 'side');
          if (mosaic) s.api.openPanel('mosaic-view', key, 'main');
          follow?.perform(input);
          $('#workspace-create-dialog[open]')?.close();
        }
      };
    }
    const openK = {
      done: s => shown(picture(s)), waitingHint: 'Open K first.',
      target: s => shown(picture(s)) ? cue(picture(s), '', undefined, []) : openDiagramCue(s, s.keys.K, 'K'),
      avoid: () => [assetsView()], protect: knotResult, clearOnPhone: true, doneSpotlight: picture,
      perform(s) { s.api.openPanel('knot-view', s.keys.K, 'main'); }
    };
    const definition = s => $('[data-topology-definition]', kInput(s)?.controls);
    const applyPD = s => $('[data-topology-apply]', kInput(s)?.controls);
    function chooseValue(select, value) {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const presetStep = {
      ...onBoard, backTo: 'done',
      done: s => !!s.crossings, doneText: 'The board shows it. Press Next.', waitingHint: 'Choose a knot in Preset.',
      target: s => panelCue(dInput(s), preset(s), 'Choose a knot in Preset.', 'M · Modify'),
      workArea: s => [preset(s), boardArea(s)], perform(s) { chooseValue(preset(s), 'trefoil'); }
    };
    const pdStep = {
      backTo: 'done', clearOnPhone: true, protect: s => [...knotResult(s), definition(s), applyPD(s)],
      unmasked: s => [...knotResult(s), kInput(s)?.body],
      done: s => !kInput(s).topologyInput.edited && !!knot(s).data.pd.length,
      doneText: 'Each X lists the four arcs at one crossing. Press Next.', waitingHint: s => pdStep.target(s).text,
      target(s) {
        const numbers = text => text.replace(/PD|X|\s/g, ''); // KnotInfo writes only the lists.
        return numbers(definition(s).value) === numbers(pdCode) ? panelCue(kInput(s), applyPD(s), 'Press Apply definition.', 'K · Modify')
          : panelCue(kInput(s), definition(s), 'Replace the Definition with this planar diagram (PD) code from KnotInfo: ' + pdCode, 'K · Modify', { code: pdCode });
      },
      workArea: s => [kInput(s)?.body],
      perform(s) { definition(s).value = pdCode; applyPD(s).click(); }
    };

    const cells = entries => entries.map(([row, col, tile]) => ({ row, col, tile }));
    const borromean = cells([[2,3,[[2,4],[1,3]]], [3,3,[[4,0],[3,5]]], [3,2,[[4,0],[5,1]]],
      [2,1,[[5,1]]], [1,2,[[0,2]]], [1,3,[[0,2],[1,3]]], [2,4,[[2,4]]], [3,4,[[2,4],[3,5]]],
      [2,2,[[0,2],[5,1]]], [1,4,[[1,3]]], [4,3,[[3,5]]], [4,2,[[4,0]]]]);
    const trefoilTiles = cells([[2,2,[[0,2],[1,3]]], [3,3,[[2,4],[3,5]]], [3,2,[[4,0],[5,1]]],
      [2,1,[[0,1]]], [2,3,[[2,3]]], [4,2,[[4,5]]]]);
    const strokeTiles = trefoilTiles.map((t, i) => i === 0 || i === 2 ? { ...t, tile: [...t.tile].reverse() } : t);
    const strokePath = [3,0,1,5,2,0,4,1,2].map(i => trefoilTiles[i]);
    function boardRing(editor, canvas, hex, trace, closed) {
      const points = () => {
        const r = canvas.getBoundingClientRect(), g = editor.objectIO('mosaic-geometry');
        if (!g) return [];
        const center = ({ row, col }) => {
          const [x,y] = g.cells[(row - 1) * g.cols + col - 1];
          return [r.left + r.width * x, r.top + r.height * y];
        };
        if (trace) {
          const path = trace.map(center), mid = (p,q) => p.map((v,j) => (v + q[j]) / 2);
          const arcs = path.map((c,i) => { // the same circular arcs that the board draws
            if (!closed && !i) return [c, mid(c, path[1])];
            if (!closed && i === path.length-1) return [mid(path[i-1], c), c];
            const a = mid(path.at(i-1), c), b = mid(c, path[(i+1)%path.length]);
            const weight = Math.hypot(a[0]-b[0], a[1]-b[1]) / Math.hypot(a[0]-c[0], a[1]-c[1]);
            return [0,.125,.25,.375,.5,.625,.75,.875,1].map(t => {
              const u = (1-t)**2, v = weight*t*(1-t), w = t*t;
              return a.map((x,j) => (u*x + v*c[j] + w*b[j]) / (u+v+w));
            });
          });
          // A crossing visits the same cell twice. Keep those two arcs separate.
          return hex ? arcs.filter((_,i) => trace[i] === hex) : [arcs.flat()];
        }
        const [x,y] = center(hex), radius = r.width * g.radius;
        return Array.from({ length: 6 }, (_,i) => [x + radius * Math.cos((i+.5)*Math.PI/3), y + radius * Math.sin((i+.5)*Math.PI/3)]);
      };
      const band = trace ? () => .27 * canvas.getBoundingClientRect().width * editor.objectIO('mosaic-geometry').radius : undefined;
      return { points, band, ...pictureRing(canvas, () => {
        const p = trace ? points().flat() : points(), xs = p.map(v => v[0]), ys = p.map(v => v[1]);
        // A straight trace can have zero height or width before its stroke is painted.
        const pad = trace && !closed ? band()/2 : 0;
        return { left: Math.min(...xs)-pad, right: Math.max(...xs)+pad, top: Math.min(...ys)-pad, bottom: Math.max(...ys)+pad };
      }) };
    }
    const tilingStep = {
      ...onBoard, doneSpotlight: modeControl,
      done: s => shown(modeControl(s)) && modeControl(s).value === 'tiling',
      doneText: 'Each tile is a piece of a knot. Press Next.',
      target: s => toolCue(s, 'tiling'),
      waitingHint: s => tilingStep.target(s).text,
      perform(s) {
        if (!shown(modeControl(s))) summary(s).click();
        chooseValue(modeControl(s), 'tiling');
      }
    };
    const dragTile = 'Drag the highlighted tile onto the highlighted hexagon.';
    const repeatTile = 'Click the highlighted hexagon to place the same tile.';
    const drawStroke = 'Follow the line, or draw any closed curve that crosses itself.';
    const tileAt = (tiles, t) => tiles.find(a => a.row === t.row && a.col === t.col)?.tile;
    const matches = (tile, target, turn = 0) => tile?.length === target.length && target.every((pair,i) =>
      pair.every(d => tile[i].includes((d + turn) % 6)));
    // Both steps accept bends placed early and any orientation the user can rotate into place.
    const misplaced = s => board(s).data.tiles.find(t => {
      const target = tileAt(trefoilTiles, t);
      return t.tile.length && (!target || ![0,1,2,3,4,5].some(n => matches(t.tile, target, n)));
    });
    function boardStep(count) {
      const stroke = !count, targets = trefoilTiles.slice(0, count);
      const find = (s, t) => tileAt(board(s).data.tiles, t);
      const nextTile = s => targets.find(t => !matches(find(s,t), t.tile));
      const exact = s => !stroke && !nextTile(s) && (count === 3 ? !s.crossings : board(s).data.tiles.length === 6);
      const step = {
        ...onBoard, backTo: 'done', doneSpotlight: canvas,
        done: s => (stroke || tilingStep.done(s)) && (!!s.crossings || count === 3 && !nextTile(s) && !misplaced(s)),
        doneText: s => exact(s) ? count === 3 ? 'Three crossings. Now they need connections. Press Next.' : 'Six tiles, one closed curve. Press Next.'
          : `Closed, with ${s.crossings} crossing${s.crossings === 1 ? '' : 's'}. Press Next.`,
        waitingHint: s => step.target(s).text,
        target(s) {
          if (stroke && modeControl(s)?.value !== 'draw') return toolCue(s, 'draw');
          if (!stroke && !tilingStep.done(s)) return tilingStep.target(s);
          const remove = !stroke && !s.crossings && misplaced(s);
          const t = remove || !s.crossings && nextTile(s);
          const rotate = t && !remove && find(s,t)?.length;
          let text = '', swatch;
          if (stroke) {
            const ends = openEnds(s);
            text = ends ? ends + '. Connect them, or press Clear.' : board(s).data.tiles.length && !s.crossings
              ? 'This curve never crosses itself. Press Clear.' : drawStroke;
          } else if (remove) {
            text = 'Drag this tile off the board to delete it.';
          } else if (rotate) {
            if (clickAction(s)?.value !== 'rotate') return toolCue(s, 'rotate');
            text = 'Click the tile until it fits the highlighted line.';
          } else if (t) {
            const tile = $(`[title="${t.tile.length === 2 ? 'E-SW / SE-W' : 'E-SE'}"]`, palette(s));
            if (!tile?.classList.contains('active')) swatch = tile;
            text = swatch ? dragTile : repeatTile;
          }
          const active = swatch || canvas(s);
          const target = boardCue(s, active, text);
          if (target.element !== active) return target;
          const outline = swatch ? [swatch] : [], editor = dView(s).propertyRenderer.editor;
          if (t) outline.push(boardRing(editor, canvas(s), t));
          if (stroke ? !s.crossings : rotate) outline.push(boardRing(editor, canvas(s), t, strokePath, true));
          else if (!t) outline.push(canvas(s));
          return { ...target, outline };
        },
        perform(s) {
          if (stroke && modeControl(s).value !== 'draw') chooseValue(modeControl(s), 'draw');
          if (!stroke && !tilingStep.done(s)) tilingStep.perform(s);
          s.api.update(board(s), { data: { ...board(s).data, tiles: stroke ? strokeTiles : targets } });
        }
      };
      return step;
    }
    // Two strands cross exactly when their ends alternate around the hexagon.
    const crossing = ({ tile }) => tile.some(([a,b]) => {
      const inside = x => Math.min(a,b) < x && x < Math.max(a,b);
      return tile.some(([c,d]) => inside(c) !== inside(d));
    });
    const pairing = ({ row, col, tile }) => [row, col, tile.map(([a,b]) => [Math.min(a,b), Math.max(a,b)]).sort()];
    function boardClick(action, example = false) {
      const reconnect = action === 'randomize';
      const instruction = reconnect ? 'Click a crossing.' : 'Click a crossing on the board.';
      const step = {
        ...onBoard, doneSpotlight: canvas,
        // Keep Next stable while repeated edits make the optional tip come and go.
        primaryLabel: example ? copy.finish : copy.next,
        protect: s => [canvas(s), summary(s), modeControl(s), clickAction(s), generate(s), info(s)?.renderArea],
        enter(s) {
          s.initialPairs = s.pairs;
          s.reconnected = false;
          switchStep.enter(s);
        },
        done(s) {
          if (clickAction(s)?.value !== action || s.crossings == null || !s.highlight || openEnds(s) || !generated(s)) return false;
          if (!reconnect) return s.pairs === s.initialPairs && switchStep.done(s);
          // A later random click can return to the starting connections. Keep naming the result.
          s.reconnected ||= s.pairs !== s.initialPairs;
          return s.reconnected;
        },
        doneText(s) {
          const name = knotName(s);
          if (!reconnect) return !name ? nameStep.doneText(s) : name === s.initialName
            ? `Still the ${name}. Try another crossing. ✨` : `${nowThe(name)}. Press Next.`;
          const play = example ? 'Keep clicking.' : 'Keep clicking, or press Next.';
          return name ? `${nowThe(name)}. ${play} ✨` : 'Not in the table. ' + play;
        },
        waitingHint: s => step.target(s).text,
        target(s, back) {
          const cell = s.highlight;
          if (openEnds(s) || s.crossings == null || !cell || !reconnect && s.pairs !== s.initialPairs) return undoBoard(s, back);
          if (clickAction(s)?.value !== action) return toolCue(s, action);
          const boardCanvas = canvas(s), editor = dView(s).propertyRenderer.editor;
          const target = boardCue(s, boardCanvas, s.crossings ? instruction : 'Click the highlighted tile.');
          if (target.element !== boardCanvas) return target;
          return { ...target, outline: step.done(s) ? [] : [boardRing(editor, boardCanvas, cell)],
            clickHint(event, path) {
              if (!path.includes(boardCanvas) || openEnds(s)) return;
              const g = editor.objectIO('mosaic-geometry'), r = boardCanvas.getBoundingClientRect();
              const hit = s.multi.some(t => {
                const [u,v] = g.cells[(t.row-1)*g.cols+t.col-1];
                const x = Math.abs(event.clientX-r.left-u*r.width), y = Math.abs(event.clientY-r.top-v*r.height);
                const radius = r.width*g.radius;
                return x <= Math.sqrt(3)*radius/2 && y + x/Math.sqrt(3) <= radius && (reconnect || crossing(t));
              });
              if (!hit) return 'Click a crossing.';
            } };
        },
        perform(s) {
          if (!clickAction(s)) chooseValue(modeControl(s), 'draw');
          chooseValue(clickAction(s), action);
          const cell = s.highlight, [[a,b],[c,d],...rest] = cell.tile;
          const tile = reconnect ? [[a,d],[c,b],...rest] : [...cell.tile].reverse();
          const data = board(s).data;
          s.api.update(board(s), { data: { ...data, tiles: data.tiles.map(t => t === cell ? { ...t, tile } : t) } });
        }
      };
      return step;
    }
    const knotCommon = {
      resources: ['mosaic', 'knot', 'link'],
      refresh(s) {
        for (const [key, a] of s.assets) {
          if (a.kind === mosaicKind) s.keys.M ||= key;
          if (a.kind === 'knot') s.keys.K ||= key;
          if (a.kind === 'dual-graph' && a.data.source === s.keys.M) s.keys.G ||= key;
          if (a.kind === 'lattice' && a.data.basisMode === 'graph-cycles' && a.data.graph === s.keys.G) s.keys.J ||= key;
        }
        if (!board(s) || board(s).data.diagramType === 'dual' || s.lastBoard === board(s)) return;
        s.lastBoard = board(s);
        // Prefer the last crossing in reading order. Even after all crossings
        // disappear, Reconnect still works on a tile with two separate arcs.
        const tiles = board(s).data.tiles.filter(t => t.tile.length).sort((a,b) => a.row-b.row || a.col-b.col);
        s.pairs = JSON.stringify(tiles.map(pairing));
        s.multi = tiles.filter(t => t.tile.length > 1);
        s.highlight = s.multi.findLast(crossing) || s.multi.at(-1);
        try { s.crossings = window.MathWorkspaceTopology.fromMosaic('knot', board(s), [...s.assets.values()]).pd.length; }
        catch { s.crossings = null; } // Distinguish an invalid board from a closed unlink.
      }
    };
    const choose = {
      ...besideBoard, text: 'How do you want to draw the knot?',
      choices: [
        { title: 'Draw one stroke', steps: [boardStep(0)] },
        { title: 'Drag tiles', steps: [tilingStep, boardStep(3), boardStep(6)] },
        { title: 'Choose a preset', steps: [presetStep] }
      ]
    };
    const knots = {
      ...knotCommon, id: 'knots', title: 'Knots and links', createKind: mosaicKind,
      blurb: 'Draw a knot on a board. The workspace names it, and you can switch its crossings.',
      steps: [knotStart(true), choose, generateStep, boardClick('reorder'), boardClick('randomize'), simplifyTip],
      finishedTitle: 'Now you can enter a knot. ✨', restartTitle: 'Draw another way',
      readResult: s => ({ output: picture(s) || canvas(s), above: true }),
      resultTitle: 'Borromean rings: no two of them are linked. ✨',
      resultInstruction: 'Click a crossing and watch the properties change.', walkthroughSteps: [boardClick('randomize', true)],
      result(s) {
        s.keys.M = s.api.assetKey(s.api.create(mosaicKind, '', { tiles: borromean }));
        s.keys.K = s.api.assetKey(s.api.create('knot', '', { source: s.keys.M }));
      },
      showResult(s) {
        const d = s.api.openPanel('mosaic-view', s.keys.M, 'main'), panel = s.api.openPanel('knot-info', s.keys.K, 'side');
        s.api.focusPanels([d, panel]);
        s.api.revealPanel(d);
        s.api.promoteSidePanel(panel);
        chooseValue(d.propertyRenderer.editor.environment.document.getElementById('draw-action'), 'randomize');
      },
      prepareWalkthrough(s) {
        knotCommon.refresh(s);
        if (!shown(canvas(s)) || !generated(s) || s.crossings == null || !s.multi.length)
          return 'Reset to bring back the example.';
      }
    };
    const pd = {
      ...knotCommon, id: 'knot-pd', title: 'Enter a knot as text', parent: knots.id, startBlank: true, createKind: 'knot',
      steps: [knotStart(false), openK, pdStep, nameStep, switchStep, simplifyTip],
      resultTitle: 'The trefoil knot in PD code.',
      result(s) {
        const pd = JSON.parse(pdCode.replace(/PD|X/g, ''));
        s.keys.K = s.api.assetKey(s.api.create('knot', '', { pd, circles: 0 }));
      },
      showResult(s) {
        s.api.openPanel('knot-input', s.keys.K, 'side');
        openK.perform(s);
      },
      readResult: knots.readResult,
      prepareWalkthrough: s => !knot(s) || !openK.done(s) ? 'Reset to bring back the example.' : undefined,
      walkthroughSteps: [{ ...nameStep, doneText: s => knotName(s) ? `This is the ${knotName(s)}.` : 'This one is not in the table.' }]
    };

    const diagram = s => $('[data-mosaic-diagram-type]', dInput(s)?.controls);
    const graphStart = knotStart(true, {
      done: s => board(s).data.diagramType === 'dual',
      target: s => panelCue(dInput(s), diagram(s), 'Set Diagram to Graph.', 'M · Modify'),
      perform: panel => chooseValue($('[data-mosaic-diagram-type]', panel.controls), 'dual')
    });
    const loop = cells([[3,4,[[2,4]]],[4,3,[[5,3]]],[4,2,[[0,4]]],[3,2,[[1,5]]],[2,2,[[2,0]]],[2,3,[[3,1]]]]);
    const ends = [loop[3], loop[0]], centre = { row: 3, col: 3, tile: [[3,0]] };
    const tiles = s => board(s).data.tiles, vertices = s => tiles(s).filter(t => t.tile.type === 'vertex');
    // The board reports open ends instead of cycles whenever the drawing is unfinished.
    const cycles = s => Number(tool(s, 'status-line')?.textContent.match(/^1 component, (\d+) cycles?$/)?.[1] || 0);
    const ready = s => cycles(s) >= 2 && cycles(s) <= 8 && vertices(s).length > 0;
    function traceStep(stage, done, doneText) {
      const junctions = stage === 3, action = junctions ? 'vertex' : 'edge';
      const step = {
        ...onBoard, backTo: 'done', doneSpotlight: canvas, done, doneText,
        waitingHint: s => step.target(s).text,
        target(s, back) {
          const c = canvas(s), open = openEnds(s), count = vertices(s).length;
          if (!shown(c)) return boardCue(s, c, '');
          if (done(s)) return { ...cue(c, ''), outline: [] };
          if (stage === 2 && tiles(s).length) return boardCue(s, clear(s),
            open ? open + '. Connect them, or press Clear.' : 'Draw just one loop. Press Clear.');
          if (stage === 4 && clickAction(s)?.value === 'vertex') return toolCue(s, 'edge');
          if (stage > 2 && (!cycles(s) || cycles(s) > 8 || !junctions && count < 2)) return undoBoard(s, back);
          if (modeControl(s)?.value !== 'draw') return toolCue(s, 'draw');
          if (clickAction(s)?.value !== action) return toolCue(s, action);
          const editor = dView(s).propertyRenderer.editor;
          if (junctions) {
            const spots = ends.filter(t => tileAt(tiles(s), t)?.length).slice(0, 2-count);
            if (!spots.length) return cue(c, activate() + ' a cell on the loop.');
            const outline = spots.map(t => ({ ...boardRing(editor, c, t), points: undefined }));
            return { ...cue(c, activate() + (spots.length > 1 ? ' both dashed circles.' : ' the dashed circle.')), outline };
          }
          const closed = stage === 2, path = closed ? loop : [ends[0], centre, ends[1]];
          if (!closed && (ends.some(t => tileAt(tiles(s), t)?.type !== 'vertex') || tileAt(tiles(s), centre)))
            return cue(c, 'Draw an edge between two vertices.');
          return { ...cue(c, closed ? 'Draw the highlighted loop in one stroke.' : 'Draw the highlighted edge between them.'),
            outline: [boardRing(editor, c, null, path, closed)],
            clickHint(event, path) {
              if (path.includes(c) && !openEnds(s) && cycles(s) === (closed ? 0 : 1))
                return closed ? 'Drag all the way around the loop.' : 'Drag from one vertex to the other.';
            } };
        },
        perform(s) {
          const target = loop.map(t => stage === 2 || !ends.includes(t) ? t : { ...t,
            tile: { type: 'vertex', edges: t.tile[0].concat(junctions ? [] : t === loop[0] ? 3 : 0) } });
          if (stage === 4) target.push(centre);
          s.api.update(board(s), { data: { ...board(s).data, tiles: target } });
        }
      };
      return step;
    }
    const graphView = s => knotPanel(s, 'dual-graph-view', s.keys.G);
    const graphControl = (s,id) => graphView(s)?.propertyRenderer?.editor.environment.document.getElementById(id);
    const graphPicture = s => graphControl(s,'dual-graph-canvas');
    const generateGraph = s => tools(s)?.querySelector('[data-mosaic-generate="dual-graph"]');
    const generateG = {
      ...onBoard, done: s => !!s.keys.G && ready(s), doneSpotlight: graphPicture,
      unmasked: s => [boardArea(s), graphPicture(s)], protect: s => [canvas(s), generateGraph(s), graphPicture(s)],
      doneText: 'G is the graph you drew. Press Next.', waitingHint: 'Press Generate Graph.',
      target: (s, back) => !ready(s) ? undoBoard(s, back) : s.keys.G ? cue(graphPicture(s), '', undefined, [])
        : boardCue(s, generateGraph(s), 'Press Generate Graph.'),
      perform: s => generateGraph(s).click()
    };
    const gInput = s => knotPanel(s, 'dual-graph-input', s.keys.G);
    const graphType = s => $('select[aria-label="Type"]', gInput(s)?.controls);
    const setMetric = 'Set Type to Metric graph.';
    const graph = {
      key: s => s.keys.G, displayName: () => 'G', view: graphView,
      result: s => [graphPicture(s),graphControl(s,'graph-points')].filter(Boolean),
      open: s => s.api.openPanel('dual-graph-view', s.keys.G, 'main'),
      openStep: { target: s => openDiagramCue(s, s.keys.G, 'G', true) }
    };
    const j = sceneLesson('J', 'lattice', 'J', 'Jacobian');
    const fit = s => s.api.panelsFit('dual-graph-view', 'geometry-view');
    const pair = openPair(graph, j, fit);
    const lengths = s => [...gInput(s)?.controls.querySelectorAll('input[aria-label^="Length of "]') || []];
    const lengthRows = s => lengths(s)[0]?.closest('.workspace-graph-lengths');
    const edits = s => [...graph.result(s), ...lengths(s)];
    function modifyGraph(s,control,text) {
      if(gInput(s)) return panelCue(gInput(s),control,text,'G · Modify');
      const tile = assetTile(s.keys.G), modify = menuItem('Modify', 'asset-item');
      if(!shown(tile)) return assetsCue('G');
      return modify ? menuCue(modify, 'Choose Modify.', tile)
        : cue(tile, (coarse() ? 'Long-press' : 'Right-click') + ' G and choose Modify.');
    }
    const changed = s => {
      const values = s.assets.get(s.keys.G).data.lengths;
      return (s.editedLength || values.some(n => n !== 1)) && lengths(s).every((box,i) => Number(box.value) === values[i]);
    };
    // Open shows the picture. Modify is a separate Assets action and can occupy the same pane.
    const lengthStep = {
      keepFocus: true, backTo: 'done', clearOnPhone: true,
      enter(s,restoredDone) {
        s.editedLength=!!restoredDone;
        const edit=e=>{if(lengths(s).includes(e.target)&&e.target.valueAsNumber>0&&!e.isComposing)s.editedLength=true;};
        document.addEventListener('input',edit);
        return ()=>document.removeEventListener('input',edit);
      },
      done: s => shown(graphPicture(s)) && changed(s),
      doneText: 'A longer edge is drawn longer. Press Next.',
      workArea: s => [...edits(s), canvasTab(gInput(s)?.id)],
      unmasked: s => [!gInput(s) && assetsView(), ...graph.result(s), lengthRows(s)].filter(Boolean),
      protect: edits, doneSpotlight: graphPicture,
      waitingHint: s => lengthStep.target(s).text,
      target(s) {
        if (!graphView(s)) return graph.openStep.target(s);
        if (changed(s) && !shown(graphPicture(s))) return cue(tabOf(s, graph), 'Open G to see the new length.');
        const boxes = lengths(s), next = modifyGraph(s, boxes[0], 'Set a length to 2, or try your own.');
        return next.element === boxes[0] ? { ...next, outline: [lengthRows(s)] } : next;
      },
      perform(s) {
        const input = gInput(s) || s.api.openPanel('dual-graph-input', s.keys.G, 'side');
        const box = input.controls.querySelector('input[aria-label^="Length of "]');
        box.value = '2'; box.dispatchEvent(new Event('input', { bubbles: true }));
        if(!graphView(s)) graph.open(s);
      }
    };
    const createJ = s => $('[aria-label="Create Jacobian"]', gInput(s)?.controls);
    const jacobianStep = {
      ...pair, done: s => !!s.keys.J && pair.done(s),
      workArea: s => [...edits(s), ...(pair.workArea?.(s) || [])],
      unmasked: s => [...pair.unmasked(s), lengthRows(s)],
      target: s => !s.keys.J ? modifyGraph(s, createJ(s), 'Press Create Jacobian.')
        : !j.view(s) ? openDiagramCue(s, s.keys.J, 'J', true) : pair.target(s),
      waitingHint: s => jacobianStep.target(s).text,
      doneText(s) {
        const n = j.record(s)?.data.ambientDimension;
        return 'J is ' + (n > 2 ? n + '-dimensional space' : 'the plane') + ' modulo this lattice, so G repeats. Press Next.';
      },
      perform(s) {
        s.keys.J ||= s.api.assetKey(s.api.create('lattice', '', { basisMode: 'graph-cycles', graph: s.keys.G }));
        pair.perform(s);
      }
    };

    const points = s => s.assets.get(s.keys.G).data.points;
    const livePoints = s => s.api.snapshot().assets.find(a => s.api.assetKey(a) === s.keys.G)?.data.points || [];
    const dragPoint = {
      clearOnPhone: true, protect: pair.protect, unmasked: jacobianStep.unmasked,
      workArea: s => [...edits(s), !fit(s) && tabOf(s,graph)].filter(Boolean),
      doneSpotlight: s => fit(s) ? graphPicture(s) : j.canvas(s),
      enter(s) {
        s.crossed = false; s.hintUntil = 0;
        const canvas = graphPicture(s);
        // The native handlers publish additions on press and flush a pending drag on release.
        let start;
        const down = () => { start = livePoints(s); s.hintUntil = 0; };
        const up = () => {
          const end = livePoints(s);
          // Removing a point shifts the other indices.
          if (start?.length === end.length) {
            if (start.some((p,i) => p.edge !== end[i].edge)) s.crossed = true;
            else if (start.some((p,i) => p.at !== end[i].at)) s.hintUntil = Date.now()+2000;
          }
          start = null;
        };
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointerup', up);
        return () => { canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); };
      },
      done: s => !!points(s).length && s.crossed && (fit(s) || j.visible(s)),
      doneText(s) {
        const list = points(s), degree = window.MathWorkspaceTropical.degree({ points: list });
        if (list.length === 1 && degree === 1) return 'D follows p₁ along G in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨';
        const terms = [...list.map((p,i) => [p.coefficient, 'p' + window.MathWorkspacePlaces.subscript(i+1)]), ...(degree ? [[-degree, 'p₀']] : [])];
        const sum = terms.map(([n,p],i) => (n < 0 ? i ? ' − ' : '−' : i ? ' + ' : '') + (Math.abs(n) === 1 ? '' : Math.abs(n)) + p).join('');
        return 'Points of J are divisor classes of degree 0. D marks ' + sum + '.';
      },
      target(s) {
        if (!points(s).length) s.crossed=false;
        if (s.crossed && !fit(s)) return j.visible(s) ? cue(j.canvas(s), '', undefined, []) : cue(tabOf(s,j), 'Open J to see it.');
        if (!shown(graphPicture(s))) return cue(tabOf(s,graph), points(s).length ? 'Open G to move a point.' : 'Open G to add a point.');
        const text = !points(s).length ? activate() + ' an edge of G to add a point.'
          : Date.now() < s.hintUntil ? 'Drag it past a vertex, onto another edge.'
          : 'Drag a point to another edge. Watch J.';
        return { ...cue(graphPicture(s), text), clickHint: (event,path) => {
          if (path.includes(graphPicture(s)) && !livePoints(s).length)
            return activate() + ' directly on an edge.';
        } };
      },
      waitingHint: s => dragPoint.target(s).text,
      perform(s) {
        const g = s.assets.get(s.keys.G), point = { edge: points(s)[0]?.edge === 0 ? 1 : 0, at: .5, coefficient: 1 };
        s.api.update(g, { data: { ...g.data, points: [point, ...points(s).slice(1)] } });
        s.crossed = true;
        if (!fit(s)) s.api.revealPanel(j.view(s));
      }
    };
    const jacobian = {
      ...knotCommon, id: 'tropical-jacobian', title: 'Tropical Jacobian', createKind: mosaicKind,
      resources: [...knotCommon.resources, 'slice'],
      blurb: 'Draw a graph, give its edges lengths, and see how it sits in its Jacobian.',
      resultTitle: 'G in its Jacobian J: every point of G has a place in J. ✨',
      get resultInstruction() { return fit({ api: window.MathWorkspaceTutorialAPI }) ? 'Drag p₁ along G.' : 'Drag p₁ along G, then open J.'; },
      mathInstruction: true, walkthroughSteps: [dragPoint],
      steps: [
        { ...graphStart, doneSpotlight: diagram, unmasked: s => [boardArea(s)], doneText: 'M is a board for a graph. Press Next.' },
        traceStep(2, s => cycles(s) === 1 && !vertices(s).length, 'One loop. Press Next.'),
        traceStep(3, s => cycles(s) > 0 && vertices(s).length >= 2, 'Two vertices on the loop. Press Next.'),
        traceStep(4, ready, s => `Now there are ${cycles(s)} independent loops. Press Next.`),
        generateG,
        {
          done: s => s.assets.get(s.keys.G)?.data.metric, doneSpotlight: lengthRows,
          clearOnPhone: true, protect: s => [graphType(s), ...edits(s)], workArea: edits,
          unmasked: s => [...graph.result(s), lengthRows(s)],
          target: s => modifyGraph(s, graphType(s), setMetric),
          doneText: 'Every edge has a length now: a metric graph, also called a tropical curve. Press Next.',
          waitingHint: setMetric, perform: s => chooseValue(graphType(s), 'metric')
        },
        lengthStep, jacobianStep, dragPoint
      ],
      result(s) {
        const add = (kind, data) => s.api.assetKey(s.api.create(kind, '', data));
        s.keys.G = add('dual-graph', { genera: [0,0], legs: [[1,3,5],[2,4,6]], edges: [[1,2],[3,4],[5,6]],
          dual:false, metric:true, points:[{edge:1,at:.5,coefficient:1}] });
        s.keys.J = add('lattice', { basisMode: 'graph-cycles', graph: s.keys.G });
      },
      showResult(s) {
        const left = graph.open(s), right = j.open(s);
        s.api.focusPanels([left, right]);
        if (fit(s)) s.api.showSplit(left, right);
        else s.api.revealPanel(left);
      },
      readResult: s => ({ output: graphPicture(s), above: true }),
      prepareWalkthrough(s) {
        if (!graphPicture(s) || !j.view(s) || !points(s).length || fit(s) && !pair.done(s)) return 'Reset to bring back the example.';
      }
    };
    return [knots, pd, jacobian];
  }

  function meromorphicLessons() {
    const kind = 'meromorphic', viewType = kind + '-view', inputType = kind + '-input';
    const zeta = 'ζ(s)', logarithmic = 'ζ′/ζ', legend = '○ marks a zero and × marks a pole.';
    const record = s => s.assets.get(s.keys.fn);
    const panel = (s, type) => s.panels.find(p => !p.closed && p.definition.id === type &&
      (p.computation?.refs.asset || p.assetKey) === s.keys.fn);
    const view = s => panel(s, viewType), input = s => panel(s, inputType);
    const field = s => $('[data-function-input="formula"]', input(s)?.controls || null);
    const block = s => field(s)?.closest('.workspace-character-terms');
    const areas = s => view(s) ? [view(s).renderArea] : [];
    const plots = s => areas(s).flatMap(area => [area.firstElementChild, area.lastElementChild]);
    const picture = { protect: plots, unmasked: s => [...areas(s), assetsView()], clearOnPhone: true };
    const create = s => { s.keys.fn = s.api.assetKey(s.api.create(kind)); };
    const open = s => s.api.moveToMain(s.api.openPanel(viewType, s.keys.fn, 'hidden'));
    const modify = s => s.api.openPanel(inputType, s.keys.fn, 'side');
    const make = {
      ...picture, done: s => !!record(s), doneText: 'It starts as ζ(s).', detour: createDetour,
      avoid: () => [assetsView()],
      unmasked: s => [assetsView(), block(s)].filter(Boolean),
      target(s) {
        const label = 'Meromorphic function', created = !!record(s);
        const next = createObjectCue(kind, label, label, 'a ' + label, true, created);
        if (next.placementAnchor && innerWidth <= 620) next.outline = [created ? assetTile(s.keys.fn) : next.element];
        return next;
      },
      waitingHint: 'Choose Meromorphic function first.',
      perform(s) {
        create(s);
        modify(s);
        $('#workspace-create-dialog[open]')?.close();
      }
    };
    const show = {
      ...picture, doneText: legend, avoid: () => [assetsView()],
      done: s => shown(view(s)?.node), waitingHint: s => openDiagramCue(s, s.keys.fn, zeta).text,
      target: s => view(s) ? { element: view(s).renderArea, outline: [], allow: [] } : openDiagramCue(s, s.keys.fn, zeta),
      doneSpotlight: s => view(s).renderArea.firstElementChild, perform: open
    };
    function expansion(s, text) {
      const p = view(s), area = p.renderArea;
      return p.selectedPoint && area.lastElementChild.getBoundingClientRect().top >= Math.min(innerHeight, area.getBoundingClientRect().bottom)
        ? (coarse() ? 'Swipe up' : 'Scroll down') + ' to see the expansion.' : text;
    }
    function inspect(id, doneText, where = '') {
      const point = id === 'rho1' ? 'ρ₁' : 's = ' + id;
      const mark = s => $('[data-point="' + id + '"]', view(s).renderArea);
      return {
        ...picture, waitingHint: 'Find ' + point + ' first.',
        protect: s => [...plots(s), view(s).renderArea],
        doneText: s => expansion(s, doneText),
        enter(s) { s.pointStart = view(s).pointRevision; },
        done(s) { const p = view(s); return p.pointRevision !== s.pointStart && p.selectedPoint === id; },
        target(s) {
          const p = view(s), plot = p.renderArea.firstElementChild, target = mark(s);
          if (!shown(plot)) return panelCue(p, plot, '', record(s).plainName + ' · Zeros and poles');
          const text = target ? activate() + ' ' + point + where + '.' : 'Drag the picture to find ' + point + '.';
          return { ...cue(target || plot, text, undefined, [plot]),
            outline: [target ? $('circle', target) : plot], hint: id,
            clickHint(event, path) {
              const label = path.find(el => el.dataset?.point || el.dataset?.pointLabel)?.dataset;
              if (label && (label.point || label.pointLabel) !== id) return 'Find ' + point + '.';
            } };
        },
        doneSpotlight: mark, avoid: areas,
        perform(s) { const p = view(s); s.api.revealPanel(p); p.selectPoint(id); }
      };
    }
    function editorCue(s) {
      const p = input(s), name = record(s).plainName;
      if (p) return panelCue(p, field(s), '', name + ' · Modify');
      const tile = assetTile(s.keys.fn);
      if (!shown(tile)) return assetsCue(name);
      const action = s.api.selected().join() === s.keys.fn && menuItem('Modify', 'asset-item');
      if (action) return menuCue(action, 'Choose Modify.');
      const text = (coarse() ? 'Long-press ' : 'Right-click ') + name + ' and choose Modify.';
      return { ...cue(tile, text, undefined, []), context: path => path.includes(tile), areaHint: text };
    }
    // Compare parsed factors so prime variants, explicit arguments and grouping all work.
    function factors(text) {
      const terms = [];
      function visit(t, sign) {
        if (t.op === '*' || t.op === '/') { visit(t.a, sign); visit(t.b, t.op === '/' ? -sign : sign); }
        else if (t.op === 'neg') { terms.push('-'); visit(t.a, sign); }
        else terms.push(sign + JSON.stringify(t));
      }
      visit(window.MeromorphicFunctions.parse(text).tree, 1);
      return terms.sort().join('|');
    }
    function matches(s, text) {
      try { return factors(record(s).definition) === factors(text); }
      catch { return false; }
    }
    const editing = s => [...areas(s), block(s), input(s)?.message].filter(Boolean);
    const walkthroughSteps = [
      inspect('1', 'ζ(s) has one pole. Its residue is 1.'),
      inspect('rho1', 'All nontrivial zeros lie in this strip. The Riemann hypothesis puts them on the dashed line.', ' in the shaded critical strip, 0 < Re s < 1'),
      {
        ...picture, backTo: 'done', keepFocus: true, escapeTarget: field,
        avoid: s => [input(s)?.node],
        workArea: s => shown(field(s)) ? [block(s)] : [],
        unmasked: editing, protect: editing,
        done: s => shown(field(s)) && field(s).value.trim() === record(s).definition && matches(s, logarithmic),
        target(s) {
          if (!shown(field(s))) return editorCue(s);
          const button = $('[data-insert="f′/f"]', block(s));
          const target = shown(button) ? button : field(s);
          const text = activate() + (target === button ? ' f′/f.' : ' the formula.');
          const hint = target === button ? text : activate() + ' the Formula field in Modify.';
          return { ...cue(target, text), outline: [target], hint,
            areaHint: path => path.includes(view(s).renderArea) && !this.done(s) && hint,
            place: this.done(s) ? 'see the picture' : 'continue' };
        },
        doneSpotlight: s => view(s).renderArea.firstElementChild,
        doneText: s => expansion(s, 'At ρ₁, the order m₁ became the residue.'),
        waitingHint: () => activate() + ' f′/f first.',
        perform(s) {
          const el = $('input[data-function-input]', modify(s).controls);
          el.value = logarithmic;
          for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
        }
      },
      inspect('1', 'The simple pole of ζ(s) gives residue −1.')
    ];
    return [{
      id: 'zeros-and-poles', title: 'Zeros and poles of ζ(s)', createKind: kind, resources: [],
      blurb: 'See how the orders of ζ(s) become residues of ζ′(s)/ζ(s).',
      resultTitle: 'Zeros and poles of ζ(s)', resultInstruction: legend,
      steps: [make, show, ...walkthroughSteps], walkthroughSteps,
      refresh(s) {
        for (const [key, a] of s.assets) if (a.kind === kind) s.keys.fn ||= key;
      },
      readResult: s => ({ output: view(s).renderArea.firstElementChild }),
      result: create,
      showResult(s) { modify(s); open(s); },
      prepareWalkthrough(s) {
        if (!view(s) || !matches(s, zeta)) return 'This lesson needs ζ(s) and its picture.';
      }
    }];
  }

  function editorCue(s, key, name, panel, control, text, picture) {
    if (panel) return panelCue(panel, control, text, name + ' · Modify');
    const tile = assetTile(key);
    if (!shown(tile) && !shown(picture)) return assetsCue(name);
    const action = s.api.selected().join() === key && menuItem('Modify', 'asset-item');
    if (action) return menuCue(action, 'Choose Modify.');
    const context = path => path.includes(tile);
    if (shown(picture)) return { ...cue(picture, (coarse() ? 'Double-tap ' : 'Double-click ') + name + ' in the picture to modify it.'), context };
    const hint = (coarse() ? 'Long-press ' : 'Right-click ') + name + ' and choose Modify.';
    return { ...cue(tile, hint, undefined, []), context, areaHint: hint };
  }
  function choose(select, value) {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function classLessons() {
    const classes = 'characteristic-classes', history = 'characteristic-steps', homology = 'homology-variety';
    const inputs = { variety: 'variety-input', map: 'map-input', sheaf: 'sheaf-object-input' };
    const get = (s, role) => s.assets.get(s.keys[role]);
    function remember(s, role, asset) {
      const key = s.api.assetKey(asset);
      s.keys[role] = key;
      s.assets.set(key, asset);
      s.seen.add(key);
    }
    const formula = (asset, op = '') => {
      if (!asset) return '';
      const { plainName, name = plainName } = asset;
      const wrap = (label, value) => label ? label + '(' + value + ')' : value;
      return '\\(' + wrap(op === 'ch' ? '\\operatorname{ch}' : op, name) + '\\|' + wrap(op, plainName) + '\\)';
    };
    const name = (s, role, op) => formula(get(s, role), op);
    const input = (s, role) => role === 'variety' ? ciInput(s) : s.panels.find(p =>
      !p.closed && p.definition.id === inputs[get(s, role)?.kind] && p.assetKey === s.keys[role]);
    const form = (s, role) => input(s, role)?.assetInput?.form;
    const formArea = (s, role) => input(s, role)?.body;
    // Incomplete constructions are drafts. The asset still describes the last valid sheaf.
    const draft = (s, role) => input(s, role)?.assetInput?.draft || get(s, role);
    const data = (s, role) => draft(s, role)?.data || {};
    const field = (role, selector) => s => form(s, role)?.querySelector(selector);
    const type = role => role === 'variety' ? ciType : field(role, '[data-assets-subtype]');
    const ref = (role, key) => field(role, `[data-assets-reference="${key}"]`);
    const options = () => $('.workspace-reference-picker');
    const option = key => $(`.workspace-reference-option[data-asset-key="${CSS.escape(key)}"]`, options());
    const words = (value, s) => typeof value === 'function' ? value(s) : value;
    function refresh(s) {
      for (const [key, a] of s.assets) {
        if (s.seen.has(key)) continue;
        // Only a creation requested by this step can claim a role. A picker's + New is a dependency.
        const part = s.creating;
        if (part && !s.keys[part.role] && !a.isDefault && part.kind === a.kind) s.keys[part.role] = key;
        s.seen.add(key);
      }
    }
    function inWindow(node) {
      if (!shown(node)) return false;
      const r = node.getBoundingClientRect();
      return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    }
    function pickCue(control, key, text, s) {
      const list = options(), choice = list && control?.getAttribute('aria-expanded') === 'true' && key && option(key);
      if (!list) return cue(control, text);
      if (!choice) return { ...cue(list, text), menu: list, scrollArea: list };
      const box = list.getBoundingClientRect(), row = choice.getBoundingClientRect(), label = formula(s.assets.get(key));
      const visible = row.top >= box.top && row.bottom <= box.bottom;
      const picture = drawnKey(s, key);
      const highlights = [picture, assetTile(key)].filter(node => inWindow(node) && !list.contains(node));
      const instruction = highlights.includes(picture) ? `${activate()} ${label} in the picture.`
        : visible || highlights.length ? `Choose ${label}.` : `${coarse() ? 'Swipe' : 'Scroll'} to find ${label}.`;
      return { ...cue(visible ? choice : list, instruction, undefined, [list, ...highlights]),
        menu: list, scrollArea: list, highlights };
    }
    const subtype = (role, value, label) => ({
      control: type(role), ready: s => draft(s, role)?.type === value,
      text: `Set Type to ${label}.`, set: s => choose(type(role)(s), value)
    });
    const reference = (role, key, other, label) => ({
      other, control: ref(role, key), ready: s => data(s, role)[key] === s.keys[other],
      text: s => `Set ${label} to ${name(s, other)}.`, key: s => s.keys[other],
      set(s) {
        const control = ref(role, key)(s);
        if (control.getAttribute('aria-expanded') !== 'true') control.click();
        option(s.keys[other]).click();
      }
    });
    const diagram = s => s.panels.find(p => !p.closed && p.definition.id === 'sheaf-view');
    const drawing = s => diagram(s)?.propertyRenderer?.editor;
    const drawnKey = (s, key) => $(`[data-workspace-asset-key="${CSS.escape(key)}"]`, drawing(s)?.shadow || null);
    const drawn = (s, role) => drawnKey(s, s.keys[role]);
    const row = s => diagram(s)?.references?.querySelector('select');
    const pictureArea = s => {
      const p = diagram(s);
      return p ? [p.body, assetsContent()] : [];
    };
    const pictureLabels = s => [...(drawing(s)?.shadow.querySelectorAll('[data-workspace-asset-key]') || [])];
    const picturePriority = s => [row(s), ...pictureLabels(s)];
    const editing = { backTo: 'done', keepFocus: true, clearOnPhone: true, detour: createDetour,
      escapeTarget: options, unmasked(s) { return [assetsView(), ...this.workArea(s)]; },
      protect(s) { return this.unmasked(s); }, priority: picturePriority };

    function objectStep(role, kind, label, fields, doneText) {
      const panel = s => input(s, role);
      const missing = s => fields.find(item => !item.ready(s));
      const active = s => (options() && fields.find(f => f.control(s)?.getAttribute('aria-expanded') === 'true'))
        || missing(s) || fields[s.lastField] || fields.at(-1);
      const area = s => formArea(s, role);
      const usePicture = role !== 'variety' && role !== 'tangent';
      const source = kind === 'map' && fields[1].other;
      function addCue(s, start) {
        const view = diagram(s), select = row(s);
        if (!usePicture || start.menu || $('#workspace-create-dialog[open]')) return start;
        if (!shown(select)) {
          const back = view ? panelCue(view, select, '', 'Variety and Sheaf Overview')
            : openDiagramCue(s, s.keys.variety, name(s, 'variety'), true);
          return back.menu ? back : { ...back, allow: [back.element, ...start.allow], context: start.context };
        }
        const pick = drawing(s)?.objectIO('picking');
        const required = source ? [source, 'variety'] : kind === 'sheaf' ? ['variety'] : [];
        const missing = required.find(r => !drawn(s, r));
        let target = select, text = `Set Add object to New ${kind}.`;
        if (missing) text = `Set Add object to ${name(s, missing)}.`;
        else if (pick?.kind === kind) {
          const r = pick.domain ? 'variety' : required[0];
          target = drawn(s, r);
          const end = source ? pick.domain ? ' as the codomain' : ' as the domain' : '';
          text = `${activate()} ${name(s, r)}${end}.`;
        }
        return { ...cue(target, text, undefined, start.allow), context: start.context, placementAnchor: view.body };
      }
      const step = {
        ...editing, role, kind, doneText,
        enter(s) { s.lastField = undefined; s.creating = step; return () => { delete s.creating; }; },
        done(s) {
          const edit = panel(s)?.assetInput;
          return !!get(s, role) && !missing(s) && !edit?.dirty;
        },
        workArea: s => [area(s), options(), ...pictureArea(s)].filter(Boolean),
        priority: s => [area(s), ...picturePriority(s)],
        // A map picked in the picture needs no field: its arrow is the result.
        doneSpotlight: s => s.lastField === undefined && kind === 'map' && drawn(s, role) || active(s).control(s) || area(s),
        waitingHint: s => get(s, role) ? words(active(s).text, s) : `Create a ${label} first.`,
        target(s) {
          const key = s.keys[role], p = panel(s);
          if (!get(s, role)) {
            const start = createObjectCue(kind, label, label, 'a ' + label, role === 'variety', false);
            if (start.element === addTab()) start.text = `${activate()} + next to the tabs to create a ${label}.`;
            return { ...addCue(s, start), createKind: kind };
          }
          if (!shown(area(s))) return editorCue(s, key, name(s, role), p, undefined, undefined, usePicture ? drawn(s, role) : undefined);
          if (kind === 'map' && s.lastField === undefined && this.done(s) && !options())
            return { ...cue(drawn(s, role), ''), placementAnchor: diagram(s)?.body, outline: [] };
          const f = active(s), text = words(f.text, s), control = f.control(s);
          if (missing(s) || options()) s.lastField = fields.indexOf(f);
          if (p.assetInput.validation.field === 'name') return cue(p.name, 'Choose a unique name.');
          if (role === 'variety') return ciEditCue(s, control, text, [control]);
          const focus = pickCue(control, f.key?.(s), text, s);
          if (f.also && !focus.menu && !f.ready(s)) focus.highlights = [f.also(s)];
          return { ...focus, dragFrom: area(s).querySelector('[data-assets-reference]') && assetsContent(),
            placementAnchor: focus.menu || p.node, preferLeft: true };
        },
        perform(s) {
          $('#workspace-create-dialog[open]')?.close();
          drawing(s)?.objectIO('pick', null);
          if (!get(s, role)) {
            const a = source ? s.api.create(kind, undefined, {domain: s.keys[source], codomain: s.keys.variety}) : s.api.create(kind);
            remember(s, role, a);
          }
          const p = s.api.openPanel(inputs[kind], s.keys[role], 'side');
          s.panels = s.api.panels();
          for (const item of fields) if (!item.ready(s)) item.set(s);
          s.api.commitInput(p);
          s.assets.set(s.keys[role], s.api.snapshot().assets.find(a => s.api.assetKey(a) === s.keys[role]));
          if (usePicture) {
            const panels = window.MathWorkspaceObjectPanels, view = panels.openOverview('sheaf-view', s.keys[role]);
            if (!shown(view.node)) panels.reveal(view, 'main');
          }
        }
      };
      return step;
    }
    const ciField = (control, value, text) => ({ control, text,
      ready: s => Number(control(s)?.value) === value, set: s => setCI(s, [4], 2) });
    const surface = objectStep('variety', 'variety', 'Variety', [
      subtype('variety', 'complete-intersection', 'Complete intersection'),
      ciField(dimension, 2, 'Set Dimension to 2.'),
      { control: degreesText, ready: s => !ciUnfinished(s), text: 'Set Degrees to 4.', set(s) {
        window.CalculatorInputSettings.syncEditableValue(degreesText(s), '4', { force: true });
        degreesText(s).dispatchEvent(new Event('input', { bubbles: true }));
      } },
      ciField(equations, 1, 'Set Equations to 1.'),
      ciField(s => degrees(s)[0], 4, 'Set Degree 1 to 4.')
    ], s => `${name(s, 'variety')} is a quartic surface in ℙ³.`);
    surface.priority = s => [ciType(s), ...editControls(s)];
    const wedge = field('tangent', '[data-assets-field="differentialWedge"]');
    const tangent = objectStep('tangent', 'sheaf', 'Sheaf', [
      subtype('tangent', 'tangent', 'Tangent sheaf'),
      { control: wedge, ready: s => !data(s, 'tangent').differentialWedge, text: 'Untick Exterior power.', set: s => wedge(s).click() },
      reference('tangent', 'base', 'variety', 'Base variety')
    ], s => `${name(s, 'tangent')} is the tangent sheaf of ${name(s, 'variety')}.`);
    const point = objectStep('point', 'variety', 'Variety', [subtype('point', 'point', 'Point')], s => `${name(s, 'point')} is a point.`);
    const pointMap = objectStep('pointMap', 'map', 'Map', [
      subtype('pointMap', 'ordinary', 'Map of varieties'),
      reference('pointMap', 'domain', 'point', 'Domain'), reference('pointMap', 'codomain', 'variety', 'Codomain')
    ], s => `${name(s, 'pointMap')} maps ${name(s, 'point')} into ${name(s, 'variety')}.`);
    const confirmed = field('pointIdeal', '[data-assets-field="confirmed"]');
    const pointIdeal = objectStep('pointIdeal', 'sheaf', 'Sheaf', [
      subtype('pointIdeal', 'ideal-sheaf', 'Ideal sheaf'), reference('pointIdeal', 'map', 'pointMap', 'Source map'),
      { control: confirmed, ready: s => data(s, 'pointIdeal').confirmed, set: s => confirmed(s).click(),
        text: s => `Confirm that ${name(s, 'pointMap')} is a closed embedding.` }
    ], s => `${name(s, 'pointIdeal')} is the ideal sheaf of ${name(s, 'point')}.`);

    const cardId = { [classes]: 'class-card', [history]: 'class-step-card', [homology]: 'homology-card' };
    const card = (s, role, type) => s.api.assetProperty(type, s.keys[role])?.editor.inspectorShadow.getElementById(cardId[type]);
    const cardTab = (s, role, type) => {
      const id = s.api.assetProperty(type, s.keys[role])?.inspectorHost?.dataset.dockedPanel;
      return id && canvasTab(id);
    };
    const moveHistory = () => $('#class-step-card [data-workspace-card-action="move-area"]',
      $('#workspace-cards [data-asset-card-slot="characteristic-steps"]')?.shadowRoot || null);
    const body = node => node?.querySelector('.card-body');
    const lights = { clearOnPhone: true, protect(s) { return this.unmasked(s); } };
    function propertyStep(role, type, label, doneText) {
      const result = s => card(s, role, type);
      return {
        ...lights, doneText, done: s => !!shown(body(result(s))),
        unmasked: s => [assetsView(), diagram(s)?.body, result(s), cardTab(s, role, type)], growingOutput: () => $('#workspace-cards'),
        workArea: s => [result(s), drawn(s, role)].filter(Boolean),
        waitingHint: `Add ${label} first.`, doneSpotlight: result,
        target(s) {
          const panel = result(s);
          const tab = cardTab(s, role, type);
          if (tab && !shown(panel)) return cue(tab, `Select the ${label} tab to continue.`);
          if (panel) return shown(body(panel)) ? { ...cue(panel, '', undefined, []), outline: [] } : cue($('.card-head', panel), `Expand ${label}.`);
          const key = s.keys[role], tile = assetTile(key), title = name(s, role);
          if (s.api.selected().join() !== key) {
            const picture = drawn(s, role);
            if (shown(picture)) return { ...cue(picture, `${activate()} ${title} in the picture to select it.`, undefined, [picture, tile]),
              highlights: [tile].filter(inWindow) };
            return shown(tile) ? cue(tile, `${activate()} ${title} to select it.`) : assetsCue(title);
          }
          return addPropertyCue('asset:' + type, label, label, `${activate()} Add panel, then tick ${label}.`);
        },
        perform(s) {
          s.api.closePicker();
          s.api.openAssetProperty(type, s.keys[role]);
          if (result(s)?.classList.contains('collapsed')) $('.card-head', result(s)).click();
        }
      };
    }
    const showClasses = (role, doneText) => propertyStep(role, classes, 'Characteristic Classes', doneText);
    const classCard = s => card(s, 'tangent', classes);
    const terms = s => $('select[aria-label="Terms"]', classCard(s));
    const display = {
      ...lights, keepFocus: true, backTo: 'done', placementAnchor: classCard, showDoneOffscreen: true,
      workArea: s => [classCard(s)], unmasked: s => [classCard(s)], growingOutput: classCard,
      enter(s, restored) {
        s.changedTerms = s.changedClass = restored;
        s.displayFocus = null;
        s.ticked = new Set();
        const panel = classCard(s);
        const change = ({target}) => {
          const family = target.dataset.classFamilyToggle;
          if (!display.done(s)) s.displayFocus = family ? $('.sheaf-class-family-picker', panel) : terms(s);
          if (target === terms(s)) s.changedTerms = true;
          if (family) {
            s.changedClass = true;
            if (target.checked) s.ticked.add(family); else s.ticked.delete(family);
          }
        };
        panel.addEventListener('change', change);
        return () => panel.removeEventListener('change', change);
      },
      done: s => s.changedTerms && s.changedClass,
      doneText: s => s.ticked.has('mukai') ? 'v is the Mukai vector.' : s.ticked.has('segre') ? 's is the Segre class.' : 'The results follow your choice.',
      doneSpotlight: s => s.displayFocus || classCard(s),
      target(s) {
        const panel = classCard(s), details = $('details', panel);
        if (!shown(body(panel))) return propertyStep('tangent', classes, 'Characteristic Classes').target(s);
        if (!details.open) return cue($('summary', details), 'Looking for another class? Open Display options.');
        return !s.changedTerms ? cue(terms(s), 'Change Terms.') : cue($('.sheaf-class-family-picker', panel), 'Tick another class.');
      },
      waitingHint: s => display.target(s).text,
      perform(s) {
        const panel = classCard(s);
        $('details', panel).open = true;
        choose(terms(s), 'List by degree');
        const v = $('[data-class-family-toggle="mukai"]', panel);
        if (!v.checked) v.click();
        s.changedClass = true;
      }
    };
    function stepsStep(role, family, doneText) {
      const add = propertyStep(role, history, 'Step by Step');
      const panel = s => card(s, role, history);
      const select = s => $('#workspace-step-family', panel(s));
      const next = s => $('#workspace-step-next', panel(s));
      const families = Array.isArray(family) ? family : [family];
      const choice = families.length > 1;
      const change = s => !families.includes(select(s)?.value);
      const prompt = choice ? 'Choose c or ch.' : family === 'chern' ? 'Set Class to c.' : 'Set Class to ch.';
      const instruction = choice ? 'Choose c or ch, then press Next step until it stops.' : 'Press Next step until it stops.';
      return {
        ...add, keepFocus: true, showDoneOffscreen: true, enter(s) { s.stepsFinished = ''; },
        doneText: choice ? s => change(s) ? prompt : doneText(s) : doneText,
        done(s) {
          if (!add.done(s)) return false;
          if (!change(s) && next(s)?.disabled && panel(s).querySelectorAll('#workspace-steps section').length > 1)
            s.stepsFinished = select(s).value;
          return !!s.stepsFinished;
        },
        doneSpotlight: panel, priority: s => [select(s), next(s)],
        target(s) {
          if (s.stepsFinished || !add.done(s)) return add.target(s);
          if (change(s)) return cue(select(s), prompt);
          return cue(next(s), instruction);
        },
        waitingHint: s => !add.done(s) ? add.waitingHint : choice && change(s) ? prompt : instruction,
        perform(s) {
          if (!add.done(s)) add.perform(s);
          if (select(s).value !== families[0]) choose(select(s), families[0]);
          for (let i = 0; i < 50 && !next(s).disabled; i++) next(s).click();
        }
      };
    }

    const addHomology = propertyStep('variety', homology, 'Variety Homology Classes');
    const curveName = s => get(s, 'curve')?.plainName;
    const product = s => {
      const panel = card(s, 'variety', homology), map = get(s, 'curveMap');
      if (!panel || !map || map.data.domain !== s.keys.curve) return;
      // The product inputs carry plain monomials. The expression table links them to the map's image class.
      const id = map.data.workspaceSheafComplex?.payload?.id || 'workspace-asset-map-' + map.id;
      const image = $('[data-homology-assign-monomial$="_ideal_' + id.replace(/\W/g, '_') + '_image:1"]', panel);
      return image && $('#workspace-products input[data-top-product="' + CSS.escape(image.title + '^2') + '"]', panel);
    };
    const curveResult = s => `${name(s, 'curveIdeal', 'c')} = 1 − [${curveName(s)}], ${name(s, 'curveIdeal', 'ch')} = 1 − [${curveName(s)}] + [p].`;
    const number = {
      ...addHomology, backTo: 'done', keepFocus: true,
      done(s) {
        const box = product(s);
        return addHomology.done(s) && box?.value.trim() === '2' && box.getRootNode().activeElement !== box;
      },
      doneText: curveResult,
      workArea: s => [$('#workspace-products', card(s, 'variety', homology)), card(s, 'curveIdeal', classes)].filter(Boolean),
      doneSpotlight: product,
      unmasked: s => [...addHomology.unmasked(s), card(s, 'curveIdeal', classes)],
      priority: s => [product(s), card(s, 'curveIdeal', classes)?.querySelector('#class-chart')],
      target(s) {
        if (!addHomology.done(s)) return addHomology.target(s);
        const box = product(s);
        return cue(box, box?.value.trim() === '2' ? 'Press Enter or tap outside to save 2.' : `Type 2 next to [${curveName(s)}]².`);
      },
      waitingHint: s => number.target(s).text,
      perform(s) {
        if (!addHomology.done(s)) addHomology.perform(s);
        const box = product(s);
        window.CalculatorInputSettings.syncEditableValue(box, '2', { force: true });
        box.dispatchEvent(new Event('change', { bubbles: true }));
        box.blur();
      }
    };

    const branch = s => draft(s, 'new')?.type === 'ses-term' ? 'sequence' : data(s, 'new').operation || 'pullback';
    const construction = { ...subtype('new', 'map-operation'), text: 'Set Type to Pullback / pushforward or Short exact sequence.',
      ready: s => ['map-operation', 'ses-term'].includes(draft(s, 'new')?.type) };
    const valid = s => !window.MathWorkspaceSheafModel.issues(draft(s, 'new'), [...s.assets.values()]).length;
    const source = s => {
      const map = s.assets.get(data(s, 'new').map);
      if (!map) return '';
      const ends = window.MathWorkspaceSheafModel.endpoints(map, [...s.assets.values()]);
      return branch(s) === 'pullback' ? ends.codomain : ends.domain;
    };
    const fields = objectStep('new', 'sheaf', 'Sheaf', [
      construction,
      { ...reference('new', 'map', 'curveMap'), ready: s => branch(s) === 'sequence' || !!data(s, 'new').map,
        also: field('new', '[data-assets-field="operation"]'), text: s => `Choose Pullback or Pushforward and the map ${name(s, 'curveMap')}.` },
      { control(s) {
          const key = branch(s) === 'sequence' ? data(s, 'new').first ? 'second' : 'first' : 'parent';
          return ref('new', key)(s);
        },
        ready: valid,
        text(s) {
          if (branch(s) === 'sequence') return `Choose two sheaves on ${name(s, 'variety')}.`;
          const base = formula(s.assets.get(source(s)));
          return branch(s) === 'pullback' ? `Choose a sheaf on ${base}.` : `Choose a sheaf on ${base} or press + New sheaf.`;
        },
        set(s) {
          if (branch(s) === 'sequence') {
            reference('new', 'first', 'tangent').set(s);
            reference('new', 'second', 'tangent').set(s);
          } else if (source(s) === s.keys.variety) reference('new', 'parent', 'tangent').set(s);
          else {
            this.control(s).click();
            $('.workspace-reference-option:last-child', options()).click();
          }
        } }
    ], s => `${name(s, 'new')} is on ${formula(s.assets.get(get(s, 'new')?.data.base))}.`);
    const explanation = {
      pullback: 'The classes of a pullback are the pullbacks of the classes.',
      pushforward: 'GRR computes the classes of a pushforward.',
      sequence: 'In an exact sequence ch adds up and c multiplies.'
    };
    // Keep Type, Operation and the classes live while comparing constructions. A change can invalidate the source.
    function compare(step) {
      const compared = s => [...fields.workArea(s), card(s, 'new', classes)].filter(Boolean);
      return {
        ...step, escapeTarget: options,
        done: s => fields.done(s) && step.done(s),
        workArea: s => [...compared(s), ...(step.workArea?.(s) || [])],
        unmasked: s => [...step.unmasked(s), ...compared(s)],
        target: s => !fields.done(s) || options() ? fields.target(s) : { ...step.target(s), dragFrom: assetsContent() },
        waitingHint: s => fields.done(s) ? words(step.waitingHint, s) : fields.waitingHint(s),
        perform(s) { if (!fields.done(s)) fields.perform(s); step.perform?.(s); }
      };
    }

    const beside = () => $('.workspace-inspector')?.getBoundingClientRect().left >= canvasPanes()?.getBoundingClientRect().right;
    const historyPanel = s => card(s, 'pointIdeal', history);
    const historyTab = s => cardTab(s, 'pointIdeal', history);
    const expand = 'Press ↗ to give long formulas more room.';
    const more = {
      ...lights, tip: true, when: beside, skip: historyTab, done: s => !!historyTab(s),
      doneText: 'More room for long formulas.', waitingHint: expand,
      workArea: s => [historyPanel(s)], unmasked: s => [historyPanel(s), historyTab(s)],
      target: s => historyTab(s) ? { ...cue(historyTab(s), ''), outline: [] } : cue(moveHistory(), expand)
    };
    const drag = 'Drag the Overview tab to Panels to see both.';
    const together = s => shown(diagram(s)?.body) && shown(body(card(s, 'new', classes)));
    const both = compare({
      ...lights, tip: true, when: beside, skip: s => together(s) || diagram(s)?.location !== 'main', done: together,
      doneText: 'The Overview and the classes are visible together.', waitingHint: drag,
      unmasked: s => [diagram(s)?.node, card(s, 'new', classes), cardTab(s, 'new', classes)],
      target(s) {
        const p = diagram(s);
        if (together(s)) return { ...cue(p.body, ''), outline: [] };
        if (p.location === 'side') return cue(cardTab(s, 'new', classes), 'Select the Characteristic Classes tab.');
        const side = $('.workspace-inspector');
        return { ...cue(canvasTab(p.id), drag), dropPane: side, areaHint: drag, avoid: [side] };
      }
    });

    const common = { resources: ['complex'], refresh, createKind: 'variety' };
    const output = (role, type) => s => ({ output: card(s, role, type) });
    const main = {
      ...common, id: 'sheaf-classes', title: 'Characteristic classes of a sheaf',
      blurb: 'Build a sheaf on a quartic surface and read off its characteristic classes.',
      steps: [surface, tangent, showClasses('tangent', 'c₁ = 0 and c₂ = 24[p], where [p] is the class of a point.'), display],
      resultTitle: s => `${name(s, 'tangent', 'c')} = 1 + 24[p]. ✨`, readResult: output('tangent', classes),
      walkthroughSteps: [stepsStep('tangent', 'chern', 'c₁ = 0 and c₂ = 24[p].')],
      prepareWalkthrough: s => !tangent.done(s) ? 'Restore the tangent sheaf first.' : undefined,
      result(s) { for (const step of this.steps.slice(0, -1)) step.perform(s); }, showResult() {}
    };
    // Keep the live roles between branches. Only a new curve gets a position.
    const prepare = through => s => {
      const { api, keys } = s;
      function ensure(role, create, matches) {
        const current = get(s, role);
        if (current && (!matches || matches(current))) return;
        const existing = matches && [...s.assets.values()].find(a => !a.isDefault && matches(a));
        remember(s, role, existing || create());
      }
      const sheaf = (type, data) => api.update(api.create('sheaf', '', { base: keys.variety }), { type, data });
      ensure('variety', () => api.createVariety('complete-intersection', { ambientDimension: '3', degrees: '4' }),
        a => a.type === 'complete-intersection' && Number(a.data.ambientDimension) === 3 && Number(a.data.degrees) === 4);
      ensure('tangent', () => sheaf('tangent', { base: keys.variety }),
        a => a.type === 'tangent' && a.data.base === keys.variety && !a.data.differentialWedge);
      const place = through && !get(s, 'curve');
      if (through) {
        ensure('curve', () => api.createVariety('curve', { genus: '2' }));
        ensure('curveMap', () => api.create('map', '', { domain: keys.curve, codomain: keys.variety }));
        if (through === 'curveIdeal') ensure('curveIdeal', () => sheaf('ideal-sheaf', { map: keys.curveMap, confirmed: true }));
      }
      const view = window.MathWorkspaceObjectPanels.openOverview('sheaf-view', keys.variety);
      if (!shown(view.body)) api.moveToMain(view);
      s.panels = api.panels();
      if (place) {
        const editor = drawing(s), layout = editor.captureAssetLayout();
        const base = layout.find(a => a.key === keys.variety).point;
        const line = Math.max(base.y, ...layout.filter(a => s.assets.get(a.key)?.type === 'point').map(a => a.point.y));
        editor.objectIO('layout', [{ id: keys.curve, x: base.x, y: Math.min(.92, line + 80 / 280) }]);
      }
    };
    const post = (role, steps, last, ...tips) => ({
      ...common, parent: main.id, steps: [...steps, last, ...tips],
      // The guided point lesson finishes with Step by Step alone.
      readResult: s => ({ output: card(s, role, classes) || card(s, role, history) }),
      prepareWalkthrough(s) { if (!card(s, role, classes)) return 'Reset to bring back the example.'; },
      result(s) {
        this.prepare(s);
        for (const step of steps) if (!step.tip) step.perform(s);
      },
      showResult(s) {
        s.api.focusPanels([diagram(s)]);
        s.api.select(s.keys[role]);
        showClasses(role, '').perform(s);
      }
    });
    const labelsClear = s => {
      const hit = drawing(s)?.objectIO('arrow-crossing');
      if (hit && (hit.domain === s.keys.point || hit.map === s.keys.pointMap)) return false;
      const labels = pictureLabels(s);
      return ['point', 'pointMap'].every(role => {
        const label = drawn(s, role);
        if (!shown(label)) return true;
        const a = label.getBoundingClientRect();
        return labels.every(other => {
          const b = other.getBoundingClientRect();
          return label === other || a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
        });
      });
    };
    const movePoint = {
      ...lights, tip: true, skip: s => !shown(drawn(s, 'point')) || labelsClear(s), done: labelsClear,
      doneText: 'The arrow moves along.', waitingHint: 'Drag the point.',
      workArea: pictureLabels, unmasked: s => [diagram(s).body], placementAnchor: s => diagram(s).body,
      target: s => cue(drawn(s, 'point'), `Drag ${name(s, 'point')} until the labels are clear.`)
    };
    const pointResult = s => `${name(s, 'pointIdeal', 'ch')} = 1 − [p].`;
    const pointSteps = stepsStep('pointIdeal', 'character', s => {
      const x = get(s, 'variety'), p = get(s, 'point'), f = get(s, 'pointMap');
      const surface = formula({ name: `\\mathcal{O}_{${x.name}}`, plainName: `𝒪_{${x.plainName}}` }, 'ch');
      const image = formula({ name: `R{${f.name}}_*\\mathcal{O}_{${p.name}}`, plainName: `R${f.plainName}_*𝒪_${p.plainName}` }, 'ch');
      return `${name(s, 'pointIdeal', 'ch')} = ${surface} − ${image}.`;
    });
    const idealPoint = {
      ...post('pointIdeal', [point, pointMap, movePoint, pointIdeal], pointSteps, more),
      id: 'ideal-sheaf-classes', title: 'The ideal sheaf of a point',
      prepare: prepare(), resultTitle: pointResult, walkthroughSteps: [pointSteps]
    };
    const curveClasses = showClasses('curveIdeal', s => `${name(s, 'curveIdeal', 'c')} still contains [${curveName(s)}]².`);
    const curveSteps = stepsStep('curveIdeal', ['chern', 'character'], s => {
      const c = get(s, 'curve'), f = get(s, 'curveMap');
      const term = formula({ name: `\\tfrac12 {${f.name}}_*c_1(${c.name})`, plainName: `½${f.plainName}_*c₁(${c.plainName})` });
      if (s.stepsFinished === 'character') return `−${term} = [p], because ${name(s, 'curve')} has genus 2.`;
      const square = formula({ name: `\\tfrac12 [${c.name}]^2`, plainName: `½[${c.plainName}]²` });
      return `${square} = [p] and ${term} = −[p] cancel.`;
    });
    const extra = {
      ...post('curveIdeal', [curveClasses], number), id: 'class-extra-information', title: 'The ideal sheaf of a curve',
      prepare: prepare('curveIdeal'), walkthroughSteps: [curveSteps],
      resultTitle: s => `With [${curveName(s)}]² = 2[p]: ${name(s, 'curveIdeal', 'c')} = 1 − [${curveName(s)}].`,
      result(s) { this.prepare(s); number.perform(s); }
    };
    const constructions = {
      ...post('new', [fields], compare(showClasses('new', s => explanation[branch(s)])), both),
      id: 'new-sheaves', title: 'New sheaves from old ones', createKind: 'sheaf',
      prepare: prepare('curveMap'), walkthroughSteps: [stepsStep('new', 'character', explanation.pullback)],
      resultTitle: s => `${name(s, 'new', 'c')} = 1, ${name(s, 'new', 'ch')} = 2.`, finishedTitle: s => explanation[branch(s)]
    };
    return [main, idealPoint, extra, constructions];
  }

  function matrixLessons() {
    const magic = '16 3 2 13; 5 10 11 8; 9 6 7 12; 4 15 14 1';
    const basis = '2 1; 1 4', jordan = '0 1 0 0; 0 0 1 0; 0 0 0 1; 0 0 0 0';
    const rows = text => text.split('; ').map(row => row.split(' '));
    const matrix = s => s.assets.get(s.keys.A);
    const entries = s => matrix(s).data.entries;
    const ring = s => s.assets.get(matrix(s)?.data.field);
    const field = s => ring(s)?.data || matrix(s)?.data;
    const panel = (s, type, key = s.keys.A) => s.panels.find(p => !p.closed && p.definition.id === type
      && (p.computation?.refs.matrix || p.assetKey) === key);
    const view = s => panel(s, 'matrix-view'), input = s => panel(s, 'matrix-input');
    const grid = s => native(view(s), 'matrix-grid');
    const cell = (s, r, c) => grid(s)?.querySelector(`[data-row="${r}"][data-col="${c}"]`);
    const modifyControl = (s, selector) => input(s)?.activeRenderer?.editor.inspectorShadow.querySelector(selector);
    const preset = (s, name) => modifyControl(s, `[data-preset="${name}"]`);
    const open = s => s.api.openPanel('matrix-view', s.keys.A, 'main');
    const modify = s => s.api.openPanel('matrix-input', s.keys.A, 'side');
    const ringPanel = s => panel(s, 'field-input', matrix(s)?.data.field);
    const editRing = s => input(s)?.selectors.find(item => item.spec.id === 'field')?.editButton;
    const ringLabel = s => window.MathWorkspaceObjects.fieldLabel(field(s));
    const computation = s => panel(s, 'matrix-computation');
    const operation = s => native(computation(s), 'operation-select');
    const calculate = s => native(computation(s), 'compute-operation');
    const output = s => native(computation(s), 'operation-output');
    function resultBlock(s) {
      const out = output(s), parts = out?.querySelectorAll('.matrix-result-block');
      return parts?.[operation(s).value === 'bruhat' ? 1 : parts.length - 1] || out;
    }
    const presets = s => modifyControl(s, '.matrix-preset-buttons');
    const picture = s => [view(s)?.body].filter(Boolean);
    // A recovery cue (e.g. ⚂ after a singular inverse) opens its whole block for as long as it is needed.
    function blocks(s, mask) {
      const area = picture(s), target = this.target(s).element;
      const buttons = presets(s), edit = editRing(s), p = ringPanel(s);
      if (this.withPresets || buttons?.contains(target)) area.push(buttons);
      if (this.withComputation) area.push(operation(s)?.closest('.card-body'));
      if (p && (this.withRing || this.withComputation || target === p.coefficientType)) area.push(...ringArea(p, mask));
      if (!p && (this.withRing || target === edit)) area.push(edit);
      return area.filter(Boolean);
    }
    // Name is a separate row above Type. Light the intervening space between Type and its fields too.
    function ringArea(p, mask) {
      const type = labelOf(p.coefficientType);
      return mask ? [pictureRing(p.controls, () => ({
        ...p.controls.getBoundingClientRect().toJSON(), top: type.getBoundingClientRect().top
      }))] : [type, ...Object.values(p.fieldRows)];
    }
    const bright = {
      clearOnPhone: true, workArea: picture,
      unmasked(s) { return this.workArea(s, true); },
      protect(s) { return this.unmasked(s); },
      priority: s => [grid(s), operation(s), calculate(s), resultBlock(s)]
    };
    const unsupported = s => window.MathWorkspaceRings.matrixUnsupported(field(s));
    const invalid = s => view(s)?.computation?.status === 'invalid' || computation(s)?.computation?.status === 'invalid'
      || !!grid(s)?.closest('.matrix-display-output')?.querySelector('.matrix-display-error:not([hidden])');
    const badEntries = 'These entries make no sense in this ring. Press ⚂.';
    const changed = s => JSON.stringify(entries(s)) !== s.initialEntries;
    function rememberEntries(s) { s.initialEntries = JSON.stringify(entries(s)); }
    const reset = 'Reset to bring back the example.';
    function refresh(s) {
      for (const [key, a] of s.assets) {
        if (a.kind === 'matrix') s.keys.A ||= key;
        if (a.kind === 'lattice' && !a.isDefault) s.keys.L ||= key;
      }
    }
    function setMatrix(s, text) {
      const values = typeof text === 'string' ? rows(text) : text;
      s.api.update(matrix(s), { data: { ...matrix(s).data, entries: values, rows: values.length, cols: values[0].length } });
    }
    const equals = (s, text) => entries(s).map(row => row.map(Number).join(' ')).join('; ') === text;
    const needsDisplay = s => !shown(grid(s)) && view(s)?.computation?.status !== 'invalid';
    const display = (s, control, text, emphasis) => view(s)
      ? panelCue(view(s), control, text, 'A · Matrix Display', emphasis) : openDiagramCue(s, s.keys.A, 'A', true);
    const matrixEditor = (s, control, text, role = 'A') =>
      editorCue(s, s.keys[role], role, role === 'A' ? input(s) : lattice.input(s), control, text);
    const show = {
      ...bright, done: s => shown(grid(s)),
      target: s => shown(grid(s)) ? cue(grid(s), '', undefined, []) : display(s, grid(s), ''),
      avoid: () => [canvasPanes()], doneSpotlight: grid, waitingHint: 'Open A first.', perform: open
    };
    const editing = { ...bright, workArea: blocks, keepFocus: true, backTo: 'done',
      waitingHint: 'Change the entries of A first.', doneSpotlight: grid };
    function paste(text, doneText) {
      return {
        ...editing, done: s => equals(s, text), doneText,
        target: s => display(s, grid(s), `Copy ${text}, ${activate().toLowerCase()} an entry of A and paste.`, { code: text }),
        perform: s => setMatrix(s, text)
      };
    }
    // Compare canonical scalars, including complex and fractional entries typed by hand.
    function symmetric(s, skew) {
      const editor = view(s)?.propertyRenderer?.editor;
      let a;
      try {
        a = entries(s).map(row => row.map(value => editor.objectIO('number', { field: field(s), value }).text.replace(/ /g, '')));
      } catch { return false; }
      const negative = x => x === '0' ? x : x.replace(/(^|[+-])([^+-]+)/g, (_, sign, n) => (sign === '-' ? '+' : '-') + n).replace(/^\+/, '');
      return a.some((row, i) => row.some((x, j) => i !== j && x !== '0')) &&
        a.every((row, i) => row.length === a.length && row.every((x, j) => x === (skew ? negative(a[j][i]) : a[j][i])));
    }
    const seeded = '0 1 0 0; 0 0 0 0; 0 0 0 0; 0 0 0 0';
    const onlySeed = s => entries(s).every((row, i) => row.every((x, j) => i === 0 && j === 1 || Number(x) === 0));
    const square = s => matrix(s) && entries(s).length && entries(s).every(row => row.length === entries(s).length);
    const block = (s, corner = 0) => square(s) && entries(s).every((row, i) => row.every((x, j) =>
      Number(x) === (j === i + 1 ? 1 : i === row.length - 1 && j === 0 ? corner : 0)));
    function presetStep(names, instruction, done, doneText, example) {
      const target = s => {
        if (!input(s)) return matrixEditor(s);
        if (needsDisplay(s) && input(s).location !== 'main') return display(s, grid(s), '');
        const [first, second] = names;
        if (second === 'cyclic') {
          if (entries(s).length === 1) return matrixEditor(s, preset(s, first), 'Press 0.');
          if (done(s) || onlySeed(s) && Number(entries(s)[0][1]) === 1) return matrixEditor(s, preset(s, second), 'Press Cyc.');
        }
        if (first === 'zero' && onlySeed(s) && cell(s, 0, 1))
          return display(s, cell(s, 0, 1), 'Type 1 in row 1, column 2.');
        return first === 'random' && !equals(s, magic) ? matrixEditor(s, preset(s, second), 'Press Sym.')
          : matrixEditor(s, preset(s, first), instruction);
      };
      return {
        ...editing, withPresets: true, done, doneText, target, doneSpotlight: s => target(s).element,
        perform(s) { if (!input(s)) modify(s); setMatrix(s, typeof example === 'function' ? example(s) : example); }
      };
    }
    function ringCue(s, text) {
      const p = ringPanel(s);
      if (unsupported(s)) text = 'SageMath handles this ring. Here, choose another Type.';
      return p ? panelCue(p, p.coefficientType, text, 'R · Modify') : matrixEditor(s, editRing(s), text);
    }
    function diceCue(s, text) {
      if (unsupported(s)) return ringCue(s);
      if (input(s) && needsDisplay(s) && input(s).location !== 'main') return display(s, grid(s), '');
      return matrixEditor(s, preset(s, 'random'), invalid(s) ? badEntries : text);
    }
    function changeRing(s, dataType) {
      s.api.update(ring(s), { data: { ...field(s), dataType } });
    }
    const ringStep = {
      ...editing, withRing: true,
      enter(s, restored) { if (!restored) s.initialRing = ringLabel(s); },
      done: s => ringLabel(s) !== s.initialRing && !unsupported(s) && !invalid(s) && ringPanel(s)?.message?.dataset.state !== 'error',
      doneText: s => 'A is now over ' + ringLabel(s) + '.',
      target: s => invalid(s) ? diceCue(s, badEntries) : ringCue(s, 'Edit R and choose any other Type.'),
      doneSpotlight: s => ringPanel(s)?.coefficientType || grid(s),
      waitingHint: s => ringStep.target(s).text,
      perform: s => changeRing(s, field(s).dataType === 'complex' ? 'real' : 'complex')
    };
    const randomStep = {
      ...editing, withRing: true, withPresets: true, enter: rememberEntries,
      done: s => changed(s) && !invalid(s) && !unsupported(s),
      target: s => diceCue(s, 'Press ⚂.'), doneSpotlight: s => preset(s, 'random') || grid(s),
      doneText: s => 'Random entries of ' + ringLabel(s) + '. Change R and press ⚂ again.',
      waitingHint: s => randomStep.target(s).text,
      perform(s) { if (!input(s)) modify(s); preset(s, 'random').click(); }
    };
    const walkthroughSteps = [
      paste(magic, 'A takes the size of what you paste.'),
      presetStep(['random', 'symmetric'], 'Press ⚂ for random entries, then Sym.', s => symmetric(s, false),
        'Sym copies the upper half to the lower half.', '1 2 3 4; 2 3 4 5; 3 4 5 6; 4 5 6 7'),
      presetStep(['antisymmetric'], 'Press Asym.', s => symmetric(s, true),
        'Asym changes the signs below the diagonal and puts 0 on it.', '0 2 3 4; -2 0 4 5; -3 -4 0 6; -4 -5 -6 0'),
      presetStep(['zero'], 'Press 0, then type 1 in row 1, column 2.', s => equals(s, seeded), 'Cyc will repeat it.', seeded),
      presetStep(['cyclic'], 'Press Cyc.', s => equals(s, jordan),
        'Cyc repeats the first row and column along the diagonals: a Jordan block.', jordan),
      ringStep, randomStep
    ];
    const main = {
      id: 'matrix', title: 'Enter a matrix', createKind: 'matrix', resources: ['matrix'], refresh,
      blurb: 'Fill a matrix with a few clicks: symmetric, antisymmetric, a Jordan block, or pasted text, over any ring.',
      resultTitle: 'A Jordan block in three clicks. ✨', resultInstruction: 'Change the top-left entry and press Cyc again.',
      steps: [{
        ...bright, clearOnPhone: false, done: s => !!matrix(s), doneSpotlight: assetsView, doneText: 'A starts as the 5 × 5 identity.', detour: createDetour,
        target: s => createObjectCue('matrix', 'Matrix', 'Matrix', 'a Matrix', true, !!matrix(s)),
        avoid: () => [assetsView()], waitingHint: 'Create a Matrix first.',
        perform(s) {
          s.keys.A = s.api.assetKey(s.api.create('matrix'));
          modify(s);
          $('#workspace-create-dialog[open]')?.close();
        }
      }, show, ...walkthroughSteps], walkthroughSteps,
      result(s) { s.keys.A = s.api.assetKey(s.api.create('matrix', '', { entries: rows(jordan) })); },
      showResult(s) { modify(s); open(s); },
      readResult: s => ({ output: grid(s) }),
      prepareWalkthrough: s => !matrix(s) ? reset : undefined
    };
    const post = { parent: 'matrix', resources: ['matrix'], refresh, prepareWalkthrough: main.prepareWalkthrough };

    // A failed Compute can be uncomputed or stale. Only a successful result needs 'current'.
    function report(s) {
      const p = computation(s);
      const value = p?.propertyRenderer?.editor.objectIO('blocks');
      if (value?.error) return value;
      return p?.computation?.status === 'current' ? value : null;
    }
    const explanations = {
      transpose: 'Row 1 of A is column 1 of Aᵀ.',
      inverse: 'Multiply it by A and you get the identity.',
      power: 'Change n and press Compute again.',
      exp: 'exp(A) is always invertible: its inverse is exp(−A).',
      rcf: 'R needs no eigenvalues, so it exists over every field.',
      bruhat: 'A = B₁ωB₂: B₁ and B₂ are upper triangular, and ω has at most one 1 in each row and column.',
      qr: 'Q is unitary and R is upper triangular.',
      svd: 'Σ holds the singular values of A.',
      polar: 'U is unitary and P is positive semidefinite.'
    };
    function explain(s) {
      const result = report(s);
      if (!result?.blocks) return;
      if (result.operation !== 'jordan') return explanations[result.operation];
      const j = result.blocks.find(b => b.title === 'J').entries;
      return j.every((row, i) => row.every((x, k) => i === k || Number(x) === 0))
        ? 'J is diagonal, as for almost every complex matrix.' : 'J is not diagonal: an eigenvalue repeats.';
    }
    function addComputation(s) {
      if (s.api.selected().join() !== s.keys.A) {
        const tile = assetTile(s.keys.A);
        return shown(tile) ? cue(tile, activate() + ' A to select it.') : assetsCue('A');
      }
      return addPropertyCue('matrix-computation', 'Matrix Computation', 'Matrix Computation', 'Press Add panel and choose Matrix Computation.');
    }
    const calculation = {
      ...bright, keepFocus: true, workArea: blocks, withComputation: true,
      growingOutput: s => computation(s)?.node || $('#workspace-cards'),
      doneSpotlight: resultBlock,
      done(s) {
        const result = report(s);
        return !!result?.blocks && !invalid(s) && (!this.operation || result.operation === this.operation && this.ready(s));
      },
      target(s) { return calculationCue(s, this); },
      perform(s) {
        s.api.closePicker();
        const p = computation(s) || s.api.openPanel('matrix-computation', s.keys.A, 'side');
        this.prepare?.(s);
        choose(native(p, 'operation-select'), this.operation || 'transpose');
        native(p, 'compute-operation').click();
      }
    };
    function calculationStep(options) {
      return { ...calculation, ...options, waitingHint: s => calculationCue(s, options).text };
    }
    function calculationCue(s, step) {
      if (invalid(s) || unsupported(s)) return diceCue(s, badEntries);
      const p = computation(s);
      if (!p) return addComputation(s);
      const result = report(s), error = result?.error;
      if (error === 'The matrix is singular.') return diceCue(s, 'A is singular, so it has no inverse. Press ⚂ and Compute again.');
      if (error?.includes('not available over')) return ringCue(s, 'This operation needs ℂ. Edit R, or choose another operation.');
      const before = step.beforeCompute?.(s);
      if (before) return before;
      if (needsDisplay(s) && p.location !== 'main' && input(s)?.location !== 'main') return display(s, grid(s), '');
      const op = step.operation, change = op && operation(s).value !== op;
      const text = error ? 'Read the message in the panel and try again.'
        : !op ? 'Choose any operation and press Compute.' : !change ? 'Press Compute.'
        : op === 'jordan' ? 'Choose Jordan decomposition and press Compute.' : 'Choose Bruhat decomposition and press Compute.';
      const next = panelCue(p, change ? operation(s) : calculate(s), text, 'Matrix Computation');
      return { ...next, outline: [next.element], place: result?.blocks ? 'see the result' : 'continue' };
    }
    const jordanExample = s => entries(s).map((_, i, a) => a.map((_, j) => j === i + 1 ? '1' : '0'));
    const buildBlock = presetStep(['zero', 'cyclic'], 'Press 0, type 1 in row 1, column 2, then press Cyc.',
      s => block(s), 'Now A is a single Jordan block.', jordanExample);
    const jordanSteps = [buildBlock, calculationStep({
      operation: 'jordan',
      beforeCompute: s => !block(s) && !block(s, 1) && buildBlock.target(s),
      ready: s => block(s) || block(s, 1),
      doneText(s) {
        const n = entries(s).length, ordinal = n + (['', 'st', 'nd', 'rd'][n] || 'th');
        return block(s, 1) ? 'Now all eigenvalues differ: they are the ' + ordinal + ' roots of unity.'
          : 'One block: the only eigenvalue is 0. Change the bottom-left entry to 1 and press Compute again.';
      },
      prepare(s) { if (!block(s) && !block(s, 1)) setMatrix(s, jordanExample(s)); }
    })];
    const corner = s => cell(s, entries(s).length - 1, 0);
    const zeroCorner = s => Number(entries(s).at(-1)[0]) === 0;
    const bruhatSteps = [calculationStep({
      operation: 'bruhat',
      beforeCompute: s => !zeroCorner(s) && display(s, corner(s), 'Change the bottom-left entry to 0, then press Compute.'),
      ready: zeroCorner,
      doneText: 'With 0 in that corner, ω cannot be anti-diagonal.',
      prepare(s) { setMatrix(s, entries(s).map((row, i, a) => i === a.length - 1 ? ['0', ...row.slice(1)] : row)); }
    }), calculationStep({
      operation: 'bruhat', enter: rememberEntries, withPresets: true,
      beforeCompute: s => !changed(s) && diceCue(s, 'Press ⚂, then Compute.'),
      ready: changed,
      doneText(s) {
        if (field(s).dataType !== 'finite-field') return 'Over an infinite field, almost every matrix gives the anti-diagonal ω.';
        const p = field(s).finiteFieldPrime, percent = Math.round(100 * (1 - 1/p) ** entries(s).length);
        return 'Over ' + ringLabel(s) + ' about ' + percent
          + '% of random matrices give the anti-diagonal ω. Over ℂ almost all do.';
      },
      prepare: randomStep.perform
    })];
    const operations = {
      ...post, id: 'matrix-operations', title: 'Common matrix operations',
      finishedTitle: 'Now you can compute with a matrix. ✨', restartTitle: 'Try another operation',
      resultTitle: 'A = B₁ωB₂ is a Bruhat decomposition over 𝔽₇.',
      result(s) { this.example.result(s, true); },
      showResult(s) {
        main.showResult(s);
        calculationStep({ operation: 'bruhat' }).perform(s);
      },
      walkthroughSteps: [bruhatSteps[1]],
      readResult: s => ({ output: output(s), above: true }),
      example: {
        result(s, invertible = false) {
          const row = () => Array.from({ length: 4 }, () => String(Math.floor(Math.random() * 7)));
          const det = a => a.length ? a[0].reduce((sum, x, i) =>
            sum + (-1) ** i * x * det(a.slice(1).map(r => r.filter((_, j) => j !== i))), 0) : 1;
          let entries;
          do { entries = Array.from({ length: 4 }, row); } while (invertible && det(entries) % 7 === 0);
          s.keys.A = s.api.assetKey(s.api.create('matrix', '', { dataType: 'finite-field', finiteFieldPrime: 7, entries }));
        },
        showResult: main.showResult
      },
      prepareWalkthrough: s => !square(s) ? reset : undefined,
      steps: [calculationStep({
        doneText: explain,
        branch: s => ({ jordan: jordanSteps, bruhat: bruhatSteps })[operation(s)?.value] || []
      })]
    };

    const lattice = sceneLesson('L', 'lattice', 'L', 'Lattice');
    const basisSlot = s => lattice.input(s)?.selectors.find(item => item.spec.id === 'matrix');
    const basisSelect = s => basisSlot(s)?.select;
    const fit = s => s.api.panelsFit('matrix-view', 'geometry-view');
    const pair = openPair({ key: s => s.keys.A, displayName: () => 'A', tabName: 'Matrix Display', view, open, openStep: show, result: picture }, lattice, fit);
    const columns = s => lattice.control(`[data-scene-asset="${s.keys.A}"][data-layer-control="visible"]`)(s);
    const pictures = s => [...picture(s), ...lattice.result(s)];
    const latticePriority = s => [grid(s), lattice.canvas(s), labelOf(columns(s))];
    const basisSource = s => shown(basisSlot(s)?.row) ? basisSlot(s).row : assetsView();
    const basisArea = s => [...picture(s), basisSource(s)].filter(Boolean);
    const besideLattice = s => [...picture(s), ...(!fit(s) ? [canvasTab(view(s)?.id), tabOf(s, lattice)] : [])].filter(Boolean);
    const latticeArea = s => [...besideLattice(s), lattice.control('.workspace-native-surface')(s)].filter(Boolean);
    const withLattice = { workArea: latticeArea, unmasked: latticeArea, protect: pictures, priority: latticePriority };
    const numericRing = s => ['complex', 'real', 'rational', 'integer'].includes(field(s).dataType);
    function determinant(s) {
      const a = entries(s).map(row => row.map(Number));
      if (a.length !== 2 || !a.every(row => row.length === 2 && row.every(Number.isInteger))) return;
      return a[0][0] * a[1][1] - a[0][1] * a[1][0];
    }
    const detText = s => 'det A = ' + String(determinant(s)).replace('-', '−');
    const useIntegers = 'Use a 2 × 2 matrix of integers.';
    function density(s) {
      const d = determinant(s);
      if (d == null) return useIntegers;
      if (!d) return entries(s).every(row => row.every(x => Number(x) === 0)) ? 'A = 0: L is only the origin.'
        : 'det A = 0: the columns are parallel, so L lies on one line.';
      return detText(s) + (Math.abs(d) === 1 ? ': L is all of ℤ².' : ': L contains 1 in ' + Math.abs(d) + ' integer points.');
    }
    // A previous ring's entries (e.g. t in ℚ(t)) can hide the grid after the switch to ℂ.
    const latticeRing = {
      ...editing, withRing: true, when: s => !numericRing(s),
      done: s => numericRing(s) && !invalid(s),
      target: s => numericRing(s) && invalid(s) ? diceCue(s, badEntries) : ringCue(s, 'Edit R and set Type to Complex numbers.'),
      waitingHint: s => latticeRing.target(s).text, doneSpotlight: s => ringPanel(s)?.coefficientType || grid(s),
      perform: s => changeRing(s, 'complex')
    };
    const pasteBasis = paste(basis);
    const latticeLesson = {
      ...post, id: 'matrix-lattice', title: 'Invertible matrices as lattices', createKind: 'lattice', resources: ['matrix', 'slice'],
      resultTitle: density,
      result(s) {
        s.keys.A = s.api.assetKey(s.api.create('matrix', '', { dataType: 'integer', entries: rows('2 1; 0 2') }));
        this.steps[2].perform(s);
      },
      showResult: pair.perform,
      readResult: s => ({ output: lattice.canvas(s), above: true }),
      // Without L the lesson starts from the matrix lesson.
      prepareWalkthrough: s => !matrix(s) || lattice.record(s) && (!lattice.view(s) || !columns(s)) ? reset : undefined,
      get walkthroughSteps() { return [this.steps[4]]; },
      steps: [
        latticeRing,
        {
          ...pasteBasis, done: s => latticeRing.done(s) && pasteBasis.done(s),
          target: s => latticeRing.done(s) ? pasteBasis.target(s) : latticeRing.target(s)
        },
        {
          done: s => lattice.record(s)?.data.basisMode === 'matrix-object' && lattice.record(s).data.matrix === s.keys.A,
          doneText: 'The columns of A span L.', waitingHint: 'Choose A as the basis matrix.',
          target: s => !lattice.record(s) ? lattice.createStep.target(s)
            : matrixEditor(s, basisSelect(s), 'Set Basis matrix to A.', 'L'),
          workArea: basisArea, unmasked: basisArea, doneSpotlight: basisSelect,
          protect: basisArea, priority: s => [grid(s), basisSelect(s)],
          avoid: s => [basisSource(s)], clearOnPhone: true,
          perform(s) {
            const data = { ambientDimension: 2, basisMode: 'matrix-object', matrix: s.keys.A };
            if (!lattice.record(s)) lattice.create(s, data);
            else s.api.update(lattice.record(s), { data: { ...lattice.record(s).data, ...data } });
            $('#workspace-create-dialog[open]')?.close();
          }
        },
        { ...pair, ...withLattice,
          doneText: density, doneSpotlight: lattice.canvas },
        lattice.options({
          done: s => !!columns(s)?.checked, doneText: 'The two arrows are the columns of A.',
          target: s => lattice.visible(s) ? lattice.layerCue(s, columns(s), 'Tick A in Display options to see its columns.')
            : panelCue(lattice.view(s), lattice.canvas(s), '', 'L'),
          waitingHint: 'Tick A in Display options first.', perform: s => columns(s).click(),
          protect: s => [...pictures(s), lattice.summary(s), labelOf(columns(s))], priority: latticePriority
        }, besideLattice),
        {
          ...editing, ...withLattice, done: s => Math.abs(determinant(s)) === 1,
          doneText: s => detText(s) + ': now L is all of ℤ², and A⁻¹ has integer entries too.',
          doneSpotlight: s => shown(grid(s)) ? cell(s, 1, 1) : lattice.canvas(s),
          target(s) {
            const text = equals(s, basis) ? 'Change 4 to 1.' : this.waitingHint(s);
            return display(s, cell(s, 1, 1) || grid(s), text);
          },
          waitingHint: s => determinant(s) == null ? useIntegers
            : (determinant(s) ? detText(s) + '.' : density(s)) + ' Try to reach 1 or −1.',
          perform: s => setMatrix(s, '2 1; 1 1')
        }
      ]
    };

    const io = id => $('#workspace-io-' + id);
    const exportTab = () => $('[data-workspace-io-tab="export"]');
    const format = () => io('format').value;
    const exported = s => window.MathWorkspaceIO.casName(matrix(s), format());
    const selected = s => io('exporter').value === s.keys.A;
    const supported = s => selected(s) && ['sage', 'macaulay2', 'python'].includes(format());
    function exportCue(control, text) {
      if (!shown(io('card'))) {
        const tab = canvasTab('dock:workspace-io-card');
        if (tab) return cue(tab, 'Select the Import / Export tab.');
        return addPropertyCue('importExport', 'Import / Export', 'Import / Export', 'Press Add panel and choose Import / Export.', 'card-key');
      }
      if (io('card').classList.contains('collapsed')) return cue(io('head'), 'Expand Import / Export.');
      if (io('export-panel').hidden) return cue(exportTab(), 'Choose the Export tab.');
      return cue(control, text);
    }
    const exportPanel = () => io('export-panel');
    const link = () => io('sagecell');
    const exportArea = {
      ...bright, keepFocus: true,
      workArea: s => [...picture(s), exportPanel(), s.restoreTab].filter(Boolean),
      priority: s => [grid(s), io('output')]
    };
    const contentText = 'In Import / Export, set Export content to A.';
    const contentCue = () => exportCue(io('exporter'), contentText);
    // The workspace checkpoint saves this card's position but not the export tab or selections.
    function enterExport(id, ...buttons) {
      return s => {
        const history = s.exportChoices ||= {};
        const saved = history[id];
        if (saved) {
          choose(io('exporter'), saved.key);
          choose(io('format'), saved.format);
          if (saved.importing && !exportPanel().hidden) {
            s.restoreTab = $('[data-workspace-io-tab="import"]');
            queueMicrotask(() => { s.restoreTab.click(); delete s.restoreTab; });
          }
        } else history[id] = { key: io('exporter').value, format: format(), importing: exportPanel().hidden };
        if (id === 'exporter') delete history.format;
        if (id === 'format') delete history.action;
        s.usedFormat = null;
        const used = e => {
          if (selected(s) && (e.type === 'click' || e.button === 1)) s.usedFormat = format();
        };
        for (const control of buttons) io(control).addEventListener('click', used);
        if (buttons.includes('sagecell')) link().addEventListener('auxclick', used);
        return () => {
          for (const control of buttons) io(control).removeEventListener('click', used);
          link().removeEventListener('auxclick', used);
        };
      };
    }
    const pasteInto = {
      latex: 'Paste it into your LaTeX document.', mathematica: 'Paste it into Mathematica.',
      matlab: 'Paste it into MATLAB.', rows: 'You can paste it anywhere now.'
    };
    const copySteps = [{
      ...exportArea, enter: enterExport('action', 'copy'),
      done: s => selected(s) && !!pasteInto[format()] && s.usedFormat === format(),
      target: s => !selected(s) ? contentCue() : !pasteInto[format()] ? exportCue(io('format'), 'Choose LaTeX, Mathematica, MATLAB or Rows.')
        : exportCue(io('copy'), 'Press Copy.'),
      doneText: () => pasteInto[format()], doneSpotlight: () => io('copy'), waitingHint: 'Press Copy first.',
      perform(s) { s.usedFormat = format(); }
    }];
    function sageCue(s) {
      if (!selected(s)) return contentCue();
      if (!supported(s)) return exportCue(io('format'), 'Choose SageMath, Macaulay2 or Python.');
      if (link().hidden) return display(s, grid(s), 'Check the entries of A before exporting.');
    }
    const sageSteps = [{
      ...exportArea, enter: enterExport('action', 'sagecell'),
      done: s => supported(s) && s.usedFormat === format(), doneSpotlight: link,
      waitingHint: 'Open the code in SageMathCell first.',
      target: s => sageCue(s) || exportCue(link(), 'Press Open in SageMathCell. It opens in a new tab.'),
      perform(s) { s.usedFormat = format(); }
    }, {
      ...exportArea, tip: true, done: () => false,
      target(s) {
        const recover = sageCue(s);
        if (recover) return recover;
        const name = exported(s), square = name + '*' + name;
        const code = format() !== 'python' ? square : field(s).dataType === 'finite-field'
          ? 'print((' + square + ').applyfunc(lambda x: x % p))' : 'print(' + square + ')';
        return cue(link(), 'In SageMathCell, add the line ' + code + ' and press Evaluate.', { code });
      }
    }];
    const exportLesson = {
      ...post, id: 'matrix-export', title: 'Compute with A in other software',
      resultTitle: 'The Jordan block A in SageMath.',
      result: main.result,
      showResult(s) {
        open(s);
        for (const step of this.steps) step.perform(s);
      },
      readResult: () => ({ output: io('output'), above: true }),
      walkthroughSteps: [sageSteps[0]],
      steps: [{
        ...exportArea, enter: enterExport('exporter'), done: selected, target: contentCue,
        doneText: 'Any object can be exported here.', doneSpotlight: () => io('exporter'), waitingHint: contentText,
        perform(s) {
          if (io('card').classList.contains('collapsed')) io('head').click();
          if (exportPanel().hidden) exportTab().click();
          choose(io('exporter'), s.keys.A);
        }
      }, {
        ...exportArea, enter: enterExport('format', 'copy', 'download'),
        done: s => selected(s) && (!!format() || s.usedFormat === format()),
        target: s => selected(s) ? exportCue(io('format'), 'Choose any format.') : contentCue(),
        waitingHint: 'Choose a format, or press Copy or Download.', doneSpotlight: () => io('format'),
        doneText(s) {
          if (!format() || format() === 'json') return 'This text holds all of A. Import brings it back.';
          if (format() === 'latex') return 'This is A in LaTeX.';
          if (format() === 'rows') return 'One line for each row of A.';
          return 'This code defines ' + exported(s) + '.';
        },
        branch: s => supported(s) ? sageSteps : pasteInto[format()] ? copySteps : [],
        perform() { choose(io('format'), 'sage'); }
      }]
    };
    return [main, operations, latticeLesson, exportLesson];
  }

  const [knots, pd, jacobian] = knotLessons();
  const tutorials = [{
    id: 'young-lr',
    title: 'Littlewood–Richardson product of Young diagrams',
    blurb: 'Multiply the Schur functions for λ = (3,1) and μ = (2). The Littlewood–Richardson rule tells you which partitions appear and how often.',
    resultTitle: 'λ ⊗ μ splits into five pieces. ✨',
    resources: ['double-young', 'young'],
    walkthroughSteps,
    prepareWalkthrough(state) {
      if (!parts.every(part => asset(state, part)?.type === 'partition')) return copy.missingDiagrams;
      if (!walkPanels(state).some(canDraw) || !lrPanel(state)) return copy.missingPanels;
      state.reshapeRevisions = operandKeys(state).map(state.api.youngRowsRevision);
    },
    refresh(state) {
      for (const part of parts) {
        if (!asset(state, part)) delete state.keys[part.role];
      }
      const next = parts.find(part => !asset(state, part));
      for (const [key, record] of state.assets) {
        if (next && !state.keys[next.role] && !state.seen.has(key) && record.kind === 'young' && record.type === 'partition') {
          state.keys[next.role] = key;
        }
        state.seen.add(key);
      }
    },
    steps: [
      ...parts.flatMap(diagramSteps),
      {
        done: operandsSelected,
        placementAnchor: assetsView,
        avoid: () => [assetsView()],
        unmasked: () => [assetsView()],
        waitingHint: 'Select both diagrams first.',
        target: selectCue,
        doneSpotlight: state => assetTile(state.keys.mu),
        doneText: 'Nice — both selected! Press Next.',
        perform: selectBoth
      },
      {
        done: state => !!lrPanel(state),
        growingOutput: () => $('#workspace-cards'),
        waitingHint: 'Add the Littlewood–Richardson panel first.',
        target: addLRCue,
        perform: openLR
      },
      {
        done: computed,
        avoid: state => [lrOutput(state)],
        growingOutput: state => lrPanel(state)?.node,
        doneSpotlight: state => computeControl(lrPanel(state)),
        unmasked: state => computed(state) ? [lrOutput(state)] : [],
        doneText: 'These are the LR coefficients — how often each shape appears. Press Next.',
        waitingHint: state => needsSmallerDiagrams(state) ? goBack : 'Compute the Littlewood–Richardson product first.',
        target(state, back) {
          if (needsSmallerDiagrams(state)) return cue(back, goBack);
          return computeCue(lrPanel(state), `${activate()} Compute to see which summands appear.`);
        },
        perform: compute
      },
      splitTip
    ],
    result(state) {
      for (const part of parts) createYoung(state, part, part.rows);
      selectBoth(state);
      const panel = openLR(state);
      compute(state, panel);
    },
    showResult(state) {
      const panel = lrPanel(state);
      const views = operandKeys(state).map(key => state.api.openPanel('young-view', key, 'main'));
      state.api.focusPanels([...views, panel]);
      state.api.showSplit(...views);
      state.api.promoteSidePanel(panel);
    },
    readResult(state) {
      const output = lrOutput(state);
      return { output, equation: outputEquation(output) };
    }
  }, ...matrixLessons(), ciTutorial, ...classLessons(), cubeTutorial, tropicalTutorial, jacobian, toric, dualCones, affineCharts, gluingCharts, irreducible, mirrors, vermaTutorial, tensorProducts, plethysm, chambers, kl,
    arQuiverLesson(), ...stableCurveLessons(), ...meromorphicLessons(), knots, pd, ...surfaceLessons()];

  const findTutorial = id => tutorials.find(entry => entry.id === id);
  const tutorialURL = (id, mode) => `math_workspace.html?${new URLSearchParams({ tutorial: id, mode })}`;

  function element(tag, text, className = '') {
    return Object.assign(document.createElement(tag), { textContent: text, className });
  }

  function splitTutorialMath(text) {
    const partition = String.raw`\(-?\d+(?:, *-?\d+)*\)`;
    const toricMath = String.raw`ℂ\[σ∨ ∩ N\*\]|σ∨ = \{ u ∈ ℝ² \||v ∈ σ \}|σ[₀-₉]*∨?|⟨u, v[₁₂]?⟩ ≥ 0|v[₁₂]|N\*(?: = ℤe₁\* ⊕ ℤe₂\*)?|\(ℂ\*\)[²ᵏ]|ℂ × ℂ\*|ℂ\*|ℂ\[x₁, x₂\]|5 \+ 2x₁ − x₁³x₂²|(?:1/|−?\d*)[exz][₀-₉][exz₀-₉⁰¹²³⁴-⁹*/]*(?: [·=+−≠] \(?(?:\d*[exz][₀-₉][exz₀-₉⁰¹²³⁴-⁹*/]*\)?|0))*|P¹|P²|ℂ²|P\(1,1,2\)|[ΣP][₀-₉]+|Σ|\bk\b`;
    const analytic = String.raw`ζ′/ζ|(?:ζ′\(s\)/)?ζ\(s\)|f′/f|[mρ]₁|s = 1\b`;
    const classes = String.raw`\\\((.+?)\\\|(.+?)\\\)|[Xf][₀-₉]+|c[₁₂]|\d*\[[pC]\]²?|C² = 2g − 2|ℙ³`;
    const ar = String.raw`Δ|\bA(?=, D)|\bE(?=\.)|[ADE][₂-₈]|τ|dim Hom\(P\(\d\), M\)|P\([i\d]\)`;
    const curves = String.raw`𝓜̄₀,₅|\b[gn] = \d|\bn\b|10 · 3 / 2 = 15|\d\d \| \d\d\d|2 \+ 3`;
    const formulas = new RegExp(String.raw`p ↦ p − p₀|−?\d*p[₀-₉]+(?: [+−] \d*p[₀-₉]+)*|${curves}|${ar}|\b[DGJ]\b|${classes}|${analytic}|${toricMath}|□${partition}|(?:s[₁-₈])+|v[²³⁴⁵](?: \+ v[²³⁴⁵])?|v\^\{[^}]+\}|ℓ\(w\)|\b[efgrvwx]\b(?![₀-₉])|S_λ|χ|[MV](?:\(λ\)|${partition})|λ *⊗ *μ|[λμ](?: *= *${partition})?|${partition}|h\^\{2,1\}(?: *= *\d+)?|V?\(a, b\)|a, b ≥ 0|[ab\d]*ω[₁₂](?: \+ [ab\d]*ω[₁₂])?|ℙ⁵|\bP\b`, 'g');
    const segments = [];
    let start = 0;
    for (const match of text.matchAll(formulas)) {
      if (match.index > start) segments.push({ text: text.slice(start, match.index) });
      if (match[1]) {
        segments.push({ text: match[2], tex: match[1] });
        start = match.index + match[0].length;
        continue;
      }
      const plain = match[0].replace('□', '');
      const tex = plain.replace('𝓜̄₀,₅','\\overline{\\mathcal{M}}_{0,5}').replace(' | ', ' \\mid ')
        .replace(/([sσΣPuvexzpXfcADE])([₀-₉]+)/g, (_, letter, digits) =>
        letter + '_' + (digits.length > 1 ? '{' + digits.normalize('NFKC') + '}' : digits.normalize('NFKC')))
        .replace('Δ', '\\Delta').replace('τ', '\\tau').replace('dim Hom', '\\dim\\operatorname{Hom}')
        .replace(/([C\]])²/g, '$1^2').replace('ℙ³', '\\mathbb{P}^{3}')
        .replace('↦', '\\mapsto')
        .replaceAll('ζ','\\zeta').replace('ψ','\\psi').replaceAll('ρ₁','\\rho_1')
        .replace('m₁','m_1').replace('ln 2π','\\ln(2\\pi)').replace('xˢ','x^s').replace('′',"'")
        .replace(/v([²³⁴⁵])/g, (_, i) => 'v^' + '⁰¹²³⁴⁵'.indexOf(i))
        .replace('= {', '= \\{').replace('σ }', 'σ \\}').replace('∈', '\\in').replace('ℝ² |', '\\mathbb{R}^{2} \\mid')
        .replace('ℂ*', '\\mathbb{C}^{*}').replace('ℂ ×', '\\mathbb{C} \\times').replace(')²', ')^{2}').replace(')ᵏ', ')^{k}')
        .replaceAll('ℤ','\\mathbb{Z}').replaceAll('⊕','\\oplus').replaceAll('·','\\cdot ').replaceAll('≠','\\ne')
        .replace(/([Ne](?:_\d)?)\*/g,'$1^{*}').replace(/([xz]_\d)([⁰¹²³⁴-⁹]+)/g,(_,v,p)=>v+'^{'+p.normalize('NFKC')+'}')
        .replaceAll('σ', '\\sigma').replaceAll('∨', '^\\vee')
        .replaceAll('⟨','\\langle ').replaceAll('⟩','\\rangle').replaceAll('ℂ[','\\mathbb{C}[').replaceAll('∩','\\cap')
        .replaceAll('Σ', '\\Sigma').replaceAll('P¹', '\\mathbb{P}^{1}').replaceAll('P²', '\\mathbb{P}^{2}').replaceAll('ℂ²', '\\mathbb{C}^{2}').replace('P(1,1,2)', '\\mathbb{P}(1,1,2)')
        .replaceAll('ℓ', '\\ell ').replaceAll('−', '-').replaceAll('χ', '\\chi').replaceAll('λ', '\\lambda').replaceAll('μ', '\\mu')
        .replaceAll('⊗', '\\otimes').replaceAll('ω₁', '\\omega_1').replaceAll('ω₂', '\\omega_2').replaceAll('≥', '\\ge').replaceAll('ℙ⁵', '\\mathbb{P}^{5}');
      segments.push({ text: plain, tex, ...(plain !== match[0] && { rows: plain.match(/\d+/g) }) });
      start = match.index + match[0].length;
    }
    if (start < text.length) segments.push({ text: text.slice(start) });
    return segments;
  }

  function shapePicture(rows) {
    const shape = element('span', '', 'workspace-tutorial-shape');
    for (const length of rows) {
      const row = element('span', '');
      row.append(...Array.from({ length }, () => element('i', '')));
      shape.append(row);
    }
    return shape;
  }

  const webLink = (text, href) => Object.assign(element('a', text), { href, target: '_blank', rel: 'noopener' });
  const renderedText = new WeakMap();
  function writeTutorialText(node, text = '', emphasis) {
    const code = !!emphasis?.code;
    if (code) emphasis = emphasis.code;
    const mathJax = window.MathJax;
    const converter = mathJax?.tex2chtml;
    const previous = renderedText.get(node);
    if (previous?.text === text && previous.emphasis === emphasis && previous.code === code && previous.converter === converter) return;
    const formulas = [];
    function render(part) {
      const segments = splitTutorialMath(part);
      return segments.map(({ text, tex, rows }, index) => {
        if (tex && converter) {
          try {
            const math = rows ? shapePicture(rows) : mathJax.tex2chtml(tex, { display: false });
            if (math) {
              math.querySelector('mjx-assistive-mml')?.remove();
              math.setAttribute('aria-hidden', 'true');
              const formula = element('span', '', 'workspace-tutorial-math');
              formula.append(element('span', text, 'workspace-tutorial-math-plain'), math);
              formulas.push([formula, text]);
              // Keep closing punctuation on the formula's line.
              const next = segments[index + 1], punctuation = !next?.tex && next?.text.match(/^[.,;:!?]+/)?.[0];
              if (!punctuation) return formula;
              next.text = next.text.slice(punctuation.length);
              const unbroken = element('span', '', 'workspace-tutorial-math-unbroken');
              unbroken.append(formula, punctuation);
              return unbroken;
            }
          } catch (_) { /* Keep the original text if conversion is unavailable. */ }
        }
        return text.split('KnotInfo').flatMap((part, i) => i ? [webLink('KnotInfo', 'https://knotinfo.org/'), part] : part);
      }).flat();
    }
    const word = emphasis ? text.indexOf(emphasis) : -1;
    if (word < 0) node.replaceChildren(...render(text));
    else {
      const strong = element(code ? 'code' : 'strong', '');
      if (code) strong.textContent = emphasis;
      else strong.append(...render(emphasis));
      node.replaceChildren(...render(text.slice(0, word)), strong, ...render(text.slice(word + emphasis.length)));
    }
    // CHTML creates character rules on demand, even after the initial page typeset.
    if (formulas.length) {
      try {
        const stylesheet = mathJax.chtmlStylesheet();
        if (!stylesheet.isConnected) document.head.append(stylesheet);
      } catch (_) {
        for (const [formula, plain] of formulas) {
          formula.className = '';
          formula.replaceChildren(plain);
        }
      }
    }
    renderedText.set(node, { text, emphasis, code, converter });
  }

  window.MathWorkspaceTutorialCatalog = { copy, tutorials, findTutorial, tutorialURL, element, splitTutorialMath, writeTutorialText };
})();
