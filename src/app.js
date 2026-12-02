import { clarify, createRequirement, load, seedCanvas, statuses, storageKey, today, uid } from './model.js';
import { esc, icon, safeLink } from './ui.js';
import { mountCanvas } from './canvas.js';
import { mountStudio } from './studio.js';
import { mountSpec, mountDelivery } from './spec.js';

const root = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const state = load(storage);
const tabs = [['overview','Overview','layers'],['canvas','Canvas','canvas'],['studio','Prototype','monitor'],['spec','Living Spec','file-text'],['delivery','Delivery','git-branch']];
const directions = [['list','List-first','list','Triage many requirements and jump directly into delivery or deeper discovery.'],['canvas','Canvas-first','canvas','Start in the featured board; use spatial models to explore complex requirements.'],['agent','Agent-first','sparkles','Start with a brief; Demo Agent suggests questions and next actions.']];
const categories = ['Identity','Activation','Billing','Platform','Engagement'];
const priorities = ['High','Medium','Low'];
const sourceTypes = ['Feedback','GitHub Issue','Document'];
const filters = { query:'', status:'', area:'', priority:'', sort:'Workspace order', group:true, view:'all' };
const collapsed = new Set();
let cleanup, activeReq, toastTimer, phoneNav = false, lastRoute = '', previousFocus;
const glyph = icon;
const byId = id => state.requirements.find(item => item.id === id);
const featured = () => byId('REQ-104') || state.requirements[0];
const labelForDirection = () => directions.find(item => item[0] === state.direction)?.[1] || 'List-first';
const statusIcon = status => `<span class="status-icon ${status.toLowerCase()}" aria-label="${esc(status)}" role="img">${status === 'Delivered' ? glyph('check',10) : ''}</span>`;
const ownerMark = owner => `<span class="avatar a-${['Alex Morgan','Jamie Chen','Sam Rivera','You'].indexOf(owner)}" title="${esc(owner)}" aria-label="${esc(owner)}" role="img">${esc(owner.split(' ').map(part => part[0]).join('').slice(0,2))}</span>`;
const priorityMark = value => `<span class="priority-bars p-${value.toLowerCase()}" title="${esc(value)} priority" aria-label="${esc(value)} priority" role="img"><i></i><i></i><i></i></span>`;
const option = (value, selected) => `<option${value === selected ? ' selected' : ''}>${esc(value)}</option>`;
const markupLogo = `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.2 4.6h9.1a3.2 3.2 0 0 1 2.5 5.2l-1.1 1.3H5.6l3.9-4.5H2.6l1.6-2Zm15.6 14.8h-9.1a3.2 3.2 0 0 1-2.5-5.2l1.1-1.3h9.1l-3.9 4.5h6.9l-1.6 2Z"/></svg>`;
const btn = (label, action, sym = '', cls = '', attrs = '') => `<button type="button" class="btn ${cls}" data-app="${action}" ${attrs}>${sym ? glyph(sym,15) : ''}${esc(label)}</button>`;
const simpleNav = (label, sym, target, selected, extra = '') => `<button type="button" class="side-link${selected ? ' is-active' : ''}" data-app="${target}" ${selected ? 'aria-current="page"' : ''}>${glyph(sym,16)}<span>${esc(label)}</span>${extra}</button>`;
function save() {
  try { if (!storage) throw Error('Unavailable'); storage.setItem(storageKey, JSON.stringify(state)); }
  catch { toast('Browser storage is unavailable. Changes will not survive refresh.'); }
}
function toast(text) {
  const el = document.querySelector('#toast');
  el.innerHTML = `${glyph('info',16)}<span>${esc(text)}</span>`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3900);
}
function hashFor(req, tab = 'overview') { return req ? `#/requirements/${req.id}/${tab}` : '#/'; }
function setHash(hash) { if (location.hash === hash) render(false); else location.hash = hash; }
function go(tab, req = activeReq) { if (req) setHash(hashFor(req, tab)); }
function touch(req) { req.updated = today(); delete req.updatedLabel; save(); }
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  if (parts[0] === 'requirements' && parts[1]) {
    const req = byId(parts[1]);
    if (req) return { req, tab:tabs.some(([tab]) => tab === parts[2]) ? parts[2] : 'overview', showcase:parts[3] === 'showcase', prototypeVersionId:parts[4] };
  }
  if (parts[0] === 'agent') return { entry:'agent' };
  if (parts[0] === 'list') return { entry:'list' };
  if (state.direction === 'agent') return { entry:'agent' };
  if (state.direction === 'canvas' && featured()) return { req:featured(), tab:'canvas' };
  return { entry:'list' };
}
function header(current) {
  const crumb = current.req ? `<button type="button" class="crumb-button" data-app="list">Requirements</button>${glyph('chevron-right',12)}<span class="crumb-current mono">${esc(current.req.id)}</span>` : `<span>Workspace</span>${glyph('chevron-right',12)}<span class="crumb-current">${current.entry === 'agent' ? 'Demo Agent' : 'Requirements'}</span>`;
  return `<header class="topbar"><div class="crumb"><button type="button" class="icon-btn mobile-menu" data-app="mobile" aria-label="Toggle navigation">${glyph('menu')}</button>${crumb}</div><div class="top-actions"><span class="local-label"><i></i> Local demo</span><span class="top-rule"></span><button class="icon-btn" type="button" data-app="theme" title="Toggle theme" aria-label="Toggle theme">${glyph(state.theme === 'dark' ? 'sun' : 'moon',17)}</button></div></header>`;
}
function sidebar(current) {
  const agent = current.entry === 'agent';
  return `<aside class="sidebar${phoneNav ? ' is-open' : ''}" aria-label="Workspace navigation"><button type="button" class="workspace-switch" data-app="home" title="Open default workspace"><span class="wordmark">${markupLogo}</span><span><strong>Relay</strong><small>Orbit Product</small></span>${glyph('chevrons-up-down',14)}</button>
    <button type="button" class="side-search" data-app="search">${glyph('search',15)}<span>Search anything</span><kbd>/</kbd></button>
    <div class="side-section"><div class="side-kicker">WORKSPACE</div>
    ${simpleNav('Requirements','layers','list',!agent && filters.view === 'all')}
    ${simpleNav('Intake','inbox','intake',!current.req && !agent && filters.view === 'intake',`<span class="side-count">${state.requirements.filter(req=> req.status === 'Intake').length}</span>`)}
    ${simpleNav('Demo Agent','sparkles','agent',agent, '<span class="side-tag">DEMO</span>')}</div>
    <div class="side-section"><div class="side-kicker">PINNED</div>
    ${simpleNav('Team access canvas','canvas','featured-canvas',false)}
    ${simpleNav('Team access spec','file-text','featured-spec',false)}</div>
    <div class="side-bottom"><button type="button" class="side-link direction-link" data-app="directions">${glyph('sliders',15)}<span>Interaction modes</span>${glyph('chevron-right',13)}</button><div class="profile">${ownerMark('You')}<span><strong>Demo workspace</strong><small>Saved on this device</small></span><button class="icon-btn" type="button" data-app="help" title="Help and shortcuts" aria-label="Help and shortcuts">${glyph('help',16)}</button></div></div></aside>`;
}
function updated(req) { return req.updatedLabel || (Date.now() - Date.parse(req.updated) < 120000 ? 'Just now' : new Date(req.updated).toLocaleDateString(undefined,{month:'short',day:'numeric'})); }
function deliveryCount(req) { return req.deliveries.at(-1)?.tasks?.length || 0; }
function candidateRows() {
  const needle = filters.query.trim().toLowerCase();
  const status = filters.view === 'intake' ? 'Intake' : filters.status;
  const records = state.requirements.filter(req => (!status || req.status === status) && (!filters.area || req.area === filters.area) && (!filters.priority || req.priority === filters.priority) && [req.id,req.title,req.description,req.area,...req.sources.map(source=>source.label)].join(' ').toLowerCase().includes(needle));
  if (filters.sort === 'Priority') records.sort((a,b) => priorities.indexOf(a.priority)-priorities.indexOf(b.priority));
  if (filters.sort === 'Newest first') records.sort((a,b) => Number(b.id.slice(4))-Number(a.id.slice(4)));
  if (filters.sort === 'Title (A–Z)') records.sort((a,b) => a.title.localeCompare(b.title));
  return records;
}
function bodyRows() {
  const records = candidateRows();
  const groupOrder = records.some(req => req.status === 'Intake') ? ['Intake',...statuses.filter(s=>s!=='Intake')] : statuses;
  const groups = filters.group ? groupOrder.map(status=>[status,records.filter(req=>req.status===status)]).filter(([,rows])=>rows.length) : [['', records]];
  if (!records.length) return `<div class="workspace-empty">${glyph(filters.view === 'intake' && !filters.query ? 'inbox':'search',25)}<h2>${filters.view === 'intake' && !filters.query ? 'Intake is clear' : 'No requirements found'}</h2><p>${filters.view === 'intake' && !filters.query ? 'New requests will appear here before triage.' : 'Try another search or clear the filters.'}</p>${filters.view === 'intake' ? btn('New requirement','new','plus','primary') : btn('Clear search & filters','clear')}</div>`;
  return groups.map(([status,rows]) => `<section class="requirement-group" aria-label="${esc(status || 'All requirements')}">${status ? `<button type="button" class="group-heading" data-app="collapse" data-value="${status}" aria-expanded="${!collapsed.has(status)}">${glyph(collapsed.has(status) ? 'chevron-right' : 'chevron',13)}${statusIcon(status)}<strong>${status}</strong><span>${rows.length}</span></button>` : ''}${status && collapsed.has(status) ? '' : rows.map(req => `<a class="requirement-row row-grid" href="${hashFor(req)}" aria-label="${esc(`${req.id}: ${req.title}`)}"><span class="row-id">${statusIcon(req.status)}<span class="mono">${esc(req.id)}</span></span><span class="row-title">${esc(req.title)}${req.canvas ? `<span class="row-indicator" title="Canvas available">${glyph('canvas',13)}</span>` : ''}</span><span class="row-area"><span class="area-pill area-${req.area.toLowerCase()}"><i></i>${esc(req.area)}</span></span><span class="row-priority">${priorityMark(req.priority)}</span><span class="row-owner">${ownerMark(req.owner)}</span><span class="row-updated">${esc(updated(req))}</span></a>`).join('')}</section>`).join('');
}
const isFiltered = () => Boolean(filters.status || filters.area || filters.priority);
function worklist() {
  return `<section class="worklist"><header class="workspace-head"><div class="workspace-heading"><div class="eyebrow"><span class="heading-glyph">${glyph(filters.view === 'intake' ? 'inbox' : 'layers',15)}</span> PRODUCT WORKSPACE</div><h1>${filters.view === 'intake' ? 'Intake' : 'Requirements'}</h1><p>${filters.view === 'intake' ? 'Capture and clarify incoming requests.' : 'Track what to build, why it matters, and how it ships.'}</p></div><div class="workspace-actions">${btn('New requirement','new','plus','primary')}</div></header>
    ${filters.view === 'all' ? `<a class="feature" href="${hashFor(featured(),'canvas')}"><span class="feature-glyph">${glyph('canvas',20)}</span><span class="feature-copy"><b>Continue modeling</b><span>Team access & invitations <span class="feature-sep">·</span> <span class="mono">REQ-104</span></span></span><span class="feature-art" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b><b></b><b></b></span><span class="feature-cta">Open canvas ${glyph('arrow-up-right',14)}</span></a>` : ''}
    <div class="list-tools"><div class="list-segment" role="group" aria-label="Requirements views"><button type="button" data-app="view-tab" data-value="all" aria-pressed="${filters.view === 'all'}">${glyph('list',14)} All requirements</button><button type="button" data-app="view-tab" data-value="intake" aria-pressed="${filters.view === 'intake'}">${glyph('inbox',14)} Intake</button></div><div class="tool-right"><label class="search-field">${glyph('search',15)}<input id="query" type="search" placeholder="Search…" aria-label="Search requirements" value="${esc(filters.query)}"><kbd>/</kbd></label>${btn(isFiltered() ? 'Filtered' : 'Filter','filter','filter',isFiltered() ? 'active' : '')}${btn('Display','display','sliders','','title="Group or sort the list"')}</div></div>
    <div class="list-frame"><div class="table-heading row-grid" aria-hidden="true"><span>ID</span><span>Requirement</span><span>Area</span><span>Priority</span><span>Owner</span><span>Updated</span></div><div id="rows">${bodyRows()}</div></div><footer class="list-foot"><span id="row-count">${candidateRows().length} of ${state.requirements.length} requirements</span><span>${glyph('keyboard',14)} Press <kbd>C</kbd> to create</span></footer></section>`;
}
function detailHeader(req, tab) {
  return `<div class="detail-header"><div class="detail-bar"><button type="button" data-app="list" class="icon-btn back-btn" title="Back to requirements" aria-label="Back to requirements">${glyph('arrow-left',17)}</button><div><span class="detail-key mono">${esc(req.id)}</span><strong>${esc(req.title)}</strong></div><span class="detail-status">${statusIcon(req.status)} ${esc(req.status)}</span></div><nav class="detail-tabs" aria-label="Requirement views">${tabs.map(([key,label,sym])=>`<a href="${hashFor(req,key)}"${tab === key ? ' aria-current="page"' : ''}>${glyph(sym,15)}${label}</a>`).join('')}</nav></div>`;
}
const sourceGlyph = {Feedback:'message','GitHub Issue':'git-branch',Document:'file-text'};
function overview(req) {
  const latestSpec = req.specs.at(-1);
  const actions = [
    req.canvas || req.complexity === 'Complex' ? ['canvas','canvas',req.canvas ? 'Requirement Canvas' : 'Create requirement canvas',req.canvas ? `${req.canvas.nodes.length} artifacts · ${req.canvas.edges.length} connections` : 'Map process, decisions, and acceptance criteria in one place.'] : ['spec','file-text','Quick path to a spec','Capture the requirement without setting up a canvas.'],
    ['studio','monitor','Prototype Studio','Try an interactive workflow and capture feedback.'],
    ['spec','file-text','Living Spec',latestSpec ? `Revision v${latestSpec.version} · ${latestSpec.state}` : 'Generate a versioned specification for review.'],
    ['delivery','git-branch','Delivery Trace',deliveryCount(req) ? `${deliveryCount(req)} completed work items · Demo` : 'Link an approved revision to simulated delivery.'],
  ];
  if (actions[0][0] === 'spec') actions.splice(2,1);
  return `<section class="overview"><div class="overview-main"><div class="eyebrow">REQUIREMENT OVERVIEW</div><h1>${esc(req.title)}</h1><p class="req-description">${esc(req.description || 'No description yet.')}</p><div class="overview-buttons">${btn('Edit requirement','edit','file-text')}${btn(req.clarification ? 'Refresh clarification' : 'Clarify with Demo Agent','clarify','sparkles','accent-button')}</div>
    <section class="overview-panel clarify-panel"><div class="panel-heading"><span class="panel-glyph">${glyph('sparkles',17)}</span><div><h2>Discovery notes</h2><p>Deterministic demo · no AI model is called</p></div></div>${req.clarification ? `<p>Suggested category: <strong>${esc(req.clarification.area)}</strong> · Suggested scope: <strong>${esc(req.clarification.complexity)}</strong></p><form id="answers-form">${req.clarification.questions.map((question,i)=>`<label class="form-label"><span>${i+1}. ${esc(question)}</span><textarea name="answer-${i}" rows="2" maxlength="1500" placeholder="Add an answer or leave open…">${esc(req.answers[i])}</textarea></label>`).join('')}<button class="btn" type="submit">${glyph('check',15)} Save answers</button></form>` : `<p>Identify who benefits, how the workflow should behave, and what evidence would verify it.</p>`}</section>
    <section class="artifact-block"><div class="subheading"><h2>Connected work</h2><span>Pick up at any stage</span></div>${actions.map(([key,sym,label,description])=>`<a class="artifact-row" href="${hashFor(req,key)}"><span class="panel-glyph">${glyph(sym,17)}</span><span><strong>${esc(label)}</strong><small>${esc(description)}</small></span>${glyph('arrow-up-right',16)}</a>`).join('')}</section></div>
    <aside class="overview-side"><section class="overview-panel"><div class="subheading"><h2>Properties</h2></div><dl class="properties"><div><dt>Status</dt><dd><select aria-label="Requirement status" data-field="status">${statuses.map(value=>option(value,req.status)).join('')}</select></dd></div><div><dt>Priority</dt><dd><select aria-label="Requirement priority" data-field="priority">${priorities.map(value=>option(value,req.priority)).join('')}</select></dd></div><div><dt>Product area</dt><dd>${esc(req.area)}</dd></div><div><dt>Scope</dt><dd>${esc(req.complexity)}</dd></div><div><dt>Owner</dt><dd>${ownerMark(req.owner)} ${esc(req.owner)}</dd></div></dl></section>
    <section class="overview-panel"><div class="subheading"><h2>Sources</h2><button type="button" class="icon-btn" data-app="source" aria-label="Add source" title="Add source">${glyph('plus',17)}</button></div>${req.sources.length ? `<ul class="source-list">${req.sources.map(source => { const link = safeLink(source.url); return `<li>${glyph(sourceGlyph[source.type] || 'link',16)}<span><small>${esc(source.type)}</small>${link && !new URL(link).hostname.endsWith('.example') ? `<a rel="noopener noreferrer" target="_blank" href="${esc(link)}">${esc(source.label)} ${glyph('arrow-up-right',12)}</a>` : `<strong>${esc(source.label)}</strong>`}</span></li>`; }).join('')}</ul>` : '<p>No sources linked yet.</p>'}</section>
    <section class="overview-panel"><div class="subheading"><h2>Delivery progress</h2>${glyph('git-branch',15)}</div><div class="progress-line"><i style="width:${deliveryCount(req) ? '100' : '0'}%"></i></div><p>${deliveryCount(req) ? `${deliveryCount(req)} of ${deliveryCount(req)} work items done · simulated` : 'No delivery run started'}</p></section></aside></section>`;
}
let agentBrief = '';
let agentSuggest = false;
function agentHome() {
  return `<section class="agent-home"><span class="agent-orb">${glyph('sparkles',26)}</span><div class="eyebrow">AGENT-FIRST EXPERIMENT · DEMO</div><h1>What are we building?</h1><p>Start with a problem or paste a rough brief. Demo Agent will turn it into an actionable intake.</p><form id="agent-form" class="agent-compose"><label class="sr-only" for="brief">What should we build?</label><textarea id="brief" name="brief" required maxlength="1800" rows="4" placeholder="e.g. Workspace owners need to invite teammates with the right roles…">${esc(agentBrief)}</textarea><div><span>Local rules · no model or network</span><button class="btn primary" type="submit">${glyph('sparkles',15)} Clarify brief</button></div></form>${agentSuggest ? `<div class="overview-panel agent-result"><div class="panel-heading"><span class="panel-glyph">${glyph('sparkles')}</span><div><h2>Demo Agent suggestions</h2><p>No workspace changes yet</p></div></div><ol>${clarify({title:agentBrief.split(/[\n。.!?]/)[0].slice(0,90),description:agentBrief,area:'Platform',complexity:'Complex'}).questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ol><div class="overview-buttons">${btn('Create clarified requirement','agent-create','plus','primary')}${btn('Go to example canvas','featured-canvas','canvas')}</div></div>` : '<div class="agent-starter"><span>Try an example</span><button type="button" data-app="agent-example">Model a team invite workflow</button><button type="button" data-app="agent-example" data-value="billing">Clarify a billing export request</button></div>'}</section>`;
}
function render(focus = false) {
  cleanup?.(); cleanup = undefined;
  const current = route();
  activeReq = current.req;
  document.documentElement.dataset.theme = state.theme;
  root.innerHTML = `<a class="skip-link" href="#main-content">Skip to content</a>${sidebar(current)}<div class="workspace">${header(current)}<main id="main-content" tabindex="-1">${current.req ? `${detailHeader(current.req,current.tab)}<div id="record-view" class="record-view tab-${current.tab}"></div>` : current.entry === 'agent' ? agentHome() : worklist()}</main></div>`;
  if (current.req) {
    const target = document.querySelector('#record-view');
    const ctx = { go, save, toast, showcase:current.showcase, prototypeVersionId:current.prototypeVersionId, openShowcase:versionId => setHash(`${hashFor(current.req,'studio')}/showcase${versionId ? `/${encodeURIComponent(versionId)}` : ''}`) };
    if (current.tab === 'overview') target.innerHTML = overview(current.req);
    if (current.tab === 'canvas') {
      if (!current.req.canvas) { current.req.canvas = seedCanvas(current.req); touch(current.req); }
      cleanup = mountCanvas(target,current.req,ctx);
    }
    if (current.tab === 'studio') cleanup = mountStudio(target,current.req,ctx);
    if (current.tab === 'spec') cleanup = mountSpec(target,current.req,ctx);
    if (current.tab === 'delivery') cleanup = mountDelivery(target,current.req,ctx);
  }
  if (focus) document.querySelector('#main-content').focus({preventScroll:true});
}
function updateRows() {
  const target = document.querySelector('#rows');
  if (!target) return;
  target.innerHTML = bodyRows();
  document.querySelector('#row-count').textContent = `${candidateRows().length} of ${state.requirements.length} requirements`;
}
function list(view = 'all') {
  filters.view = view;
  phoneNav = false;
  setHash('#/list');
}
function setMode(mode) {
  state.direction = mode; save(); dialog.close(); filters.view = 'all'; phoneNav = false; setHash('#/');
}
function showDialog(title, content) {
  previousFocus = document.activeElement;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-btn" type="button" data-app="close" aria-label="Close dialog">${glyph('x',18)}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
  (dialog.querySelector('[data-autofocus]') || dialog.querySelector('input:not([type=hidden]), select, button')).focus();
}
function formFooter(label) { return `<footer class="modal-actions">${btn('Cancel','close')}<button type="submit" class="btn primary">${esc(label)}</button></footer>`; }
function field(label, name, value = '', required = false) { return `<label class="form-label"><span>${label}</span><input name="${name}" ${required ? 'required' : ''} maxlength="140" value="${esc(value)}"></label>`; }
function selectField(label,name,values,selected) { return `<label class="form-label"><span>${label}</span><select name="${name}">${values.map(value=>option(value,selected)).join('')}</select></label>`; }
function requirementDialog(req) {
  showDialog(req ? 'Edit requirement' : 'New requirement', `<form id="requirement-form" class="modal-form"><p>${req ? 'Update intent, scope, and ownership.' : 'Capture the request now. Refine the details whenever you are ready.'}</p>${field('Requirement title','title',req?.title,true)}<label class="form-label"><span>Description</span><textarea rows="4" name="description" maxlength="2500" placeholder="What’s the problem, and who does it affect?">${esc(req?.description)}</textarea></label><div class="form-grid">${selectField('Scope','complexity',['Complex','Quick'],req?.complexity)}${selectField('Priority','priority',priorities,req?.priority || 'Medium')}${selectField('Product area','area',categories,req?.area || 'Platform')}${selectField('Owner','owner',['You','Alex Morgan','Jamie Chen','Sam Rivera'],req?.owner || 'You')}</div>${!req ? `<div class="form-grid">${selectField('Source type','sourceType',['None',...sourceTypes],'None')}${field('Source name (optional)','sourceName')}</div>` : ''}<output class="form-error"></output>${formFooter(req ? 'Save requirement' : 'Create requirement')}</form>`);
  dialog.querySelector('[name="title"]').focus();
}
function searchDialog() {
  showDialog('Search workspace', `<div class="modal-form"><label class="form-label"><span>Title, ID, area or source</span><input type="search" id="global-query" data-autofocus autocomplete="off" placeholder="Find a requirement…"></label><div id="search-results" class="search-results"></div></div>`);
  searchResults('');
}
function searchResults(query) {
  const target = dialog.querySelector('#search-results');
  if (!target) return;
  const q = query.toLowerCase().trim();
  const results = state.requirements.filter(req=>[req.id,req.title,req.area,...req.sources.map(src=>src.label)].join(' ').toLowerCase().includes(q)).slice(0,8);
  target.innerHTML = results.length ? results.map(req=>`<a href="${hashFor(req)}" data-close-dialog>${statusIcon(req.status)}<span class="mono">${esc(req.id)}</span><strong>${esc(req.title)}</strong>${glyph('arrow-up-right',14)}</a>`).join('') : '<p>No results.</p>';
}
function addRequirement(fields, withClarification = false) {
  const req = createRequirement(`REQ-${++state.count}`,fields);
  if (withClarification) { req.clarification = clarify(req); req.area = req.clarification.area; req.complexity = req.clarification.complexity; req.status = 'Discovery'; }
  state.requirements.unshift(req); touch(req); go('overview',req); toast(`${req.id} created`);
}
function applyAction(action, value) {
  const req = activeReq;
  switch(action) {
    case 'home': filters.view = 'all'; phoneNav = false; setHash('#/'); break;
    case 'list': list(); break;
    case 'intake': list('intake'); break;
    case 'agent': phoneNav = false; setHash('#/agent'); break;
    case 'featured-canvas': phoneNav = false; go('canvas',featured()); break;
    case 'featured-spec': phoneNav = false; go('spec',featured()); break;
    case 'mobile': phoneNav = !phoneNav; document.querySelector('.sidebar')?.classList.toggle('is-open',phoneNav); break;
    case 'theme': state.theme = state.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = state.theme; document.querySelector('[data-app="theme"]').innerHTML = glyph(state.theme === 'dark' ? 'sun' : 'moon',17); save(); break;
    case 'new': requirementDialog(); break;
    case 'edit': if (req) requirementDialog(req); break;
    case 'close': dialog.close(); break;
    case 'search': searchDialog(); break;
    case 'view-tab': list(value); break;
    case 'collapse': collapsed.has(value) ? collapsed.delete(value) : collapsed.add(value); updateRows(); [...document.querySelectorAll('.group-heading')].find(el=>el.dataset.value===value)?.focus(); break;
    case 'clear': Object.assign(filters,{query:'',area:'',priority:'',status:''}); render(); break;
    case 'filter': showDialog('Filter requirements',`<form id="filters-form" class="modal-form">${selectField('Status','status',['Any',...statuses],filters.status || 'Any')}${selectField('Area','area',['Any',...categories],filters.area || 'Any')}${selectField('Priority','priority',['Any',...priorities],filters.priority || 'Any')}${formFooter('Apply filters')}</form>`); break;
    case 'display': showDialog('Display options',`<form id="display-form" class="modal-form">${selectField('Sort by','sort',['Workspace order','Newest first','Priority','Title (A–Z)'],filters.sort)}<label class="check-row"><input type="checkbox" name="group"${filters.group ? ' checked' : ''}> Group by status</label>${formFooter('Apply display')}</form>`); break;
    case 'directions': showDialog('Interaction modes',`<div class="modal-form"><p>Three ways into the same requirements and artifacts. Switching does not change your work.</p><div class="direction-options">${directions.map(([key,label,sym,copy])=>`<button type="button" data-app="mode" data-value="${key}" aria-pressed="${state.direction===key}"><span class="panel-glyph">${glyph(sym,19)}</span><span><strong>${label}${key === 'list' ? ' <small>DEFAULT</small>' : ''}</strong><span>${copy}</span></span>${state.direction === key ? glyph('check',17) : glyph('chevron-right',17)}</button>`).join('')}</div></div>`); break;
    case 'mode': setMode(value); toast(`${labelForDirection()} mode selected`); break;
    case 'help': showDialog('Relay quick guide',`<div class="modal-form"><p>Try the pinned Team access canvas, or create your own requirement. All work stays in this browser. No agents, integrations, or repositories are contacted.</p><dl class="shortcut-list"><div><dt>Search workspace</dt><dd><kbd>/</kbd></dd></div><div><dt>Create a requirement</dt><dd><kbd>C</kbd></dd></div><div><dt>Close a dialog</dt><dd><kbd>Esc</kbd></dd></div></dl></div>`); break;
    case 'source': if (req) showDialog('Link a source',`<form id="source-form" class="modal-form"><p>Link feedback, a GitHub issue, or a product document.</p>${selectField('Source type','type',sourceTypes,'Feedback')}${field('Source name','label','',true)}<label class="form-label"><span>URL (optional)</span><input type="url" name="url" placeholder="https://…"></label><output class="form-error"></output>${formFooter('Link source')}</form>`); break;
    case 'clarify': if (req) { req.clarification = clarify(req); req.area = req.clarification.area; req.complexity = req.clarification.complexity; if (req.status === 'Intake') req.status = 'Discovery'; touch(req); render(); document.querySelector('.clarify-panel textarea')?.focus(); toast('Demo Agent classified the request and added three questions'); } break;
    case 'agent-example': agentBrief = value === 'billing' ? 'As a billing owner, I need to export an invoice and understand what happens when an invoice is unavailable.' : 'As a workspace owner, I need a workflow to invite teammates with appropriate roles so we can collaborate safely.'; agentSuggest = false; render(); document.querySelector('#brief')?.focus(); break;
    case 'agent-create': if (agentBrief.trim()) { const description = agentBrief.trim(); agentBrief = ''; agentSuggest = false; addRequirement({title:description.split(/[\n。.!?]/)[0].slice(0,120) || description.slice(0,120),description},true); } break;
  }
}
function onClick(event) {
  const control = event.target.closest('[data-app]');
  if (control) applyAction(control.dataset.app,control.dataset.value);
  if (event.target.closest('[data-close-dialog]') && dialog.open) dialog.close();
  if (event.target.closest('.skip-link')) { event.preventDefault(); document.querySelector('#main-content')?.focus(); }
  if (event.target.closest('a[href^="#/"]')) phoneNav = false;
}
root.addEventListener('click',onClick);
dialog.addEventListener('click',onClick);
dialog.addEventListener('close',()=> { if (previousFocus?.isConnected) previousFocus.focus(); });
root.addEventListener('input',event=> { if (event.target.id === 'query') { filters.query = event.target.value; updateRows(); } });
dialog.addEventListener('input',event=> { if (event.target.id === 'global-query') searchResults(event.target.value); });
root.addEventListener('change',event=> {
  const key = event.target.dataset.field, value = event.target.value;
  if (!activeReq || !((key==='status' && statuses.includes(value)) || (key==='priority' && priorities.includes(value)))) return;
  activeReq[key] = value; touch(activeReq); render(); root.querySelector(`[data-field="${key}"]`)?.focus(); toast('Requirement updated');
});
function onSubmit(event) {
  const form = event.target, req = activeReq;
  if (!['requirement-form','source-form','filters-form','display-form','answers-form','agent-form'].includes(form.id)) return;
  event.preventDefault();
  const data = new FormData(form);
  const get = key => String(data.get(key) || '').trim();
  const error = value => { form.querySelector('.form-error').textContent = value; };
  if (form.id === 'requirement-form') {
    if (!get('title')) return error('A title is required.');
    const fields = Object.fromEntries(['title','description','area','priority','complexity','owner'].map(key=>[key,get(key)]));
    const editing = dialog.querySelector('#dialog-title').textContent === 'Edit requirement';
    dialog.close();
    if (editing && req) { Object.assign(req,fields); touch(req); render(); toast('Requirement updated'); }
    else { if (sourceTypes.includes(get('sourceType'))) fields.sources = [{id:uid(),type:get('sourceType'),label:get('sourceName') || get('sourceType'),url:''}]; addRequirement(fields); }
  }
  if (form.id === 'source-form' && req) {
    if (!get('label')) return error('Enter a source name.');
    if (get('url') && !safeLink(get('url'))) return error('Enter a valid HTTP or HTTPS URL.');
    req.sources.push({id:uid(),type:get('type'),label:get('label'),url:get('url')}); touch(req); dialog.close(); render(); toast('Source linked');
  }
  if (form.id === 'answers-form' && req) { req.clarification.questions.forEach((_,i)=>{ req.answers[i] = get(`answer-${i}`); }); touch(req); toast('Discovery answers saved'); }
  if (form.id === 'filters-form') { ['status','area','priority'].forEach(key=>filters[key] = get(key) === 'Any' ? '' : get(key)); dialog.close(); render(); }
  if (form.id === 'display-form') { filters.sort = get('sort'); filters.group = data.has('group'); dialog.close(); render(); }
  if (form.id === 'agent-form' && get('brief')) { agentBrief = get('brief'); agentSuggest = true; render(); document.querySelector('[data-app="agent-create"]')?.focus(); }
}
root.addEventListener('submit',onSubmit);
dialog.addEventListener('submit',onSubmit);
window.addEventListener('hashchange',()=> { if (dialog.open) dialog.close(); render(lastRoute !== location.hash); lastRoute = location.hash; });
window.addEventListener('keydown',event=> {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || dialog.open || event.target.closest('input,textarea,select,[contenteditable]')) return;
  if (event.key === '/') { event.preventDefault(); const query = document.querySelector('#query'); if (query) query.focus(); else searchDialog(); }
  if (event.key.toLowerCase() === 'c') { event.preventDefault(); requirementDialog(); }
});
lastRoute = location.hash;
render();
