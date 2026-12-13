

function safeGetList(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn(`Could not read localStorage key "${key}":`, err);
    return [];
  }
}


function safeSetList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch (err) {
    console.error(`Could not save to localStorage key "${key}":`, err);
    return false;
  }
}


export const DOCUMENT_CATEGORIES = [
  'Identity',
  'Vehicle',
  'Medical',
  'Warranty',
  'Financial',
  'Subscription',
  'Education',
  'Travel',
  'Other'
];

export const CATEGORY_ICONS = {
  'Identity': '🪪',
  'Vehicle': '🚗',
  'Medical': '🩺',
  'Warranty': '🛡️',
  'Financial': '💳',
  'Subscription': '🔁',
  'Education': '🎓',
  'Travel': '✈️',
  'Other': '📄'
};


export function getAllCentralDocuments() {
  const storedDocs = safeGetList('lifeadmin_documents');
  const storedVehicles = safeGetList('lifeadmin_vehicles');
  const storedWarranties = safeGetList('lifeadmin_warranties');
  const storedSubscriptions = safeGetList('lifeadmin_subscriptions');
  const storedAppointments = safeGetList('lifeadmin_appointments');
  const storedBills = safeGetList('lifeadmin_bills');

  const unifiedList = [];
  const processedAttachmentKeys = new Set();

  storedDocs.forEach(doc => {
    if (!doc) return;

    const linkedRecords = [];

    storedVehicles.forEach(v => {
      if (
        v.id === doc.vehicleId ||
        v.insuranceDocId === doc.id ||
        v.rcDocId === doc.id ||
        (doc.vehicleDetails && doc.vehicleDetails.toLowerCase().includes(v.name.toLowerCase()))
      ) {
        linkedRecords.push({
          module: 'Vehicles',
          moduleIcon: '🚗',
          recordId: v.id,
          name: v.name,
          route: 'vehicles'
        });
      }
    });

    storedWarranties.forEach(w => {
      if (w.documentId === doc.id) {
        linkedRecords.push({
          module: 'Warranties',
          moduleIcon: '🛡️',
          recordId: w.id,
          name: w.productName,
          route: 'warranties'
        });
      }
    });

    storedAppointments.forEach(a => {
      if (a.documentId === doc.id || a.id === doc.linkedAppointmentId) {
        linkedRecords.push({
          module: 'Appointments',
          moduleIcon: '🩺',
          recordId: a.id,
          name: a.title,
          route: 'appointments'
        });
      }
    });

    const attachment = doc.fileAttachment || (doc.attachment ? doc.attachment : null);
    if (attachment && attachment.name) {
      processedAttachmentKeys.add(`file-${attachment.name}-${attachment.size}`);
    }

    unifiedList.push({
      id: doc.id,
      name: doc.name || 'Untitled Document',
      category: doc.type || 'Other',
      documentNumber: doc.documentNumber || '',
      issueDate: doc.issueDate || '',
      expiryDate: doc.expiryDate || '',
      uploadDate: doc.uploadDate || doc.issueDate || new Date().toISOString().split('T')[0],
      sourceModule: doc.sourceModule || (linkedRecords.length > 0 ? linkedRecords[0].module : 'Documents'),
      linkedRecords,
      fileAttachment: attachment,
      notes: doc.notes || '',
      isPrimaryDoc: true,
      rawDoc: doc
    });
  });

  storedAppointments.forEach(appt => {
    if (appt && appt.attachment && appt.attachment.name) {
      const key = `file-${appt.attachment.name}-${appt.attachment.size}`;
      const alreadyIncluded = unifiedList.some(d => d.id === `doc-appt-${appt.id}` || d.name.includes(appt.attachment.name));

      if (!alreadyIncluded && !processedAttachmentKeys.has(key)) {
        processedAttachmentKeys.add(key);

        let cat = 'Medical';
        if (appt.category === 'Vehicle Service') cat = 'Vehicle';
        else if (appt.category === 'Education / College') cat = 'Education';
        else if (appt.category === 'Work / Interview') cat = 'Other';

        unifiedList.push({
          id: `doc-appt-${appt.id}`,
          name: appt.attachment.name || `${appt.title} Document`,
          category: cat,
          documentNumber: appt.referenceNumber || '',
          issueDate: appt.date || '',
          expiryDate: appt.date || '',
          uploadDate: appt.attachment.uploadedAt ? appt.attachment.uploadedAt.split('T')[0] : (appt.date || new Date().toISOString().split('T')[0]),
          sourceModule: 'Appointments',
          linkedRecords: [
            {
              module: 'Appointments',
              moduleIcon: '🩺',
              recordId: appt.id,
              name: appt.title,
              route: 'appointments'
            }
          ],
          fileAttachment: appt.attachment,
          notes: appt.notes || `Attached to appointment with ${appt.provider || 'provider'}.`,
          isPrimaryDoc: false,
          originSource: { module: 'Appointments', id: appt.id }
        });
      }
    }
  });

  storedWarranties.forEach(war => {
    if (war && war.attachment && war.attachment.name) {
      const key = `file-${war.attachment.name}-${war.attachment.size}`;
      const alreadyIncluded = unifiedList.some(d => d.id === `doc-war-${war.id}` || d.name.includes(war.attachment.name));

      if (!alreadyIncluded && !processedAttachmentKeys.has(key)) {
        processedAttachmentKeys.add(key);

        unifiedList.push({
          id: `doc-war-${war.id}`,
          name: war.attachment.name || `${war.productName} Warranty Card`,
          category: 'Warranty',
          documentNumber: war.serialNumber || '',
          issueDate: war.purchaseDate || '',
          expiryDate: war.warrantyExpiry || '',
          uploadDate: war.attachment.uploadedAt ? war.attachment.uploadedAt.split('T')[0] : (war.purchaseDate || new Date().toISOString().split('T')[0]),
          sourceModule: 'Warranties',
          linkedRecords: [
            {
              module: 'Warranties',
              moduleIcon: '🛡️',
              recordId: war.id,
              name: war.productName,
              route: 'warranties'
            }
          ],
          fileAttachment: war.attachment,
          notes: war.notes || `Warranty coverage: ${war.warrantyDuration || 'Product warranty'}`,
          isPrimaryDoc: false,
          originSource: { module: 'Warranties', id: war.id }
        });
      }
    }
  });

  storedSubscriptions.forEach(sub => {
    if (sub && sub.attachment && sub.attachment.name) {
      const key = `file-${sub.attachment.name}-${sub.attachment.size}`;
      const alreadyIncluded = unifiedList.some(d => d.id === `doc-sub-${sub.id}` || d.name.includes(sub.attachment.name));

      if (!alreadyIncluded && !processedAttachmentKeys.has(key)) {
        processedAttachmentKeys.add(key);

        unifiedList.push({
          id: `doc-sub-${sub.id}`,
          name: sub.attachment.name || `${sub.name} Invoice`,
          category: 'Subscription',
          documentNumber: '',
          issueDate: '',
          expiryDate: sub.cancellationDate || sub.nextRenewal || '',
          uploadDate: sub.attachment.uploadedAt ? sub.attachment.uploadedAt.split('T')[0] : (sub.nextRenewal || new Date().toISOString().split('T')[0]),
          sourceModule: 'Subscriptions',
          linkedRecords: [
            {
              module: 'Subscriptions',
              moduleIcon: '🔁',
              recordId: sub.id,
              name: sub.name,
              route: 'subscriptions'
            }
          ],
          fileAttachment: sub.attachment,
          notes: sub.notes || `Subscription plan: ${sub.plan || sub.billingCycle || 'Active'}`,
          isPrimaryDoc: false,
          originSource: { module: 'Subscriptions', id: sub.id }
        });
      }
    }
  });

  storedBills.forEach(bill => {
    if (bill && bill.attachment && bill.attachment.name) {
      const key = `file-${bill.attachment.name}-${bill.attachment.size}`;
      const alreadyIncluded = unifiedList.some(d => d.id === `doc-bill-${bill.id}` || d.name.includes(bill.attachment.name));

      if (!alreadyIncluded && !processedAttachmentKeys.has(key)) {
        processedAttachmentKeys.add(key);

        unifiedList.push({
          id: `doc-bill-${bill.id}`,
          name: bill.attachment.name || `${bill.name} Bill`,
          category: 'Financial',
          documentNumber: '',
          issueDate: '',
          expiryDate: bill.dueDate || '',
          uploadDate: bill.attachment.uploadedAt ? bill.attachment.uploadedAt.split('T')[0] : (bill.dueDate || new Date().toISOString().split('T')[0]),
          sourceModule: 'Bills',
          linkedRecords: [
            {
              module: 'Bills',
              moduleIcon: '💳',
              recordId: bill.id,
              name: bill.name,
              route: 'bills'
            }
          ],
          fileAttachment: bill.attachment,
          notes: bill.notes || `Due date: ${bill.dueDate}`,
          isPrimaryDoc: false,
          originSource: { module: 'Bills', id: bill.id }
        });
      }
    }
  });

  return unifiedList;
}


export function getAvailableLinkTargets() {
  const vehicles = safeGetList('lifeadmin_vehicles');
  const warranties = safeGetList('lifeadmin_warranties');
  const subscriptions = safeGetList('lifeadmin_subscriptions');
  const appointments = safeGetList('lifeadmin_appointments');
  const bills = safeGetList('lifeadmin_bills');

  return {
    vehicles: vehicles.map(v => ({ id: v.id, name: v.name, subtext: v.vehicleNumber || 'Vehicle' })),
    warranties: warranties.map(w => ({ id: w.id, name: w.productName, subtext: `Expires: ${w.warrantyExpiry || 'N/A'}` })),
    subscriptions: subscriptions.map(s => ({ id: s.id, name: s.name, subtext: `Renews: ${s.nextRenewal || 'N/A'}` })),
    appointments: appointments.map(a => ({ id: a.id, name: a.title, subtext: `Date: ${a.date || 'N/A'}` })),
    bills: bills.map(b => ({ id: b.id, name: b.name, subtext: `Due: ${b.dueDate || 'N/A'}` }))
  };
}


export function linkDocumentToRecord(docId, targetModule, targetRecordId, fileAttachmentObj = null) {
  if (!docId || !targetModule || !targetRecordId) return false;

  if (targetModule === 'Vehicles') {
    const vehicles = safeGetList('lifeadmin_vehicles');
    const updated = vehicles.map(v => {
      if (String(v.id) === String(targetRecordId)) {
        return { ...v, insuranceDocId: docId };
      }
      return v;
    });
    safeSetList('lifeadmin_vehicles', updated);
  } else if (targetModule === 'Warranties') {
    const warranties = safeGetList('lifeadmin_warranties');
    const updated = warranties.map(w => {
      if (String(w.id) === String(targetRecordId)) {
        return {
          ...w,
          documentId: docId,
          attachment: fileAttachmentObj || w.attachment
        };
      }
      return w;
    });
    safeSetList('lifeadmin_warranties', updated);
  } else if (targetModule === 'Subscriptions') {
    const subs = safeGetList('lifeadmin_subscriptions');
    const updated = subs.map(s => {
      if (String(s.id) === String(targetRecordId)) {
        return {
          ...s,
          documentId: docId,
          attachment: fileAttachmentObj || s.attachment
        };
      }
      return s;
    });
    safeSetList('lifeadmin_subscriptions', updated);
  } else if (targetModule === 'Appointments') {
    const appts = safeGetList('lifeadmin_appointments');
    const updated = appts.map(a => {
      if (String(a.id) === String(targetRecordId)) {
        return {
          ...a,
          documentId: docId,
          attachment: fileAttachmentObj || a.attachment
        };
      }
      return a;
    });
    safeSetList('lifeadmin_appointments', updated);
  } else if (targetModule === 'Bills') {
    const bills = safeGetList('lifeadmin_bills');
    const updated = bills.map(b => {
      if (String(b.id) === String(targetRecordId)) {
        return {
          ...b,
          documentId: docId,
          attachment: fileAttachmentObj || b.attachment
        };
      }
      return b;
    });
    safeSetList('lifeadmin_bills', updated);
  }

  return true;
}


export function safeDeleteCentralDocument(docId, detachFromLinked = true) {
  let removedLinksCount = 0;
  const affectedRecords = [];

  const storedDocs = safeGetList('lifeadmin_documents');
  const filteredDocs = storedDocs.filter(d => String(d.id) !== String(docId));
  const wasInPrimaryDocs = filteredDocs.length !== storedDocs.length;
  if (wasInPrimaryDocs) {
    safeSetList('lifeadmin_documents', filteredDocs);
  }

  if (String(docId).startsWith('doc-appt-')) {
    const apptId = String(docId).replace('doc-appt-', '');
    const appts = safeGetList('lifeadmin_appointments');
    const updatedAppts = appts.map(a => {
      if (String(a.id) === String(apptId)) {
        affectedRecords.push(`Appointment: "${a.title}"`);
        removedLinksCount++;
        return { ...a, attachment: null, documentId: null };
      }
      return a;
    });
    safeSetList('lifeadmin_appointments', updatedAppts);
  } else if (String(docId).startsWith('doc-war-')) {
    const warId = String(docId).replace('doc-war-', '');
    const wars = safeGetList('lifeadmin_warranties');
    const updatedWars = wars.map(w => {
      if (String(w.id) === String(warId)) {
        affectedRecords.push(`Warranty: "${w.productName}"`);
        removedLinksCount++;
        return { ...w, attachment: null, documentId: null };
      }
      return w;
    });
    safeSetList('lifeadmin_warranties', updatedWars);
  } else if (String(docId).startsWith('doc-sub-')) {
    const subId = String(docId).replace('doc-sub-', '');
    const subs = safeGetList('lifeadmin_subscriptions');
    const updatedSubs = subs.map(s => {
      if (String(s.id) === String(subId)) {
        affectedRecords.push(`Subscription: "${s.name}"`);
        removedLinksCount++;
        return { ...s, attachment: null, documentId: null };
      }
      return s;
    });
    safeSetList('lifeadmin_subscriptions', updatedSubs);
  } else if (String(docId).startsWith('doc-bill-')) {
    const billId = String(docId).replace('doc-bill-', '');
    const bills = safeGetList('lifeadmin_bills');
    const updatedBills = bills.map(b => {
      if (String(b.id) === String(billId)) {
        affectedRecords.push(`Bill: "${b.name}"`);
        removedLinksCount++;
        return { ...b, attachment: null, documentId: null };
      }
      return b;
    });
    safeSetList('lifeadmin_bills', updatedBills);
  }

  if (detachFromLinked) {
    const vehicles = safeGetList('lifeadmin_vehicles');
    let vehiclesChanged = false;
    const updatedVehicles = vehicles.map(v => {
      let changed = false;
      const vCopy = { ...v };
      if (String(v.insuranceDocId) === String(docId)) {
        vCopy.insuranceDocId = null;
        changed = true;
      }
      if (String(v.rcDocId) === String(docId)) {
        vCopy.rcDocId = null;
        changed = true;
      }
      if (String(v.id) === String(docId)) {
        changed = true;
      }
      if (changed) {
        vehiclesChanged = true;
        removedLinksCount++;
        affectedRecords.push(`Vehicle: "${v.name}"`);
      }
      return vCopy;
    });
    if (vehiclesChanged) safeSetList('lifeadmin_vehicles', updatedVehicles);

    const warranties = safeGetList('lifeadmin_warranties');
    let warrantiesChanged = false;
    const updatedWarranties = warranties.map(w => {
      if (String(w.documentId) === String(docId)) {
        warrantiesChanged = true;
        removedLinksCount++;
        affectedRecords.push(`Warranty: "${w.productName}"`);
        return { ...w, documentId: null };
      }
      return w;
    });
    if (warrantiesChanged) safeSetList('lifeadmin_warranties', updatedWarranties);

    const appts = safeGetList('lifeadmin_appointments');
    let apptsChanged = false;
    const updatedAppts = appts.map(a => {
      if (String(a.documentId) === String(docId)) {
        apptsChanged = true;
        removedLinksCount++;
        affectedRecords.push(`Appointment: "${a.title}"`);
        return { ...a, documentId: null };
      }
      return a;
    });
    if (apptsChanged) safeSetList('lifeadmin_appointments', updatedAppts);

    const subs = safeGetList('lifeadmin_subscriptions');
    let subsChanged = false;
    const updatedSubs = subs.map(s => {
      if (String(s.documentId) === String(docId)) {
        subsChanged = true;
        removedLinksCount++;
        affectedRecords.push(`Subscription: "${s.name}"`);
        return { ...s, documentId: null };
      }
      return s;
    });
    if (subsChanged) safeSetList('lifeadmin_subscriptions', updatedSubs);

    const bills = safeGetList('lifeadmin_bills');
    let billsChanged = false;
    const updatedBills = bills.map(b => {
      if (String(b.documentId) === String(docId)) {
        billsChanged = true;
        removedLinksCount++;
        affectedRecords.push(`Bill: "${b.name}"`);
        return { ...b, documentId: null };
      }
      return b;
    });
    if (billsChanged) safeSetList('lifeadmin_bills', updatedBills);

    const tasks = safeGetList('tasks');
    let tasksChanged = false;
    const updatedTasks = tasks.map(t => {
      if (String(t.documentId) === String(docId)) {
        tasksChanged = true;
        removedLinksCount++;
        affectedRecords.push(`Task: "${t.title}"`);
        return { ...t, documentId: null };
      }
      return t;
    });
    if (tasksChanged) safeSetList('tasks', updatedTasks);
  }

  return {
    success: true,
    removedLinksCount,
    affectedRecords: [...new Set(affectedRecords)]
  };
}
