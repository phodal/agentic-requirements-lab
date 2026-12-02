import { kinds, createNode, uid, seedCanvas } from './model.js';
import { esc, icon } from './ui.js';
import { mountPreview } from './studio.js';

const tools = {
  plus: '<path d="M12 5v14M5 12h14"/>', cursor: '<path d="m5 3 14 9-7 1.5-3 6L5 3Z"/>',
  hand: '<path d="M8 13V7a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v4-2a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-13 3l-3-4a1.5 1.5 0 0 1 2.4-1.8L8 13Z"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.7 1.7m2.4 4.5a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.7-1.7"/>',
  minus: '<path d="M5 12h14"/>', fit: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>',
  send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  sparkles: '<path d="M10 3c.7 4.7 2.3 6.3 7 7-4.7.7-6.3 2.3-7 7-.7-4.7-2.3-6.3-7-7 4.7-.7 6.3-2.3 7-7Zm8 11c.4 2.7 1.3 3.6 4 4-2.7.4-3.6 1.3-4 4-.4-2.7-1.3-3.6-4-4 2.7-.4 3.6-1.3 4-4Z"/>',
  edit: '<path d="m13.5 6.5 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  external: '<path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6"/>',
};
const glyph = (name, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${tools[name]}</svg>`;
const text = value => esc(String(value ?? ''));
const humanize = value => String(value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').replace(/^./, letter => letter.toUpperCase());
const normalize = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const limit = (value, min, max) => Math.max(min, Math.min(max, value));
const coordinate = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const isPreview = kind => /\b(prototype|preview)\b/.test(normalize(humanize(kind)));
const tones = {
  idea: 'violet', note: 'slate', context: 'slate', brief: 'slate', requirement: 'blue',
  problem: 'rose', goal: 'blue', outcome: 'teal', persona: 'rose', actor: 'rose',
  story: 'blue', 'user story': 'blue', process: 'teal', workflow: 'teal', flow: 'teal',
  question: 'amber', 'open question': 'amber', rule: 'violet', 'business rule': 'violet',
  decision: 'indigo', risk: 'rose', assumption: 'amber', constraint: 'amber',
  'acceptance criteria': 'teal', criteria: 'teal', metric: 'teal', prototype: 'violet',
  'business intent': 'violet', 'business process': 'teal', 'interactive prototype': 'indigo',
  'user journey': 'blue', spec: 'slate', 'work item': 'blue', 'delivery evidence': 'teal',
};

function describeKinds() {
  const entries = Array.isArray(kinds)
    ? kinds.map(item => typeof item === 'string' ? [item, null] : [item.id ?? item.kind ?? item.key ?? item.value ?? item.type ?? item.name, item])
    : Object.entries(kinds ?? {});
  return new Map(entries.filter(([key]) => key != null).map(([key, entry]) => [key, {
    label: entry?.label ?? entry?.name ?? entry?.title ?? (typeof entry === 'string' ? entry : humanize(key)),
    icon: entry?.icon,
  }]));
}

function draftArtifact(kind, label, brief, context) {
  const subject = brief || context || 'this requirement';
  const detail = subject.replace(/^(?:for|about|on|around|to|that|of|called|named)\s+/i, '').trim();
  const quoted = detail.match(/^[“"](.+?)[”"]\s*(?::|—|-)\s*(.+)$/s);
  if (quoted) return [quoted[1], quoted[2]];
  const topic = detail.replace(/^[“"]|[.”"]+$/g, '').trim() || 'this requirement';
  const heading = topic.split(/\s+/).slice(0, 9).join(' ');
  const title = humanize(heading) + (heading.length < topic.length ? '…' : '');
  if (kind === 'question') {
    const direct = /^(how|what|who|when|where|why|which|is|are|can|should|does|do|will)\b/i.test(topic);
    const question = direct ? `${topic.replace(/\?$/, '')}?` : `What needs to be clarified about ${topic.replace(/\?$/, '')}?`;
    return [direct ? title.replace(/\?$/, '') : `Clarify ${heading.toLowerCase().replace(/\?$/, '')}`, humanize(question)];
  }
  if (kind === 'rule') {
    return [brief ? title.replace(/[?!]$/, '') : `${label}: ${title}`, brief
      ? `${humanize(topic)}${/[.!?]$/.test(topic) ? '' : '.'}`
      : `Define when ${topic} is allowed, who can approve exceptions, and what happens when the rule is not met.`];
  }
  if (kind === 'process') {
    return [brief ? title : `${title} process`, `1. Identify the trigger and owner for ${topic}.\n2. Gather the required information and complete the main action.\n3. Review exceptions, record the outcome, and notify the next owner.`];
  }
  return [brief ? title : `${label}: ${title}`, brief ? humanize(topic) : `Draft ${label.toLowerCase()} for ${topic}. Confirm the scope and expected outcome with the team.`];
}

export function mountCanvas(host, req, ctx) {
  const graph = req.canvas ?? (req.canvas = seedCanvas(req));
  const messages = graph.messages ?? (graph.messages = []);
  const catalog = describeKinds();
  const labelFor = kind => catalog.get(kind)?.label ?? humanize(kind);
  const kindWords = kind => [normalize(humanize(kind)), normalize(labelFor(kind))];
  const toneFor = kind => kindWords(kind).map(word => tones[word]).find(Boolean) ?? 'slate';
  const rects = new Map();
  const previews = new Map();
  let selected = graph.nodes[0]?.id ?? null;
  let mode = 'select';
  let source = null;
  let editing = null;
  let gesture = null;
  let spaceHeld = false;
  let hasFit = false;
  let renderedMessages = 0;
  const view = { x: 0, y: 0, scale: 1 };
  const root = document.createElement('section');
  root.className = 'relay-canvas';
  root.setAttribute('aria-label', 'Requirements canvas');
  const control = (action, title, picture, extra = '') => `<button type="button" class="rc-icon" data-action="${action}" title="${title}" aria-label="${title}" ${extra}>${glyph(picture)}</button>`;
  root.innerHTML = `
    <div class="rc-board">
      <div class="rc-stage" tabindex="0" role="group" aria-label="Canvas workspace">
        <div class="rc-pan-field" aria-hidden="true"></div><div class="rc-world"><svg class="rc-edges" width="1" height="1" aria-hidden="true"><defs><marker id="${text(`rc-${uid()}`)}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M1 1l6 3-6 3" fill="none" stroke="context-stroke" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker></defs><g></g></svg><div class="rc-nodes"></div></div>
      </div>
      <div class="rc-bar">
        <div class="rc-toolbar" role="toolbar" aria-label="Canvas tools">
          <button type="button" class="rc-add" data-action="picker" aria-expanded="false">${glyph('plus', 15)}<span>Add node</span>${glyph('chevron', 13)}</button>
          <span class="rc-divider" aria-hidden="true"></span>
          ${control('select', 'Select and move nodes', 'cursor', 'aria-pressed="true"')}
          ${control('pan', 'Pan canvas', 'hand', 'aria-pressed="false"')}
          ${control('connect', 'Connect nodes', 'link', 'aria-pressed="false"')}
        </div>
        <div class="rc-picker" hidden><div class="rc-overline">Add an artifact</div><div class="rc-kind-list"></div></div>
        <div class="rc-connect-hint" role="status" hidden></div>
      </div>
      <button type="button" class="rc-show-chat rc-toolbar" data-action="chat" hidden>${glyph('sparkles', 16)}<span>Demo Agent</span></button>
      <div class="rc-bottom">
        <div class="rc-toolbar rc-zoom" role="toolbar" aria-label="Canvas zoom">
          ${control('zoom-out', 'Zoom out', 'minus')}<output class="rc-percent">100%</output>${control('zoom-in', 'Zoom in', 'plus')}
          <span class="rc-divider" aria-hidden="true"></span>${control('fit', 'Fit all nodes', 'fit')}
        </div>
        <span class="rc-count"></span>
      </div>
      <form class="rc-editor" aria-label="Edit artifact" hidden>
        <div class="rc-editor-head"><strong>Edit artifact</strong>${control('cancel-edit', 'Close editor', 'close')}</div>
        <label>Title<input name="title" required autocomplete="off"></label>
        <label>Details<textarea name="body" rows="4"></textarea></label>
        <div class="rc-editor-actions"><button type="button" class="btn quiet" data-action="cancel-edit">Cancel</button><button type="submit" class="btn primary">Save changes</button></div>
      </form>
    </div>
    <aside class="rc-drawer" aria-label="Demo Agent context">
      <header class="rc-drawer-head"><span class="rc-agent-icon">${glyph('sparkles', 17)}</span><div><h2>Demo Agent</h2><span class="rc-status"><i></i> Canvas assistant</span></div>${control('chat', 'Hide Demo Agent', 'close')}</header>
      <div class="rc-chat" role="log" aria-label="Demo Agent conversation">
        <div class="rc-chat-section"><span></span><b>WORKING SESSION</b><span></span></div>
        <div class="rc-message" data-role="agent"><div class="rc-message-author">Demo Agent</div><div class="rc-bubble">I can help turn a rough brief into requirements. Ask me to map a process, surface a question, or update a rule on this canvas.</div></div>
        <div class="rc-suggestions"><button type="button" data-action="suggest">Map an approval process</button><button type="button" data-action="suggest">Add a question about ownership</button></div>
        <div class="rc-transcript"></div>
      </div>
      <form class="rc-compose"><label class="rc-sr" for="${text(`rc-prompt-${uid()}`)}">Prompt Demo Agent</label><textarea name="prompt" rows="2" required placeholder="Ask Demo Agent to make a change…"></textarea><div class="rc-compose-actions"><span>Enter to send</span><button type="submit" class="rc-send" aria-label="Send prompt" title="Send prompt">${glyph('send', 16)}</button></div></form>
      <p class="rc-footnote">Demo output · review before sharing</p>
    </aside>`;
  host.replaceChildren(root);

  const find = selector => root.querySelector(selector);
  const stage = find('.rc-stage');
  const world = find('.rc-world');
  const nodeLayer = find('.rc-nodes');
  const edges = find('.rc-edges g');
  const marker = find('.rc-edges marker').id;
  const picker = find('.rc-picker');
  const pickButton = find('[data-action="picker"]');
  const hint = find('.rc-connect-hint');
  const percent = find('.rc-percent');
  const count = find('.rc-count');
  const editor = find('.rc-editor');
  const editTitle = editor.elements.namedItem('title');
  const editBody = editor.elements.namedItem('body');
  const drawer = find('.rc-drawer');
  const showChat = find('.rc-show-chat');
  const chat = find('.rc-chat');
  const suggestions = find('.rc-suggestions');
  const transcript = find('.rc-transcript');
  const composer = find('.rc-compose');
  const promptInput = composer.elements.namedItem('prompt');
  promptInput.id = composer.querySelector('label').htmlFor;

  const kindKeys = [...catalog.keys()];
  find('.rc-kind-list').innerHTML = kindKeys.map((kind, index) => `<button type="button" data-action="create" data-kind-index="${index}"><span class="rc-kind-dot" data-tone="${toneFor(kind)}"></span>${text(labelFor(kind))}</button>`).join('');
  const getNode = id => id == null ? undefined : graph.nodes.find(node => String(node.id) === String(id));
  const cardId = el => getNode(el?.closest('.rc-node')?.dataset.nodeId)?.id;
  const positionCard = (node, el) => {
    el.style.left = `${coordinate(node.x)}px`;
    el.style.top = `${coordinate(node.y)}px`;
  };
  const cardSize = el => ({ width: el?.offsetWidth || 248, height: el?.offsetHeight || 142 });

  function applyView() {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
    const grid = 20 * view.scale;
    stage.style.backgroundSize = `${grid}px ${grid}px`;
    stage.style.backgroundPosition = `${view.x % grid}px ${view.y % grid}px`;
    percent.value = `${Math.round(view.scale * 100)}%`;
  }

  function fit() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    hasFit = true;
    const top = 70;
    const bottom = 53;
    const inset = width < 500 ? 20 : 32;
    if (!graph.nodes.length) {
      Object.assign(view, { x: inset, y: top, scale: 1 });
    } else {
      const boxes = graph.nodes.map(node => ({ ...cardSize(rects.get(node.id)), x: coordinate(node.x), y: coordinate(node.y) }));
      const left = Math.min(...boxes.map(box => box.x));
      const right = Math.max(...boxes.map(box => box.x + box.width));
      const first = Math.min(...boxes.map(box => box.y));
      const last = Math.max(...boxes.map(box => box.y + box.height));
      view.scale = Math.min(1, Math.max(1, width - inset * 2) / (right - left), Math.max(1, height - top - bottom) / (last - first));
      view.x = (width - (right - left) * view.scale) / 2 - left * view.scale;
      view.y = top + (height - top - bottom - (last - first) * view.scale) / 2 - first * view.scale;
    }
    applyView();
  }

  function zoomTo(scale, x = stage.clientWidth / 2, y = stage.clientHeight / 2) {
    const next = limit(scale, Math.min(0.2, view.scale), 2);
    const ratio = next / view.scale;
    view.x = x - (x - view.x) * ratio;
    view.y = y - (y - view.y) * ratio;
    view.scale = next;
    applyView();
  }

  function reveal(node) {
    const { width, height } = cardSize(rects.get(node.id));
    const x = coordinate(node.x) * view.scale;
    const y = coordinate(node.y) * view.scale;
    const left = x + view.x;
    const top = y + view.y;
    if (left >= 14 && left + width * view.scale <= stage.clientWidth - 14 && top >= 62 && top + height * view.scale <= stage.clientHeight - 50) return;
    view.x = (stage.clientWidth - width * view.scale) / 2 - x;
    view.y = (stage.clientHeight - height * view.scale) / 2 - y;
    applyView();
  }

  function drawEdges() {
    const byId = new Map(graph.nodes.map(node => [node.id, node]));
    edges.innerHTML = graph.edges.map(edge => {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      if (!from || !to) return '';
      const start = cardSize(rects.get(from.id));
      const end = cardSize(rects.get(to.id));
      const x1 = coordinate(from.x) + start.width + 5;
      const y1 = coordinate(from.y) + start.height / 2;
      const x2 = coordinate(to.x) - 7;
      const y2 = coordinate(to.y) + end.height / 2;
      const pull = limit(Math.abs(x2 - x1) * 0.45, 28, 150);
      const active = edge.from === selected || edge.to === selected;
      const detour = x2 < x1 && Math.abs(y1 - y2) < 20;
      const verticallyAligned = Math.abs(coordinate(to.x) - coordinate(from.x)) < 24 && coordinate(to.y) > coordinate(from.y) + start.height + 20;
      const verticalX = coordinate(from.x) + start.width / 2;
      const verticalBottom = coordinate(from.y) + start.height + 5;
      const verticalTop = coordinate(to.y) - 7;
      const path = verticallyAligned
        ? `M${verticalX},${verticalBottom} C${verticalX},${(verticalBottom + verticalTop) / 2} ${coordinate(to.x) + end.width / 2},${(verticalBottom + verticalTop) / 2} ${coordinate(to.x) + end.width / 2},${verticalTop}`
        : detour
        ? `M${x1},${y1} C${x1 + pull},${y1} ${x1 + pull},${y1 + start.height / 2 + 20} ${(x1 + x2) / 2},${y1 + start.height / 2 + 20} S${x2 - pull},${y2} ${x2},${y2}`
        : `M${x1},${y1} C${x1 + pull},${y1} ${x2 - pull},${y2} ${x2},${y2}`;
      return `<path class="${active ? 'rc-edge-active' : ''}" d="${path}" marker-end="url(#${text(marker)})"/>`;
    }).join('');
  }

  function syncSelection() {
    for (const [id, card] of rects) {
      card.classList.toggle('is-selected', id === selected);
      card.classList.toggle('is-source', id === source);
    }
    stage.dataset.mode = spaceHeld ? 'pan' : mode;
    for (const tool of ['select', 'pan', 'connect']) find(`[data-action="${tool}"]`).setAttribute('aria-pressed', mode === tool);
    hint.hidden = mode !== 'connect';
    hint.textContent = source == null ? 'Choose a source node' : 'Choose a target node';
    drawEdges();
  }

  function unmountCard(id) {
    previews.get(id)?.();
    previews.delete(id);
    observer?.unobserve(rects.get(id));
    rects.get(id).remove();
    rects.delete(id);
  }

  function syncNodes() {
    const ids = new Set(graph.nodes.map(node => node.id));
    for (const id of rects.keys()) if (!ids.has(id)) unmountCard(id);
    for (const node of graph.nodes) {
      let card = rects.get(node.id);
      if (!card) {
        card = document.createElement('article');
        card.className = 'rc-node';
        card.dataset.nodeId = node.id;
        card.dataset.tone = toneFor(node.kind);
        card.tabIndex = 0;
        const art = catalog.get(node.kind)?.icon;
        card.innerHTML = `<div class="rc-node-top"><span class="rc-kind">${typeof art === 'string' && art ? icon(art, 12) : '<i></i>'}${text(labelFor(node.kind))}</span><div class="rc-node-actions">${control('edit', 'Edit artifact', 'edit')}${control('delete', 'Delete artifact', 'trash')}</div></div><h3></h3><p></p>${isPreview(node.kind) || isPreview(labelFor(node.kind)) ? `<div class="rc-live"><div class="rc-live-label"><i></i> Live preview<button type="button" title="Open Prototype Studio" aria-label="Open Prototype Studio" data-action="studio">${glyph('external', 13)}</button></div><div class="rc-preview"></div></div>` : ''}<button type="button" class="rc-port rc-port-in" data-action="port-in" title="Connect to this node" aria-label="Connect to this node"></button><button type="button" class="rc-port rc-port-out" data-action="port-out" title="Connect from this node" aria-label="Connect from this node"></button>`;
        positionCard(node, card);
        const preview = card.querySelector('.rc-preview');
        if (preview) card.classList.add('rc-prototype');
        rects.set(node.id, card);
        nodeLayer.append(card);
        if (preview) {
          const cleanup = mountPreview(preview, req, ctx, { compact: true });
          if (typeof cleanup === 'function') previews.set(node.id, cleanup);
        }
        observer?.observe(card);
      }
      const title = card.querySelector('h3');
      const body = card.querySelector(':scope > p');
      if (title.textContent !== node.title) title.textContent = node.title;
      if (body.textContent !== node.body) body.textContent = node.body;
      body.hidden = !node.body;
      card.setAttribute('aria-label', `${labelFor(node.kind)}: ${node.title}`);
      positionCard(node, card);
    }
    count.textContent = `${graph.nodes.length} ${graph.nodes.length === 1 ? 'node' : 'nodes'}`;
    syncSelection();
  }

  function togglePicker(open) {
    picker.hidden = !open;
    pickButton.setAttribute('aria-expanded', open);
    if (open) picker.querySelector('button')?.focus();
  }

  function setMode(next, from = null) {
    mode = next;
    source = from;
    syncSelection();
  }

  function connectTo(id) {
    selected = id;
    if (source == null) return setMode('connect', id);
    if (source === id) return syncSelection();
    if (!graph.edges.some(edge => edge.from === source && edge.to === id)) {
      graph.edges.push({ id: uid(), from: source, to: id });
      ctx.save();
      ctx.toast('Nodes connected');
    } else ctx.toast('These nodes are already connected');
    setMode('select');
  }

  function addNode(kind, title, body) {
    const candidateX = Math.round((stage.clientWidth / 2 - view.x) / view.scale - 124);
    const candidateY = Math.round((stage.clientHeight / 2 - view.y) / view.scale - 70);
    let x = candidateX;
    let y = candidateY;
    while (graph.nodes.some(node => {
      const size = cardSize(rects.get(node.id));
      const nx = coordinate(node.x);
      const ny = coordinate(node.y);
      return x < nx + size.width + 20 && x + 268 > nx && y < ny + size.height + 20 && y + 162 > ny;
    })) {
      x += 286;
      if (x > candidateX + 572) { x = candidateX; y += 188; }
    }
    const node = createNode(kind, title, body, x, y);
    graph.nodes.push(node);
    selected = node.id;
    return node;
  }

  function closeEditor() {
    editing = null;
    editor.hidden = true;
  }

  function editNode(id) {
    const node = getNode(id);
    if (!node) return;
    editing = selected = id;
    editTitle.value = node.title;
    editBody.value = node.body;
    editor.hidden = false;
    syncSelection();
    editTitle.focus();
    editTitle.select();
  }

  function removeNode(id) {
    if (!getNode(id)) return;
    graph.nodes = graph.nodes.filter(node => node.id !== id);
    graph.edges = graph.edges.filter(edge => edge.from !== id && edge.to !== id);
    if (editing === id) closeEditor();
    if (source === id) source = null;
    selected = null;
    syncNodes();
    ctx.save();
    ctx.toast('Artifact deleted');
    stage.focus({ preventScroll: true });
  }

  function drawTranscript() {
    suggestions.hidden = messages.length > 0;
    const newMessages = messages.slice(renderedMessages).map(message => {
      const user = message.role === 'user';
      return `<div class="rc-message" data-role="${user ? 'user' : 'agent'}"><div class="rc-message-author">${user ? 'You' : 'Demo Agent'}</div><div class="rc-bubble">${text(message.body)}</div>${(message.artifacts ?? []).map(({ id, action, label }) => `<button type="button" class="rc-artifact" data-action="show-node" data-node-ref="${text(id)}">${glyph('external', 12)} ${text(action)} · ${text(label)}</button>`).join('')}</div>`;
    });
    if (newMessages.length) transcript.insertAdjacentHTML('beforeend', newMessages.join(''));
    renderedMessages = messages.length;
    chat.scrollTop = chat.scrollHeight;
  }

  function runPrompt(prompt) {
    const artifacts = [];
    const replies = [];
    const findKind = words => kindKeys.find(key => kindWords(key).includes(words)) ?? kindKeys.find(key => kindWords(key).some(word => word.split(' ').includes(words)));
    const matchKind = command => {
      const words = ` ${normalize(command)} `;
      const found = kindKeys.flatMap(kind => kindWords(kind).map(word => ({ kind, word, index: words.indexOf(` ${word} `) }))).filter(match => match.word && match.index !== -1);
      return found.sort((a, b) => a.index - b.index || b.word.length - a.word.length)[0]?.kind;
    };
    const commands = prompt.split(/(?:\n+|;\s*|,\s*(?:and\s+)?|\s+and\s+)(?=(?:please\s+)?(?:(?:add|create|draft|generate|update|change|revise|rename|map)\b|(?:an?\s+)?(?:process|question|rule)\b))/i);
    for (const raw of commands) {
      const command = raw.trim();
      if (!command) continue;
      if (/^(?:please\s+)?(?:remove|delete)\b/i.test(command)) {
        replies.push('To delete an artifact, use its trash button on the canvas.');
        continue;
      }
      const verb = command.match(/\b(update|change|revise|edit|adjust|rename|replace|append)\b/i)?.[1].toLowerCase();
      const updateAt = verb ? command.search(new RegExp(`\\b${verb}\\b`, 'i')) : Infinity;
      const createAt = command.search(/\b(add|create|draft|generate|write|make|map|outline|raise)\b/i);
      const adjustment = verb && (createAt === -1 || updateAt < createAt);
      if (adjustment) {
        const spec = command.slice(updateAt + verb.length).trim();
        const separator = [...spec.matchAll(/[“"][^”"]+[”"]|[‘'][^’']+[’']|(\s+(?:so (?:that )?|with |to (?:say |read |include |add )?|that )|\s*[:=]\s*)/gi)].find(match => match[1]);
        const target = (separator ? spec.slice(0, separator.index) : spec).trim();
        const change = separator ? spec.slice(separator.index + separator[0].length).trim().replace(/^[“"‘']|[”"’']$/g, '') : '';
        const quotedTitle = /[“"]([^”"]+)[”"]|[‘']([^’']+)[’']/.exec(target);
        const targetWords = ` ${normalize(target)} `;
        const named = graph.nodes.filter(node => {
          const name = normalize(node.title);
          return name && (quotedTitle ? name === normalize(quotedTitle[1] ?? quotedTitle[2]) : targetWords.includes(` ${name} `));
        }).sort((a, b) => b.title.length - a.title.length);
        const kind = matchKind(target);
        const matching = kind == null ? [] : graph.nodes.filter(node => node.kind === kind);
        const current = getNode(selected);
        const bestName = named[0] && (named.length === 1 || named[0].title.length > named[1].title.length) ? named[0] : null;
        const useSelection = current && (matching.includes(current) || (!kind && /^(?:(?:the\s+)?(?:selected|this|it|current)|title|body|details)\b/i.test(target)));
        const targetNode = bestName ?? (useSelection ? current : matching.length === 1 ? matching[0] : null);
        if (!targetNode || !change) {
          replies.push('Which artifact should I update, and what should it say? Try “Update the rule to say approvals require a second reviewer.”');
          continue;
        }
        if (verb === 'rename' || /\btitle\b/i.test(target)) targetNode.title = change;
        else if (verb === 'append' || /\b(?:include|add)\b/i.test(separator[0])) targetNode.body = [targetNode.body, change].filter(Boolean).join('\n');
        else targetNode.body = change;
        selected = targetNode.id;
        artifacts.push({ id: targetNode.id, action: 'Updated', label: labelFor(targetNode.kind) });
        replies.push(`Updated “${targetNode.title}” on the canvas.`);
        continue;
      }
      const inferred = /\b(map|outline|steps|workflow|process)\b/i.test(command) ? 'process'
        : /\b(question|ask|clarify)\b/i.test(command) || /\?$/.test(command) ? 'question'
        : /\b(rule|policy|must|require)\b/i.test(command) ? 'rule' : null;
      const kind = matchKind(command) ?? (inferred && findKind(inferred));
      if (kind == null) {
        replies.push('Try asking me to draft a process, add a question, or create a rule. Include a topic so the draft is useful.');
        continue;
      }
      const terms = [...kindWords(kind), inferred].filter(Boolean).sort((a, b) => b.length - a.length);
      const termPattern = terms.map(term => term.replace(/[^a-z0-9 ]/g, '')).join('|');
      const explicit = termPattern ? new RegExp(`^(?:.*?\\b)?(?:${termPattern})\\b\\s*[:—-]?\\s*`, 'i').exec(command) : null;
      const prefix = explicit?.[0] ?? '';
      const beforeKind = prefix.replace(new RegExp(`(?:${termPattern})\\b\\s*[:—-]?\\s*$`, 'i'), '').replace(/^(?:please\s+)?(?:(?:add|create|draft|generate|write|make|map|outline|raise)\s+)?(?:out\s+)?(?:an?\s+|the\s+)?/i, '').trim();
      const brief = (explicit ? command.slice(prefix.length).trim() || beforeKind : command.replace(/^(?:please\s+)?(?:add|create|draft|generate|write|make|map|outline|raise)\s+(?:an?\s+)?/i, '')).trim();
      const semantic = ['process', 'question', 'rule'].find(word => findKind(word) === kind) ?? '';
      const [title, body] = draftArtifact(semantic, labelFor(kind), brief, req.title ?? req.name);
      const node = addNode(kind, title, body);
      artifacts.push({ id: node.id, action: 'Created', label: labelFor(kind) });
      replies.push(`Added “${node.title}” to the canvas.`);
    }
    return { body: replies.join('\n\n') || 'Tell me which artifact you would like to work on.', artifacts };
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    if (!hasFit) fit();
    drawEdges();
  });
  observer?.observe(stage);
  syncNodes();
  fit();
  drawTranscript();

  root.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if ((button && !root.contains(button)) || event.target.closest('.rc-preview')) return;
    const action = button?.dataset.action;
    const id = cardId(event.target);
    if (!event.target.closest('.rc-bar')) togglePicker(false);
    switch (action) {
      case 'picker': togglePicker(picker.hidden); break;
      case 'select': case 'pan': case 'connect': togglePicker(false); setMode(mode === action ? 'select' : action); break;
      case 'zoom-out': zoomTo(view.scale / 1.2); break;
      case 'zoom-in': zoomTo(view.scale * 1.2); break;
      case 'fit': fit(); break;
      case 'chat': drawer.hidden = !drawer.hidden; showChat.hidden = !drawer.hidden; (drawer.hidden ? showChat : promptInput).focus({ preventScroll: true }); break;
      case 'studio': ctx.go('studio'); break;
      case 'edit': editNode(id); break;
      case 'cancel-edit': closeEditor(); (rects.get(selected) ?? stage).focus({ preventScroll: true }); break;
      case 'delete': removeNode(id); break;
      case 'port-out': selected = id; setMode('connect', id); break;
      case 'port-in':
        if (source != null) connectTo(id);
        else setMode('connect');
        break;
      case 'create': {
        const kind = kindKeys[Number(button.dataset.kindIndex)];
        if (kind == null) break;
        togglePicker(false);
        setMode('select');
        const node = addNode(kind, `New ${labelFor(kind).toLowerCase()}`, '');
        syncNodes();
        reveal(node);
        ctx.save();
        editNode(node.id);
        break;
      }
      case 'suggest': promptInput.value = button.textContent.trim(); promptInput.focus(); break;
      case 'show-node': {
        const node = getNode(button.dataset.nodeRef);
        if (!node) { ctx.toast('This artifact is no longer on the canvas'); break; }
        selected = node.id;
        setMode('select');
        reveal(node);
        rects.get(node.id).focus({ preventScroll: true });
        break;
      }
      default: break;
    }
  });

  editor.addEventListener('submit', event => {
    event.preventDefault();
    const node = getNode(editing);
    const title = editTitle.value.trim();
    if (!node || !title) { editTitle.focus(); return; }
    node.title = title;
    node.body = editBody.value.trim();
    ctx.save();
    closeEditor();
    syncNodes();
    rects.get(node.id).focus({ preventScroll: true });
  });

  composer.addEventListener('submit', event => {
    event.preventDefault();
    const prompt = promptInput.value.trim();
    if (!prompt) return;
    const response = runPrompt(prompt);
    messages.push({ id: uid(), role: 'user', body: prompt }, { id: uid(), role: 'agent', ...response });
    promptInput.value = '';
    setMode('select');
    syncNodes();
    if (response.artifacts.length) {
      closeEditor();
      reveal(getNode(selected));
    }
    ctx.save();
    drawTranscript();
    promptInput.focus();
  });

  promptInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      composer.requestSubmit();
    }
  });

  stage.addEventListener('pointerdown', event => {
    if (gesture || event.button > 1 || event.target.closest('button,input,textarea,select,a,.rc-preview,[contenteditable]')) return;
    const card = event.target.closest('.rc-node');
    const node = card && getNode(card.dataset.nodeId);
    if (event.button === 0 && !spaceHeld && mode === 'connect') {
      if (node) connectTo(node.id);
      else setMode('select');
      return;
    }
    const pan = !node || mode === 'pan' || spaceHeld || event.button === 1;
    if (!pan) selected = node.id;
    syncSelection();
    if (node && !pan) card.focus({ preventScroll: true });
    else stage.focus({ preventScroll: true });
    gesture = { id: event.pointerId, node: pan ? null : node, target: card ?? stage, x: event.clientX, y: event.clientY, baseX: pan ? view.x : coordinate(node.x), baseY: pan ? view.y : coordinate(node.y), moved: false, background: !node };
    gesture.target.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
    event.preventDefault();
  });

  stage.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 4) return;
    gesture.moved = true;
    if (gesture.node) {
      gesture.node.x = Math.round(gesture.baseX + dx / view.scale);
      gesture.node.y = Math.round(gesture.baseY + dy / view.scale);
      positionCard(gesture.node, rects.get(gesture.node.id));
      drawEdges();
    } else {
      view.x = gesture.baseX + dx;
      view.y = gesture.baseY + dy;
      applyView();
    }
  });

  function finishGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    const finished = gesture;
    gesture = null;
    stage.classList.remove('is-dragging');
    if (finished.target.hasPointerCapture(event.pointerId)) finished.target.releasePointerCapture(event.pointerId);
    if (finished.moved && finished.node) ctx.save();
    if (!finished.moved && finished.background && event.type === 'pointerup') {
      selected = null;
      syncSelection();
    }
  }

  stage.addEventListener('pointerup', finishGesture);
  stage.addEventListener('pointercancel', finishGesture);
  stage.addEventListener('lostpointercapture', finishGesture);

  stage.addEventListener('dblclick', event => {
    if (mode !== 'select' || event.target.closest('button,.rc-preview')) return;
    const id = cardId(event.target);
    if (id != null) editNode(id);
  });

  stage.addEventListener('wheel', event => {
    if (event.target.closest('.rc-preview')) return;
    event.preventDefault();
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    const dx = event.deltaX * multiplier;
    const dy = event.deltaY * multiplier;
    if (event.ctrlKey || event.metaKey) {
      const rect = stage.getBoundingClientRect();
      zoomTo(view.scale * Math.exp(-dy * 0.008), event.clientX - rect.left, event.clientY - rect.top);
    } else {
      view.x -= event.shiftKey && !dx ? dy : dx;
      view.y -= event.shiftKey && !dx ? 0 : dy;
      applyView();
    }
  }, { passive: false });

  root.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target.closest('.rc-preview')) return;
    if (event.key === 'Escape') {
      if (!picker.hidden) { togglePicker(false); pickButton.focus(); }
      else if (editing != null) { closeEditor(); (rects.get(selected) ?? stage).focus({ preventScroll: true }); }
      else if (mode === 'connect') setMode('select');
      return;
    }
    if (!stage.contains(event.target) || event.target.closest('button, input, textarea, [contenteditable]')) return;
    if (event.code === 'Space') {
      event.preventDefault();
      spaceHeld = true;
      stage.dataset.mode = 'pan';
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      const id = cardId(event.target) ?? selected;
      if (id != null) { event.preventDefault(); removeNode(id); }
    } else if (event.key === 'Enter') {
      const id = cardId(event.target);
      if (id != null) { event.preventDefault(); mode === 'connect' ? connectTo(id) : editNode(id); }
    }
  });
  const releaseSpace = () => { spaceHeld = false; stage.dataset.mode = mode; };
  stage.addEventListener('keyup', event => { if (event.code === 'Space') releaseSpace(); });
  stage.addEventListener('focusout', event => { if (!stage.contains(event.relatedTarget)) releaseSpace(); });

  return () => {
    observer?.disconnect();
    for (const cleanup of previews.values()) cleanup();
    previews.clear();
    root.remove();
  };
}
