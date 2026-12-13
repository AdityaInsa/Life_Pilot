export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

let activeSessionId = 1;

export function getActiveSessionId() {
  return activeSessionId;
}

export function advanceSessionId() {
  activeSessionId += 1;
  return activeSessionId;
}

export function isSameActiveSession(expectedUserId, expectedSessionId) {
  if (!expectedUserId) return false;
  const activeUser = getCurrentUser();
  return Boolean(
    activeUser &&
      activeUser.id === expectedUserId &&
      activeSessionId === expectedSessionId
  );
}

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem('lifepilot_current_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === 'string' && parsed.id.trim() !== '') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiGet(endpoint) {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`);
    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): Unable to load data.`);
    }
    return await response.json();
  } catch (error) {
    throw new Error(error.message || 'Unable to connect to JSON Server.', { cause: error });
  }
}

export async function apiPost(endpoint, data) {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): Unable to save record.`);
    }
    return await response.json();
  } catch (error) {
    throw new Error(error.message || 'Unable to connect to JSON Server.', { cause: error });
  }
}

export async function apiPatch(endpoint, data) {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): Unable to update record.`);
    }
    return await response.json();
  } catch (error) {
    throw new Error(error.message || 'Unable to connect to JSON Server.', { cause: error });
  }
}

export async function apiPut(endpoint, data) {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): Unable to update record.`);
    }
    return await response.json();
  } catch (error) {
    throw new Error(error.message || 'Unable to connect to JSON Server.', { cause: error });
  }
}

export async function apiDelete(endpoint) {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'DELETE'
    });
    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): Unable to delete record.`);
    }
    return true;
  } catch (error) {
    throw new Error(error.message || 'Unable to connect to JSON Server.', { cause: error });
  }
}

export async function getUserRecords(collection, userId) {
  if (!userId) {
    return [];
  }
  const data = await apiGet(`/${collection}?userId=${encodeURIComponent(userId)}`);
  return Array.isArray(data) ? data : [];
}

function omitEmptyForeignKeys(record) {
  const clean = { ...record };
  Object.keys(clean).forEach((key) => {
    if (key.endsWith('Id') && (clean[key] === null || clean[key] === '')) {
      delete clean[key];
    }
  });
  return clean;
}

export async function createUserRecord(collection, record, userId) {
  if (!userId) {
    throw new Error('Authentication required. Please log in again.');
  }
  const payload = omitEmptyForeignKeys({
    ...record,
    userId
  });
  return await apiPost(`/${collection}`, payload);
}

async function verifyRecordOwnership(collection, id, userId, existingRecord) {
  if (!userId) {
    throw new Error('Authentication required. Please log in again.');
  }

  let target = existingRecord;
  if (!target || !target.userId) {
    target = await apiGet(`/${collection}/${encodeURIComponent(id)}`);
  }

  if (!target || target.userId !== userId) {
    throw new Error('Permission denied: record does not belong to the current user.');
  }

  return target;
}

export async function updateUserRecord(collection, id, updates, userId, existingRecord = null) {
  const target = await verifyRecordOwnership(collection, id, userId, existingRecord);
  const hasClearedForeignKey = Object.keys(updates || {}).some(
    (key) => key.endsWith('Id') && (updates[key] === null || updates[key] === '')
  );

  if (hasClearedForeignKey) {
    const merged = omitEmptyForeignKeys({
      ...target,
      ...updates,
      userId
    });
    return await apiPut(`/${collection}/${encodeURIComponent(id)}`, merged);
  }

  const safeUpdates = omitEmptyForeignKeys({
    ...updates,
    userId
  });
  return await apiPatch(`/${collection}/${encodeURIComponent(id)}`, safeUpdates);
}

export async function deleteUserRecord(collection, id, userId, existingRecord = null) {
  await verifyRecordOwnership(collection, id, userId, existingRecord);
  return await apiDelete(`/${collection}/${encodeURIComponent(id)}`);
}

export function prepareAttachmentForServer(attachment, keyPrefix = 'att') {
  if (!attachment || typeof attachment !== 'object') {
    return null;
  }

  const copy = { ...attachment };
  const dataUrl = copy.dataUrl;

  if (dataUrl && typeof window !== 'undefined' && window.localStorage) {
    const storageKey = copy.storageKey || `lifepilot_attachment_${keyPrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      window.localStorage.setItem(storageKey, dataUrl);
      delete copy.dataUrl;
      copy.storageKey = storageKey;
    } catch {
      // Keep metadata even if browser storage quota is exceeded
      delete copy.dataUrl;
    }
  }

  return copy;
}

export function resolveAttachmentDataUrl(attachment) {
  if (!attachment || typeof attachment !== 'object') {
    return '';
  }
  if (attachment.dataUrl) {
    return attachment.dataUrl;
  }
  if (attachment.storageKey && typeof window !== 'undefined' && window.localStorage) {
    try {
      return window.localStorage.getItem(attachment.storageKey) || '';
    } catch {
      return '';
    }
  }
  return '';
}

export function removeStoredAttachment(attachment) {
  if (!attachment || !attachment.storageKey) return;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(attachment.storageKey);
    } catch {
      void null;
    }
  }
}
