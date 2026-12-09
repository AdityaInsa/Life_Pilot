import {
  getInitialDocuments,
  getInitialVehicles,
  getInitialWarranties
} from '../utils/sampleData.js';

export const INITIAL_DOCUMENTS = getInitialDocuments();
export const INITIAL_VEHICLES = getInitialVehicles();
export const INITIAL_WARRANTIES = getInitialWarranties();

export const parseDateString = (dateStr) => {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
};

export const getRemainingDaysText = (expiryDateStr) => {
  if (!expiryDateStr) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expDate = parseDateString(expiryDateStr);
  if (!expDate) return '';
  expDate.setHours(0, 0, 0, 0);

  const diffTime = expDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return 'Expired';
  } else if (diffDays === 0) {
    return '0 days left';
  } else {
    return `${diffDays} days left`;
  }
};

export const getExpiryStatus = (expiryDateStr, defaultValid = 'Valid') => {
  if (!expiryDateStr) return defaultValid;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expDate = parseDateString(expiryDateStr);
  if (!expDate) return defaultValid;
  expDate.setHours(0, 0, 0, 0);

  if (expDate < today) {
    return 'Expired';
  }

  const diffTime = expDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 30) {
    return 'Expiring Soon';
  }

  return defaultValid;
};
