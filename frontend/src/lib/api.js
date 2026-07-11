const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
const API_ROOT_URL = API_BASE_URL.replace(/\/api$/, '');

export async function fetchSessions() {
  const response = await fetch(`${API_BASE_URL}/sessions/`);
  if (!response.ok) {
    throw new Error('Failed to fetch sessions');
  }
  return response.json();
}

export async function fetchSession(sessionId) {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch session ${sessionId}`);
  }
  return response.json();
}

export async function createSession(name, sessionType = 'persistent') {
  const response = await fetch(`${API_BASE_URL}/sessions/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, session_type: sessionType }),
  });
  if (!response.ok) {
    throw new Error('Failed to create session');
  }
  return response.json();
}

export async function deleteSession(sessionId) {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error('Failed to delete session');
  }
  return response.json();
}

export async function sendMessage(sessionId, message, options = {}) {
  const response = await fetch(`${API_BASE_URL}/chat/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      session_id: sessionId,
      message,
      source_document_ids: options.sourceDocumentIds,
      source_document_names: options.sourceDocumentNames,
      structured_intent: options.structuredIntent,
      search_web: options.searchWeb,
    }),
  });
  if (!response.ok) {
    throw new Error('Failed to send message');
  }
  return response.json();
}

export async function fetchRAGResponse(sessionId, message, options = {}) {
  // Pass `source_document_ids` or vector store collection ids here to scope FAISS retrieval on the backend.
  return sendMessage(sessionId, message, options);
}

export async function uploadDocument(file, sessionType = 'temporary', sessionId = null) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('session_type', sessionType);
  if (sessionId) {
    formData.append('session_id', sessionId);
  }

  const response = await fetch(`${API_BASE_URL}/documents/`, {
    method: 'POST',
    body: formData,
  });
  
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to upload document');
  }
  
  return response.json();
}

export async function fetchDocuments(sessionId = null) {
  const url = new URL(`${API_BASE_URL}/documents/`);
  if (sessionId) {
    url.searchParams.set('session_id', sessionId);
  }

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error('Failed to fetch documents');
  }
  return response.json();
}

export async function fetchProviderSettings() {
  const response = await fetch(`${API_BASE_URL}/settings/provider`);
  if (!response.ok) {
    throw new Error('Failed to fetch provider settings');
  }
  return response.json();
}

export async function updateProvider(modelProvider) {
  const response = await fetch(`${API_BASE_URL}/settings/provider`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model_provider: modelProvider }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to update provider');
  }

  return response.json();
}

export async function fetchRootStatus() {
  const response = await fetch(`${API_ROOT_URL}/`);
  if (!response.ok) {
    throw new Error('Failed to fetch application status');
  }
  return response.json();
}

export async function fetchComplaints() {
  const response = await fetch(`${API_BASE_URL}/complaints/`);
  if (!response.ok) {
    throw new Error('Failed to fetch complaints');
  }
  return response.json();
}

export async function updateComplaintStatus(complaintId, status) {
  const response = await fetch(`${API_BASE_URL}/complaints/${complaintId}/status`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) {
    throw new Error('Failed to update complaint status');
  }
  return response.json();
}
