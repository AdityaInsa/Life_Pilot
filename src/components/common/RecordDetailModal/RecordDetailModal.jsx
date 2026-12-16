import { useState, useEffect } from 'react';
import { getExpiryStatus, getRemainingDaysText } from '../../../data/initialData.js';
import { getCurrentUser, getUserRecords, resolveAttachmentDataUrl } from '../../../services/api.js';
import StatusBadge from '../StatusBadge/StatusBadge.jsx';
import './RecordDetailModal.css';


export default function RecordDetailModal({
  isOpen,
  onClose,
  record,
  recordType,
  onNavigate,
  onOpenRelatedRecord
}) {
  const [allDocuments, setAllDocuments] = useState([]);
  const [allVehicles, setAllVehicles] = useState([]);
  const [allWarranties, setAllWarranties] = useState([]);
  const [allReminders, setAllReminders] = useState([]);
  const [allTasks, setAllTasks] = useState([]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const currentUser = getCurrentUser();
    if (!currentUser?.id) return;

    let ignore = false;
    Promise.all([
      getUserRecords('documents', currentUser.id),
      getUserRecords('vehicles', currentUser.id),
      getUserRecords('warranties', currentUser.id),
      getUserRecords('reminders', currentUser.id),
      getUserRecords('tasks', currentUser.id)
    ])
      .then(([docs, vehs, wars, rems, tsks]) => {
        if (ignore) return;
        setAllDocuments(docs);
        setAllVehicles(vehs);
        setAllWarranties(wars);
        setAllReminders(rems);
        setAllTasks(tsks);
      })
      .catch(() => {
        void null;
      });

    return () => {
      ignore = true;
    };
  }, [isOpen, record?.id]);

  if (!isOpen || !record) return null;

  const renderVehicleDetails = () => {
    const insuranceStatus = getExpiryStatus(record.insuranceExpiry, 'Valid');
    const pucStatus = getExpiryStatus(record.pucExpiry, 'Valid');
    const serviceStatus = getExpiryStatus(record.serviceDate, 'Valid');

    const linkedDocs = allDocuments.filter(d =>
      d.vehicleId === record.id ||
      (d.vehicleDetails && d.vehicleDetails.toLowerCase().includes(record.name.toLowerCase())) ||
      (d.name && d.name.toLowerCase().includes(record.name.toLowerCase()))
    );

    const linkedWarranties = allWarranties.filter(w =>
      w.vehicleId === record.id ||
      (w.productName && w.productName.toLowerCase().includes(record.name.toLowerCase()))
    );

    const linkedReminders = allReminders.filter(r =>
      (r.linkedModule === 'Vehicles' && r.linkedId === record.id) ||
      (r.title && r.title.toLowerCase().includes(record.name.toLowerCase()))
    );

    return (
      <div className="record-detail-body">
        
        <div className="record-summary-banner">
          <div className="record-banner-item">
            <span className="banner-label">Registration</span>
            <span className="banner-value highlight-mono">{record.vehicleNumber || '—'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Type</span>
            <span className="banner-value">{record.type || 'Car'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Purchased</span>
            <span className="banner-value">{record.purchaseDate || '—'}</span>
          </div>
        </div>

        
        <div className="detail-section">
          <h4 className="detail-section-title">Compliance & Service Status</h4>
          <div className="detail-metrics-grid">
            <div className="detail-metric-card">
              <span className="metric-header-title">🛡️ Insurance Policy</span>
              <span className="metric-date-val">{record.insuranceExpiry || 'Not recorded'}</span>
              <StatusBadge status={insuranceStatus} />
            </div>

            <div className="detail-metric-card">
              <span className="metric-header-title">💨 Emission (PUC)</span>
              <span className="metric-date-val">{record.pucExpiry || 'Not recorded'}</span>
              <StatusBadge status={pucStatus} />
            </div>

            <div className="detail-metric-card">
              <span className="metric-header-title">🔧 Periodic Service</span>
              <span className="metric-date-val">{record.serviceDate || 'Not recorded'}</span>
              <StatusBadge status={serviceStatus} />
            </div>
          </div>
        </div>

        
        <div className="detail-section">
          <div className="detail-section-header">
            <h4 className="detail-section-title">Attached Vehicle Documents ({linkedDocs.length})</h4>
            {onNavigate && (
              <button
                type="button"
                className="btn-link-sm"
                onClick={() => {
                  onClose();
                  onNavigate('documents');
                }}
              >
                Go to Documents →
              </button>
            )}
          </div>

          {linkedDocs.length > 0 ? (
            <div className="linked-records-list">
              {linkedDocs.map(doc => (
                <div key={doc.id} className="linked-record-item">
                  <div className="linked-record-info">
                    <span className="linked-icon">📄</span>
                    <div>
                      <h5 className="linked-title">{doc.name}</h5>
                      <span className="linked-sub">
                        {doc.type} • {doc.documentNumber ? `No: ${doc.documentNumber} • ` : ''}Expires: {doc.expiryDate}
                      </span>
                    </div>
                  </div>
                  {onOpenRelatedRecord && (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => onOpenRelatedRecord(doc, 'document')}
                    >
                      View Doc
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="linked-empty-note">
              No registration or insurance documents linked to this vehicle yet.
            </div>
          )}
        </div>

        
        <div className="detail-section">
          <h4 className="detail-section-title">Associated Warranty Coverage ({linkedWarranties.length})</h4>
          {linkedWarranties.length > 0 ? (
            <div className="linked-records-list">
              {linkedWarranties.map(w => (
                <div key={w.id} className="linked-record-item">
                  <div className="linked-record-info">
                    <span className="linked-icon">🛡️</span>
                    <div>
                      <h5 className="linked-title">{w.productName}</h5>
                      <span className="linked-sub">
                        Valid until: {w.warrantyExpiry} • Provider: {w.seller || 'Dealer'}
                      </span>
                    </div>
                  </div>
                  {w.notes && <span className="linked-tag">{w.notes}</span>}
                </div>
              ))}
            </div>
          ) : (
            <div className="linked-empty-note">
              No extended warranty records attached to this vehicle.
            </div>
          )}
        </div>

        
        {linkedReminders.length > 0 && (
          <div className="detail-section">
            <h4 className="detail-section-title">Active Reminders ({linkedReminders.length})</h4>
            <div className="linked-records-list">
              {linkedReminders.map(rem => (
                <div key={rem.id} className="linked-record-item">
                  <div className="linked-record-info">
                    <span className="linked-icon">🔔</span>
                    <div>
                      <h5 className="linked-title">{rem.title}</h5>
                      <span className="linked-sub">Scheduled for: {rem.date}</span>
                    </div>
                  </div>
                  <span className={`task-badge priority-${(rem.priority || 'medium').toLowerCase()}`}>
                    {rem.priority}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderDocumentDetails = () => {
    const status = getExpiryStatus(record.expiryDate, 'Valid');
    const remainingDays = getRemainingDaysText(record.expiryDate);

    const linkedVehicle = record.vehicleId
      ? allVehicles.find(v => v.id === record.vehicleId)
      : null;

    const linkedTasks = allTasks.filter(t => t.documentId === record.id);

    return (
      <div className="record-detail-body">
        <div className="record-summary-banner">
          <div className="record-banner-item">
            <span className="banner-label">Category</span>
            <span className="banner-value">{record.type || 'Identity'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Validity Status</span>
            <StatusBadge status={status} />
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Remaining</span>
            <span className="banner-value">{remainingDays || '—'}</span>
          </div>
        </div>

        
        <div className="detail-section">
          <h4 className="detail-section-title">Document Metadata</h4>
          <div className="metadata-rows">
            <div className="metadata-row">
              <span className="meta-label">Document / Policy Number:</span>
              <span className="meta-value highlight-mono">{record.documentNumber || 'Not recorded'}</span>
            </div>
            {record.holderName && (
              <div className="metadata-row">
                <span className="meta-label">Document Holder:</span>
                <span className="meta-value">{record.holderName}</span>
              </div>
            )}
            <div className="metadata-row">
              <span className="meta-label">Issue Date:</span>
              <span className="meta-value">{record.issueDate || 'Not specified'}</span>
            </div>
            <div className="metadata-row">
              <span className="meta-label">Expiry Date:</span>
              <span className="meta-value font-bold">{record.expiryDate || '—'}</span>
            </div>
            {record.notes && (
              <div className="metadata-row">
                <span className="meta-label">Administrative Notes:</span>
                <span className="meta-value notes-text">{record.notes}</span>
              </div>
            )}
          </div>
        </div>

        
        {linkedVehicle && (
          <div className="detail-section">
            <h4 className="detail-section-title">Associated Asset / Vehicle</h4>
            <div className="linked-record-item">
              <div className="linked-record-info">
                <span className="linked-icon">🚗</span>
                <div>
                  <h5 className="linked-title">{linkedVehicle.name}</h5>
                  <span className="linked-sub">Registration: {linkedVehicle.vehicleNumber} ({linkedVehicle.type})</span>
                </div>
              </div>
              {onOpenRelatedRecord && (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => onOpenRelatedRecord(linkedVehicle, 'vehicle')}
                >
                  View Vehicle
                </button>
              )}
            </div>
          </div>
        )}

        
        {linkedTasks.length > 0 && (
          <div className="detail-section">
            <h4 className="detail-section-title">Associated Tasks ({linkedTasks.length})</h4>
            <div className="linked-records-list">
              {linkedTasks.map(task => (
                <div key={task.id} className="linked-record-item">
                  <div className="linked-record-info">
                    <span className="linked-icon">☑️</span>
                    <div>
                      <h5 className="linked-title">{task.title}</h5>
                      <span className="linked-sub">Due: {task.dueDate || 'No deadline'}</span>
                    </div>
                  </div>
                  <span className={`task-badge ${task.completed ? 'status-completed' : 'status-pending'}`}>
                    {task.completed ? 'Completed' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        
        <div className="detail-section">
          <h4 className="detail-section-title">Stored Digital Record</h4>
          <div className="simulated-doc-preview">
            <span className="preview-icon">📜</span>
            <div className="preview-text-block">
              <span className="preview-filename">{record.name}.pdf</span>
              <span className="preview-status-text">Verified official digital copy stored in LifePilot Vault</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSubscriptionDetails = () => {
    const monthlyPrice = Number(record.price) || 0;
    const annualSpend = record.billingCycle === 'Annual' ? monthlyPrice : monthlyPrice * 12;

    const linkedReminders = allReminders.filter(r =>
      (r.linkedModule === 'Subscriptions' && r.linkedId === record.id) ||
      (r.title && r.title.toLowerCase().includes(record.name.toLowerCase()))
    );

    return (
      <div className="record-detail-body">
        <div className="record-summary-banner">
          <div className="record-banner-item">
            <span className="banner-label">Cycle Cost</span>
            <span className="banner-value highlight-price">₹{monthlyPrice} / {record.billingCycle || 'month'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Annual Projection</span>
            <span className="banner-value">₹{annualSpend.toLocaleString('en-IN')}/yr</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Status</span>
            <span className={`task-badge ${record.status === 'Active' ? 'status-completed' : 'status-pending'}`}>
              {record.status || 'Active'}
            </span>
          </div>
        </div>

        <div className="detail-section">
          <h4 className="detail-section-title">Subscription Renewal Schedule</h4>
          <div className="metadata-rows">
            {record.plan && (
              <div className="metadata-row">
                <span className="meta-label">Plan / Tier:</span>
                <span className="meta-value font-semibold">{record.plan}</span>
              </div>
            )}
            <div className="metadata-row">
              <span className="meta-label">Category:</span>
              <span className="meta-value">{record.category || 'Software / Media'}</span>
            </div>
            <div className="metadata-row">
              <span className="meta-label">Billing Cycle:</span>
              <span className="meta-value">{record.billingCycle || 'Monthly'}</span>
            </div>
            <div className="metadata-row">
              <span className="meta-label">Next Renewal Date:</span>
              <span className="meta-value font-bold">📅 {record.nextRenewal || '—'}</span>
            </div>
            {record.cancellationDate && (
              <div className="metadata-row">
                <span className="meta-label">Cancellation / End Date:</span>
                <span className="meta-value" style={{ color: '#dc2626', fontWeight: 600 }}>
                  🛑 {record.cancellationDate}
                </span>
              </div>
            )}
            {record.notes && (
              <div className="metadata-row">
                <span className="meta-label">Plan Details:</span>
                <span className="meta-value notes-text">{record.notes}</span>
              </div>
            )}
          </div>
        </div>

        {record.attachment && (
          <div className="detail-section">
            <h4 className="detail-section-title">Attached Subscription Document</h4>
            <div className="linked-record-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="linked-record-info">
                <span className="linked-icon">📄</span>
                <div>
                  <h5 className="linked-title">{record.attachment.name || 'Subscription Document'}</h5>
                  <span className="linked-sub">
                    {record.attachment.size ? `${(record.attachment.size / 1024).toFixed(1)} KB` : 'Verified Document'}
                  </span>
                </div>
              </div>
              {resolveAttachmentDataUrl(record.attachment) && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '11px', padding: '4px 10px' }}
                  onClick={() => {
                    const url = resolveAttachmentDataUrl(record.attachment);
                    const win = window.open();
                    if (win && url) {
                      if (record.attachment.type?.startsWith('image/')) {
                        win.document.write(`<img src="${url}" style="max-width:100%; height:auto; display:block; margin:20px auto; border-radius:8px;" />`);
                      } else {
                        win.location.href = url;
                      }
                    }
                  }}
                >
                  ↗ Open
                </button>
              )}
            </div>
          </div>
        )}

        {linkedReminders.length > 0 && (
          <div className="detail-section">
            <h4 className="detail-section-title">Linked Renewal Reminders</h4>
            <div className="linked-records-list">
              {linkedReminders.map(rem => (
                <div key={rem.id} className="linked-record-item">
                  <div className="linked-record-info">
                    <span className="linked-icon">🔔</span>
                    <div>
                      <h5 className="linked-title">{rem.title}</h5>
                      <span className="linked-sub">Date: {rem.date}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderBillDetails = () => {
    const amount = Number(record.amount) || 0;
    const linkedReminders = allReminders.filter(r =>
      (r.linkedModule === 'Bills' && r.linkedId === record.id) ||
      (r.title && r.title.toLowerCase().includes((record.name || '').toLowerCase()))
    );

    return (
      <div className="record-detail-body">
        <div className="record-summary-banner">
          <div className="record-banner-item">
            <span className="banner-label">Due Amount</span>
            <span className="banner-value highlight-price">₹{amount.toLocaleString('en-IN')}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Due Date</span>
            <span className="banner-value font-bold">📅 {record.dueDate || '—'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Status</span>
            <span className={`task-badge ${record.isPaid ? 'status-completed' : 'status-pending'}`}>
              {record.isPaid ? 'Paid' : 'Unpaid'}
            </span>
          </div>
        </div>

        <div className="detail-section">
          <h4 className="detail-section-title">Bill Overview</h4>
          <div className="metadata-rows">
            <div className="metadata-row">
              <span className="meta-label">Category:</span>
              <span className="meta-value">{record.category || 'Utilities'}</span>
            </div>
            {record.notes && (
              <div className="metadata-row">
                <span className="meta-label">Payment Notes:</span>
                <span className="meta-value notes-text">{record.notes}</span>
              </div>
            )}
          </div>
        </div>

        {linkedReminders.length > 0 && (
          <div className="detail-section">
            <h4 className="detail-section-title">Linked Payment Reminders</h4>
            <div className="linked-records-list">
              {linkedReminders.map(rem => (
                <div key={rem.id} className="linked-record-item">
                  <div className="linked-record-info">
                    <span className="linked-icon">🔔</span>
                    <div>
                      <h5 className="linked-title">{rem.title}</h5>
                      <span className="linked-sub">Due: {rem.date}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderAppointmentDetails = () => {
    return (
      <div className="record-detail-body">
        <div className="record-summary-banner">
          <div className="record-banner-item">
            <span className="banner-label">Date</span>
            <span className="banner-value font-bold">📅 {record.date || '—'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Time</span>
            <span className="banner-value">⏰ {record.time || 'Scheduled'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Type</span>
            <span className="banner-value">{record.type || 'General'}</span>
          </div>
        </div>

        <div className="detail-section">
          <h4 className="detail-section-title">Appointment Information</h4>
          <div className="metadata-rows">
            <div className="metadata-row">
              <span className="meta-label">Specialist / Provider:</span>
              <span className="meta-value">{record.provider || 'Not specified'}</span>
            </div>
            <div className="metadata-row">
              <span className="meta-label">Location / Clinic:</span>
              <span className="meta-value">{record.location || 'Local facility'}</span>
            </div>
            {record.notes && (
              <div className="metadata-row">
                <span className="meta-label">Preparation / Notes:</span>
                <span className="meta-value notes-text">{record.notes}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderWarrantyDetails = () => {
    const linkedVehicle = record.vehicleId ? allVehicles.find(v => v.id === record.vehicleId) : null;

    return (
      <div className="record-detail-body">
        <div className="record-summary-banner">
          <div className="record-banner-item">
            <span className="banner-label">Expires</span>
            <span className="banner-value font-bold">🛡️ {record.warrantyExpiry || '—'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Category</span>
            <span className="banner-value">{record.category || 'Product'}</span>
          </div>
          <div className="record-banner-item">
            <span className="banner-label">Provider</span>
            <span className="banner-value">{record.seller || 'Official'}</span>
          </div>
        </div>

        <div className="detail-section">
          <h4 className="detail-section-title">Warranty Coverage</h4>
          <div className="metadata-rows">
            {record.brand && (
              <div className="metadata-row">
                <span className="meta-label">Brand / Make:</span>
                <span className="meta-value font-semibold">{record.brand}</span>
              </div>
            )}
            <div className="metadata-row">
              <span className="meta-label">Purchase Date:</span>
              <span className="meta-value">{record.purchaseDate || '—'}</span>
            </div>
            {record.warrantyStartDate && (
              <div className="metadata-row">
                <span className="meta-label">Coverage Start Date:</span>
                <span className="meta-value">{record.warrantyStartDate}</span>
              </div>
            )}
            {record.warrantyDuration && (
              <div className="metadata-row">
                <span className="meta-label">Warranty Duration:</span>
                <span className="meta-value">{record.warrantyDuration}</span>
              </div>
            )}
            {record.serialNumber && (
              <div className="metadata-row">
                <span className="meta-label">Serial Number / Asset Tag:</span>
                <span className="meta-value highlight-mono">{record.serialNumber}</span>
              </div>
            )}
            {record.seller && (
              <div className="metadata-row">
                <span className="meta-label">Store / Seller:</span>
                <span className="meta-value">{record.seller}</span>
              </div>
            )}
            {record.notes && (
              <div className="metadata-row">
                <span className="meta-label">Coverage Terms:</span>
                <span className="meta-value notes-text">{record.notes}</span>
              </div>
            )}
          </div>
        </div>

        {record.attachment && (
          <div className="detail-section">
            <h4 className="detail-section-title">Attached Warranty Document</h4>
            <div className="linked-record-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="linked-record-info">
                <span className="linked-icon">📄</span>
                <div>
                  <h5 className="linked-title">{record.attachment.name || 'Warranty Document'}</h5>
                  <span className="linked-sub">
                    {record.attachment.size ? `${(record.attachment.size / 1024).toFixed(1)} KB` : 'Verified Document'}
                  </span>
                </div>
              </div>
              {resolveAttachmentDataUrl(record.attachment) && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '11px', padding: '4px 10px' }}
                  onClick={() => {
                    const url = resolveAttachmentDataUrl(record.attachment);
                    const win = window.open();
                    if (win && url) {
                      if (record.attachment.type?.startsWith('image/')) {
                        win.document.write(`<img src="${url}" style="max-width:100%; height:auto; display:block; margin:20px auto; border-radius:8px;" />`);
                      } else {
                        win.location.href = url;
                      }
                    }
                  }}
                >
                  ↗ Open
                </button>
              )}
            </div>
          </div>
        )}

        {linkedVehicle && (
          <div className="detail-section">
            <h4 className="detail-section-title">Attached Vehicle</h4>
            <div className="linked-record-item">
              <div className="linked-record-info">
                <span className="linked-icon">🚗</span>
                <div>
                  <h5 className="linked-title">{linkedVehicle.name}</h5>
                  <span className="linked-sub">{linkedVehicle.vehicleNumber}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const getModalTitle = () => {
    switch (recordType) {
      case 'vehicle':
        return `🚗 ${record.name || 'Vehicle Details'}`;
      case 'document':
        return `📄 ${record.name || 'Document Record'}`;
      case 'subscription':
        return `🔁 ${record.name || 'Subscription Record'}`;
      case 'bill':
        return `💳 ${record.name || 'Bill Payment Record'}`;
      case 'appointment':
        return `🩺 ${record.title || 'Appointment Details'}`;
      case 'warranty':
        return `🛡️ ${record.productName || 'Warranty Details'}`;
      default:
        return record.name || record.title || 'Record Details';
    }
  };

  return (
    <div className="record-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="record-modal-container" onClick={e => e.stopPropagation()}>
        <div className="record-modal-header">
          <div>
            <span className="record-modal-kicker">Personal Life Administration System</span>
            <h3 className="record-modal-title">{getModalTitle()}</h3>
          </div>
          <button
            type="button"
            className="record-modal-close-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {recordType === 'vehicle' && renderVehicleDetails()}
        {recordType === 'document' && renderDocumentDetails()}
        {recordType === 'subscription' && renderSubscriptionDetails()}
        {recordType === 'bill' && renderBillDetails()}
        {recordType === 'appointment' && renderAppointmentDetails()}
        {recordType === 'warranty' && renderWarrantyDetails()}

        <div className="record-modal-footer">
          {onNavigate && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                onClose();
                onNavigate(recordType === 'vehicle' ? 'vehicles' : recordType === 'document' ? 'documents' : 'subscriptions');
              }}
            >
              Open Complete Module →
            </button>
          )}
          <button
            type="button"
            className="btn-primary"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
