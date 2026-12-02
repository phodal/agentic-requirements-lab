import { esc, icon } from './ui.js';
import { uid, today } from './model.js';

const MODES = {
  'design-system': { name: 'Design system', detail: 'Build with Orbit components', icon: 'layers', label: 'Orbit UI' },
  standalone: { name: 'Standalone', detail: 'Explore an independent UI', icon: 'layout', label: 'Independent UI' },
  repo: { name: 'Repo sandbox', detail: 'Rehearse a repo change', icon: 'git-branch', label: 'Simulated repo' },
};

const VARIANTS = {
  guided: { name: 'Guided form', detail: 'Separate steps with extra guidance.' },
  focused: { name: 'Quick form', detail: 'Single, streamlined task view.' },
};

const CONTEXT = [
  ['Design Playbook', 'Local', 'Form guidance', 'The included template playbook uses explicit labels, example values, and a separate confirmation screen.'],
  ['Figma', 'Mock', 'Concept frame', 'A placeholder reference only. No Figma file is loaded.'],
  ['Storybook', 'Mock', 'Component stories', 'A placeholder reference only. The preview uses the local registry, not Storybook.'],
  ['Repository', 'Mock', 'relay-labs/workspace-demo', 'A fictional repository for the sandbox. No repository is read or changed.'],
  ['Screenshots', 'Mock', 'Visual references', 'Placeholder reference only. No screenshots are loaded.'],
  ['Component registry', 'Local', 'Orbit controls', 'The design-system preview renders Orbit Button, Input, Select, and Status from this local registry.'],
  ['Design tokens', 'Local', 'Orbit theme', 'Orbit spacing, radii, focus, colors, and typography are applied to the preview.'],
];

const ORBIT_TOKENS = {
  '--orbit-bg': 'var(--panel, #ffffff)',
  '--orbit-surface': 'var(--surface, #f8fafc)',
  '--orbit-text': 'var(--text, #182230)',
  '--orbit-muted': 'var(--muted, #526075)',
  '--orbit-border': 'var(--border, #d7dee8)',
  '--orbit-accent': 'var(--accent, #3159cf)',
  '--orbit-accent-bg': 'var(--accent-bg, #edf2ff)',
  '--orbit-positive': 'var(--green, #168052)',
  '--orbit-on-accent': '#fff',
  '--orbit-radius': '8px',
  '--orbit-space': '12px',
  '--orbit-control': '2.5rem',
  '--orbit-font': 'system-ui, sans-serif',
};
const ORBIT_STYLE = Object.entries(ORBIT_TOKENS).map(([key, value]) => `${key}:${value}`).join(';');

function inputAttrs({ id, type, hint, placeholder }) {
  return `id="${id}" name="entry" type="${type}" placeholder="${esc(placeholder)}"${type === 'email' ? ' autocomplete="email"' : ''} aria-describedby="${id}-error${hint ? ` ${id}-hint` : ''}" required maxlength="254"`;
}

function fieldCopy({ id, label, hint }) {
  return `<label for="${id}">${esc(label)}</label>${hint ? `<small id="${id}-hint">${esc(hint)}</small>` : ''}`;
}

function selectOptions(choices) {
  return `<option value="">Choose an option</option>${choices.map(choice => `<option value="${esc(choice)}">${esc(choice)}</option>`).join('')}`;
}

const ORBIT = {
  button: (text, restart = false) => `<button class="rs-orbit-button" ${restart ? 'type="button" data-restart' : 'type="submit"'}>${esc(text)}</button>`,
  input: props => `<div class="rs-orbit-field">${fieldCopy(props)}<input class="rs-orbit-control" ${inputAttrs(props)}><div id="${props.id}-error" data-entry-error class="rs-field-error" aria-live="polite"></div></div>`,
  select: props => `<div class="rs-orbit-field">${fieldCopy(props)}<select class="rs-orbit-control" id="${props.id}" name="choice" aria-describedby="${props.id}-error${props.hint ? ` ${props.id}-hint` : ''}" required>${selectOptions(props.choices)}</select><div id="${props.id}-error" data-choice-error class="rs-field-error" aria-live="polite"></div></div>`,
  status: text => `<span class="rs-orbit-status"><span aria-hidden="true"></span>${esc(text)}</span>`,
};

const INDEPENDENT = {
  button: (text, restart = false) => `<button class="rs-independent-button" ${restart ? 'type="button" data-restart' : 'type="submit"'}>${esc(text)} <span aria-hidden="true">→</span></button>`,
  input: props => `<div class="rs-independent-field">${fieldCopy(props)}<input ${inputAttrs(props)}><div id="${props.id}-error" data-entry-error class="rs-field-error" aria-live="polite"></div></div>`,
  select: props => `<div class="rs-independent-field">${fieldCopy(props)}<select id="${props.id}" name="choice" aria-describedby="${props.id}-error${props.hint ? ` ${props.id}-hint` : ''}" required>${selectOptions(props.choices)}</select><div id="${props.id}-error" data-choice-error class="rs-field-error" aria-live="polite"></div></div>`,
  status: text => `<span class="rs-independent-status">${esc(text)}</span>`,
};

function requirementKey(req) {
  return req.identifier || req.code || req.key || req.id || 'Requirement';
}

function templateFor(req) {
  const invitation = [req.id, req.identifier, req.key, req.code].includes('REQ-104');
  const note = [req.summary, req.description].find(value => typeof value === 'string' && value.trim())?.trim() || '';
  return {
    template: invitation ? 'invitation' : 'generic',
    title: invitation ? 'Invite a teammate' : (req.title || 'Requirement walkthrough'),
    summary: invitation ? 'Give someone access to your Relay workspace.' : (note.length > 180 ? `${note.slice(0, 177)}…` : note),
  };
}

function newDraft(snapshot = {}, sourceVersionId = null) {
  return {
    id: uid(), mode: snapshot.mode || 'design-system', variant: snapshot.variant || 'guided',
    review: snapshot.review || 'idle', sourceVersionId, spec: snapshot.spec ? { ...snapshot.spec } : null,
  };
}

let previewSequence = 0;

export function mountPreview(host, req, ctx, options = {}) {
  const { showcase = false, compact = !showcase, versionId } = options;
  const versions = req.studio?.versions ?? [];
  const version = versionId ? versions.find(item => item.id === versionId) : (showcase ? versions.at(-1) : undefined);
  const { mode = 'design-system', variant = 'guided', spec } = version?.snapshot ?? req.studio?.draft ?? {};
  const { template, title, summary } = spec ?? templateFor(req);
  const invitation = template === 'invitation';
  const guided = variant === 'guided';
  const orbit = mode === 'design-system';
  const controls = orbit ? ORBIT : INDEPENDENT;
  const prefix = `relay-preview-${++previewSequence}`;
  const entryProps = {
    id: `${prefix}-entry`, type: invitation ? 'email' : 'text', label: invitation ? 'Email address' : 'Scenario name',
    placeholder: invitation ? 'teammate@example.com' : 'e.g. First-time setup',
    hint: guided && !compact ? (invitation ? 'Use the address they’ll sign in with.' : 'Describe one scenario to try.') : '',
  };
  const choiceProps = {
    id: `${prefix}-choice`, label: invitation ? 'Workspace role' : 'Path',
    choices: invitation ? ['Member', 'Admin', 'Viewer'] : ['Standard path', 'Exception path'],
    hint: guided && !compact ? (invitation ? 'Choose what the teammate can access.' : 'Pick a path for this local walkthrough.') : '',
  };
  const submitLabel = invitation ? 'Send invitation' : 'Run walkthrough';
  const restartLabel = invitation ? 'Invite another' : 'Restart walkthrough';
  const flowName = invitation ? 'Workspace access' : 'Requirement template';
  const initialStatus = mode === 'repo' ? 'Simulation' : invitation ? 'Demo workspace' : 'Template demo';
  let rendered;
  const step = value => `<div class="rs-preview-step"><span>${guided ? `STEP ${value} OF 2` : (value === 1 ? 'QUICK FORM' : 'COMPLETE')}</span>${guided ? `<span class="rs-step-track" aria-hidden="true"><i></i><i${value === 2 ? ' class="is-current"' : ''}></i></span>` : ''}</div>`;

  function paint(result = null) {
    host.innerHTML = `<section class="rs-preview rs-preview--${compact ? 'compact' : 'full'} rs-preview--${variant} rs-preview--${orbit ? 'orbit' : 'independent'}${mode === 'repo' ? ' rs-preview--repo' : ''}"${orbit ? ` style="${ORBIT_STYLE}"` : ''} aria-label="${version ? 'Saved prototype' : 'Live prototype'}: ${esc(title)}">
      <header class="rs-preview-bar"><span class="rs-preview-brand"><span class="rs-preview-mark" aria-hidden="true">R</span><span>Relay ${invitation ? 'Workspace' : 'Demo'}</span></span>${controls.status(initialStatus)}</header>
      ${result ? `<div class="rs-preview-body rs-preview-result">
        ${step(2)}<span class="rs-preview-check" aria-hidden="true">${icon('check', 20)}</span>
        <h3 tabindex="-1">${invitation ? 'Invitation sent' : 'Walkthrough complete'}</h3>
        <p>${invitation ? `A demo invitation for <strong>${esc(result.entry)}</strong> with the <strong>${esc(result.choice)}</strong> role is ready.` : `<strong>${esc(result.entry)}</strong> completed the <strong>${esc(result.choice)}</strong> in this local template.`}</p>
        <div class="rs-preview-action">${controls.button(restartLabel, true)}</div>
      </div>` : `<div class="rs-preview-body">
        <div class="rs-preview-intro">${step(1)}<h3>${esc(title)}</h3>${summary && (!compact || guided) ? `<p>${esc(summary)}</p>` : ''}</div>
        <form class="rs-preview-form" aria-label="${flowName}" novalidate>
          ${controls.input(entryProps)}${controls.select(choiceProps)}
          <div class="rs-preview-action">${controls.button(submitLabel)}</div>
        </form>
      </div>`}
      <footer class="rs-preview-footer">${invitation ? 'Demo only · No email is sent' : 'Local template · No external action'}</footer>
    </section>`;
    rendered = host.firstElementChild;
    if (result) {
      host.querySelector('[data-restart]').addEventListener('click', () => {
        paint();
        host.querySelector('[name="entry"]').focus();
      });
      host.querySelector('h3').focus();
      return;
    }

    const form = host.querySelector('form');
    const entry = form.elements.namedItem('entry');
    const choice = form.elements.namedItem('choice');
    const entryError = form.querySelector('[data-entry-error]');
    const choiceError = form.querySelector('[data-choice-error]');
    const setError = (field, output, text) => {
      output.textContent = text;
      if (text) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    };
    entry.addEventListener('input', () => setError(entry, entryError, ''));
    choice.addEventListener('change', () => setError(choice, choiceError, ''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const value = entry.value.trim();
      const validEntry = invitation
        ? !entry.validity.typeMismatch && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        : Boolean(value);
      const validChoice = choiceProps.choices.includes(choice.value);
      setError(entry, entryError, validEntry ? '' : (invitation ? 'Enter a valid email address.' : 'Enter a scenario name.'));
      setError(choice, choiceError, validChoice ? '' : (invitation ? 'Choose a workspace role.' : 'Choose a path.'));
      if (!validEntry || !validChoice) {
        (validEntry ? choice : entry).focus();
        return;
      }
      paint({ entry: value, choice: choice.value });
    });
  }

  paint();
  return () => rendered?.remove();
}

function modeChoices(current) {
  return `<div class="rs-modes" role="group" aria-label="Prototype mode">${Object.entries(MODES).map(([key, mode]) => `
    <button type="button" class="rs-choice${key === current ? ' is-active' : ''}" aria-pressed="${key === current}" data-mode="${key}" data-focus="mode-${key}">
      <span class="rs-choice-icon" aria-hidden="true">${icon(mode.icon)}</span><span><strong>${mode.name}</strong><small>${mode.detail}</small></span><span class="rs-choice-indicator" aria-hidden="true"></span>
    </button>`).join('')}</div>`;
}

function contextList() {
  return `<section class="rs-panel rs-context"><div class="rs-panel-title"><h3>Design context</h3><span class="rs-count">${CONTEXT.length}</span></div><p class="rs-panel-copy">Sources and references for this prototype.</p><div class="rs-sources">${CONTEXT.map(([name, origin, caption, detail]) => `
    <details><summary><span class="rs-source-dot${origin === 'Local' ? ' is-local' : ''}" aria-hidden="true"></span><span><strong>${name}</strong><small>${caption}</small></span><span class="rs-source-tag${origin === 'Local' ? ' is-local' : ''}">${origin}</span></summary><p>${detail}</p></details>`).join('')}</div></section>`;
}

function variantChoices(current) {
  return `<section class="rs-panel"><div class="rs-panel-title"><h3>Variants</h3><span class="rs-count">${Object.keys(VARIANTS).length}</span></div><p class="rs-panel-copy">Try a different layout of the same flow.</p><div class="rs-variants" role="group" aria-label="Prototype variant">${Object.entries(VARIANTS).map(([key, variant]) => `
    <button type="button" class="rs-choice${key === current ? ' is-active' : ''}" aria-pressed="${key === current}" data-variant="${key}" data-focus="variant-${key}">
      <span class="rs-variant-thumb rs-variant-thumb--${key}" aria-hidden="true"><i></i><i></i><i></i></span><span><strong>${variant.name}</strong><small>${variant.detail}</small></span><span class="rs-choice-indicator" aria-hidden="true"></span>
    </button>`).join('')}</div></section>`;
}

function versionList(versions, selected) {
  if (!versions.length) return '<p class="rs-empty-note">No saved versions yet. Save the current draft to capture your first snapshot.</p>';
  return `<div class="rs-version-list">${[...versions].reverse().map(({ id, number, createdAt, snapshot }) => `
    <button type="button" class="rs-version-row${id === selected ? ' is-active' : ''}" data-version="${esc(id)}"${selected ? ` aria-pressed="${id === selected}"` : ''}>
      <span class="rs-version-number">V${number}</span><span><strong>${VARIANTS[snapshot.variant].name}</strong><small>${MODES[snapshot.mode].name} · ${esc(createdAt)}</small></span><span class="rs-version-arrow" aria-hidden="true">›</span>
    </button>`).join('')}</div>`;
}

function repoPanel(req, draft) {
  const { review, variant } = draft;
  const branch = `preview/${String(requirementKey(req)).toLowerCase().replace(/[^a-z0-9-]/g, '-')}-${variant}`;
  const invitation = templateFor(req).template === 'invitation';
  return `<section class="rs-panel rs-repo">
    <div class="rs-panel-title"><h3><span aria-hidden="true">${icon('git-branch')}</span> Repository sandbox</h3><span class="rs-source-tag">Simulated</span></div>
    <p class="rs-panel-copy">Fictional repo and isolated branch. No files, commits, pull requests, or remote changes are created.</p>
    <dl><div><dt>Mock repository</dt><dd>relay-labs/workspace-demo</dd></div><div><dt>Mock branch</dt><dd>${esc(branch)}</dd></div></dl>
    ${review === 'idle' ? '<button type="button" class="btn" data-action="review" data-focus="review">Review simulated changes</button>' : `
      <ul class="rs-changes" aria-label="Simulated file changes">
        <li><span class="rs-change-kind">M</span><span><strong>${invitation ? 'src/workspace/invitations.js' : 'src/demo/walkthrough.js'}</strong><small>${invitation ? 'Add email and role validation to the mock invitation view.' : 'Add named scenarios and path selection to the template view.'}</small></span></li>
        <li><span class="rs-change-kind">A</span><span><strong>src/demo/preview.css</strong><small>Apply the ${VARIANTS[variant].name.toLowerCase()} layout.</small></span></li>
      </ul>
      ${review === 'reviewed' ? '<p class="rs-reviewed" tabindex="-1" data-focus="reviewed">Marked reviewed in this simulation.</p>' : '<button type="button" class="btn" data-action="approve-review" data-focus="approve-review">Mark simulated changes reviewed</button>'}`}
  </section>`;
}

function canvasPanel(mode, viewport, saved = false) {
  return `<section class="rs-panel rs-canvas" aria-label="Prototype preview">
    <div class="rs-canvas-header"><div><span class="rs-live-dot" aria-hidden="true"></span><h3>${saved ? 'Version preview' : 'Live preview'}</h3><span class="rs-canvas-mode">${MODES[mode].label}</span></div>
      <div class="rs-viewport" role="group" aria-label="Preview width">${[['wide', 'Wide', 'monitor'], ['narrow', 'Narrow', 'smartphone']].map(([id, label, glyph]) => `<button type="button" class="${id === viewport ? 'is-active' : ''}" aria-pressed="${id === viewport}" data-viewport="${id}" data-focus="viewport-${id}"><span aria-hidden="true">${icon(glyph, 14)}</span>${label}</button>`).join('')}</div></div>
    <div class="rs-stage rs-stage--${viewport}"><div class="rs-preview-mount" data-studio-preview></div></div>
    <footer class="rs-canvas-footer"><span>Interactive demo</span><span>No external actions</span></footer>
  </section>`;
}

function feedbackPanel(state, version) {
  const notes = state.feedback.filter(note => note.versionId === version.id);
  return `<section class="rs-panel rs-feedback"><div class="rs-panel-title"><h3>Version feedback</h3><span class="rs-count">${notes.length}</span></div><p class="rs-panel-copy">Notes stay with Version ${version.number}.</p>
    <div class="rs-feedback-list">${notes.length ? notes.map(note => `<article><div><strong>Review note</strong><small>${esc(note.createdAt)}</small></div><p>${esc(note.text)}</p></article>`).join('') : '<p class="rs-empty-note">No feedback on this version yet.</p>'}</div>
    <form data-feedback-form><label>Add a review note<textarea name="feedback" maxlength="1000" rows="3" required placeholder="What worked? What should change?" data-focus="feedback"></textarea></label><span class="rs-field-error" aria-live="polite" data-feedback-error></span><button type="submit" class="btn primary">Post feedback</button></form>
  </section>`;
}

const studioMounts = new WeakMap();

export function mountStudio(host, req, ctx) {
  studioMounts.get(host)?.abort();
  const controller = new AbortController();
  const listenerOptions = { signal: controller.signal };
  studioMounts.set(host, controller);
  let state = req.studio ?? { draft: null, versions: [], feedback: [] };
  let pane = ctx.showcase ? 'showcase' : 'draft';
  let viewedVersionId = ctx.prototypeVersionId;
  let viewport = 'wide';

  function persist(next) {
    state = next;
    req.studio = next;
    ctx.save();
  }

  function updateDraft(changes) {
    persist({ ...state, draft: { ...(state.draft ?? newDraft()), ...changes } });
  }

  function render(focusKey, keepPreview = false) {
    const previousPreview = keepPreview ? host.querySelector('[data-studio-preview]') : null;
    const draft = state.draft ?? { mode: 'design-system', variant: 'guided', review: 'idle', sourceVersionId: null };
    const { mode, variant, sourceVersionId } = draft;
    const restored = state.versions.find(item => item.id === sourceVersionId);
    const selected = state.versions.find(item => item.id === viewedVersionId) ?? state.versions.at(-1);
    const saved = pane === 'showcase';
    const key = requirementKey(req);
    host.innerHTML = `<section class="relay-studio" aria-label="Relay Prototype Studio">
      <header class="rs-header"><div class="rs-header-top"><div class="rs-breadcrumb"><button type="button" class="rs-link" data-action="canvas">${icon('arrow-left', 14)}<span>Canvas</span></button><span aria-hidden="true">/</span><span>${esc(key)}</span></div><span class="rs-local"><span aria-hidden="true"></span> Local workspace</span></div>
        <div class="rs-header-main"><div><div class="rs-eyebrow">RELAY / WORKBENCH</div><h2>Prototype Studio</h2><p>${esc(req.title || key)} <span aria-hidden="true">·</span> Try and review a local interactive prototype.</p></div>
          <div class="rs-header-actions"><button type="button" class="btn primary" data-action="save" data-focus="save">${icon('plus', 15)} ${saved ? 'Save current draft' : 'Save version'}</button></div>
        </div>
        <nav class="rs-tabs" aria-label="Prototype Studio views"><button type="button" aria-pressed="${!saved}" data-action="draft" data-focus="draft">Workbench</button><button type="button" aria-pressed="${saved}" data-action="showcase" data-focus="showcase">Showcase <span class="rs-count">${state.versions.length}</span></button></nav>
      </header>
      ${!saved ? `<div class="rs-layout">
        <aside class="rs-rail" aria-label="Prototype setup"><section class="rs-panel"><div class="rs-panel-title"><h3>Workflow</h3></div><p class="rs-panel-copy">Choose how to build the preview.</p>${modeChoices(mode)}</section>${contextList()}</aside>
        <div class="rs-main">${restored ? `<div class="rs-notice">Current draft restored from Version ${restored.number}. The original snapshot is unchanged.</div>` : ''}${canvasPanel(mode, viewport)}${mode === 'repo' ? repoPanel(req, draft) : ''}
          <div class="rs-template-note"><strong>${templateFor(req).template === 'invitation' ? 'Invitation fixture' : 'Reusable walkthrough template'}</strong><span>${templateFor(req).template === 'invitation' ? 'Try a valid email and choose a workspace role. The prototype never sends email.' : 'This template uses the requirement title and summary. It does not generate an app or implement the requirement.'}</span></div>
        </div>
        <aside class="rs-rail" aria-label="Variants and versions">${variantChoices(variant)}<section class="rs-panel"><div class="rs-panel-title"><h3>Version history</h3><span class="rs-count">${state.versions.length}</span></div><p class="rs-panel-copy">Saved snapshots are read-only. Open one in Showcase.</p>${versionList(state.versions)}</section></aside>
      </div>` : selected ? `<div class="rs-layout rs-layout--showcase">
        <aside class="rs-rail" aria-label="Saved versions"><section class="rs-panel"><div class="rs-panel-title"><h3>Saved versions</h3><span class="rs-count">${state.versions.length}</span></div><p class="rs-panel-copy">Choose a snapshot to try or review.</p>${versionList(state.versions, selected.id)}</section></aside>
        <div class="rs-main"><section class="rs-panel rs-snapshot"><div><div class="rs-eyebrow">SAVED SNAPSHOT</div><h3>Version ${selected.number} · ${VARIANTS[selected.snapshot.variant].name}</h3><p>${MODES[selected.snapshot.mode].name} · ${esc(selected.createdAt)}${selected.snapshot.mode === 'repo' ? ` · Simulated changes ${selected.snapshot.review === 'reviewed' ? 'reviewed' : 'not marked reviewed'}` : ''}</p></div><button type="button" class="btn" data-action="restore">Restore as draft</button></section>${canvasPanel(selected.snapshot.mode, viewport, true)}</div>
        <aside class="rs-rail" aria-label="Review">${feedbackPanel(state, selected)}</aside>
      </div>` : `<div class="rs-showcase-empty rs-panel"><div class="rs-eyebrow">SHOWCASE</div><h3>No versions to show yet</h3><p>Save a draft to try a fixed prototype snapshot and collect version-specific feedback.</p><button type="button" class="btn" data-action="draft">Back to workbench</button></div>`}
    </section>`;

    const preview = host.querySelector('[data-studio-preview]');
    if (preview) {
      if (previousPreview) preview.replaceWith(previousPreview);
      else mountPreview(preview, req, ctx, { compact: false, showcase: saved, versionId: saved ? selected.id : undefined });
    }
    if (focusKey) host.querySelector(`[data-focus="${focusKey}"]`)?.focus();
  }

  function saveVersion() {
    const draft = state.draft ?? newDraft();
    const snapshot = { mode: draft.mode, variant: draft.variant, review: draft.review, spec: { ...(draft.spec ?? templateFor(req)) } };
    const version = { id: uid(), number: (state.versions.at(-1)?.number ?? 0) + 1, createdAt: today(), snapshot };
    persist({ ...state, draft, versions: [...state.versions, version] });
    viewedVersionId = version.id;
    render('save', pane === 'draft');
    ctx.toast(`Version ${version.number} saved`);
  }

  render();

  host.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !host.contains(button)) return;
    const { action, mode, variant, version, viewport: width } = button.dataset;
    if (mode && mode !== state.draft?.mode && button.getAttribute('aria-pressed') !== 'true') {
      updateDraft({ mode, review: 'idle' });
      render(`mode-${mode}`);
    } else if (variant && variant !== state.draft?.variant && button.getAttribute('aria-pressed') !== 'true') {
      updateDraft({ variant, review: 'idle' });
      render(`variant-${variant}`);
    } else if (width && width !== viewport) {
      viewport = width;
      render(`viewport-${width}`, true);
    } else if (version && (pane !== 'showcase' || version !== viewedVersionId)) {
      viewedVersionId = version;
      pane = 'showcase';
      render();
      host.querySelector('.rs-version-row.is-active')?.focus();
    } else if (action === 'canvas') {
      ctx.go('canvas');
    } else if (action === 'draft' || action === 'showcase') {
      if (pane === action) return;
      pane = action;
      render(action);
    } else if (action === 'save') {
      saveVersion();
    } else if (action === 'restore') {
      const selected = state.versions.find(item => item.id === viewedVersionId) ?? state.versions.at(-1);
      if (!selected) return;
      persist({ ...state, draft: newDraft(selected.snapshot, selected.id) });
      pane = 'draft';
      render('draft');
      ctx.toast(`Version ${selected.number} restored as a new draft`);
    } else if (action === 'review' || action === 'approve-review') {
      const reviewed = action === 'approve-review';
      updateDraft({ review: reviewed ? 'reviewed' : 'reviewing' });
      render(reviewed ? 'reviewed' : 'approve-review', true);
      if (reviewed) ctx.toast('Simulated changes marked reviewed');
    }
  }, listenerOptions);
  host.addEventListener('submit', event => {
    const form = event.target;
    if (!form.matches('[data-feedback-form]')) return;
    event.preventDefault();
    const selected = state.versions.find(item => item.id === viewedVersionId) ?? state.versions.at(-1);
    const field = form.elements.namedItem('feedback');
    const text = field.value.trim();
    if (!selected || !text) {
      form.querySelector('[data-feedback-error]').textContent = 'Enter a note before posting.';
      field.focus();
      return;
    }
    const note = { id: uid(), versionId: selected.id, createdAt: today(), text };
    persist({ ...state, feedback: [...state.feedback, note] });
    render('feedback', true);
    ctx.toast(`Feedback added to Version ${selected.number}`);
  }, listenerOptions);

  return () => {
    controller.abort();
    if (studioMounts.get(host) === controller) studioMounts.delete(host);
  };
}
