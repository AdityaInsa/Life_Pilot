import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import StatCard from '../../components/common/StatCard/StatCard.jsx';
import StatusBadge from '../../components/common/StatusBadge/StatusBadge.jsx';
import BillCard from '../../components/bills/BillCard.jsx';
import RecordDetailModal from '../../components/common/RecordDetailModal/RecordDetailModal.jsx';
import { getInitialBills, getInitialSubscriptions } from '../../utils/sampleData.js';
import './Payments.css';

export default function Payments() {
  const navigate = useNavigate();

  const getTodayString = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [bills, setBills] = useState(() => {
    const saved = localStorage.getItem('lifeadmin_bills');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (error) {
        void error;
        return getInitialBills();
      }
    }
    return getInitialBills();
  });

  useEffect(() => {
    localStorage.setItem('lifeadmin_bills', JSON.stringify(bills));
  }, [bills]);

  const [subscriptions, setSubscriptions] = useState(() => {
    const savedData = localStorage.getItem('lifeadmin_subscriptions');
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (Array.isArray(parsed)) {
          return parsed.map((item, idx) => ({
            id: item?.id || Date.now() + idx,
            name: item?.name || item?.title || 'Untitled Subscription',
            plan: item?.plan || null,
            category: item?.category || 'Other',
            price: Number(item?.price) || Number(item?.amount) || 0,
            billingCycle: item?.billingCycle || 'Monthly',
            nextRenewal: item?.nextRenewal || item?.dueDate || item?.renewalDate || getTodayString(),
            cancellationDate: item?.cancellationDate || null,
            status: item?.status || 'Active',
            notes: item?.notes || '',
            attachment: item?.attachment || null
          }));
        }
      } catch (e) {
        void e;
      }
    }
    return getInitialSubscriptions();
  });

  useEffect(() => {
    localStorage.setItem('lifeadmin_subscriptions', JSON.stringify(subscriptions));
  }, [subscriptions]);

  const [showBillForm, setShowBillForm] = useState(false);
  const [billError, setBillError] = useState('');
  const [newBill, setNewBill] = useState({
    name: '',
    category: '',
    amount: '',
    dueDate: '',
    status: 'Pending',
    recurring: false,
    notes: ''
  });

  const [subSearchTerm, setSubSearchTerm] = useState('');
  const [subCategoryFilter, setSubCategoryFilter] = useState('All');
  const [subStatusFilter, setSubStatusFilter] = useState('All');
  const [showSubModal, setShowSubModal] = useState(false);
  const [editingSubId, setEditingSubId] = useState(null);
  const [subDeleteConfirmId, setSubDeleteConfirmId] = useState(null);
  const [subFormData, setSubFormData] = useState({
    name: '',
    category: 'Entertainment',
    price: '',
    billingCycle: 'Monthly',
    nextRenewal: '',
    status: 'Active',
    notes: ''
  });
  const [subFormErrors, setSubFormErrors] = useState({});

  const [detailModal, setDetailModal] = useState({
    isOpen: false,
    record: null,
    recordType: 'bill'
  });

  useEffect(() => {
    if (!showBillForm && !showSubModal && !subDeleteConfirmId) return;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowBillForm(false);
        setShowSubModal(false);
        setSubDeleteConfirmId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showBillForm, showSubModal, subDeleteConfirmId]);

  const formatCurrency = (amount) => {
    const num = Number(amount) || 0;
    return '₹' + Math.round(num).toLocaleString('en-IN');
  };

  const formatDisplayDate = (dateString) => {
    if (!dateString || typeof dateString !== 'string') return 'N/A';
    const parts = dateString.split('-');
    if (parts.length === 3) {
      const monthNames = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      const monthIndex = parseInt(parts[1], 10) - 1;
      return `${parseInt(parts[2], 10)} ${monthNames[monthIndex]} ${parts[0]}`;
    }
    return dateString;
  };

  const getDaysUntilRenewal = (dateString) => {
    if (!dateString) return null;
    const today = new Date(getTodayString());
    const renewal = new Date(dateString);
    if (isNaN(renewal.getTime())) return null;
    const diffTime = renewal - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const pendingBills = bills.filter((b) => b.status !== 'Paid');
  const pendingBillsTotal = pendingBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

  const activeSubscriptions = subscriptions.filter((s) => s.status === 'Active');
  const monthlySubscriptionTotal = activeSubscriptions.reduce((sum, s) => {
    const price = Number(s.price) || 0;
    return sum + (s.billingCycle === 'Monthly' ? price : price / 12);
  }, 0);

  const upcomingBillsIn7Days = bills.filter((b) => {
    if (b.status === 'Paid' || !b.dueDate) return false;
    const days = getDaysUntilRenewal(b.dueDate);
    return days !== null && days >= 0 && days <= 7;
  }).length;

  const upcomingSubsIn7Days = activeSubscriptions.filter((s) => {
    if (!s.nextRenewal) return false;
    const days = getDaysUntilRenewal(s.nextRenewal);
    return days !== null && days >= 0 && days <= 7;
  }).length;

  const totalUpcomingPayments7Days = upcomingBillsIn7Days + upcomingSubsIn7Days;

  const handleBillInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setNewBill((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleCreateBill = (e) => {
    e.preventDefault();

    if (!newBill.name.trim()) {
      setBillError('Bill name cannot be empty.');
      return;
    }

    if (!newBill.amount || Number(newBill.amount) <= 0) {
      setBillError('Amount must be greater than 0.');
      return;
    }

    if (!newBill.dueDate) {
      setBillError('Due date is required.');
      return;
    }

    const created = {
      id: Date.now(),
      name: newBill.name.trim(),
      category: newBill.category.trim() || 'General',
      amount: Number(newBill.amount),
      dueDate: newBill.dueDate,
      status: newBill.status || 'Pending',
      recurring: Boolean(newBill.recurring),
      notes: newBill.notes.trim()
    };

    setBills((prev) => [...prev, created]);
    setBillError('');
    setNewBill({
      name: '',
      category: '',
      amount: '',
      dueDate: '',
      status: 'Pending',
      recurring: false,
      notes: ''
    });
    setShowBillForm(false);
  };

  const handleOpenAddBill = () => {
    setBillError('');
    setNewBill({
      name: '',
      category: '',
      amount: '',
      dueDate: '',
      status: 'Pending',
      recurring: false,
      notes: ''
    });
    setShowBillForm(true);
  };

  const handleToggleBillStatus = (id) => {
    setBills((prev) =>
      prev.map((bill) =>
        bill.id === id
          ? { ...bill, status: bill.status === 'Paid' ? 'Pending' : 'Paid' }
          : bill
      )
    );
  };

  const handleDeleteBill = (id) => {
    setBills((prev) => prev.filter((b) => b.id !== id));
  };

  const handleOpenBillDetails = (bill) => {
    setDetailModal({
      isOpen: true,
      record: bill,
      recordType: 'bill'
    });
  };

  const handleOpenAddSub = () => {
    setEditingSubId(null);
    setSubFormData({
      name: '',
      category: 'Entertainment',
      price: '',
      billingCycle: 'Monthly',
      nextRenewal: '',
      status: 'Active',
      notes: ''
    });
    setSubFormErrors({});
    setShowSubModal(true);
  };

  const handleOpenEditSub = (sub) => {
    setEditingSubId(sub.id);
    setSubFormData({
      name: sub.name || '',
      category: sub.category || 'Other',
      price: sub.price || '',
      billingCycle: sub.billingCycle || 'Monthly',
      nextRenewal: sub.nextRenewal || '',
      status: sub.status || 'Active',
      notes: sub.notes || ''
    });
    setSubFormErrors({});
    setShowSubModal(true);
  };

  const handleToggleSubStatus = (id) => {
    setSubscriptions((prev) =>
      prev.map((sub) => {
        if (sub.id === id) {
          const nextStatus = sub.status === 'Active' ? 'Cancelled' : 'Active';
          return {
            ...sub,
            status: nextStatus,
            cancellationDate: nextStatus === 'Cancelled' ? getTodayString() : null
          };
        }
        return sub;
      })
    );
  };

  const handleConfirmDeleteSub = (id) => {
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
    setSubDeleteConfirmId(null);
  };

  const handleSubSubmit = (e) => {
    e.preventDefault();
    const errors = {};

    if (!subFormData.name.trim()) errors.name = 'Service name is required';
    if (!subFormData.price || Number(subFormData.price) <= 0) errors.price = 'Valid price required';
    if (!subFormData.nextRenewal) errors.nextRenewal = 'Renewal date is required';

    if (Object.keys(errors).length > 0) {
      setSubFormErrors(errors);
      return;
    }

    if (editingSubId) {
      setSubscriptions((prev) =>
        prev.map((s) =>
          s.id === editingSubId
            ? {
                ...s,
                ...subFormData,
                price: Number(subFormData.price)
              }
            : s
        )
      );
    } else {
      const created = {
        id: Date.now(),
        ...subFormData,
        price: Number(subFormData.price)
      };
      setSubscriptions((prev) => [created, ...prev]);
    }

    setShowSubModal(false);
  };

  const handleOpenSubDetails = (sub) => {
    setDetailModal({
      isOpen: true,
      record: sub,
      recordType: 'subscription'
    });
  };

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((sub) => {
      if (subSearchTerm.trim()) {
        const query = subSearchTerm.toLowerCase();
        const matchName = sub.name?.toLowerCase().includes(query);
        const matchCategory = sub.category?.toLowerCase().includes(query);
        const matchNotes = sub.notes?.toLowerCase().includes(query);
        if (!matchName && !matchCategory && !matchNotes) return false;
      }

      if (subCategoryFilter !== 'All' && sub.category !== subCategoryFilter) {
        return false;
      }

      if (subStatusFilter !== 'All' && sub.status !== subStatusFilter) {
        return false;
      }

      return true;
    });
  }, [subscriptions, subSearchTerm, subCategoryFilter, subStatusFilter]);

  const hasActiveSubFilters =
    subSearchTerm.trim() !== '' ||
    subCategoryFilter !== 'All' ||
    subStatusFilter !== 'All';

  const handleResetSubFilters = () => {
    setSubSearchTerm('');
    setSubCategoryFilter('All');
    setSubStatusFilter('All');
  };

  return (
    <div className="page-container payments-page">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">Payments</h1>
          <p className="page-subtitle">
            Manage your recurring utility bills, invoices, and digital subscriptions in one unified dashboard.
          </p>
        </div>
      </header>

      <section className="stats-row">
        <StatCard label="Monthly Subscriptions" number={formatCurrency(monthlySubscriptionTotal)} />
        <StatCard label="Pending Bills" number={`${pendingBills.length} (${formatCurrency(pendingBillsTotal)})`} />
        <StatCard label="Active Subscriptions" number={activeSubscriptions.length} />
        <StatCard label="Due in Next 7 Days" number={totalUpcomingPayments7Days} />
      </section>

      <section className="unified-module-section">
        <div className="unified-section-header">
          <div className="section-title-group">
            <h2 className="section-title">Upcoming & Recurring Bills</h2>
            <p className="section-subtitle">
              Electricity, water, broadband, rent, and one-off administrative invoices.
            </p>
          </div>

          <div className="section-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={handleOpenAddBill}
            >
              + Add Bill
            </button>
          </div>
        </div>

        {showBillForm && (
          <div
            className="modal-overlay"
            onClick={() => setShowBillForm(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bill-modal-title"
          >
            <div
              className="modal-card bill-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3 className="modal-title" id="bill-modal-title">
                  Add New Bill
                </h3>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setShowBillForm(false)}
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>

              <div className="modal-body">
                {billError && (
                  <div className="form-error-banner" role="alert">
                    ⚠️ {billError}
                  </div>
                )}

                <form onSubmit={handleCreateBill}>
                  <div className="payments-form-grid">
                    <div className="form-group">
                      <label htmlFor="bill-name">Bill Name *</label>
                      <input
                        id="bill-name"
                        type="text"
                        name="name"
                        value={newBill.name}
                        onChange={handleBillInputChange}
                        placeholder="e.g. Electricity Bill"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="bill-category">Category</label>
                      <input
                        id="bill-category"
                        type="text"
                        name="category"
                        value={newBill.category}
                        onChange={handleBillInputChange}
                        placeholder="e.g. Utilities, Rent, Internet"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="bill-amount">Amount (₹) *</label>
                      <input
                        id="bill-amount"
                        type="number"
                        name="amount"
                        value={newBill.amount}
                        onChange={handleBillInputChange}
                        placeholder="e.g. 2500"
                        min="1"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="bill-due-date">Due Date *</label>
                      <input
                        id="bill-due-date"
                        type="date"
                        name="dueDate"
                        value={newBill.dueDate}
                        onChange={handleBillInputChange}
                      />
                    </div>

                    <div className="form-group payments-field-full">
                      <label htmlFor="bill-notes">Notes</label>
                      <input
                        id="bill-notes"
                        type="text"
                        name="notes"
                        value={newBill.notes}
                        onChange={handleBillInputChange}
                        placeholder="Optional details or payment account reference"
                      />
                    </div>

                    <div className="form-group payments-field-full">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 500, userSelect: 'none' }}>
                        <input
                          type="checkbox"
                          name="recurring"
                          checked={newBill.recurring}
                          onChange={handleBillInputChange}
                        />
                        Recurring monthly bill
                      </label>
                    </div>
                  </div>

                  <div className="payments-form-actions">
                    <button
                      type="button"
                      onClick={() => setShowBillForm(false)}
                      className="btn-secondary"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary">
                      Save Bill
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {bills.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">💳</span>
            <h3 className="empty-docs-title">No bills found</h3>
            <p className="empty-docs-subtitle">Click "+ Add Bill" to record your first utility or housing payment.</p>
          </div>
        ) : (
          <div className="items-grid">
            {bills.map((bill) => (
              <BillCard
                key={bill.id}
                bill={bill}
                onToggleStatus={handleToggleBillStatus}
                onDelete={handleDeleteBill}
                onViewDetails={handleOpenBillDetails}
              />
            ))}
          </div>
        )}
      </section>

      <section className="unified-module-section">
        <div className="unified-section-header">
          <div className="section-title-group">
            <h2 className="section-title">Active Subscriptions</h2>
            <p className="section-subtitle">
              Cloud storage, OTT entertainment, gym, and professional SaaS memberships.
            </p>
          </div>

          <div className="section-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={handleOpenAddSub}
            >
              + Add Subscription
            </button>
          </div>
        </div>

        <div className="subs-filter-bar">
          <div className="search-group">
            <svg
              className="search-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="subs-search-input"
              placeholder="Search subscriptions by name, category, or plan..."
              value={subSearchTerm}
              onChange={(e) => setSubSearchTerm(e.target.value)}
            />
          </div>

          <div className="filters-row">
            <div className="filter-item">
              <label htmlFor="sub-filter-category">Category</label>
              <select
                id="sub-filter-category"
                value={subCategoryFilter}
                onChange={(e) => setSubCategoryFilter(e.target.value)}
              >
                <option value="All">All Categories</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Music">Music</option>
                <option value="Software">Software</option>
                <option value="Fitness">Fitness</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="filter-item">
              <label htmlFor="sub-filter-status">Status</label>
              <select
                id="sub-filter-status"
                value={subStatusFilter}
                onChange={(e) => setSubStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {hasActiveSubFilters && (
              <button
                type="button"
                className="btn-reset-filters"
                onClick={handleResetSubFilters}
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {filteredSubscriptions.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">🔁</span>
            <h3 className="empty-docs-title">No subscriptions found</h3>
            <p className="empty-docs-subtitle">Click "+ Add Subscription" to start tracking your recurring renewals.</p>
          </div>
        ) : (
          <div className="subs-table-card">
            <table className="subs-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Category</th>
                  <th>Price & Cycle</th>
                  <th>Monthly Eq.</th>
                  <th>Next Renewal</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubscriptions.map((sub) => {
                  const daysUntil = getDaysUntilRenewal(sub.nextRenewal);
                  const isRenewingSoon =
                    sub.status === 'Active' && daysUntil !== null && daysUntil >= 0 && daysUntil <= 7;
                  const monthlyEq =
                    sub.billingCycle === 'Monthly' ? sub.price : sub.price / 12;

                  return (
                    <tr key={sub.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {sub.name}
                        </div>
                        {sub.notes && (
                          <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                            {sub.notes}
                          </div>
                        )}
                      </td>

                      <td>
                        <span className="summary-chip" style={{ fontSize: '11px', padding: '2px 7px' }}>
                          {sub.category}
                        </span>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {formatCurrency(sub.price)}
                          <span style={{ fontSize: '11.5px', fontWeight: 'normal', color: 'var(--color-text-muted)' }}>
                            /{sub.billingCycle === 'Monthly' ? 'mo' : 'yr'}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span style={{ color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                          {formatCurrency(monthlyEq)}/mo
                        </span>
                      </td>

                      <td>
                        <div style={{ color: isRenewingSoon ? 'var(--color-warning)' : 'var(--color-text-primary)', fontWeight: isRenewingSoon ? 600 : 500 }}>
                          {formatDisplayDate(sub.nextRenewal)}
                        </div>
                        {isRenewingSoon && (
                          <span style={{ fontSize: '11px', color: 'var(--color-warning)', fontWeight: 600 }}>
                            (In {daysUntil} {daysUntil === 1 ? 'day' : 'days'})
                          </span>
                        )}
                      </td>

                      <td>
                        <StatusBadge status={sub.status} />
                      </td>

                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => handleOpenSubDetails(sub)}
                            className="btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '11px', color: '#1e3a8a', borderColor: '#bfdbfe' }}
                            title="View details"
                          >
                            🔍 Details
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleSubStatus(sub.id)}
                            className="btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '11px' }}
                          >
                            {sub.status === 'Active' ? 'Cancel' : 'Reactivate'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEditSub(sub)}
                            className="btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '11px' }}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => setSubDeleteConfirmId(sub.id)}
                            className="btn-danger"
                            style={{ padding: '4px 8px', fontSize: '11px' }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showSubModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowSubModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sub-modal-title"
        >
          <div
            className="modal-card sub-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title" id="sub-modal-title">
                {editingSubId ? 'Edit Subscription' : 'Add New Subscription'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowSubModal(false)}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <form onSubmit={handleSubSubmit}>
                <div className="payments-form-grid">
                  <div className="form-group payments-field-full">
                    <label htmlFor="sub-name">Service Name *</label>
                    <input
                      id="sub-name"
                      type="text"
                      value={subFormData.name}
                      onChange={(e) => setSubFormData({ ...subFormData, name: e.target.value })}
                      placeholder="e.g. Netflix, Spotify, GitHub"
                    />
                    {subFormErrors.name && (
                      <span className="field-error-text">{subFormErrors.name}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="sub-category">Category</label>
                    <select
                      id="sub-category"
                      value={subFormData.category}
                      onChange={(e) => setSubFormData({ ...subFormData, category: e.target.value })}
                    >
                      <option value="Entertainment">Entertainment</option>
                      <option value="Music">Music</option>
                      <option value="Software">Software</option>
                      <option value="Fitness">Fitness</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="sub-billing-cycle">Billing Cycle</label>
                    <select
                      id="sub-billing-cycle"
                      value={subFormData.billingCycle}
                      onChange={(e) => setSubFormData({ ...subFormData, billingCycle: e.target.value })}
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Yearly">Yearly</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="sub-price">Price (₹) *</label>
                    <input
                      id="sub-price"
                      type="number"
                      value={subFormData.price}
                      onChange={(e) => setSubFormData({ ...subFormData, price: e.target.value })}
                      placeholder="e.g. 499"
                      min="1"
                    />
                    {subFormErrors.price && (
                      <span className="field-error-text">{subFormErrors.price}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="sub-renewal-date">Next Renewal Date *</label>
                    <input
                      id="sub-renewal-date"
                      type="date"
                      value={subFormData.nextRenewal}
                      onChange={(e) => setSubFormData({ ...subFormData, nextRenewal: e.target.value })}
                    />
                    {subFormErrors.nextRenewal && (
                      <span className="field-error-text">{subFormErrors.nextRenewal}</span>
                    )}
                  </div>

                  <div className="form-group payments-field-full">
                    <label htmlFor="sub-notes">Notes</label>
                    <input
                      id="sub-notes"
                      type="text"
                      value={subFormData.notes}
                      onChange={(e) => setSubFormData({ ...subFormData, notes: e.target.value })}
                      placeholder="Optional details or plan info"
                    />
                  </div>
                </div>

                <div className="payments-form-actions">
                  <button
                    type="button"
                    onClick={() => setShowSubModal(false)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary">
                    {editingSubId ? 'Save Changes' : 'Create Subscription'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {subDeleteConfirmId && (
        <div className="modal-overlay" onClick={() => setSubDeleteConfirmId(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Confirm Deletion</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSubDeleteConfirmId(null)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body" style={{ padding: '20px' }}>
              <p style={{ margin: '0 0 16px 0', fontSize: '13.5px', color: 'var(--color-text-secondary)' }}>
                Are you sure you want to delete this subscription record? This action cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setSubDeleteConfirmId(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmDeleteSub(subDeleteConfirmId)}
                  className="btn-danger"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <RecordDetailModal
        isOpen={detailModal.isOpen}
        record={detailModal.record}
        recordType={detailModal.recordType}
        onClose={() => setDetailModal({ isOpen: false, record: null, recordType: 'bill' })}
        onNavigate={(page) => navigate('/' + page)}
      />
    </div>
  );
}
