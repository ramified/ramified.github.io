'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, next, back } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/closed-surfaces/lessons-one-board');
const root = 'closed-surfaces', geo = root+'-geodesics', game = root+'-billiards', cover = root+'-cover';
const ids = [root,geo,game,cover];
const args = process.argv.slice(2);
const option = key => args.filter(a => a.startsWith('--'+key+'=')).flatMap(a => a.slice(key.length+3).split(','));
const lessons = option('lesson'), sizes = option('viewport');
for (const id of lessons) assert(ids.includes(id), 'Unknown lesson '+id);
for (const size of sizes) assert(/^\d+x\d+$/.test(size), 'Invalid viewport '+size);
const action = '#background-action', second = '#background-begin-second-chain';
const draw = '#draw-homology-loop', inset = '#homology-disc', disk = '#cover-canvas', dots = 'view/#show-cusps';
const relax = '#relax-homology-cords', compute = '#compute-homology';
const play = '#cover-play', motion = '#cover-motion', picture = '#cover-picture';
const create = '[data-create-group] [data-create-kind="mosaic-space"]';
const preferenceKey = 'math-workspace-create-preferences-v1';
const preferences = JSON.stringify({favorites:['mosaic-space'],recent:['young'],hiddenRows:[]});
const loops = 'homology', disc = 'poincare';
const board = 'view/#mosaic-canvas', multi = '#background-multi-edges', length = '#background-chain-length';
// The outline has a 3 px margin around its target, which may touch the bar.
const overlaps = (a,b) => a.left < b.right-4 && a.right > b.left+4 && a.top < b.bottom-4 && a.bottom > b.top+4;

sceneBrowser('mosaic-space',review,async ({client,viewport,navigate,read,frame,expect,click,press,point,key,drag,screenshot}) => {
  for (const size of sizes.length ? sizes : ['1400x900','1140x900','1140x480','820x1180','390x740','360x640','1440x1000','1280x720']) {
    const [width,height] = size.split('x').map(Number), touch = width <= 820;
    await viewport(width,height,touch);
    for (const id of lessons.length ? lessons : ids) {
      const prefix = id+'-'+size+'-';
      const shot = name => screenshot(prefix+name);
      async function detail(name,selector) {
        if (width !== 1440 && width !== 1280) return;
        const clip = await read(sel => {
          const el = sceneProbe.find(sel);
          const r = (el.closest('.mosaic-inline-row') || el).getBoundingClientRect();
          return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:4};
        },selector);
        await screenshot(prefix+name+'-4x',clip);
      }
      const visible = sel => read(s => !!sceneProbe.find(s)?.checkVisibility(),sel);
      const state = () => read(() => sceneProbe.editor('view').objectIO('mosaic-surface'));
      const curves = () => read(() => sceneProbe.editor('homology').objectIO('mosaic-loops'));
      const samples = () => read(() => sceneProbe.editor('homology').objectIO('mosaic-checkpoint').loops.drawn.p);
      const lifted = () => read(() => sceneProbe.editor('poincare').objectIO('mosaic-ball'));
      const value = sel => read(s => sceneProbe.find(s).value,sel);
      async function start(result = false) {
        if (id === root) {
          await navigate();
          await read((k,v) => localStorage.setItem(k,v),preferenceKey,preferences);
        }
        await navigate('?tutorial='+id+(result?'&mode=result':''));
        await read(() => {
          const p = sceneProbe, api = MathWorkspaceTutorialAPI;
          p.panel = type => api.panels().find(a => !a.closed && a.definition.id === 'mosaic-'+type);
          p.editor = type => {
            const panel = p.panel(type);
            return (panel?.activeRenderer || panel?.propertyRenderer)?.editor;
          };
          p.find = sel => {
            if (sel.includes('/#')) {
              const [type,selector] = sel.split('/');
              return p.editor(type)?.environment.document.querySelector(selector);
            }
            return document.querySelector(sel) || ['view','homology','poincare','statistics']
              .map(type => p.editor(type)?.environment.document.querySelector(sel)).find(el => el?.checkVisibility());
          };
          p.at = (x,y) => {
            const editor = p.editor('view'), g = editor.objectIO('mosaic-geometry');
            const r = editor.environment.document.getElementById('mosaic-canvas').getBoundingClientRect();
            return {x:r.left+r.width*(g.cells[0][0]+(2*x-1)*g.radius),y:r.top+r.height*(g.cells[0][1]+(2*y-1)*g.radius)};
          };
        });
        if (result) return waitFor(() => visible('#workspace-tutorial-note'),10000,id+' result');
        await expect(1,false);
        if (id !== root) {
          assert.deepEqual(await read(() => [sceneProbe.panel('view').location,!!sceneProbe.panel('space-input'),!!sceneProbe.panel('statistics')]),
            ['main',false,false],'catalogue starts with the board alone');
          const f = await state();
          assert.deepEqual([f.genus,f.cusps,f.eulerCharacteristic,f.closedSurface],[2,1,-2,true]);
        }
      }
      async function reveal(sel) {
        await waitFor(() => visible(sel),8000,'visible '+sel);
        await read(s => sceneProbe.find(s).scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}),sel);
        await delay(190);
      }
      async function use(sel) {
        await waitFor(() => read(s => {
          const el = sceneProbe.find(s);
          return el && !el.disabled;
        },sel),30000,'enabled '+sel);
        await reveal(sel);
        await click(sel);
      }
      // The platform select popup is outside the page's CDP hit-test tree.
      // Open it with a real tap/click and operate its native selection by index.
      async function select(sel,v) {
        if (await value(sel) === v) return;
        const i = await read((s,v) => [...sceneProbe.find(s).options].filter(o => !o.disabled).findIndex(o => o.value === v),sel,v);
        assert(i >= 0,v);
        await use(sel);
        await key('Home','Home',36);
        for (let j=0;j<i;j++) await key('ArrowDown','ArrowDown',40);
        await key('Enter','Enter',13);
        assert.equal(await value(sel),v);
      }
      async function check(n,done,name) {
        const f = await expect(n,done);
        if (n > 1 || done) for (const r of f.rings)
          assert(!overlaps(f.bar,r),'bar covers ring at '+f.text);
        if (id === root && n > 3 && width >= 1400) assert(!overlaps(f.bar,
          await read(() => sceneProbe.find('statistics/#out-genus').closest('.card-body').getBoundingClientRect().toJSON())),'bar covers the statistics');
        if (name) await shot(n+'-'+name);
        return f;
      }
      async function boardPoints(positions) {
        await reveal(board);
        return read(points => points.map(([x,y]) => sceneProbe.at(x,y)),positions);
      }
      async function tap(x,y) {
        const [p] = await boardPoints([[x,y]]);
        assert(await read((s,p) => sceneProbe.contains(sceneProbe.find(s),sceneProbe.hit(p.x,p.y)),board,p),
          'board point covered '+JSON.stringify(p));
        await press(p);
      }
      const tile = (i,x=0,y=0) => tap(i%5+.5+x,Math.floor(i/5)+.5+y);
      async function make() {
        if (await visible('[data-assets-create]')) await use('[data-assets-create]');
        else {
          await use('[data-workspace-add-tab]');
          await click('#workspace-assets-context-menu > button:nth-child(2)');
        }
        await waitFor(() => visible(create));
        assert(await read(() => [...document.querySelectorAll('[data-create-shortcuts]')].every(el => !el.checkVisibility())));
        if (touch) {
          for (let i=0;i<15;i++) {
            const swipe = await read(s => {
              const r = document.querySelector('.workspace-create-results').getBoundingClientRect();
              const c = document.querySelector(s).getBoundingClientRect();
              if (c.top >= r.top && c.bottom <= r.bottom) return;
              const dy = c.top+c.height/2-r.top-r.height/2, x = r.left+8,y = dy>0 ? r.bottom-12 : r.top+12;
              return [{x,y},{x,y:y-Math.sign(dy)*Math.min(r.height*.65,Math.abs(dy)+15)}];
            },create);
            if (!swipe) break;
            await drag(...swipe);
          }
        }
        await click(create,!touch);
        await waitFor(() => visible(board));
        assert.deepEqual(await read(()=>[sceneProbe.panel('view').location,sceneProbe.panel('space-input').location,
          !!sceneProbe.panel('space-input').activeRenderer]),['main','side',false]);
        assert.equal(await read(() => sceneProbe.asset().name),'S');
        assert.equal(await read(k => localStorage.getItem(k),preferenceKey),preferences);
      }
      async function open(type,menu = false) {
        const tile = '[data-asset-key^="mosaic-space:"]';
        if (!await read(() => MathWorkspaceTutorialAPI.selected().includes(MathWorkspaceTutorialAPI.assetKey(sceneProbe.asset())))) {
          if (!await visible(tile)) await use('[data-canvas-tab="assets"]');
          await use(tile);
        }
        if (menu && await visible(tile)) {
          const p = await point(tile,.5,.5,true);
          if (!touch) await press(p,'right');
          else {
            await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
            await delay(750);
            await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          }
          const cascade = '#workspace-assets-context-menu .workspace-assets-menu-cascade';
          await use(cascade+' > button');
          const i = await read(sel => [...document.querySelectorAll(sel+' .workspace-assets-submenu button')]
            .findIndex(b => b.textContent === 'Background Statistics'),cascade);
          assert(i>=0);
          await use(cascade+' .workspace-assets-submenu button:nth-child('+(i+1)+')');
        } else {
          if (!await visible(board)) {
            const tab = await read(() => sceneProbe.panel('view').id);
            await use('[data-canvas-tab="'+tab+'"]');
          }
          await use('#workspace-add-card');
          await use('#workspace-card-options > label:has(input[data-panel-type="mosaic-'+type+'"])');
        }
        await waitFor(() => read(t => sceneProbe.panel(t)?.location === 'side',type));
        assert.equal(await read(() => sceneProbe.panel('view').location),'main');
        assert(await visible(board));
        assert(!await read(t => sceneProbe.editor(t).environment.document.getElementById('mosaic-canvas')?.checkVisibility(),type),
          type+' has no second board');
      }
      async function stroke(positions) {
        const [a,...rest] = await boardPoints(positions);
        const send = async (phase,p) => touch
          ? client.send('Input.dispatchTouchEvent',{type:'touch'+['Start','Move','End'][phase],touchPoints:phase===2?[]:[{...p,id:1}]})
          : client.send('Input.dispatchMouseEvent',{type:'mouse'+['Pressed','Moved','Released'][phase],...p,button:'left',buttons:phase===2?0:1,clickCount:1});
        await send(0,a);
        for (const p of rest) { await send(1,p); await delay(36); }
        await send(2,rest.at(-1));
        await delay(160);
      }
      async function pull(step) {
        assert(!await visible(inset));
        await reveal(dots);
        await waitFor(async () => (await frame()).text === 'Tick Show cusps.');
        await click(dots);
        await reveal(board);
        await waitFor(async () => /^(Click|Tap) the cusp/.test((await frame()).text));
        if (width === 1400) {
          await tap(0,0);
          await waitFor(async () => (await frame()).hint.includes('a corner of the hole'));
          await tap(2,2);
          await reveal(inset);
          await click(back);
          await check(4,true);
          assert(!await visible(inset) && !await read(s => sceneProbe.find(s).checked,dots));
          await click(next);
          await check(step,false);
          await click(dots);
        }
        await tap(2,2);
        await reveal(inset);
        await waitFor(async () => (await frame()).text.includes('past the centre'));
        await shot('cusp');

        const [from,to] = await read(() => {
          // Locate a real sample on the inset, independently of the lesson's progress check.
          const e = sceneProbe.editor('homology'), v = e.environment.window.MosaicCalculator.__test.loopView;
          const r = sceneProbe.find('#homology-disc').getBoundingClientRect();
          const scale = (r.width/2-6)/(.6**(1/v.surface.caps[v.cusp.v].b));
          const local = [v.drawn,...v.basis].flatMap(c => c.p.flatMap(p =>
            v.surface.list[v.cusp.v].filter(a => a.t === p.t).map(a => v.surface.toW(p,a.c))));
          const w = local.find(w => Math.hypot(...w)*scale > r.width*.25 && Math.hypot(...w)*scale < r.width*.46);
          return [1,-1].map(f => ({x:r.left+r.width/2+f*scale*w[0],y:r.top+r.height/2+f*scale*w[1]}));
        });
        const before = await check(step,false);
        const middle = {x:(from.x+to.x)/2,y:(from.y+to.y)/2};
        const d = Math.hypot(from.x-middle.x,from.y-middle.y);
        const offset = width === 1400 ? 60 : width === 390 ? 25 : touch ? 12 : 40;
        const beside = p => ({x:p.x+offset*(from.y-middle.y)/d,y:p.y-offset*(from.x-middle.x)/d});
        await drag(from,{x:.8*from.x+.2*middle.x,y:.8*from.y+.2*middle.y});
        await waitFor(async () => {
          const f = await frame();
          return !f.done && [f.hint,f.text].includes('Not across yet. Drag past the centre.');
        },2000,'early release hint');
        await shot('short');
        const send = (phase,p) => touch
          ? client.send('Input.dispatchTouchEvent',{type:'touch'+['Start','Move','End'][phase],touchPoints:phase===2?[]:[{...p,id:1}]})
          : client.send('Input.dispatchMouseEvent',{type:'mouse'+['Pressed','Moved','Released'][phase],...p,button:'left',buttons:phase===2?0:1,clickCount:1});
        await waitFor(async () => (await curves()).settled);
        await send(0,from);
        await send(1,beside(from));
        await send(1,beside(to));
        await waitFor(async () => (await frame()).text === 'Now let go.',2000,'held past the centre');
        await shot('passed');
        await send(2,beside(to));
        const after = await check(step,true);
        assert.deepEqual(after.rings,before.rings,'the inset stays outlined');
        assert.deepEqual([after.bar.left,after.bar.top],[before.bar.left,before.bar.top],'still guide at release');
      }
      async function across() {
        await use(draw);
        await stroke([[.2,1.5],[1.5,1.8],[3.5,1.2],[5.2,1.5]]);
      }
      const small = width === 1400 || width === 390;
      let raw;

      const actions = {
        [root]: [
          make, () => select('[data-mosaic-field="lattice"]','square'), replay => open('statistics',replay),
          async () => {
            await select(action,'glue-boundary');
            await detail('chain',length);
            if (width === 1400) {
              await use(length);
              await key('a','KeyA',65,2);
              await key('5','Digit5',53,0,'5');
              await key('Enter','Enter',13);
              assert.equal(await value(length),'5');
              await tile(20,-.48);
            } else for (const i of [20,15,10,5,0]) await tile(i,-.48);
            assert.equal((await state()).chains.first.length,5);
            await use(second); await tile(4,.48); await use(second);
            assert.equal((await state()).boundaryComponents,2);
          },
          async () => {
            await tile(0,0,-.48); await use(second); await tile(24,0,.48); await use(second);
            assert.equal((await state()).genus,1);
          },
          async () => {
            await select(action,'reverse-glue');
            await tile(10,-.48);
            assert.equal((await state()).orientable,false);
          },
          async () => { await tile(10,-.48); assert.equal((await state()).genus,1); },
          async () => { await select(action,'tile'); await tile(12); },
          async () => {
            await select(action,'glue-boundary');
            const chain = width === 1140 && height === 480;
            if (!chain) await use(multi);
            for (const [i,x,y,j] of [[11,.48,0,13],[17,0,-.48,7]]) {
              await tile(i,x,y);
              if (chain) await use(second);
              else assert.equal((await state()).pending.index,i);
              await tile(j,-x,-y);
              if (chain) await use(second);
            }
            const f = await state();
            assert.deepEqual([f.genus,f.cusps,f.eulerCharacteristic],[2,1,-2]);
          }
        ],
        [geo]: [
          async () => {
            await open(loops);
            await use(compute);
            assert(!(await curves()).group,'no early basis');
            await use(draw);
            await use(draw);
            await check(1,false,'cancel');
            if (small) {
              await use(draw);
              await stroke([[1.2,1.2],[1.8,1.2],[1.8,1.8],[1.2,1.8],[1.2,1.2]]);
            } else await across();
            assert.equal((await check(1,true)).text,'Your loop stays as you drew it.');
            raw = await samples();
            await delay(350);
            assert.deepEqual(await samples(),raw);
            assert(!(await curves()).relaxed);
          },
          async () => {
            assert.deepEqual(await samples(),raw,'Back restores the unrelaxed stroke');
            assert(!await read(() => sceneProbe.editor('homology').objectIO('mosaic-loops').group));
            await use(relax);
            if (small) {
              await waitFor(async () => (await curves()).vanished,20000,'small loop disappears');
              await check(2,false,'contractible');
              await across();
            }
            assert.match((await check(2,true)).text,/not trivial in π₁/);
            const l = await curves();
            assert(l.still && !l.vanished && !l.group && !l.classText);
            assert.notDeepEqual(await samples(),raw);
          },
          async () => {
            const before = await curves();
            assert(!before.group && before.still && before.relaxed,'Back clears only the computation');
            await use(compute);
            const f = await check(3,true);
            const l = await curves();
            assert(l.classText && l.classText !== '0');
            assert.equal(f.text,'H₁(S) = ℤ⁴, and your loop has the class '+l.classText+'.');
            assert.equal(l.count,4);
            assert(!await visible(compute));
            await detail('classes','#homology-class');
          },
          async () => {
            if (small) {
              await across();
              await check(4,false,'wrong-class');
            }
            await use(draw);
            await stroke([[1.5,1.5],[3.5,1.5],[3.5,3.5],[1.5,3.5],[1.5,1.5]]);
            assert.equal((await check(4,true)).text,'It is not trivial in π₁(S), but its class is 0.');
            assert((await curves()).still);
          },
          () => pull(5)
        ],
        [game]: [
          async () => { await open(disc); await tap(.5,1.5); },
          async () => { await tap(4.5,1.5); await use(play); },
          async () => { await select(action,'reverse-glue'); await tile(10,-.48); },
          async () => {
            if (width===1400) {
              await waitFor(async () => (await lifted()).ready,30000,'non-orientable cover');
              await select(motion,'cover');
            }
            await select(action,'billiard');
            await tap(1.5,2.5);
            await tap(.5,2.5);
            await use(play);
            await waitFor(async () => (await lifted()).lastReversedGroup != null,12000,'ball crossed reversed edge');
            assert.equal((await lifted()).motion,width===1400 ? 'cover' : 'board');
          }
        ],
        [cover]: [
          async () => {
            await open(disc);
            await waitFor(() => read(() => sceneProbe.editor('poincare').objectIO('mosaic-ball').ready),30000,'disc');
          },
          async () => {
            await tile(6);
            assert(await read(() => sceneProbe.editor('poincare').objectIO('mosaic-ball').placed));
          },
          () => use(play),
          async () => {
            await waitFor(async () => (await lifted()).ready,30000,'motion choices');
            await reveal(motion);
            await detail('motion',motion);
            await select(motion,'cover');
            assert((await lifted()).playing);
          },
          async () => {
            await waitFor(() => read(() => sceneProbe.editor('poincare').objectIO('mosaic-ball').playing),30000,'restored motion');
            await reveal(disk);
            await drag(await point(disk,.48,.5),await point(disk,.55,.53));
            assert(!await read(() => sceneProbe.find('poincare/#cover-follow').checked),'the native pan releases Follow ball');
          },
          async replay => {
            await select(action,'tile');
            await tile(width===1400 && replay ? 4 : 6);
            assert((await state()).boundaryComponents > 0);
          },
          async replay => {
            await waitFor(async () => (await lifted()).ready,30000,'boundary metric');
            assert(!(await lifted()).placed,'step 7 starts without a ball, including after Back');
            if (!replay && width===1400) {
              await select(motion,'board');
              await waitFor(async () => (await frame()).text.includes('Straight in the cover'));
              await select(motion,'cover');
              await select(picture,'conformal');
              await waitFor(async () => (await frame()).text.includes('Geodesic boundary'));
              await select(picture,'geodesic');
            }
            await use(play);
            await waitFor(async () => (await lifted()).playing);
            if (width===1400) {
              await waitFor(async () => (await frame()).text.includes('Place ball'),20000,'long launch retry');
              await use('#cover-place');
              await tile(3);
              await tile(4);
              assert((await lifted()).aimed);
              await use(play);
            }
            await waitFor(async () => (await lifted()).reflected,10000,'first reflection');
            assert((await lifted()).playing);
          },
          async () => {
            await waitFor(() => visible(picture),30000,'the two pictures');
            assert.equal(await value(picture),'geodesic');
            if (width===1140) await use(play);
            if (width===1400) {
              await select(motion,'board');
              await waitFor(async () => (await frame()).text.includes('Straight in the cover'));
              await select(motion,'cover');
            }
            await reveal(picture);
            await detail('picture',picture);
            await select(picture,'conformal');
            assert.equal((await lifted()).space,'disc');
            assert.equal((await lifted()).playing,width!==1140);
          }
        ]
      }[id];
      const buttons = '#workspace-tutorial-note .workspace-tutorial-actions button';
      async function postscriptResult() {
        await start(true);
        const type = id === geo ? loops : disc;
        const f = await state();
        assert.deepEqual([f.genus,f.cusps,f.removed],[2,1,[12]]);
        assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.panels().filter(p => !p.closed)
          .map(p => [p.definition.id,p.location])),[['mosaic-view','main'],['mosaic-'+type,'side']]);
        if (width >= 1280) assert(await read(t => {
          const assets = document.querySelector('[data-assets-content]').getBoundingClientRect();
          const board = sceneProbe.panel('view').node.getBoundingClientRect();
          const side = sceneProbe.panel(t).node.getBoundingClientRect();
          return assets.width && assets.right <= board.left && board.right <= side.left &&
            side.top < document.getElementById('workspace-io-card').getBoundingClientRect().top;
        },type),'Assets, board, one side panel, Import / Export');
        assert.equal(await read(() => document.querySelector('#workspace-tutorial-note > p').textContent),
          id === geo ? 'Drag a loop.' : 'Press Play.');
        if (id === geo) {
          await waitFor(async () => {
            const l = await curves();
            return l.relaxed && l.settled && l.still && l.classText === '0' && l.count === 4 && l.group === 'H₁ = ℤ⁴';
          },20000,'five settled curves');
          assert.equal(await read(() => sceneProbe.find('#homology-class').textContent),'Your loop: 0');
          assert(!await visible(inset) && !await read(s => sceneProbe.find(s).checked,dots));
        } else {
          await waitFor(async () => (await lifted()).ready,30000,'lifted trail');
          const trajectory = await read(t => {
            const e = sceneProbe.editor(t), motion = e.objectIO('mosaic-ball');
            const {ball,cover} = e.environment.window.MosaicCalculator.__test.spaceView.session;
            return {motion,points:ball.trail.length,tile:ball.tileIndex,lift:cover.ball?.index,trail:cover.ball?.trail.length};
          },type);
          const {motion,points,tile,lift:copy,trail} = trajectory;
          assert(motion.placed && motion.aimed && !motion.playing && points > 2);
          assert.equal(motion.motion,id === cover ? 'cover' : 'board');
          assert.equal(motion.space,'disc');
          assert.equal(copy,tile);
          assert(trail>2);
        }
        await shot('result');
        await use(buttons+':first-child');
        await check(1,false,'how');
        if (id === geo) {
          const [a,b] = await boardPoints([[.5,1.4],[.9,1.4]]);
          await drag(a,b);
          assert(!await visible(inset) && !await read(s => sceneProbe.find(s).checked,dots));
        }
        else await use(play);
        await check(1,true,'how-done');
        await click(next);
        if (id === geo) await waitFor(async () => !(await frame()));
        else await check(2,false);
        if (id === geo && width === 1400) {
          await start();
          for (let step=1;step<=5;step++) {
            await expect(step,false);
            await key('ArrowRight','ArrowRight',39,9);
          }
          await waitFor(async () => !(await frame()),20000,'Skip through Geodesics');
          assert.equal((await curves()).classText,'0');
          assert(await visible(inset) && await read(s => sceneProbe.find(s).checked,dots));
        }
      }
      async function resultPage() {
        await start(true);
        assert.equal((await state()).genus,1);
        assert.equal((await state()).removed.length,0);
        assert.equal(await value(action),'tile');
        assert.deepEqual(await read(() => [sceneProbe.panel('view').location,!!sceneProbe.panel('space-input'),sceneProbe.panel('statistics').location]),
          ['main',false,'side']);
        if (width >= 1280) assert(await read(() => {
          const left = document.querySelector('[data-assets-content]').getBoundingClientRect();
          const middle = sceneProbe.panel('view').node.getBoundingClientRect();
          const side = sceneProbe.panel('statistics').node.getBoundingClientRect();
          return left.width > 0 && left.right <= middle.left && middle.right <= side.left &&
            side.top < document.getElementById('workspace-io-card').getBoundingClientRect().top;
        }),'Assets, board, statistics, Import / Export');
        await shot('result');
        if (width === 1400) {
          const tab = await read(() => sceneProbe.panel('view').id);
          await use('[data-canvas-tab-close="'+tab+'"]');
        }
        await use(buttons+':first-child');
        if (width === 1400) {
          await expect(1,false);
          const p = await point('[data-asset-key^="mosaic-space:"]',.5,.5,true);
          await press(p);
          await press(p,'left',2);
          await waitFor(() => visible(board),5000,'reopen S from its Assets tile');
        }
        await check(1,false,'how');
        await select(action,'reverse-glue');
        await tile(10,-.48);
        assert.match((await check(1,true)).text,/Klein bottle/);
        await click(next);
        await check(2,false);
        await tile(10,-.48);
        assert.match((await check(2,true)).text,/torus again/);
        await click(next);
        await waitFor(() => visible(buttons));
        await start(true);
        await use(buttons+':last-child');
        await expect(1,false);
        assert.equal((await state()).genus,2,'a postscript prepares genus two from the torus');
        await open(disc);
        await expect(1,true);
        await shot('cover-from-result');
        if (width === 1400) {
          await click(next);
          for (let step=2;step<=8;++step) {
            await expect(step,false);
            await key('ArrowRight','ArrowRight',39,9);
          }
          await waitFor(async () => !(await frame()));
          assert.equal(await value(picture),'conformal','Skip reaches the boundary comparison');
        }
      }
      try {
        await start();
        await click(next);
        await check(1,false,'early-next');
        for (const [i,act] of actions.entries()) {
          const n = i+1;
          await check(n,false,'before');
          await act(false);
          const done = await check(n,true,'done');
          if (n === actions.length) {
            await click(next);
            await waitFor(async () => !(await frame()));
            break;
          }
          await click(next);
          await check(n+1,false);
          await click(back);
          const editStep = id === geo && (n === 1 || n === 4);
          const restored = await check(n,editStep,'back');
          if (id === cover && n === 6) await waitFor(() => read(() => {
            const state = sceneProbe.editor('poincare').objectIO('mosaic-ball');
            return state.ready && !state.follow && state.pan.x !== 0 && state.playing && state.space === 'disc';
          }),15000,'Back restores the dragged camera and moving ball');
          if (editStep) {
            assert.equal(restored.text,done.text,'Back retains the completed drawing');
            if (n === 1) assert.deepEqual(await samples(),raw);
            else assert.equal((await curves()).classText,'0');
          } else {
            await act(true);
            await check(n,true);
          }
          await click(next);
        }
        if (id === root) {
          assert.deepEqual(await read(() => [...document.querySelectorAll('#workspace-tutorial-note .workspace-tutorial-actions button')]
            .map(b => b.textContent)),['Geodesics','Billiards on a closed surface','The universal cover']);
        }
        if (id === root) await resultPage();
        if (id === game) {
          await use(buttons+':last-child');
          await check(1,true,'cover-nonorientable');
          assert(!(await state()).orientable,'the cover keeps the learner’s reversed seam');
        }
        if (id !== root) await postscriptResult();
        console.log('PASS',id,size,touch?'touch':'mouse','including Back at every transition');
      } catch (error) {
        await shot('failure');
        console.error(id,size,await frame());
        throw error;
      }
    }
  }
}).catch(error => { console.error(error); process.exitCode = 1; });
