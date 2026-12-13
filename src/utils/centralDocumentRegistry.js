import {
  updateUserRecord,
  deleteUserRecord,
  prepareAttachmentForServer,
  removeStoredAttachment
} from '../services/api.js';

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

export function getAllCentralDocuments({
  documents = [],
  vehicles = [],
  warranties = [],
  subscriptions = [],
  appointments = [],
  bills = []
} = {}) {
  const storedDocs = Array.isArray(documents) ? documents : [];
  const storedVehicles = Array.isArray(vehicles) ? vehicles : [];
  const storedWarranties = Array.isArray(warranties) ? warranties : [];
  const storedSubscriptions = Array.isArray(subscriptions) ? subscriptions : [];
  const storedAppointments = Array.isArray(appointments) ? appointments : [];
  const storedBills = Array.isArray(bills) ? bills : [];

  const unifiedList = [];
  const processedAttachmentKeys = new Set();

  storedDocs.forEach((doc) => {
    if (!doc) return;

    const linkedRecords = [];

    storedVehicles.forEach((v) => {
      if (
        v.id === doc.vehicleId ||
        v.insuranceDocId === doc.id ||
        v.rcDocId === doc.id ||
        (doc.vehicleDetails && doc.vehicleDetails.toLowerCase().includes((v.name || '').toLowerCase()))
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

    storedWarranties.forEach((w) => {
      if (String(w.documentId) === String(doc.id)) {
        linkedRecords.push({
          module: 'Warranties',
          moduleIcon: '🛡️',
          recordId: w.id,
          name: w.productName,
          route: 'warranties'
        });
      }
    });

    storedAppointments.forEach((a) => {
      if (String(a.documentId) === String(doc.id) || String(a.id) === String(doc.linkedAppointmentId)) {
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

  storedAppointments.forEach((appt) => {
    if (appt && appt.attachment && appt.attachment.name) {
      const key = `file-${appt.attachment.name}-${appt.attachment.size}`;
      const alreadyIncluded = unifiedList.some(
        (d) => d.id === `doc-appt-${appt.id}` || d.name.includes(appt.attachment.name)
      );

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
          uploadDate: appt.attachment.uploadedAt
            ? appt.attachment.uploadedAt.split('T')[0]
            : appt.date || new Date().toISOString().split('T')[0],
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

  storedWarranties.forEach((war) => {
    if (war && war.attachment && war.attachment.name) {
      const key = `file-${war.attachment.name}-${war.attachment.size}`;
      const alreadyIncluded = unifiedList.some(
        (d) => d.id === `doc-war-${war.id}` || d.name.includes(war.attachment.name)
      );

      if (!alreadyIncluded && !processedAttachmentKeys.has(key)) {
        processedAttachmentKeys.add(key);

        unifiedList.push({
          id: `doc-war-${war.id}`,
          name: war.attachment.name || `${war.productName} Warranty Card`,
          category: 'Warranty',
          documentNumber: war.serialNumber || '',
          issueDate: war.purchaseDate || '',
          expiryDate: war.warrantyExpiry || '',
          uploadDate: war.attachment.uploadedAt
            ? war.attachment.uploadedAt.split('T')[0]
            : war.purchaseDate || new Date().toISOString().split('T')[0],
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

  storedSubscriptions.forEach((sub) => {
    if (sub && sub.attachment && sub.attachment.name) {
      const key = `file-${sub.attachment.name}-${sub.attachment.size}`;
      const alreadyIncluded = unifiedList.some(
        (d) => d.id === `doc-sub-${sub.id}` || d.name.includes(sub.attachment.name)
      );

      if (!alreadyIncluded && !processedAttachmentKeys.has(key)) {
        processedAttachmentKeys.add(key);

        unifiedList.push({
          id: `doc-sub-${sub.id}`,
          name: sub.attachment.name || `${sub.name} Invoice`,
          category: 'Subscription',
          documentNumber: '',
          issueDate: '',
          expiryDate: sub.cancellationDate || sub.nextRenewal || '',
          uploadDate: sub.attachment.uploadedAt
            ? sub.attachment.uploadedAt.split('T')[0]
            : sub.nextRenewal || new Date().toISOString().split('T')[0],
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

  storedBills.forEach((bill) => {
    if (bill && bill.attachment && bill.attachment.name) {
      const key = `file-${bill.attachment.name}-${bill.attachment.size}`;
      const alreadyIncluded = unifiedList.some(
        (d) => d.id === `doc-bill-${bill.id}` || d.name.includes(bill.attachment.name)
      );

      if (!alreadyIncluded && !processedAttachmentKeys.has(key)) {
        processedAttachmentKeys.add(key);

        unifiedList.push({
          id: `doc-bill-${bill.id}`,
          name: bill.attachment.name || `${bill.name} Bill`,
          category: 'Financial',
          documentNumber: '',
          issueDate: '',
          expiryDate: bill.dueDate || '',
          uploadDate: bill.attachment.uploadedAt
            ? bill.attachment.uploadedAt.split('T')[0]
            : bill.dueDate || new Date().toISOString().split('T')[0],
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

export function getAvailableLinkTargets({
  vehicles = [],
  warranties = [],
  subscriptions = [],
  appointments = [],
  bills = []
} = {}) {
  return {
    vehicles: vehicles.map((v) => ({ id: v.id, name: v.name, subtext: v.vehicleNumber || 'Vehicle' })),
    warranties: warranties.map((w) => ({
      id: w.id,
      name: w.productName,
      subtext: `Expires: ${w.warrantyExpiry || 'N/A'}`
    })),
    subscriptions: subscriptions.map((s) => ({
      id: s.id,
      name: s.name,
      subtext: `Renews: ${s.nextRenewal || 'N/A'}`
    })),
    appointments: appointments.map((a) => ({
      id: a.id,
      name: a.title,
      subtext: `Date: ${a.date || 'N/A'}`
    })),
    bills: bills.map((b) => ({ id: b.id, name: b.name, subtext: `Due: ${b.dueDate || 'N/A'}` }))
  };
}

export async function linkDocumentToRecord(
  docId,
  targetModule,
  targetRecordId,
  fileAttachmentObj = null,
  currentUserId,
  collections = {}
) {
  if (!docId || !targetModule || !targetRecordId || !currentUserId) return false;

  const moduleCollectionMap = {
    Vehicles: { collection: 'vehicles', list: collections.vehicles || [] },
    Warranties: { collection: 'warranties', list: collections.warranties || [] },
    Subscriptions: { collection: 'subscriptions', list: collections.subscriptions || [] },
    Appointments: { collection: 'appointments', list: collections.appointments || [] },
    Bills: { collection: 'bills', list: collections.bills || [] }
  };

  const targetMeta = moduleCollectionMap[targetModule];
  if (!targetMeta) return false;

  const targetRecord = targetMeta.list.find((r) => String(r.id) === String(targetRecordId));

  if (targetModule === 'Vehicles') {
    await updateUserRecord(
      'vehicles',
      targetRecordId,
      { insuranceDocId: docId },
      currentUserId,
      targetRecord
    );
    return true;
  }

  const preparedAttachment = fileAttachmentObj
    ? prepareAttachmentForServer(fileAttachmentObj, `link-${targetModule.toLowerCase()}-${targetRecordId}`)
    : targetRecord?.attachment || null;

  await updateUserRecord(
    targetMeta.collection,
    targetRecordId,
    {
      documentId: docId,
      attachment: preparedAttachment
    },
    currentUserId,
    targetRecord
  );

  return true;
}

export async function safeDeleteCentralDocument(
  docId,
  detachFromLinked = true,
  currentUserId,
  collections = {}
) {
  let removedLinksCount = 0;
  const affectedRecords = [];
  const updatedTasks = [];

  const storedDocs = collections.documents || [];
  const primaryDoc = storedDocs.find((d) => String(d.id) === String(docId));
  if (primaryDoc) {
    await deleteUserRecord('documents', primaryDoc.id, currentUserId, primaryDoc);
    if (primaryDoc.fileAttachment || primaryDoc.attachment) {
      removeStoredAttachment(primaryDoc.fileAttachment || primaryDoc.attachment);
    }
  }

  const appts = collections.appointments || [];
  const wars = collections.warranties || [];
  const subs = collections.subscriptions || [];
  const bills = collections.bills || [];
  const vehicles = collections.vehicles || [];
  const tasks = collections.tasks || [];

  if (String(docId).startsWith('doc-appt-')) {
    const apptId = String(docId).replace('doc-appt-', '');
    const appt = appts.find((a) => String(a.id) === String(apptId));
    if (appt) {
      await updateUserRecord(
        'appointments',
        appt.id,
        { attachment: null, documentId: null },
        currentUserId,
        appt
      );
      if (appt.attachment) removeStoredAttachment(appt.attachment);
      affectedRecords.push(`Appointment: "${appt.title}"`);
      removedLinksCount++;
    }
  } else if (String(docId).startsWith('doc-war-')) {
    const warId = String(docId).replace('doc-war-', '');
    const war = wars.find((w) => String(w.id) === String(warId));
    if (war) {
      await updateUserRecord(
        'warranties',
        war.id,
        { attachment: null, documentId: null },
        currentUserId,
        war
      );
      if (war.attachment) removeStoredAttachment(war.attachment);
      affectedRecords.push(`Warranty: "${war.productName}"`);
      removedLinksCount++;
    }
  } else if (String(docId).startsWith('doc-sub-')) {
    const subId = String(docId).replace('doc-sub-', '');
    const sub = subs.find((s) => String(s.id) === String(subId));
    if (sub) {
      await updateUserRecord(
        'subscriptions',
        sub.id,
        { attachment: null, documentId: null },
        currentUserId,
        sub
      );
      if (sub.attachment) removeStoredAttachment(sub.attachment);
      affectedRecords.push(`Subscription: "${sub.name}"`);
      removedLinksCount++;
    }
  } else if (String(docId).startsWith('doc-bill-')) {
    const billId = String(docId).replace('doc-bill-', '');
    const bill = bills.find((b) => String(b.id) === String(billId));
    if (bill) {
      await updateUserRecord(
        'bills',
        bill.id,
        { attachment: null, documentId: null },
        currentUserId,
        bill
      );
      if (bill.attachment) removeStoredAttachment(bill.attachment);
      affectedRecords.push(`Bill: "${bill.name}"`);
      removedLinksCount++;
    }
  }

  if (detachFromLinked) {
    for (const v of vehicles) {
      const updates = {};
      if (String(v.insuranceDocId) === String(docId)) updates.insuranceDocId = null;
      if (String(v.rcDocId) === String(docId)) updates.rcDocId = null;
      if (Object.keys(updates).length > 0) {
        await updateUserRecord('vehicles', v.id, updates, currentUserId, v);
        removedLinksCount++;
        affectedRecords.push(`Vehicle: "${v.name}"`);
      }
    }

    for (const w of wars) {
      if (String(w.documentId) === String(docId)) {
        await updateUserRecord('warranties', w.id, { documentId: null }, currentUserId, w);
        removedLinksCount++;
        affectedRecords.push(`Warranty: "${w.productName}"`);
      }
    }

    for (const a of appts) {
      if (String(a.documentId) === String(docId)) {
        await updateUserRecord('appointments', a.id, { documentId: null }, currentUserId, a);
        removedLinksCount++;
        affectedRecords.push(`Appointment: "${a.title}"`);
      }
    }

    for (const s of subs) {
      if (String(s.documentId) === String(docId)) {
        await updateUserRecord('subscriptions', s.id, { documentId: null }, currentUserId, s);
        removedLinksCount++;
        affectedRecords.push(`Subscription: "${s.name}"`);
      }
    }

    for (const b of bills) {
      if (String(b.documentId) === String(docId)) {
        await updateUserRecord('bills', b.id, { documentId: null }, currentUserId, b);
        removedLinksCount++;
        affectedRecords.push(`Bill: "${b.name}"`);
      }
    }

    for (const t of tasks) {
      if (String(t.documentId) === String(docId)) {
        const updatedTask = await updateUserRecord(
          'tasks',
          t.id,
          { documentId: null },
          currentUserId,
          t
        );
        updatedTasks.push(updatedTask);
        removedLinksCount++;
        affectedRecords.push(`Task: "${t.title}"`);
      }
    }
  }

  return {
    success: true,
    removedLinksCount,
    affectedRecords: [...new Set(affectedRecords)],
    updatedTasks
  };
}
