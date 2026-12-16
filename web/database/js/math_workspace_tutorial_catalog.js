(function () {
  'use strict';

  const copy = {
    result: 'Show me the result', guide: 'Guide me', all: 'All tutorials', close: 'Close',
    back: 'Back', next: 'Next', skip: 'Skip step', exit: 'Exit',
    done: "Nice — that's done! Press Next to continue.",
    tryOwn: 'Want to try your own?', showHow: 'Show me how',
    blocked: 'Try the highlighted spot — or use Skip step.',
    missingDiagrams: 'The example diagrams are missing. Use Guide me to start from scratch.',
    step: (n, total) => `Step ${n} of ${total}`,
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
  const cue = (element, text, emphasis) => ({ element, text, emphasis });
  const parts = [
    { role: 'lambda', name: '\\lambda', rows: [3, 1], ordinal: 'first', symbol: 'λ' },
    { role: 'mu', name: '\\mu', rows: [2], ordinal: 'second', symbol: 'μ' }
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
  const outputEquation = output => output?.querySelector('.decomp-formula, :scope > .hint');
  const lrOutput = state => native(lrPanel(state), 'schur-out');
  const computed = state => lrPanel(state)?.computation.status === 'current' && !!outputEquation(lrOutput(state));
  const operandsSelected = state => state.api.selected().join() === operandKeys(state).join();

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
    native(panel, 'compute-schur').click();
  }

  function panelCue(panel, control, instruction, label, emphasis) {
    if (!shown(panel.node)) return cue(canvasTab(panel.id), `Select the ${label} tab to continue.`);
    if (panel.node.classList.contains('collapsed')) return cue(panel.head, `Expand ${label} to continue.`);
    return cue(control, instruction, emphasis);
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
    return [
      {
        done: state => !!asset(state, part),
        waitingHint: `Create the ${part.symbol} diagram first.`,
        target: () => createCue(part),
        perform(state) {
          createYoung(state, part);
          $('#workspace-create-dialog[open]')?.close();
        }
      },
      {
        done: state => {
          const diagram = asset(state, part);
          return diagram?.type === 'partition' && diagram.data.rows.length > 0;
        },
        keepTargetWhenDone: true,
        waitingHint: `Draw a non-empty ${part.symbol} diagram first.`,
        target(state) {
          const key = state.keys[part.role], panel = youngView(state, key);
          if (panel) {
            return panelCue(panel, native(panel, 'yd-canvas'),
              `Click cells to draw ${part.symbol}. Try (${part.rows.join(',')}).`, `${part.symbol} diagram`);
          }
          const tile = assetTile(key);
          return shown(tile) ? cue(tile, `Double-click the ${part.symbol} diagram in Assets to open its display.`) : assetsCue();
        },
        perform: state => state.api.update(asset(state, part), {
          data: { rows: part.rows }
        })
      }
    ];
  }

  const resultRows = state => parts.map(part => asset(state, part).data.rows);
  const changedDiagrams = state => {
    const rows = resultRows(state);
    return rows.every(row => row.length) && JSON.stringify(rows) !== state.walkthroughRows;
  };
  const walkPanels = state => operandKeys(state).map(key => youngView(state, key));
  const diagramControl = panel => native(panel, 'yd-canvas');
  const canDraw = panel => shown(diagramControl(panel));
  const canvasPanes = () => $('#workspace-canvas-panes');

  const walkthroughSteps = [
    {
      done: changedDiagrams,
      waitingHint: 'Change a diagram first.',
      target(state) {
        const panels = walkPanels(state).filter(canDraw);
        const panes = canvasPanes();
        const control = panels.length === 2 && panels.every(panel => panes.contains(panel.node))
          ? panes : diagramControl(panels[0]);
        return cue(control, 'Your turn — click some boxes to reshape λ or μ.');
      },
      perform(state) {
        const rows = [[4, 1], resultRows(state)[1]];
        if (JSON.stringify(rows) === state.walkthroughRows) rows[0] = [3, 1];
        if (!rows[1].length) rows[1] = parts[1].rows;
        parts.forEach((part, i) => state.api.update(asset(state, part), { data: { rows: rows[i] } }));
      }
    },
    {
      done: computed,
      waitingHint: 'Compute the new result first.',
      enter(state) {
        if (!lrPanel(state)) openLR(state);
      },
      target(state) {
        const panel = lrPanel(state);
        return panelCue(panel, native(panel, 'compute-schur'),
          'Now hit Compute and watch the result change.', 'Littlewood–Richardson', 'Compute');
      },
      perform: compute
    },
    {
      waitingHint: 'Download the result first.',
      enter(state) {
        const control = state.api.preparePropertyExport(lrPanel(state));
        const record = () => { state.exportedRows = JSON.stringify(resultRows(state)); };
        state.exportControl = control;
        control.addEventListener('click', record);
        return () => control.removeEventListener('click', record);
      },
      done: state => state.exportedRows === JSON.stringify(resultRows(state)),
      target: state => cue(state.exportControl, 'Love it? Save it with Download.', 'Download'),
      perform: state => state.exportControl.click()
    }
  ];

  const tutorials = [{
    id: 'young-lr',
    title: 'Littlewood–Richardson product of Young diagrams',
    blurb: 'Multiply the Schur functions for λ = (3,1) and μ = (2). The Littlewood–Richardson rule tells you which partitions appear and how often.',
    resultIntro: "Here's your answer! λ ⊗ μ splits into five pieces. ✨",
    interpretation: 'The Littlewood–Richardson coefficients give the multiplicities of the summands in this tensor product.',
    resources: ['double-young', 'young'],
    walkthroughSteps,
    prepareWalkthrough(state) {
      if (!parts.every(part => asset(state, part)?.type === 'partition')) return false;
      state.walkthroughRows = JSON.stringify(resultRows(state));
      if (!walkPanels(state).some(canDraw)) state.api.openPanel('young-view', state.keys.lambda, 'main');
      return true;
    },
    refresh(state) {
      for (const part of parts) {
        if (!asset(state, part)) delete state.keys[part.role];
      }
      const next = parts.find(part => !asset(state, part));
      for (const [key, record] of state.assets) {
        if (next && !state.keys[next.role] && !state.seen.has(key) && record.kind === 'young' && record.type === 'partition') {
          state.keys[next.role] = key;
          const name = state.api.uniqueName(next.name, key);
          if (record.name !== name) state.api.update(record, { name });
          const modify = state.panels.find(panel => !panel.closed && panel.definition.id === 'young-input' && panel.assetKey === key);
          if (modify) state.api.hidePanel(modify);
        }
        state.seen.add(key);
      }
    },
    steps: [
      ...parts.flatMap(diagramSteps),
      {
        done: operandsSelected,
        waitingHint: 'Select both diagrams first.',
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
        done: state => !!lrPanel(state),
        waitingHint: 'Add the Littlewood–Richardson panel first.',
        target() {
          const choice = $('#workspace-card-options > label input[data-panel-type="lr"]');
          if (picker() && choice) return cue(choice.closest('label'), 'Tick Littlewood–Richardson Decomposition.');
          return cue(addPanel(), 'Click Add panel to find the decomposition.');
        },
        perform: openLR
      },
      {
        done: computed,
        waitingHint: 'Compute the Littlewood–Richardson product first.',
        target(state) {
          if (picker()) return cue(addPanel(), 'Close Add panel to reach Compute.');
          const panel = lrPanel(state);
          return panelCue(panel, native(panel, 'compute-schur'),
            'Click Compute to see which summands appear.', 'Littlewood–Richardson', 'Compute');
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
        || (panel.definition.id === 'young-view' && keys.includes(panel.computation.refs.lambda))
        || matchingPanel(state, panel));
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
        link(copy.result, tutorialURL(tutorial.id, 'result'), 'btn'),
        link(copy.guide, tutorialURL(tutorial.id, 'guide'))
      );
      card.append(element('h2', tutorial.title), element('p', tutorial.blurb), actions);
      catalog.append(card);
    }
  }
  window.MathWorkspaceTutorialCatalog = { copy, tutorials, catalogURL, tutorialURL, element, link, follow };
})();
