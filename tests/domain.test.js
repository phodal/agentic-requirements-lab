import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createRequirement, clarify, captureInput, specDraft, seedCanvas, makeDelivery, load, storageKey } from '../src/model.js';
import { esc, safeLink } from '../src/ui.js';

const newReq = () => createRequirement('REQ-999',{title:'Review a workspace access request',description:'Owners approve or deny a request.'});

test('clarification suggests a category without mutating the requirement or calling a service',()=>{
  const req = newReq();
  const suggestion = clarify(req);
  assert.equal(suggestion.area,'Identity');
  assert.equal(suggestion.questions.length,3);
  assert.equal(req.status,'Intake');
  assert.equal(req.clarification,null);
});

test('each canvas holds its own nodes; no edge points outside its graph',()=>{
  const first = seedCanvas(newReq());
  const second = seedCanvas(newReq());
  const ids = new Set(first.nodes.map(node=>node.id));
  assert(first.edges.every(edge=>ids.has(edge.from) && ids.has(edge.to)));
  assert(second.nodes.every(node=>!ids.has(node.id)));
});

test('snapshots capture business edits, connections and prototype versions but not movement',()=>{
  const req = newReq();
  req.canvas = seedCanvas(req);
  const process = req.canvas.nodes.find(node=>node.kind==='Business Process');
  const original = captureInput(req);
  process.x += 99;
  assert.equal(captureInput(req),original);
  process.body = 'Start → Recover → Retry';
  const next = specDraft(req);
  assert.notEqual(next.sourceInput,original);
  assert(next.nodeIds.includes(process.id));
  assert.match(next.sections['Functional Requirements'],/Start → Recover → Retry/);
  req.studio = {versions:[{id:'prototype-local-v1'}]};
  assert.notEqual(captureInput(req),next.sourceInput);
  assert.equal(specDraft(req).prototypeVersionId,'prototype-local-v1');
});

test('delivery rejects unapproved or foreign revisions and pins the approved source',()=>{
  const req = newReq();
  const draft = specDraft(req);
  req.specs.push(draft);
  assert.equal(makeDelivery(req,draft),null);
  assert.equal(makeDelivery(req,{...draft,state:'Approved'}),null);
  draft.state = 'Approved';
  const run = makeDelivery(req,draft);
  assert(run?.simulated);
  assert.equal(run.specId,draft.id);
  assert.match(run.commit.sha,/^[\da-f]{40}$/);
  assert.match(run.pr.url,/^https:\/\/github\.example\//);
  assert.equal(specDraft(req).version,2);
  assert.equal(run.version,1);
});

test('stored state is restored; invalid or unavailable storage falls back to demo fixtures',()=>{
  const custom = { version:1,count:109,direction:'agent',theme:'dark',requirements:[newReq()] };
  assert.deepEqual(load({getItem:key=>key===storageKey ? JSON.stringify(custom) : null}),custom);
  assert.equal(load({getItem:()=>'{broken'}).requirements.length,10);
  assert.equal(load({getItem:()=>{throw Error('denied');}}).requirements.length,10);
});

test('untrusted source links and user text cannot inject executable HTML',()=>{
  assert.equal(esc(`<img src=x onerror='bad()'> & "hi"`),'&lt;img src=x onerror=&#39;bad()&#39;&gt; &amp; &quot;hi&quot;');
  assert.equal(safeLink('javascript:alert(1)'),'');
  assert.equal(safeLink('https://name:password@example.test/path'),'');
  assert.equal(safeLink('https://example.test/reference'),'https://example.test/reference');
});
