(function () {
  'use strict';

  const copy = {
    result: 'Show me the result', guide: 'Guide me', all: 'All tutorials', close: 'Close',
    back: 'Back', next: 'Next', skip: 'Skip step', exit: 'Exit', step: (n, total) => `Step ${n} of ${total}`,
    unknown: 'This tutorial or mode is unavailable.', failed: 'The tutorial could not start.',
    failedStep: 'This step could not be completed. Try it in the workspace or exit.',
    navigationFailed: 'The workspace could not be saved for this catalog visit.',
    restoreFailed: 'The workspace could not be restored after visiting the tutorial catalog.',
    narrow: 'Guides work best on desktop.'
  };
  const $ = (selector, root = document) => root?.querySelector(selector);
  const contextMenu = '#workspace-assets-context-menu:not([hidden])';
  const addPanel = () => $('#workspace-add-card');
  const picker = () => $('#workspace-card-picker:not([hidden])');
  const assetTile = key => $(`[data-asset-key="${CSS.escape(key || '')}"]`);
  const canvasTab = id => $(`[data-canvas-tab="${CSS.escape(id)}"]`);
  const menuItem = text => [...($(contextMenu)?.querySelectorAll('button') || [])]
    .find(button => button.textContent === text);
  const shown = element => element?.checkVisibility({ visibilityProperty: true }) && !element.closest('[inert]');
  const cue = (element, text) => ({ element, text });
  const parts = [
    { role: 'lambda', name: '\\lambda', rows: [3, 1], ordinal: 'first', symbol: 'λ' },
    { role: 'mu', name: '\\mu', rows: [2], ordinal: 'second', symbol: 'μ' }
  ];
  const hasRows = (asset, part) => asset?.type === 'partition' && String(asset.data.rows) === String(part.rows);
  const operandKeys = state => parts.map(part => state.keys[part.role]);
  const asset = (state, part) => state.assets.get(state.keys[part.role]);
  const diagramName = (state, part) => state.api.uniqueName(part.name, state.keys[part.role]);
  const hasName = (state, part) => asset(state, part)?.name === diagramName(state, part);
  const matchingPanel = (state, panel) => {
    const [lambda, mu] = operandKeys(state), refs = panel.computation?.refs;
    return panel.definition.id === 'lr' && refs.lambda === lambda && refs.mu === mu && !refs.nu;
  };
  const isA3 = lie => lie?.kind === 'lie' && lie.data.family === 'A' && lie.data.rank === 3;
  const lrPanel = state => state.panels.find(panel => !panel.closed && matchingPanel(state, panel)
    && isA3(state.assets.get(panel.computation.refs.lie)));
  const lieReference = panel => $('[data-object-reference="lie"]', panel.node);
  const createLie = select => $('button', select.closest('.workspace-object-reference'));
  const native = (panel, id) => {
    const editor = panel?.propertyRenderer?.editor;
    return editor?.inspectorShadow?.getElementById(id) || editor?.shadow?.getElementById(id);
  };
  const formula = panel => $('.decomp-formula', native(panel, 'schur-out'));
  const computed = state => {
    const panel = lrPanel(state);
    return panel?.computation.status === 'current' && !native(panel, 'fixed-rank-mode')?.checked && !!formula(panel);
  };
  const operandsSelected = state => state.api.selected().join() === operandKeys(state).join();

  function createYoung(state, part, rows = []) {
    const record = state.api.create('young', part.name, { rows });
    const key = state.api.assetKey(record);
    state.keys[part.role] = key;
    state.seen.add(key);
    return key;
  }

  function openLR(state, keepPickerOpen = false) {
    const [lambda, mu] = operandKeys(state);
    const panel = state.api.openPanel('lr', '', 'side', { refs: { lambda, mu, nu: '' }, keepPickerOpen });
    const { lie } = panel.computation.refs;
    const { assets } = state.api.snapshot();
    if (!isA3(assets.find(record => state.api.assetKey(record) === lie))) {
      const select = lieReference(panel);
      const existing = assets.find(isA3);
      if (existing) {
        select.value = state.api.assetKey(existing);
        select.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        createLie(select).click();
      }
    }
    return panel;
  }

  function selectBoth(state) {
    const [lambda, mu] = operandKeys(state);
    state.api.select(lambda);
    state.api.select(mu, { ctrlKey: true });
  }

  function compute(state, panel = lrPanel(state)) {
    state.api.closePicker();
    state.api.revealPanel(panel);
    const fixed = native(panel, 'fixed-rank-mode');
    if (fixed.checked) {
      fixed.checked = false;
      fixed.dispatchEvent(new Event('change', { bubbles: true }));
    }
    native(panel, 'compute-schur').click();
  }

  function panelCue(panel, control, instruction, label) {
    if (!shown(panel.node)) return cue(canvasTab(panel.id), `Select the ${label} tab to continue.`);
    if (panel.node.classList.contains('collapsed')) return cue(panel.head, `Expand ${label} to continue.`);
    return cue(control, instruction);
  }

  function createCue(part) {
    const dialog = $('#workspace-create-dialog[open]');
    if (dialog) {
      const young = [...dialog.querySelectorAll('[data-create-kind="young"]')].find(shown);
      if (young) return cue(young, `Choose Young to create the ${part.ordinal} diagram, ${part.symbol}.`);
      const search = $('[data-create-search]', dialog);
      return shown(search) ? cue(search, 'Clear the search or filters to find Young.')
        : cue($('.workspace-create-filter-details > summary', dialog), 'Open Filters to find Young.');
    }
    const newObject = menuItem('New object…') || menuItem('New…');
    if (newObject) return cue(newObject, `Choose New object to make the ${part.ordinal} diagram.`);
    const button = [...document.querySelectorAll('[data-assets-create], [data-canvas-empty-action="new-object"]')].find(shown);
    if (button) return cue(button, `Click New object to make the ${part.ordinal} diagram.`);
    return cue($('[data-workspace-add-tab]'), `Open + above Assets to create the ${part.ordinal} diagram.`);
  }

  function assetsCue() {
    const tab = canvasTab('assets');
    if (tab) return cue(tab, 'Open the Assets tab to find the diagrams.');
    const entry = menuItem('Assets');
    if (entry) return cue(entry, 'Choose Assets to find the diagrams.');
    return cue($('[data-workspace-add-tab]'), 'Open + to bring Assets back.');
  }

  function diagramSteps(part) {
    const modify = state => state.panels.find(panel => !panel.closed && panel.definition.id === 'young-input'
      && panel.assetKey === state.keys[part.role]);
    return [
      {
        done: state => !!asset(state, part),
        target: () => createCue(part),
        perform(state) {
          const panel = state.api.openPanel('young-input', createYoung(state, part));
          $('#workspace-create-dialog[open]')?.close();
          return panel;
        }
      },
      {
        done: state => hasName(state, part) && hasRows(asset(state, part), part),
        target(state) {
          const dialog = $('#workspace-create-dialog[open]');
          if (dialog) return cue($('header button', dialog), `Close New object to edit ${part.symbol}.`);
          const panel = modify(state), key = state.keys[part.role];
          if (!panel) {
            const menu = menuItem('Modify'), tile = assetTile(key);
            if (menu && state.api.selected().includes(key)) return cue(menu, `Choose Modify to edit ${part.symbol}.`);
            return shown(tile) ? cue(tile, `Right-click ${part.ordinal} diagram and choose Modify to edit its rows.`) : assetsCue();
          }
          if (asset(state, part).type !== 'partition') {
            return panelCue(panel, panel.youngType, 'Choose Young diagram to enter an ordinary partition.', 'Modify');
          }
          if (!hasName(state, part)) {
            return panelCue(panel, panel.name, `Type ${diagramName(state, part)} in Name to label the ${part.ordinal} factor.`, 'Modify');
          }
          return panelCue(panel, panel.rows, `Type ${part.rows.join(',')} in Rows to set the shape of ${part.symbol}.`, 'Modify');
        },
        perform: state => state.api.update(asset(state, part), {
          name: diagramName(state, part), type: 'partition', data: { rows: part.rows }
        })
      }
    ];
  }

  const tutorials = [{
    id: 'young-lr',
    title: 'Littlewood–Richardson product of Young diagrams',
    blurb: 'Multiply the Schur functions for λ = (3,1) and μ = (2). The Littlewood–Richardson rule tells you which partitions appear and how often.',
    resultLine: 's₍₃,₁₎ · s₍₂₎ = s₍₅,₁₎ + s₍₄,₂₎ + s₍₄,₁,₁₎ + s₍₃,₃₎ + s₍₃,₂,₁₎',
    interpretation: 'The Littlewood–Richardson coefficients give the multiplicities of the five summands in the tensor product of the two representations.',
    resources: ['double-young', 'young'],
    refresh(state) {
      for (const part of parts) {
        if (!asset(state, part)) delete state.keys[part.role];
      }
      const next = !asset(state, parts[0]) ? parts[0]
        : hasName(state, parts[0]) && hasRows(asset(state, parts[0]), parts[0]) && !asset(state, parts[1]) ? parts[1] : null;
      for (const [key, record] of state.assets) {
        if (next && !state.keys[next.role] && !state.seen.has(key) && record.kind === 'young' && record.type === 'partition') {
          state.keys[next.role] = key;
        }
        state.seen.add(key);
      }
      for (const part of parts) {
        if (!hasName(state, part) || !hasRows(asset(state, part), part)) continue;
        const key = state.keys[part.role];
        const panel = state.panels.find(panel => panel.definition.id === 'young-input' && panel.assetKey === key);
        if (!panel || state.finishedInputs.has(panel)) continue;
        state.finishedInputs.add(panel);
        if (!panel.closed) state.api.hidePanel(panel);
      }
    },
    steps: [
      ...parts.flatMap(diagramSteps),
      {
        done: operandsSelected,
        target(state) {
          const selected = state.api.selected(), [lambda, mu] = operandKeys(state);
          const second = selected.length === 1 && selected[0] === lambda;
          const tile = assetTile(second ? mu : lambda);
          if (!shown(tile)) return assetsCue();
          return second ? cue(tile, 'Ctrl/Cmd-click the second diagram to select both factors.')
            : cue(tile, 'Click the first diagram to select λ as the first factor.');
        },
        perform: selectBoth
      },
      {
        done: state => !!picker() || state.panels.some(panel => !panel.closed && matchingPanel(state, panel)),
        target: () => cue(addPanel(), 'Click Add panel to see computations for the two diagrams.'),
        perform: state => state.api.openPicker()
      },
      {
        done: state => !!lrPanel(state),
        target(state) {
          const choice = $('#workspace-card-options > label input[data-panel-type="lr"]');
          if (picker() && choice) {
            return cue(choice.closest('label'), 'Tick Littlewood–Richardson Decomposition. Its A₃ Lie input gives type A.');
          }
          const partial = state.panels.find(panel => !panel.closed && matchingPanel(state, panel));
          if (partial) {
            const select = lieReference(partial);
            return [...state.assets.values()].some(isA3)
              ? panelCue(partial, select, 'Choose type A₃ to compute the classical Schur product.', 'Littlewood–Richardson')
              : panelCue(partial, createLie(select), 'Click + by Lie type to create the A₃ context.', 'Littlewood–Richardson');
          }
          return cue(addPanel(), 'Reopen Add panel to find Littlewood–Richardson Decomposition.');
        },
        perform: state => openLR(state, true)
      },
      {
        done: computed,
        target(state) {
          if (picker()) return cue(addPanel(), 'Close Add panel to reach compute in the decomposition panel.');
          const panel = lrPanel(state), fixed = native(panel, 'fixed-rank-mode');
          if (fixed?.checked) return panelCue(panel, fixed, 'Uncheck fixed rank to get the stable partition expansion.', 'Littlewood–Richardson');
          return panelCue(panel, native(panel, 'compute-schur'), 'Click compute to find the summands and their multiplicities.', 'Littlewood–Richardson');
        },
        perform: compute
      }
    ],
    result(state) {
      for (const part of parts) createYoung(state, part, part.rows);
      selectBoth(state);
      const panel = openLR(state);
      compute(state, panel);
    },
    guidePanels(state) {
      const keys = operandKeys(state);
      return state.panels.filter(panel => (panel.definition.id === 'young-input' && keys.includes(panel.assetKey))
        || matchingPanel(state, panel));
    },
    finish(state) {
      const panel = lrPanel(state);
      const views = operandKeys(state).map(key => state.api.openPanel('young-view', key, 'main'));
      state.api.focusPanels([...views, panel]);
      state.api.showSplit(...views);
      state.api.promoteSidePanel(panel);
      return native(panel, 'schur-out');
    }
  }];

  const catalogURL = 'math_workspace_tutorials.html';
  const tutorialURL = (id, mode) => `math_workspace.html?${new URLSearchParams({ tutorial: id, mode })}`;

  function element(tag, text, className = '') {
    return Object.assign(document.createElement(tag), { textContent: text, className });
  }

  function link(label, url, className = 'btn btn-ghost') {
    return Object.assign(element('a', label, className), { href: url });
  }

  function follow(control, action) {
    control.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (action()) event.preventDefault();
    });
    return control;
  }

  const catalog = $('#workspace-tutorial-catalog');
  if (catalog) {
    for (const tutorial of tutorials) {
      const card = element('article', '', 'workspace-tutorial-card');
      const actions = element('div', '', 'workspace-tutorial-actions');
      actions.append(
        link(copy.result, tutorialURL(tutorial.id, 'result')),
        link(copy.guide, tutorialURL(tutorial.id, 'guide'), 'btn')
      );
      card.append(element('h2', tutorial.title), element('p', tutorial.blurb), actions);
      catalog.append(card);
    }
  }
  window.MathWorkspaceTutorialCatalog = { copy, tutorials, catalogURL, tutorialURL, element, link, follow };
})();
