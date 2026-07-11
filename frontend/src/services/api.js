const delay = (ms = 250) => new Promise((resolve) => window.setTimeout(resolve, ms));

let sessionSeed = 4;
let messageSeed = 12;
let documentSeed = 6;
let complaintSeed = 7;

let sessions = [
  {
    id: 'session-1',
    name: 'Return Policy Clarification',
    session_type: 'persistent',
    created_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
  },
  {
    id: 'session-2',
    name: 'Late Delivery Follow-up',
    session_type: 'temporary',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
  },
  {
    id: 'session-3',
    name: 'Billing Complaint Review',
    session_type: 'persistent',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
  },
];

let messagesBySession = {
  'session-1': [
    { id: 'm-1', role: 'user', content: 'What is the return policy for opened items?', created_at: new Date().toISOString() },
    { id: 'm-2', role: 'assistant', content: 'Opened items can be returned within 30 days if they remain in original condition.', created_at: new Date().toISOString(), citations: [], accuracy_score: 0.96, hallucination_score: 0.04, hallucination_details: [], response_type: 'text' },
  ],
  'session-2': [],
  'session-3': [
    { id: 'm-11', role: 'user', content: 'Customer complained about duplicate invoice charge.', created_at: new Date().toISOString() },
  ],
};

let savedFiles = [
  { id: 'doc-1', name: 'returns-policy.md', size: 25432, status: 'Indexed', uploadedAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(), type: 'md', collectionId: 'faiss-policy' },
  { id: 'doc-2', name: 'shipping-faq.pdf', size: 112430, status: 'Processing', uploadedAt: new Date(Date.now() - 1000 * 60 * 80).toISOString(), type: 'pdf', collectionId: 'faiss-faq' },
  { id: 'doc-3', name: 'billing-escalation.csv', size: 49302, status: 'Failed', uploadedAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(), type: 'csv', collectionId: 'faiss-cases' },
  { id: 'doc-4', name: 'plan-comparison.xlsx', size: 78312, status: 'Indexed', uploadedAt: new Date(Date.now() - 1000 * 60 * 200).toISOString(), type: 'xlsx', collectionId: 'faiss-pricing' },
  { id: 'doc-5', name: 'shipping-audio-note.mp3', size: 3450900, status: 'Indexed', uploadedAt: new Date(Date.now() - 1000 * 60 * 280).toISOString(), type: 'audio', collectionId: 'faiss-notes' },
  { id: 'doc-6', name: 'support-report.q4', size: 90120, status: 'Indexed', uploadedAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(), type: 'report', collectionId: 'faiss-report' },
];

let complaints = [
  {
    id: 'cmp-1001',
    customerName: 'Maya Chen',
    issueSummary: 'Package arrived damaged and support suggested a replacement, but the link expired.',
    issueText: 'Package arrived damaged and support suggested a replacement, but the link expired.',
    customerHistory: 'Order placed 9 days ago. Two prior support contacts. Wants a replacement or refund.',
    status: 'Open',
    priority: 'Urgent',
    elapsed: '4h 12m',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
  },
  {
    id: 'cmp-1002',
    customerName: 'Rohit Patel',
    issueSummary: 'Refund for cancelled subscription has not been received.',
    issueText: 'Refund for cancelled subscription has not been received.',
    customerHistory: 'Cancelled 12 days ago. Refund promised in 3-5 business days.',
    status: 'Investigating',
    priority: 'Normal',
    elapsed: '1d 3h',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 27).toISOString(),
  },
  {
    id: 'cmp-1003',
    customerName: 'Jessica Alvarez',
    issueSummary: 'Unable to change shipping address after checkout.',
    issueText: 'Unable to change shipping address after checkout.',
    customerHistory: 'Order still pending fulfillment. Address edit request submitted twice.',
    status: 'Resolved',
    priority: 'Normal',
    elapsed: '2d',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 40).toISOString(),
  },
  {
    id: 'cmp-1004',
    customerName: 'Daniel Brooks',
    issueSummary: 'Customer charged twice for the same annual plan.',
    issueText: 'Customer charged twice for the same annual plan.',
    customerHistory: 'Enterprise billing. Duplicate authorization appears on card statement.',
    status: 'Open',
    priority: 'Urgent',
    elapsed: '2h 18m',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: 'cmp-1005',
    customerName: 'Sofia Khan',
    issueSummary: 'Requesting comparison between starter and pro plans.',
    issueText: 'Requesting comparison between starter and pro plans.',
    customerHistory: 'Shopping for an upgrade. Wants feature differences and contract terms.',
    status: 'Investigating',
    priority: 'Normal',
    elapsed: '7h',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 7).toISOString(),
  },
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function findSession(sessionId) {
  return sessions.find((session) => session.id === sessionId) || null;
}

export async function fetchSessions() {
  await delay();
  return clone([...sessions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
}

export async function fetchSession(sessionId) {
  await delay();
  const session = findSession(sessionId);
  return {
    ...clone(session),
    messages: clone(messagesBySession[sessionId] || []),
  };
}

export async function createSession(name, sessionType = 'persistent') {
  await delay();
  const session = {
    id: `session-${sessionSeed++}`,
    name,
    session_type: sessionType,
    created_at: new Date().toISOString(),
  };
  sessions = [session, ...sessions];
  messagesBySession[session.id] = [];
  return clone(session);
}

export async function deleteSession(sessionId) {
  await delay();
  sessions = sessions.filter((session) => session.id !== sessionId);
  delete messagesBySession[sessionId];
  return { status: 'success' };
}

export async function fetchSavedFiles() {
  await delay(320);
  return clone(savedFiles);
}

export async function uploadDocument(file, sessionType = 'temporary', sessionId = null) {
  await delay(500);
  const now = new Date().toISOString();
  const newFile = {
    id: `doc-${documentSeed++}`,
    name: file.name,
    size: file.size,
    status: 'Processing',
    uploadedAt: now,
    type: file.name.split('.').pop().toLowerCase(),
    sessionType,
    sessionId,
  };
  savedFiles = [newFile, ...savedFiles];

  window.setTimeout(() => {
    savedFiles = savedFiles.map((doc) => (doc.id === newFile.id ? { ...doc, status: 'Indexed' } : doc));
  }, 1200);

  return clone(newFile);
}

export async function fetchComplaints() {
  await delay(280);
  return clone(complaints);
}

export async function updateComplaintStatus(complaintId, status) {
  await delay(220);
  complaints = complaints.map((complaint) => (
    complaint.id === complaintId ? { ...complaint, status } : complaint
  ));
  return clone(complaints.find((complaint) => complaint.id === complaintId));
}

export async function investigateComplaint({ complaint_id, issue_text, customer_history }) {
  await delay(1400);
  const complaint = complaints.find((item) => item.id === complaint_id);
  return {
    complaintId: complaint_id,
    rootCauseAnalysis: complaint?.issueSummary?.includes('charged twice')
      ? 'The likely cause is a duplicate payment authorization that was captured twice before settlement. Refund the duplicate charge and confirm card reversal timing.'
      : 'The likely issue is a workflow break between the policy knowledge base and the support execution workflow. A human follow-up is needed to correct the customer path.',
    retrievedContext: [
      {
        source: 'returns-policy.md',
        chunk: 'Refunds and replacements are processed within the support resolution window.',
        similarity: 0.94,
      },
      {
        source: 'billing-escalation.csv',
        chunk: 'Duplicate charges must be escalated to billing for manual reversal within 24 hours.',
        similarity: 0.89,
      },
    ],
    actionableDraft: {
      kind: 'email',
      to: 'customer@example.com',
      subject: `Update on ${complaint?.customerName || 'your request'}`,
      body: `Hi ${complaint?.customerName || 'there'},\n\nThanks for your patience. We reviewed your case and found the issue appears to be ${issue_text || complaint?.issueSummary || 'a support workflow issue'}.\n\nWe are taking the next step now and will update you shortly.\n\nBest,\nHelpHarbor Support`,
    },
    summary: `Investigated complaint ${complaint_id} using the available support sources and customer history.`,
    pipelineState: [
      'Retrieving policy documents via FAISS',
      'Running Cross-Encoder re-ranking',
      'Synthesizing solution',
    ],
  };
}

export async function runSemanticSearch(complaintId) {
  const complaint = complaints.find((item) => item.id === complaintId);
  return investigateComplaint({
    complaint_id: complaintId,
    issue_text: complaint?.issueSummary || '',
    customer_history: complaint?.customerHistory || '',
  });
}

export async function fetchRAGResponse(sessionId, message, options = {}) {
  await delay(650);
  const session = findSession(sessionId) || { id: sessionId, name: 'New Chat' };
  const structuredIntent = options.structuredIntent;
  const responseId = `m-${messageSeed++}`;
  const isGreeting = /^(hi|hello|hey)$/i.test(message.trim());

  let content = '';
  let structuredResponse = null;
  let responseType = 'text';
  let citations = [];

  if (structuredIntent === 'email') {
    responseType = 'structured';
    structuredResponse = {
      kind: 'email',
      to: 'customer@example.com',
      subject: `Follow-up for ${session.name}`,
      body: `Hello,\n\nHere is the drafted response based on your request: ${message}.\n\nRegards,\nHelpHarbor`,
      sections: [
        { heading: 'Context', content: 'Customer request summarized from the conversation history.' },
        { heading: 'Action', content: 'Draft prepared for agent review and approval.' },
      ],
    };
    content = `${structuredResponse.subject}\n\n${structuredResponse.body}`;
  } else if (isGreeting) {
    content = `Hello! I’m HelpHarbor Assistant. I can help with policy answers, saved files, and complaint investigation.\n\nNote: This response was generated directly by the LLM. Upload source materials for more accurate, document-grounded answers.`;
    citations = [
      {
        source: 'HelpHarbor LLM-only',
        section: 'No source materials',
        lines: 'n/a',
        text: 'Generated directly by the LLM without retrieved files.',
      },
    ];
  } else {
    content = `I reviewed the request: “${message}”. Here is a concise support answer for ${session.name}.\n\nNote: This response was generated directly by the LLM. Upload source materials for more accurate, document-grounded answers.`;
    citations = [
      {
        source: options.sourceDocumentNames?.[0] || 'HelpHarbor LLM-only',
        section: 'Support response',
        lines: 'n/a',
        text: 'Answer generated with the configured support model.',
      },
    ];
  }

  const assistantMessage = {
    id: responseId,
    role: 'assistant',
    content,
    citations,
    accuracy_score: 0.9,
    hallucination_score: 0.1,
    hallucination_details: [],
    structured_response: structuredResponse,
    response_type: responseType,
    created_at: new Date().toISOString(),
  };

  if (!messagesBySession[sessionId]) {
    messagesBySession[sessionId] = [];
  }

  messagesBySession[sessionId].push({
    id: `u-${messageSeed++}`,
    role: 'user',
    content: message,
    created_at: new Date().toISOString(),
  });
  messagesBySession[sessionId].push(assistantMessage);

  if (session.name === 'New Chat' && messagesBySession[sessionId].length >= 2) {
    const title = message.split(/\s+/).slice(0, 4).join(' ');
    session.name = title.length > 28 ? `${title.slice(0, 28)}…` : title;
  }

  sessions = sessions.map((item) => (item.id === session.id ? session : item));

  return clone(assistantMessage);
}

export async function fetchRootStatus() {
  await delay(100);
  return { app: 'HelpHarbor Customer Support RAG Workspace', status: 'healthy', model_provider: 'ollama' };
}

export async function fetchProviderSettings() {
  await delay(100);
  return { model_provider: 'ollama', available_providers: ['ollama', 'openai', 'anthropic', 'huggingface'] };
}

export async function updateProvider(modelProvider) {
  await delay(120);
  return { model_provider: modelProvider, available_providers: ['ollama', 'openai', 'anthropic', 'huggingface'] };
}
