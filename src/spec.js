import { captureInput, makeDelivery, sections, specDraft, today } from './model.js';
import { esc, icon } from './ui.js';

const views = new WeakMap();

function viewFor(req) {
  if (!views.has(req)) views.set(req, { revision: null, tab: 'document', delivery: null, deliverySpec: null });
  return views.get(req);
}

const version = spec => `V${String(spec.version).replace(/^v/i, '')}`;
const revisionOrder = (a, b) => version(b).localeCompare(version(a), undefined, { numeric: true });
const approvedRevisions = req => req.specs.filter(spec => spec.state === 'Approved').sort(revisionOrder);
const findById = (items, id) => items.find(item => String(item.id) === String(id));
const stateClass = state => state === 'Approved' ? 'good' : state === 'In review' ? 'review' : 'neutral';
const h = value => esc(String(value ?? ''));
const button = (label, action, classes = '', glyph = '') => `<button type="button" class="btn ${classes}" data-action="${action}">${glyph ? icon(glyph) : ''}${h(label)}</button>`;
const pill = (label, tone = 'neutral') => `<span class="relay-status is-${tone}">${h(label)}</span>`;
const demo = () => pill('Demo · simulated', 'demo');
const titleOf = req => req.title || req.name || req.id || 'Untitled requirement';

function unpack(value) {
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return value; }
  }
  return value;
}

function normalize(value) {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, normalize(value[key])]));
  }
  return value;
}

function hasDrift(spec, input) {
  return spec?.sourceInput != null && JSON.stringify(normalize(unpack(spec.sourceInput))) !== input;
}

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('en', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(date);
}

function generateRevision(req, ctx, view) {
  const draft = specDraft(req);
  if (!findById(req.specs, draft.id)) req.specs.push(draft);
  view.revision = draft.id;
  view.tab = 'document';
  ctx.save();
  ctx.toast(`${version(draft)} draft generated`);
}

function shellHeader({ req, type, copy, action }) {
  return `<header class="relay-page-header">
    <div class="relay-crumbs"><button type="button" data-nav="overview">${icon('arrow-left', 14)} Requirements</button><span>/</span><span>${h(req.id)}</span><span>/</span><span>${h(type)}</span></div>
    <div class="relay-page-title"><div><div class="relay-heading-line"><h1>${h(type)}</h1>${demo()}</div><p>${h(copy)}</p></div>${action || ''}</div>
  </header>`;
}

function sectionHeading(label, description = '') {
  return `<div class="relay-card-heading"><h2>${h(label)}</h2>${description ? `<p>${h(description)}</p>` : ''}</div>`;
}

function documentView(spec) {
  const editable = spec.state === 'Draft';
  return `<div class="relay-document">
    ${sections.map((name, i) => `<section class="relay-doc-section">
      <div class="relay-doc-title"><span class="relay-section-num">${String(i + 1).padStart(2, '0')}</span><h3 id="relay-section-${i}">${h(name)}</h3></div>
      ${editable ? `<textarea data-section="${i}" aria-labelledby="relay-section-${i}" rows="4" placeholder="Describe ${h(name.toLowerCase())}…">\n${h(spec.sections[name])}</textarea>` : `<div class="relay-doc-text${spec.sections[name] ? '' : ' is-empty'}">${h(spec.sections[name] || 'No content in this section.')}</div>`}
    </section>`).join('')}
  </div>`;
}

function diffLines(before, after) {
  const oldLines = before ? before.split('\n') : [];
  const newLines = after ? after.split('\n') : [];
  if (!oldLines.length || !newLines.length || oldLines.length * newLines.length > 60000) {
    return [...oldLines.map(text => ['removed', text]), ...newLines.map(text => ['added', text])];
  }
  const lengths = Array.from({ length: oldLines.length + 1 }, () => new Uint32Array(newLines.length + 1));
  for (let i = oldLines.length - 1; i >= 0; i--) {
    for (let j = newLines.length - 1; j >= 0; j--) {
      lengths[i][j] = oldLines[i] === newLines[j] ? 1 + lengths[i + 1][j + 1] : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const lines = [];
  let i = 0;
  let j = 0;
  while (i < oldLines.length || j < newLines.length) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
      lines.push(['same', oldLines[i++]]);
      j++;
    } else if (i < oldLines.length && (j === newLines.length || lengths[i + 1][j] >= lengths[i][j + 1])) {
      lines.push(['removed', oldLines[i++]]);
    } else {
      lines.push(['added', newLines[j++]]);
    }
  }
  return lines;
}

function compareView(spec, baseline) {
  const changes = sections.flatMap(name => {
    const before = String(baseline?.sections[name] ?? '');
    const after = String(spec.sections[name] ?? '');
    return before === after ? [] : [{ name, lines: diffLines(before, after) }];
  });
  return `<div class="relay-compare">
    <div class="relay-compare-head"><div><strong>${h(baseline ? `${version(baseline)} baseline → ${version(spec)}` : `First revision · ${version(spec)}`)}</strong><p>${baseline ? 'Changes against the current approved baseline.' : 'There is no approved baseline yet. New text is shown as additions.'}</p></div><span class="relay-small">${changes.length} of ${sections.length} sections changed</span></div>
    ${changes.length ? changes.map(({ name, lines }) => `<section class="relay-diff"><h3>${h(name)}</h3>${lines.map(([kind, text]) => `<div class="relay-diff-line is-${kind}"><span aria-hidden="true">${kind === 'added' ? '+' : kind === 'removed' ? '−' : ' '}</span>${kind === 'same' ? '' : `<span class="relay-sr-only">${kind}: </span>`}<div>${h(text)}</div></div>`).join('')}</section>`).join('') : '<div class="relay-empty-inline">No text changes to show.</div>'}
  </div>`;
}

function referenceView(req, spec) {
  const source = unpack(spec.sourceInput);
  const captured = source?.nodes ?? source?.canvas?.nodes ?? source?.graph?.nodes;
  const nodes = Array.isArray(captured) ? captured : [];
  const current = req.canvas?.nodes || [];
  const ids = spec.nodeIds || [];
  return `<section class="relay-card relay-side-card">
    ${sectionHeading('Linked nodes', 'References captured when this revision was generated.')}
    ${ids.length ? `<ul class="relay-linked">${ids.map(id => {
      const live = findById(current, id);
      const snapshot = findById(nodes, id);
      const node = snapshot || live;
      return `<li>${icon('link', 15)}<div><strong>${h(node?.title || id)}</strong><small>${h([node?.kind, id, !live ? 'Not on current canvas' : !snapshot ? 'Current title' : ''].filter(Boolean).join(' · '))}</small></div></li>`;
    }).join('')}</ul>${button('Open requirement canvas', 'canvas', 'quiet', 'arrow-up-right')}` : '<p class="relay-side-note">No graph nodes were linked. Specs can be drafted directly from the requirement.</p>'}
  </section>`;
}

function revisionHistory(revisions, selected, baseline) {
  return `<section class="relay-card relay-side-card">
    ${sectionHeading('Revision history', 'Approved versions remain available for reference.')}
    <ol class="relay-history">${revisions.map(spec => `<li><button type="button" data-revision="${h(spec.id)}" aria-pressed="${spec.id === selected.id}"><span class="relay-version-mark">${h(version(spec))}</span><span><strong>${spec === baseline ? 'Current baseline' : h(spec.state)}</strong><small>${h(dateLabel(spec.approved || spec.created))}</small></span><span class="relay-history-arrow" aria-hidden="true">›</span></button></li>`).join('')}</ol>
  </section>`;
}

function publishGate(spec, baseline, input, confirmation) {
  const older = baseline && revisionOrder(spec, baseline) > 0;
  const stale = hasDrift(spec, input);
  if (spec.state === 'Approved') {
    return `<section class="relay-card relay-side-card relay-gate">
      ${sectionHeading('Delivery gate')}
      ${pill(spec === baseline ? 'Published baseline' : 'Approved revision', 'good')}
      <p>${spec === baseline ? 'Canvas edits do not change this baseline.' : 'Delivery stays pinned to this revision, even after a newer version is approved.'}</p>
      ${button('Open delivery', 'delivery', 'primary', 'arrow-right')}
    </section>`;
  }
  return `<section class="relay-card relay-side-card relay-gate">
    ${sectionHeading('Publish gate')}
    ${pill(spec.state, stateClass(spec.state))}
    <p>${older ? 'A newer baseline is already approved. Generate a new revision to publish changes.' : spec.state === 'Draft' ? 'Send this draft to review when it is ready. Review freezes edits but does not publish the spec.' : 'A person must confirm approval before this revision becomes the baseline or can be used for delivery.'}</p>
    ${stale ? '<p class="relay-gate-warning">The current inputs differ from this revision’s snapshot.</p>' : ''}
    ${older ? '' : spec.state === 'Draft' ? button('Send to review', 'review', 'primary', 'arrow-right') : confirmation ? `<div class="relay-confirm"><label><input type="checkbox" data-confirm> I reviewed ${h(version(spec))} and confirm it should become the approved baseline.</label><button type="button" class="btn primary" data-action="publish" disabled>${icon('check', 16)} Approve &amp; publish</button>${button('Cancel', 'cancel', 'quiet')}</div>` : `<div class="relay-gate-actions">${button('Review & publish', 'confirm', 'primary', 'check')}${button('Return to draft', 'reopen', 'quiet')}</div>`}
  </section>`;
}

export function mountSpec(host, req, ctx) {
  const view = viewFor(req);
  let confirmation = false;

  function render() {
    const revisions = [...req.specs].sort(revisionOrder);
    const baseline = approvedRevisions(req)[0];
    const spec = findById(revisions, view.revision) || revisions[0];
    const input = JSON.stringify(normalize(unpack(captureInput(req))));
    const drift = hasDrift(baseline, input);
    const older = spec && baseline && revisionOrder(spec, baseline) > 0;
    host.innerHTML = `<div class="relay-revision-view">
      ${shellHeader({ req, type: 'Living Spec', copy: 'Review and publish versioned specs without changing the source requirement.', action: spec ? button('Generate revision', 'generate', '', 'plus') : '' })}
      <div class="relay-requirement-line"><div><span class="relay-kicker">Requirement</span><strong>${h(titleOf(req))}</strong></div>${pill(baseline ? `${version(baseline)} approved baseline` : 'No approved baseline', baseline ? 'good' : 'neutral')}</div>
      ${drift ? `<div class="relay-banner is-drift">${icon('alert-circle', 18)}<div><strong>Source drift detected</strong><p>The requirement or canvas changed after ${h(version(baseline))} was captured. The approved baseline is unchanged. Generate a revision to review the latest inputs.</p></div>${req.canvas ? button('View canvas', 'canvas', 'quiet', 'arrow-up-right') : button('View requirement', 'overview', 'quiet', 'arrow-up-right')}</div>` : ''}
      ${spec ? `<div class="relay-main-grid">
        <article class="relay-card relay-spec-document">
          <div class="relay-revision-head"><div><span class="relay-kicker">Specification · ${h(req.id)}</span><h2>Revision ${h(version(spec))} ${pill(spec.state, stateClass(spec.state))}</h2></div><div class="relay-revision-meta"><span>Created ${h(dateLabel(spec.created))}</span>${spec.approved ? `<span>Approved ${h(dateLabel(spec.approved))}</span>` : ''}</div></div>
          <nav class="relay-tabs" aria-label="Revision views"><button type="button" data-tab="document" aria-pressed="${view.tab === 'document'}">${icon('file-text', 15)} Document</button><button type="button" data-tab="compare" aria-pressed="${view.tab === 'compare'}">${icon('git-compare', 15)} Compare diff</button><span class="relay-tab-note">${spec.state === 'Draft' ? 'Draft edits save automatically' : 'Read-only revision'}</span></nav>
          ${view.tab === 'compare' ? compareView(spec, baseline) : documentView(spec)}
        </article>
        <aside class="relay-side">${publishGate(spec, baseline, input, confirmation)}${referenceView(req, spec)}${revisionHistory(revisions, spec, baseline)}</aside>
      </div>` : `<section class="relay-card relay-empty-state"><span class="relay-empty-icon">${icon('file-text', 25)}</span><h2>Generate your first spec</h2><p>Capture the requirement as an editable draft. If there is a canvas, its graph inputs and node references are included. A canvas isn’t required.</p><div>${button('Generate first revision', 'generate', 'primary', 'plus')}${button('Open canvas', 'canvas', 'quiet')}</div></section>`}
    </div>`;

    const root = host.firstElementChild;
    root.addEventListener('input', event => {
      const field = event.target;
      if (field.hasAttribute('data-confirm')) root.querySelector('[data-action="publish"]').disabled = !field.checked;
      if (spec?.state === 'Draft' && field.hasAttribute('data-section')) {
        const name = sections[Number(field.dataset.section)];
        if (name !== undefined) {
          spec.sections[name] = field.value;
          ctx.save();
        }
      }
    });
    root.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target || target.disabled) return;
      if (target.dataset.nav) return ctx.go(target.dataset.nav);
      if (target.dataset.revision) {
        view.revision = target.dataset.revision;
        confirmation = false;
        render();
        rootFor(host).querySelector('[data-revision][aria-pressed="true"]')?.focus();
        return;
      }
      if (target.dataset.tab) {
        view.tab = target.dataset.tab;
        render();
        rootFor(host).querySelector(`[data-tab="${view.tab}"]`)?.focus();
        return;
      }
      switch (target.dataset.action) {
        case 'overview': return ctx.go('overview');
        case 'canvas': return ctx.go('canvas');
        case 'generate':
          generateRevision(req, ctx, view);
          confirmation = false;
          break;
        case 'review':
          if (spec?.state !== 'Draft' || older) return;
          spec.state = 'In review';
          view.tab = 'compare';
          ctx.save();
          ctx.toast(`${version(spec)} is ready for review`);
          break;
        case 'reopen':
          if (spec?.state !== 'In review' || older) return;
          spec.state = 'Draft';
          view.tab = 'document';
          ctx.save();
          ctx.toast(`${version(spec)} returned to draft`);
          break;
        case 'confirm':
          if (spec?.state !== 'In review' || older) return;
          confirmation = true;
          view.tab = 'compare';
          break;
        case 'cancel':
          confirmation = false;
          break;
        case 'publish':
          if (spec?.state !== 'In review' || older || !confirmation || !root.querySelector('[data-confirm]')?.checked) return;
          spec.state = 'Approved';
          spec.approved = today();
          confirmation = false;
          view.tab = 'document';
          ctx.save();
          ctx.toast(`${version(spec)} approved and published`);
          break;
        case 'delivery': {
          if (spec?.state !== 'Approved') return;
          const delivery = [...req.deliveries].reverse().find(item => String(item.specId) === String(spec.id));
          view.delivery = delivery?.id ?? null;
          view.deliverySpec = spec.id;
          return ctx.go('delivery');
        }
        default: return;
      }
      render();
      if (confirmation) rootFor(host).querySelector('[data-confirm]')?.focus();
      else rootFor(host).querySelector('.relay-gate .primary')?.focus();
    });
  }

  render();
}

const rootFor = host => host.firstElementChild;

const traceSteps = [
  { label: 'Requirement', glyph: 'layers' },
  { label: 'Spec', glyph: 'file-text' },
  { label: 'Work Item', glyph: 'list-todo' },
  { label: 'Agent Run', glyph: 'bot' },
  { label: 'Commit / PR', glyph: 'git-pull-request' },
  { label: 'Verification', glyph: 'circle-check' },
  { label: 'Evidence', glyph: 'play' },
];

function artifact(label, value, url, mono = false) {
  const text = h(value ?? '—');
  const cls = mono ? ' class="relay-mono"' : '';
  const link = /^https?:\/\//i.test(String(url ?? '').trim());
  return `<div><dt>${h(label)}</dt><dd>${link ? `<a${cls} href="${h(String(url).trim())}" target="_blank" rel="noopener noreferrer">${text} ${icon('arrow-up-right', 13)}</a>` : `<span${cls}>${text}</span>`}</dd></div>`;
}

function fields(...items) {
  return `<dl class="relay-fields">${items.join('')}</dl>`;
}

function resultTone(value) {
  const word = String(value ?? '').trim().toLowerCase();
  return /^(?:pass(?:ed|ing)?|complete(?:d)?|success(?:ful)?|verified|done|merged)$/.test(word) ? 'good' : /fail|error|blocked/.test(word) ? 'danger' : 'neutral';
}

const artifactTitle = item => item?.title || item?.type || '—';
const evidenceKind = value => String(value ?? '').toLowerCase().replace(/[^a-z]/g, '');
const replayFrames = ['Open the demo Showcase', 'Inspect the captured browser state', 'Review the simulated verification result'];

function mockPreview(req, delivery, kind, frame) {
  const isScreenshot = kind === 'screenshot';
  return `<div class="relay-preview" ${isScreenshot ? 'role="img" aria-label="Simulated screenshot of the Relay Showcase"' : 'aria-label="Simulated Relay Showcase preview"'}>
    <div class="relay-browser-bar"><span class="relay-browser-lights" aria-hidden="true">● ● ●</span><span class="relay-address">relay.demo / showcase / ${h(req.id)}</span><span class="relay-preview-label">${isScreenshot ? 'Screenshot' : 'Preview'}</span></div>
    <div class="relay-preview-body"><div class="relay-preview-rail" aria-hidden="true"><div class="relay-preview-brand">R</div><span></span><span></span><span></span></div><div class="relay-preview-content"><span class="relay-kicker">Relay Showcase</span><strong>${h(titleOf(req))}</strong><div class="relay-preview-tile"><span>${icon(frame === 2 ? 'check' : 'file-text', 16)}</span><div><b>${h(frame === 2 ? delivery.verification?.result || 'Verification result' : frame === 1 ? 'Browser state captured' : 'Delivery evidence')}</b><small>${h(version(delivery))} · ${h(delivery.id)} · Simulation</small></div></div><div class="relay-preview-lines" aria-hidden="true"><span></span><span></span></div></div></div>
  </div>`;
}

function evidenceView(req, delivery, state) {
  const evidence = delivery.evidence || [];
  const active = evidence[state.evidence] || evidence[0];
  if (!active) return '<div class="relay-empty-inline">This delivery has no evidence fixtures.</div>';
  const kind = evidenceKind(active.type);
  const replay = kind === 'recording' || kind === 'replay';
  const screenshot = kind === 'screenshot';
  const browser = kind === 'browserevidence';
  const showcaseIndex = evidence.findIndex(item => evidenceKind(item.type) === 'showcase');
  const index = evidence.indexOf(active);
  return `<div class="relay-evidence-grid">
    <div class="relay-evidence-list" role="group" aria-label="Evidence artifacts">${evidence.map((item, i) => `<button type="button" data-evidence="${i}" aria-pressed="${i === index}">${icon(({ browserevidence: 'monitor', screenshot: 'image', recording: 'play', showcase: 'layout' })[evidenceKind(item.type)] || 'file-text', 17)}<span><strong>${h(item.type)}</strong><small>${h(artifactTitle(item))}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>
    <div class="relay-evidence-detail"><div class="relay-evidence-title"><div><span class="relay-kicker">${h(active.type)}</span><h3>${h(artifactTitle(active))}</h3></div>${pill('Fixture', 'demo')}</div>
      ${active.detail ? `<p class="relay-artifact-detail">${h(active.detail)}</p>` : ''}
      ${mockPreview(req, delivery, kind, replay ? state.frame : browser ? 1 : 0)}
      ${replay ? `<div class="relay-replay"><div class="relay-replay-progress" role="group" aria-label="Replay steps">${replayFrames.map((name, i) => `<button type="button" data-frame="${i}" aria-label="Step ${i + 1}: ${h(name)}" aria-pressed="${i === state.frame}"></button>`).join('')}</div><div class="relay-replay-controls">${button(state.playing ? 'Pause replay' : state.frame === replayFrames.length - 1 ? 'Replay again' : 'Play replay', 'play', '', state.playing ? 'pause' : 'play')}<span aria-live="polite">${state.frame + 1} / ${replayFrames.length} · ${h(replayFrames[state.frame])}</span></div></div>` : ''}
      ${showcaseIndex >= 0 && kind !== 'showcase' ? `<button type="button" class="btn quiet relay-showcase-link" data-evidence="${showcaseIndex}">${icon('arrow-up-right', 15)} Open Showcase preview</button>` : ''}
      ${kind === 'showcase' ? `${button('Open interactive Showcase', 'open-showcase', '', 'arrow-up-right')}<p class="relay-preview-note">${delivery.prototypeVersionId ? 'Opens the prototype version captured by this spec.' : 'No saved prototype was captured by this spec. Your latest Showcase is for exploration only.'}</p>` : ''}
      <p class="relay-preview-note">${screenshot ? 'Illustrative screenshot' : replay ? 'Simulated playback' : 'Embedded demo preview'} · No live browser session or external service.</p>
    </div>
  </div>`;
}

function inspector(req, delivery, spec, state) {
  const step = traceSteps[state.stage];
  let content;
  switch (state.stage) {
    case 0:
      content = `${fields(artifact('Requirement', req.id, null, true), artifact('Title', titleOf(req)), artifact('Delivery source', `${version(delivery)} approved revision`))}${button('Open requirement', 'overview', 'quiet', 'arrow-up-right')}`;
      break;
    case 1:
      content = `${fields(artifact('Pinned revision', version(delivery)), artifact('Revision ID', delivery.specId, null, true), artifact('Approved', dateLabel(spec?.approved)), artifact('Linked nodes', spec?.nodeIds?.length ?? '—'))}<p class="relay-inspector-note">This trace keeps the revision it was created from. Later approvals never change its source.</p>${spec ? button('Open pinned revision', 'spec', 'quiet', 'arrow-up-right') : ''}`;
      break;
    case 2:
      content = `${fields(artifact('Issue fixture', delivery.issue?.id, delivery.issue?.url, true), artifact('Repository', delivery.repository, null, true))}<ul class="relay-items">${(delivery.tasks || []).map(task => `<li><span class="relay-mono">${h(task.id)}</span><strong>${h(task.title)}</strong>${pill(task.status, resultTone(task.status))}</li>`).join('')}</ul>`;
      break;
    case 3:
      content = `${fields(artifact('Run ID', delivery.run?.id, null, true), artifact('Agent', delivery.run?.name), artifact('Status', delivery.run?.status))}<p class="relay-inspector-note">Fixture only. No coding agent was started and no repository was changed.</p>`;
      break;
    case 4:
      content = `${fields(artifact('Commit SHA', delivery.commit?.sha, delivery.commit?.url, true), artifact('Pull request', delivery.pr?.id, delivery.pr?.url, true), artifact('PR title', delivery.pr?.title), artifact('PR status', delivery.pr?.status))}<p class="relay-inspector-note">Simulated artifacts. This demo does not create commits or open pull requests.</p>`;
      break;
    case 5:
      content = `<div class="relay-verification-summary"><strong>Verification result</strong>${pill(delivery.verification?.result || 'Not recorded', resultTone(delivery.verification?.result))}</div><ul class="relay-items relay-tests">${(delivery.verification?.tests || []).map(test => `<li>${icon('file-text', 15)}<strong>${h(test)}</strong></li>`).join('')}</ul><p class="relay-inspector-note">These are fixture results, not checks executed against a live repository.</p>`;
      break;
    default:
      content = evidenceView(req, delivery, state);
  }
  return `<section class="relay-card relay-inspector"><header><span class="relay-inspector-icon">${icon(step.glyph, 20)}</span><div><span class="relay-kicker">Trace inspector · Step ${state.stage + 1} of ${traceSteps.length}</span><h2>${h(step.label)}</h2></div>${pill('Simulated artifact', 'demo')}</header><div class="relay-inspector-content">${content}</div></section>`;
}

function stepper(req, delivery, stage) {
  const subtitles = [req.id, `${version(delivery)} · pinned`, delivery.issue?.id, delivery.run?.id || delivery.run?.status, delivery.pr?.id || delivery.commit?.sha, delivery.verification?.result, `${delivery.evidence?.length || 0} artifacts`];
  return `<section class="relay-card relay-trace-card">${sectionHeading('Delivery path', 'Select a step to inspect the artifacts linked to this revision.')}<ol class="relay-trace">${traceSteps.map((step, i) => `<li><button type="button" data-stage="${i}" aria-pressed="${i === stage}"><span class="relay-step-icon">${icon(step.glyph, 19)}</span><strong>${h(step.label)}</strong><small>${h(subtitles[i] ?? '—')}</small></button></li>`).join('')}</ol></section>`;
}

export function mountDelivery(host, req, ctx) {
  const view = viewFor(req);
  const state = { stage: 0, evidence: 0, frame: 0, playing: false };
  let timer;

  function snapshot() {
    const approved = approvedRevisions(req);
    const deliveries = [...req.deliveries].reverse();
    const delivery = findById(deliveries, view.delivery) || (!view.deliverySpec ? deliveries[0] : null);
    const choice = findById(approved, view.deliverySpec) || findById(approved, delivery?.specId) || approved[0];
    return { approved, deliveries, delivery, choice };
  }

  function pause() {
    clearTimeout(timer);
    state.playing = false;
  }

  function resetInspector() {
    pause();
    state.stage = 0;
    state.evidence = 0;
    state.frame = 0;
  }

  function render(focus) {
    const { approved, deliveries, delivery, choice } = snapshot();
    const spec = findById(req.specs, delivery?.specId);
    const latest = approved[0];
    const existing = deliveries.find(item => String(item.specId) === String(choice?.id));
    const showingEarlierTrace = delivery && latest && String(delivery.specId) !== String(latest.id);
    host.innerHTML = `<div class="relay-delivery-view">
      ${shellHeader({ req, type: 'Delivery Trace', copy: 'Follow an approved revision from the requirement to verification and evidence.' })}
      <div class="relay-requirement-line"><div><span class="relay-kicker">Requirement</span><strong>${h(titleOf(req))}</strong></div>${delivery ? pill(`Pinned to ${version(delivery)}`, 'good') : pill('No trace selected')}</div>
      ${approved.length || deliveries.length ? `<section class="relay-card relay-delivery-controls"><div><h2>Simulated delivery</h2><p>Start from an approved revision. No canvas, agent, or repository connection is required.</p></div><div class="relay-delivery-selects">
        ${approved.length ? `<label>Approved revision<select data-delivery-spec>${approved.map(item => `<option value="${h(item.id)}"${item === choice ? ' selected' : ''}>${h(version(item))} · Approved</option>`).join('')}</select></label>${button(existing ? 'Open trace' : 'Simulate delivery', 'create', 'primary', existing ? 'arrow-right' : 'play')}` : ''}
        ${deliveries.length ? `<label>Trace history<select data-delivery-history><option value=""${delivery ? '' : ' selected'} disabled>Select trace</option>${deliveries.map(item => `<option value="${h(item.id)}"${item === delivery ? ' selected' : ''}>${h(version(item))} · ${h(item.id)}</option>`).join('')}</select></label>` : ''}
      </div></section>` : ''}
      ${showingEarlierTrace ? `<div class="relay-banner is-info">${icon('info', 18)}<div><strong>Viewing a trace for ${h(version(delivery))}</strong><p>${h(version(latest))} is the current approved baseline. The artifacts below apply only to ${h(version(delivery))}.</p></div></div>` : ''}
      ${delivery ? `<div class="relay-run-meta"><div><span class="relay-kicker">Trace</span><strong class="relay-mono">${h(delivery.id)}</strong></div><div><span class="relay-kicker">Repository fixture</span><strong class="relay-mono">${h(delivery.repository || '—')}</strong></div><div><span class="relay-kicker">Created</span><strong>${h(dateLabel(delivery.created))}</strong></div>${demo()}</div>${stepper(req, delivery, state.stage)}${inspector(req, delivery, spec, state)}` : `<section class="relay-card relay-empty-state"><span class="relay-empty-icon">${icon('git-branch', 24)}</span><h2>${approved.length ? 'Ready to simulate delivery' : 'Approval required for delivery'}</h2><p>${approved.length ? 'Choose an approved version above. The resulting trace will stay pinned to that revision.' : 'Generate a draft, send it to review, and explicitly approve it in Living Spec. You can start straight from the requirement without opening the canvas.'}</p>${approved.length ? '' : button(req.specs.length ? 'Review in Living Spec' : 'Generate a spec draft', 'prepare', 'primary', 'arrow-right')}</section>`}
    </div>`;
    const root = rootFor(host);
    if (focus) root.querySelector(focus)?.focus();

    root.addEventListener('change', event => {
      const select = event.target;
      if (select.hasAttribute('data-delivery-spec')) {
        pause();
        view.deliverySpec = select.value;
        if (delivery) view.delivery = delivery.id;
        render('[data-delivery-spec]');
      } else if (select.hasAttribute('data-delivery-history')) {
        const chosen = findById(deliveries, select.value);
        if (!chosen) return;
        view.delivery = chosen.id;
        view.deliverySpec = chosen.specId;
        resetInspector();
        render('[data-delivery-history]');
      }
    });

    root.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) return;
      if (target.dataset.nav) return ctx.go(target.dataset.nav);
      if (target.dataset.stage != null) {
        pause();
        state.stage = Number(target.dataset.stage);
        return render(`[data-stage="${state.stage}"]`);
      }
      if (target.dataset.evidence != null) {
        pause();
        state.evidence = Number(target.dataset.evidence);
        state.frame = 0;
        return render(`.relay-evidence-list [data-evidence="${state.evidence}"]`);
      }
      if (target.dataset.frame != null) {
        pause();
        state.frame = Number(target.dataset.frame);
        return render(`[data-frame="${state.frame}"]`);
      }
      switch (target.dataset.action) {
        case 'create': {
          if (choice?.state !== 'Approved') return;
          const trace = existing || makeDelivery(req, choice);
          if (!trace) return;
          if (!existing) {
            if (!findById(req.deliveries, trace.id)) req.deliveries.push(trace);
            ctx.save();
            ctx.toast(`Simulated delivery created for ${version(choice)}`);
          }
          view.delivery = trace.id;
          view.deliverySpec = choice.id;
          resetInspector();
          return render('[data-stage="0"]');
        }
        case 'prepare':
          if (!req.specs.length) generateRevision(req, ctx, view);
          return ctx.go('spec');
        case 'spec':
          if (spec) {
            view.revision = spec.id;
            view.tab = 'document';
          }
          return ctx.go('spec');
        case 'overview': return ctx.go('overview');
        case 'open-showcase': return ctx.openShowcase?.(delivery?.prototypeVersionId);
        case 'play':
          if (state.playing) pause();
          else {
            if (state.frame === replayFrames.length - 1) state.frame = 0;
            state.playing = true;
          }
          render('[data-action="play"]');
          if (state.playing) tick();
          break;
        default: break;
      }
    });
  }

  function tick() {
    const rendered = rootFor(host);
    timer = setTimeout(() => {
      if (rendered !== rootFor(host) || !rendered.isConnected) return pause();
      const focus = rendered.ownerDocument.activeElement?.matches('[data-action="play"]') ? '[data-action="play"]' : undefined;
      state.frame += 1;
      if (state.frame >= replayFrames.length - 1) pause();
      render(focus);
      if (state.playing) tick();
    }, 1250);
  }

  render();
}
