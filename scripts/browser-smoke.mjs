import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Run against a dedicated Chromium profile and a running `npm run preview`.
const cdpOrigin = process.env.CDP_ORIGIN || 'http://127.0.0.1:9331';
const demo = process.env.DEMO_URL || 'http://127.0.0.1:4173/agentic-requirements-lab/';
const offline = pathToFileURL(resolve('dist/relay-offline.html')).href;
const screenshotDir = process.env.SCREENSHOT_DIR;
const targets = await (await fetch(`${cdpOrigin}/json/list`)).json();
const page = targets.find(target => target.type === 'page');
assert(page, 'No Chromium page target');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve,reject) => { ws.addEventListener('open',resolve,{once:true}); ws.addEventListener('error',reject,{once:true}); });
let sequence = 0;
const pending = new Map();
const errors = [];
const NETWORK_FAILURES = new Set(['Document','Stylesheet','Script','XHR','Fetch']);
ws.addEventListener('message',event => {
  const data = JSON.parse(event.data);
  if (data.id) { const wait = pending.get(data.id); if (!wait) return; clearTimeout(wait.timer); pending.delete(data.id); if (data.error) wait.reject(new Error(data.error.message)); else wait.resolve(data.result); }
  if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
  if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') errors.push(data.params.args.map(arg=>arg.value || arg.description).join(' '));
  if (data.method === 'Network.loadingFailed' && NETWORK_FAILURES.has(data.params.type) && !data.params.canceled) errors.push(`${data.params.type}: ${data.params.errorText}`);
  if (data.method === 'Network.responseReceived' && data.params.response.status >= 400) errors.push(`${data.params.type}: HTTP ${data.params.response.status}`);
});
function send(method,params = {}) {
  const id = ++sequence;
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(Error(`Timeout: ${method}`)); },7000);
    pending.set(id,{resolve,reject,timer}); ws.send(JSON.stringify({id,method,params}));
  });
}
async function ev(expression) {
  const response = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  return response.result.value;
}
const q = css => `document.querySelector(${JSON.stringify(css)})`;
const wait = async (expression,label) => {
  for (let i=0;i<80;i++) { if (await ev(expression)) return; await new Promise(r=>setTimeout(r,50)); }
  throw Error(`Did not find ${label || expression}`);
};
const click = async css => { await wait(q(css),css); await ev(`${q(css)}.click()`); };
const mouseClick = async css => {
  const [x,y] = await ev(`(()=>{const el=${q(css)};const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(!el.contains(document.elementFromPoint(x,y)))throw Error('Expected visible pointer target');return [x,y];})()`);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1});
};
const clickText = async (text,scope='button') => {
  const expression = `[...document.querySelectorAll(${JSON.stringify(scope)})].find(el=>el.textContent.trim().includes(${JSON.stringify(text)}) && el.getClientRects().length)`;
  await wait(expression,text); await ev(`(${expression}).click()`);
};
const input = async (css,value,change=false) => {
  await wait(q(css),css);
  return ev(`(()=>{const el=${q(css)};el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('${change?'change':'input'}',{bubbles:true}));})()`);
};
const hasText = (text,scope='body') => wait(`${q(scope)}?.textContent?.includes(${JSON.stringify(text)})`,text);
const selectTab = async tab => { await click(`.detail-tabs a[href$="/${tab}"]`); await wait(q(`.tab-${tab}`),tab); };
const show = async url => { const result = await send('Page.navigate',{url}); assert(!result.errorText,result.errorText); await wait(q('.topbar'),'application loaded'); };
const reload = async () => { await ev('window.__relayTestBeforeReload = true'); await send('Page.reload',{ignoreCache:true}); await wait(`!window.__relayTestBeforeReload && ${q('.topbar')}`,'reload completed'); };
async function size(width,height,mobile=false) { await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile}); }
async function screenshot(name) {
  if (!screenshotDir) return;
  await mkdir(screenshotDir,{recursive:true});
  await ev('window.scrollTo(0,0)');
  const {data} = await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true});
  await writeFile(resolve(screenshotDir,name),Buffer.from(data,'base64'));
}
const stateFor = id => ev(`JSON.parse(localStorage.getItem('relay-requirements-v1')).requirements.find(item=>item.id===${JSON.stringify(id)})`);

try {
  for (const domain of ['Page','Runtime','Network']) await send(`${domain}.enable`);
  await send('Network.clearBrowserCache'); await send('Storage.clearDataForOrigin',{origin:new URL(demo).origin,storageTypes:'local_storage'});
  await size(1440,1000);
  await show(demo);
  await hasText('Requirements','h1');
  assert.equal(await ev(`document.querySelectorAll('.requirement-row').length`),10);
  await screenshot('relay-workspace.png');
  await click('.feature');
  await wait(q('.rc-live .rs-preview-form'),'canvas live preview');
  await wait(`${q('.rc-world')}.style.transform && ${q('.rc-percent')}.value!==''`);
  await screenshot('relay-canvas.png');
  await mouseClick('.rc-live .rs-preview-form button[type=submit]');
  await wait(`${q('.rc-live [data-entry-error]')}.textContent.length > 0`,'inline invalid email');
  await input('.rc-live [name=entry]','teammate@example.test');
  await input('.rc-live [name=choice]','Viewer',true);
  await mouseClick('.rc-live .rs-preview-form button[type=submit]');
  await hasText('Invitation sent','.rc-live');
  await click('.rc-live [data-restart]');
  await wait(q('.rc-live .rs-preview-form'));
  console.log('PASS: Seeded canvas contains a live invitation form with validation, confirmation, and restart.');

  await click('[data-app=list]');
  await click('[data-app=new]');
  await input('#requirement-form [name=title]','Approval workflow for workspace access');
  await input('#requirement-form [name=description]','A workspace owner reviews an access request and sees the approval result.');
  await input('#requirement-form [name=sourceType]','Feedback',true);
  await input('#requirement-form [name=sourceName]','Illustrative support note');
  await click('#requirement-form button[type=submit]');
  await hasText('Approval workflow for workspace access','h1');
  const reqId = await ev('location.hash.split("/")[2]');
  assert.match(reqId,/^REQ-\d+$/);
  await hasText('Illustrative support note','.source-list');
  await click('[data-app=clarify]');
  await wait('document.querySelectorAll("#answers-form textarea").length===3','three clarification questions');
  await input('#answers-form [name=answer-0]','Only workspace owners may approve.');
  await click('#answers-form button[type=submit]');
  assert.equal((await stateFor(reqId)).status,'Discovery');
  assert.equal((await stateFor(reqId)).area,'Identity');
  console.log('PASS: Create requirement from feedback, classify it, and record clarifications.');

  await clickText('Create requirement canvas','.artifact-row');
  await wait(q('.rc-node h3'));
  const process = '.rc-node:has(h3)';
  const targetNode = `[...document.querySelectorAll('${process}')].find(el=>el.querySelector('h3')?.textContent==='Primary workflow')`;
  await wait(targetNode,'business process node');
  await ev(`${targetNode}.querySelector('[data-action=edit]').click()`);
  await input('.rc-editor [name=title]','Owner approval process');
  await input('.rc-editor [name=body]','Request access → Owner reviews request → Owner approves or rejects');
  await click('.rc-editor button[type=submit]');
  await hasText('Owner approval process','.rc-nodes');
  const dragNode = `[...document.querySelectorAll('.rc-node')].find(el=>el.querySelector('h3')?.textContent==='Owner approval process')`;
  const original = (await stateFor(reqId)).canvas.nodes.find(node=>node.title==='Owner approval process');
  const [x,y] = await ev(`(()=>{const box=${dragNode}.querySelector('h3').getBoundingClientRect();return [Math.round(box.left+box.width/2),Math.round(box.top+box.height/2)]})()`);
  for (const [type,dx,dy,buttons] of [['mouseMoved',0,0,0],['mousePressed',0,0,1],['mouseMoved',60,35,1],['mouseReleased',60,35,0]]) await send('Input.dispatchMouseEvent',{type,x:x+dx,y:y+dy,button:type==='mouseMoved'?'none':'left',buttons,clickCount:type==='mouseMoved'?0:1});
  const moved = (await stateFor(reqId)).canvas.nodes.find(node=>node.id===original.id);
  assert(Math.abs(original.x - moved.x)>20, 'business process node moved with mouse');
  await click('[data-action=zoom-in]');
  await click('[data-action=fit]');
  const beforeNodes = (await stateFor(reqId)).canvas.nodes.length;
  await input('.rc-compose textarea','Add a business rule: Only an owner can approve');
  await click('.rc-compose button[type=submit]');
  await wait(`document.querySelectorAll('.rc-node').length > ${beforeNodes}`,'agent adds node');
  const withRule = (await stateFor(reqId)).canvas;
  const newNodeId = withRule.nodes.find(node=>node.kind==='Business Rule').id;
  await click(`[data-node-id="${original.id}"] [data-action=port-out]`);
  await click(`[data-node-id="${newNodeId}"] [data-action=port-in]`);
  assert((await stateFor(reqId)).canvas.edges.some(edge=>edge.from===original.id&&edge.to===newNodeId));
  await click(`[data-node-id="${newNodeId}"] [data-action=delete]`);
  assert(!(await stateFor(reqId)).canvas.edges.some(edge=>edge.from===newNodeId||edge.to===newNodeId));
  console.log('PASS: Create canvas; edit and physically drag process; zoom, generate, connect, and delete artifacts.');

  await selectTab('studio');
  await click('[data-mode=standalone]');
  await click('[data-variant=focused]');
  await wait(q('.rs-preview--independent.rs-preview--focused'));
  await input('.tab-studio [name=entry]','New workspace access request');
  await input('.tab-studio [name=choice]','Exception path',true);
  await click('.tab-studio .rs-preview-form button[type=submit]');
  await hasText('Walkthrough complete','.tab-studio');
  await click('.tab-studio [data-action=save]');
  await click('.tab-studio [data-action=showcase]');
  await hasText('Version 1 · Quick form','.rs-snapshot');
  await input('[data-feedback-form] textarea','Confirm the denied path separately.');
  await click('[data-feedback-form] button[type=submit]');
  await hasText('Confirm the denied path separately.','.rs-feedback-list');
  await click('[data-action=restore]');
  await hasText('Current draft restored from Version 1','.rs-notice');
  await click('[data-mode=repo]'); await hasText('Simulated','.tab-studio');
  await click('.tab-studio [data-action=review]');
  await click('.tab-studio [data-action=approve-review]');
  assert.equal((await stateFor(reqId)).studio.draft.review,'reviewed');
  console.log('PASS: Operate standalone template, save/restore version, post feedback, and rehearse mock repo review.');

  await selectTab('delivery');
  await hasText('Approval required for delivery','.tab-delivery');
  await selectTab('spec');
  await click('.tab-spec [data-action=generate]');
  await hasText('Owner approval process','.tab-spec');
  await input('.tab-spec textarea[data-section="7"]','Implement the approval decision\nVerify the rejection branch');
  await click('.tab-spec [data-action=review]');
  await hasText('First revision','.relay-compare-head');
  await click('.tab-spec [data-action=confirm]');
  assert.equal(await ev(`${q('.tab-spec [data-action=publish]')}.disabled`),true);
  await click('.tab-spec [data-confirm]');
  await click('.tab-spec [data-action=publish]');
  await hasText('V1 approved baseline','.tab-spec');
  const baseline = (await stateFor(reqId)).specs[0];
  assert.equal(baseline.state,'Approved');
  assert.match(baseline.sections['Implementation Tasks'],/rejection branch/);
  assert(baseline.prototypeVersionId,'spec pins latest saved prototype');
  console.log('PASS: Edit spec, inspect diff, and require explicit human approval before publication.');

  await selectTab('delivery');
  await click('.tab-delivery [data-action=create]');
  await click('.tab-delivery [data-stage="2"]');
  await hasText('Verify the rejection branch','.relay-inspector');
  await click('.tab-delivery [data-stage="4"]');
  await hasText('Pull request','.relay-inspector');
  assert.match(await ev(`${q('.relay-inspector a[href*="/commit/"]')}.textContent.trim()`),/^[a-f0-9]{40}$/);
  await click('.tab-delivery [data-stage="5"]');
  await hasText('Passed (simulated)','.relay-inspector');
  await click('.tab-delivery [data-stage="6"]');
  await hasText('Browser Evidence','.relay-inspector');
  await click('.relay-evidence-list [data-evidence="1"]');
  await hasText('Illustrative screenshot','.relay-inspector');
  await click('.relay-evidence-list [data-evidence="2"]');
  await click('[data-frame="2"]');
  await hasText('3 / 3','.relay-inspector');
  await click('.relay-evidence-list [data-evidence="3"]');
  await click('[data-action=open-showcase]');
  await hasText('Version 1 · Quick form','.rs-snapshot');
  assert.equal((await stateFor(reqId)).deliveries[0].specId,baseline.id);
  console.log('PASS: Follow pinned delivery to tasks, SHA, PR, tests, browser fixture, replay, and live Showcase.');

  await reload();
  await hasText('Version 1 · Quick form','.rs-snapshot');
  await hasText('Confirm the denied path separately.','.rs-feedback-list');
  const afterReload = await stateFor(reqId);
  assert.equal(afterReload.canvas.nodes.find(n=>n.id===original.id).x,moved.x);
  assert.deepEqual(afterReload.specs[0],baseline);
  assert.equal(afterReload.deliveries.length,1);
  await selectTab('canvas');
  await ev(`${dragNode}.querySelector('[data-action=edit]').click()`);
  await input('.rc-editor [name=body]','Revised process: explicit rejection reason'); await click('.rc-editor button[type=submit]');
  await selectTab('spec'); await hasText('Source drift detected','.tab-spec');
  assert.deepEqual((await stateFor(reqId)).specs[0],baseline);
  await click('[data-app=list]'); await input('#query','Approval workflow');
  assert.equal(await ev('document.querySelectorAll(".requirement-row").length'),1);
  await click('[data-app=theme]'); assert.equal(await ev('document.documentElement.dataset.theme'),'dark');
  await size(390,844,true); await wait('window.innerWidth === 390','mobile viewport');
  assert(await ev('document.documentElement.scrollWidth <= window.innerWidth'));
  await click('[data-app=mobile]'); await click('[data-app=directions]');
  await click('[data-app=mode][data-value=agent]'); await hasText('What are we building?','h1');
  await clickText('Model a team invite workflow'); await click('#agent-form button[type=submit]'); await hasText('Demo Agent suggestions','.agent-result');
  await click('[data-app=mobile]'); await click('[data-app=directions]');
  await click('[data-app=mode][data-value=canvas]'); await wait(q('.relay-canvas'),'Canvas-first workspace');
  console.log('PASS: Reload persisted state, detect source drift, search, switch theme and entry modes, and render a narrow viewport.');

  await size(1440,1000); await show(offline); await wait(q('#query'),'offline single-file workspace');
  await click('[data-app=new]'); await input('#requirement-form [name=title]','Offline smoke: save a quick requirement');
  await input('#requirement-form [name=complexity]','Quick',true); await click('#requirement-form button[type=submit]');
  const offlineId = await ev('location.hash.split("/")[2]');
  await reload(); await hasText('Offline smoke: save a quick requirement','h1');
  assert.equal((await stateFor(offlineId)).canvas,null);
  await selectTab('spec'); await click('[data-action=generate]'); await hasText('No graph nodes were linked.','.tab-spec');
  console.log('PASS: Self-contained file:// Demo, local persistence, and quick Spec path without a canvas.');
  assert.deepEqual(errors,[],'unexpected Chromium runtime, console, HTTP or network errors');
  console.log('PASS: No browser runtime errors or failed asset requests.');
} finally { ws.close(); }
