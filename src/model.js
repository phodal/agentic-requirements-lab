export const statuses = ['Modeling', 'Discovery', 'Ready', 'Delivered', 'Intake'];
export const kinds = ['Business Intent', 'User Story', 'User Journey', 'Business Process', 'Business Rule', 'Open Question', 'Decision', 'Acceptance Criteria', 'Interactive Prototype', 'Spec', 'Work Item', 'Delivery Evidence'];
export const sections = ['Business Objective', 'Scope', 'Functional Requirements', 'Business Rules', 'Non-functional Requirements', 'Acceptance Criteria', 'Open Questions', 'Implementation Tasks'];
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const today = () => new Date().toISOString();
export const storageKey = 'relay-requirements-v1';
export function createRequirement(id, data = {}) {
  return { id, title: '', description: '', area: 'Platform', status: 'Intake', priority: 'Medium', complexity: 'Complex', owner: 'You', updated: today(), sources: [], clarification: null, answers: {}, messages: [], canvas: null, studio: null, specs: [], deliveries: [], ...data };
}
export function createNode(kind, title, body, x, y) { return { id: uid(), kind, title, body, x, y }; }
export function seedCanvas(req) {
  if (req.canvas) return req.canvas;
  const example = req.id === 'REQ-104';
  const nodes = [
    createNode('Business Intent', example ? 'Invite teammates without friction' : req.title, req.description || 'Capture the expected outcome here.', 40, 70),
    createNode('Business Process', example ? 'Invitation workflow' : 'Primary workflow', example ? 'Enter email → Select role → Send invite → Accept' : 'Start request → Review details → Confirm → See outcome', 350, 70),
    createNode('Interactive Prototype', example ? 'Team invite preview' : 'Workflow preview', 'Run the interactive demo and capture feedback.', 660, 70),
    createNode('User Story', example ? 'As a workspace admin' : 'Primary user story', example ? 'I can invite teammates by email so that the right people can collaborate.' : `I need to complete “${req.title}” and understand the result.`, 40, 295),
    createNode('Open Question', 'What happens on a repeated action?', req.clarification?.questions[1] || 'Decide whether to repeat, block, or update the existing record.', 350, 295),
    createNode('Acceptance Criteria', example ? 'Send and track an invite' : 'Confirm the outcome', example ? 'A valid email and role create one pending invitation and show a confirmation.' : 'Given valid input, confirmation displays the result. Invalid input does not change state.', 660, 528),
  ];
  return { nodes, edges: [[0,1],[1,2],[0,3],[1,4],[2,5]].map(([a,b]) => ({id:uid(), from:nodes[a].id, to:nodes[b].id})) };
}
export function clarify(req) {
  const text = `${req.title} ${req.description}`;
  const area = /invit|member|permission|role|access|成员|权限|邀请/i.test(text) ? 'Identity' : /bill|invoice|payment|账单|发票/i.test(text) ? 'Billing' : /notif|email|通知/i.test(text) ? 'Engagement' : req.area;
  const complexity = /workflow|审批|integrat|migration|roles|权限|流程/i.test(text) || req.description.length > 130 ? 'Complex' : req.complexity;
  return { area, complexity, questions: [`Who can use “${req.title}”, and what outcome do they need?`, 'What should happen when input is invalid, repeated, or the action is interrupted?', 'What observable result would let a reviewer accept this change?'] };
}
export function captureInput(req) {
  const nodes = (req.canvas?.nodes || []).map(({ id, kind, title, body }) => ({ id, kind, title, body })).sort((a,b) => a.id.localeCompare(b.id));
  const edges = (req.canvas?.edges || []).map(({from,to}) => `${from}:${to}`).sort();
  return JSON.stringify({ title: req.title, description: req.description, sources: req.sources, answers: req.answers, prototypeVersionId:req.studio?.versions?.at(-1)?.id ?? null, nodes, edges });
}
export function specDraft(req) {
  const gather = (...types) => (req.canvas?.nodes || []).filter(n => types.includes(n.kind)).map(n => `${n.title}: ${n.body}`).join('\n');
  const answers = Object.entries(req.answers).filter(([,text]) => text.trim()).map(([i,text]) => `${req.clarification?.questions[i] || 'Clarification'} — ${text}`).join('\n');
  const version = (req.specs.at(-1)?.version || 0) + 1;
  return { id:uid(), version, state:'Draft', created:today(), approved:null, sourceInput:captureInput(req), prototypeVersionId:req.studio?.versions?.at(-1)?.id ?? null, nodeIds:(req.canvas?.nodes || []).map(n => n.id), sections: {
    'Business Objective': gather('Business Intent') || req.description || req.title,
    'Scope': [gather('User Story', 'User Journey') || `In scope: ${req.title}. Other workflows are unchanged.`, answers].filter(Boolean).join('\n'),
    'Functional Requirements': gather('Business Process') || 'Show the action, validate input, and confirm the outcome.',
    'Business Rules': gather('Business Rule', 'Decision') || 'Invalid input must not change persisted data.',
    'Non-functional Requirements': 'All actions are keyboard reachable and their results are announced.',
    'Acceptance Criteria': gather('Acceptance Criteria') || 'Given valid input, completing the flow displays a visible confirmation.',
    'Open Questions': [gather('Open Question'), ...(req.clarification?.questions || []).map((q,i) => req.answers[i]?.trim() ? '' : q)].filter(Boolean).join('\n') || 'No open questions recorded.',
    'Implementation Tasks': gather('Work Item') || 'Implement the primary workflow\nCover success and validation in tests',
  }};
}
export function makeDelivery(req, spec) {
  if (spec?.state !== 'Approved' || !req.specs.some(item => item.id === spec.id && item.state === 'Approved')) return null;
  const issueNumber = Number.parseInt(req.id.replace(/\D/g,''),10) || 1;
  const sha = `${(((issueNumber + spec.version * 1000) * 2654435761) >>> 0).toString(16).padStart(8,'0')}${'a39d74b05eca9e62d981fe7c21b65d481'}`.slice(0,40);
  const tasks = spec.sections['Implementation Tasks'].split('\n').map(s=>s.trim()).filter(Boolean).slice(0,8);
  const root = 'https://github.example/relay-demo/orbit-web';
  return { id:uid(), specId:spec.id, version:spec.version, prototypeVersionId:spec.prototypeVersionId ?? null, created:today(), simulated:true, repository:'relay-demo/orbit-web', tasks:(tasks.length ? tasks : ['Implement confirmed scope']).map((title,i)=>({id:`ORB-${issueNumber}-${spec.version}.${i+1}`, title, status:'Done'})), issue:{id:`#${issueNumber}`, url:`${root}/issues/${issueNumber}`}, run:{id:`RUN-${issueNumber}-${spec.version}`, name:'Build & verify · Demo', status:'Completed'}, commit:{sha, url:`${root}/commit/${sha}`}, pr:{id:`#${issueNumber + 180 + spec.version}`, title:req.title, status:'Merged (simulated)',url:`${root}/pull/${issueNumber+180+spec.version}`}, verification:{ result:'Passed (simulated)', tests:['Primary flow completes', 'Invalid input preserves state', 'Keyboard walkthrough'] }, evidence:[{type:'Browser Evidence',title:'Primary path walkthrough', detail:'Scripted fixture for success, validation and restart.'},{type:'Screenshot',title:'Confirmation state',detail:'Illustrative capture of the prototype result.'},{type:'Recording',title:'Interaction replay',detail:'Locally replayable sequence of the sample flow.'},{type:'Showcase',title:'Interactive handoff',detail:'Open the live prototype in Showcase.'}] };
}
const fixtures = [
  ['REQ-104','Invite teammates with role-based access','Identity','Modeling','High','Alex Morgan','12 min ago','Feedback','Make it possible for workspace admins to invite teammates and assign the right permission before they join.'],
  ['REQ-101','Redesign first-run onboarding','Activation','Modeling','High','Jamie Chen','1 hr ago','Document','Give new workspace owners a short guided path to their first meaningful action.'],
  ['REQ-097','Expose usage limits in billing settings','Billing','Modeling','Medium','Sam Rivera','3 hrs ago','GitHub Issue','Show how much of each plan limit is used before the next invoice.'],
  ['REQ-108','Allow bulk selection in the activity log','Platform','Discovery','Medium','Alex Morgan','24 min ago','Feedback','Let admins select multiple entries without repeating the same action on each row.'],
  ['REQ-106','Clarify pending invitation states','Identity','Discovery','Medium','Jamie Chen','Today','GitHub Issue','Make expired and pending invitations easy to distinguish.'],
  ['REQ-102','Add an account recovery flow','Identity','Discovery','High','Sam Rivera','Today','Document','Define an account recovery flow for members who lost access to their previous device.'],
  ['REQ-099','Download invoices as PDF','Billing','Ready','Medium','Jamie Chen','Yesterday','Feedback','Allow billing owners to download an individual invoice.'],
  ['REQ-095','Add notification preferences','Engagement','Ready','Low','Alex Morgan','Yesterday','GitHub Issue','Let members choose which product updates reach them by email.'],
  ['REQ-091','Show an empty state for saved views','Platform','Delivered','Low','Sam Rivera','Oct 16','Document','Explain how to create a view when there are no saved views.'],
  ['REQ-089','Improve workspace switching','Platform','Delivered','Medium','Alex Morgan','Oct 15','Feedback','Persist the last workspace and show which workspace is active.'],
];
export function seed() {
  return { version:1, count:108, direction:'list', theme:'light', requirements:fixtures.map(([id,title,area,status,priority,owner,updatedLabel,type,description]) => {
    const req = createRequirement(id, { title, description, area, status, priority, owner, updatedLabel, complexity:['REQ-099','REQ-095','REQ-091','REQ-089','REQ-106'].includes(id) ? 'Quick' : 'Complex', sources:[{id:`source-${id}`,type,label: type === 'Feedback' ? 'Orbit customer feedback · demo' : type === 'Document' ? 'Orbit product brief · demo' : `Orbit backlog ${id} · demo`,url: type === 'GitHub Issue' ? `https://github.example/relay-demo/orbit-web/issues/${id.slice(4)}` : ''}] });
    if (id === 'REQ-104') req.canvas = seedCanvas(req);
    if (status === 'Delivered' || id === 'REQ-104') {
      const draft = specDraft(req);
      if (id === 'REQ-104') draft.sections['Functional Requirements'] = 'Admins can invite a teammate by email. Invitations show a pending status.';
      const spec = { ...draft, state:'Approved', approved:'2026-10-16T10:00:00.000Z' };
      req.specs = id === 'REQ-104' ? [spec, { ...specDraft({...req,specs:[spec]}), state:'In review' }] : [spec];
      req.deliveries = [makeDelivery(req,spec)];
    }
    return req;
  }) };
}
export function load(storage) {
  try {
    const state = JSON.parse(storage?.getItem(storageKey));
    if (state?.version === 1 && Array.isArray(state.requirements) && Number.isInteger(state.count)) return state;
  } catch { /* Unavailable or invalid demo state. */ }
  return seed();
}
