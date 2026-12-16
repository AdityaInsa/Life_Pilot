import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import StatCard from '../../components/common/StatCard/StatCard.jsx';
import StatusBadge from '../../components/common/StatusBadge/StatusBadge.jsx';
import BillCard from '../../components/bills/BillCard.jsx';
import RecordDetailModal from '../../components/common/RecordDetailModal/RecordDetailModal.jsx';
import {
  getCurrentUser,
  getUserRecords,
  createUserRecord,
  updateUserRecord,
  deleteUserRecord,
  getActiveSessionId,
  isSameActiveSession
} from '../../services/api.js';
import './Payments.css';

const SUBS_PER_PAGE = 6;

export default function Payments() {
  const { subscriptionId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  const getTodayString = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [bills, setBills] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(currentUserId));
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isSavingBill, setIsSavingBill] = useState(false);
  const [isSavingSub, setIsSavingSub] = useState(false);
  const [pendingBillIds, setPendingBillIds] = useState([]);
  const [pendingSubIds, setPendingSubIds] = useState([]);

  const loadPaymentsData = useCallback(async (userId) => {
    const [billsData, subsData] = await Promise.all([
      getUserRecords('bills', userId),
      getUserRecords('subscriptions', userId)
    ]);
    return {
      billsData,
      subsData: subsData.map((item, idx) => ({
        ...item,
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
      }))
    };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    let ignore = false;
    const sessionId = getActiveSessionId();
    loadPaymentsData(currentUserId)
      .then(({ billsData, subsData }) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setBills(billsData);
        setSubscriptions(subsData);
        setLoadedUserId(currentUserId);
        setLoadError('');
      })
      .catch((err) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setLoadError(err.message || 'Unable to load payments data from JSON Server.');
      })
      .finally(() => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [currentUserId, loadPaymentsData]);

  const handleRetryPayments = async () => {
    if (!currentUserId || isLoading) return;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsLoading(true);
    setLoadError('');

    try {
      const { billsData, subsData } = await loadPaymentsData(sessionUserId);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setBills(billsData);
      setSubscriptions(subsData);
      setLoadedUserId(sessionUserId);
      setLoadError('');
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setLoadError(err.message || 'Unable to load payments data from JSON Server.');
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsLoading(false);
      }
    }
  };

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
  const [subCurrentPage, setSubCurrentPage] = useState(1);
  const [isAddSubModalOpen, setIsAddSubModalOpen] = useState(false);
  const [subEditOverrides, setSubEditOverrides] = useState({});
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

  const isWaitingForPayments =
    Boolean(currentUserId) &&
    (isLoading || (loadedUserId !== currentUserId && !loadError));

  const routeEditingSub = subscriptionId
    ? subscriptions.find(
        (s) =>
          String(s.id) === String(subscriptionId) &&
          Boolean(currentUserId) &&
          s.userId === currentUserId
      ) || null
    : null;

  const showSubModal = isAddSubModalOpen || Boolean(routeEditingSub);
  const routeSubError = location.state?.routeSubError || '';

  const activeSubFormData = routeEditingSub
    ? {
        name: routeEditingSub.name || '',
        category: routeEditingSub.category || 'Other',
        price: routeEditingSub.price || '',
        billingCycle: routeEditingSub.billingCycle || 'Monthly',
        nextRenewal: routeEditingSub.nextRenewal || '',
        status: routeEditingSub.status || 'Active',
        notes: routeEditingSub.notes || '',
        ...subEditOverrides
      }
    : subFormData;

  useEffect(() => {
    if (!subscriptionId || isWaitingForPayments || routeEditingSub) {
      return;
    }

    navigate('/payments', {
      replace: true,
      state: loadError
        ? undefined
        : {
            routeSubError: 'The requested subscription could not be found or is inaccessible.'
          }
    });
  }, [subscriptionId, isWaitingForPayments, routeEditingSub, loadError, navigate]);

  const handleCloseSubModal = useCallback(() => {
    setIsAddSubModalOpen(false);
    setSubEditOverrides({});
    setSubFormErrors({});
    if (subscriptionId) {
      navigate('/payments');
    }
  }, [subscriptionId, navigate]);

  useEffect(() => {
    if (!showBillForm && !showSubModal && !subDeleteConfirmId) return;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowBillForm(false);
        handleCloseSubModal();
        setSubDeleteConfirmId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showBillForm, showSubModal, subDeleteConfirmId, handleCloseSubModal]);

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

  const handleCreateBill = async (e) => {
    e.preventDefault();
    if (isSavingBill) return;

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

    if (!currentUserId) {
      setBillError('Authentication required. Please log in again.');
      return;
    }

    const createdPayload = {
      id: Date.now(),
      name: newBill.name.trim(),
      category: newBill.category.trim() || 'General',
      amount: Number(newBill.amount),
      dueDate: newBill.dueDate,
      status: newBill.status || 'Pending',
      recurring: Boolean(newBill.recurring),
      notes: newBill.notes.trim()
    };

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsSavingBill(true);
    setBillError('');
    try {
      const savedBill = await createUserRecord('bills', createdPayload, sessionUserId);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setBills((prev) => [...prev, savedBill]);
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
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setBillError(err.message || 'Unable to save bill to JSON Server.');
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsSavingBill(false);
      }
    }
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

  const handleToggleBillStatus = async (id) => {
    if (!currentUserId || pendingBillIds.includes(id)) return;
    const target = bills.find((b) => String(b.id) === String(id));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const nextStatus = target.status === 'Paid' ? 'Pending' : 'Paid';
    setPendingBillIds((prev) => [...prev, id]);
    setActionError('');

    try {
      const updatedBill = await updateUserRecord(
        'bills',
        id,
        { status: nextStatus },
        sessionUserId,
        target
      );
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setBills((prev) =>
        prev.map((bill) => (String(bill.id) === String(id) ? updatedBill : bill))
      );
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to update bill status.');
    } finally {
      setPendingBillIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const handleDeleteBill = async (id) => {
    if (!currentUserId || pendingBillIds.includes(id)) return;
    const target = bills.find((b) => String(b.id) === String(id));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setPendingBillIds((prev) => [...prev, id]);
    setActionError('');

    try {
      await deleteUserRecord('bills', id, sessionUserId, target);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setBills((prev) => prev.filter((b) => String(b.id) !== String(id)));
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to delete bill.');
    } finally {
      setPendingBillIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const handleOpenBillDetails = (bill) => {
    setDetailModal({
      isOpen: true,
      record: bill,
      recordType: 'bill'
    });
  };

  const handleOpenAddSub = () => {
    setSubEditOverrides({});
    if (subscriptionId) {
      navigate('/payments');
    }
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
    setIsAddSubModalOpen(true);
  };

  const handleOpenEditSub = (sub) => {
    if (!sub || !sub.id) return;
    setIsAddSubModalOpen(false);
    setSubEditOverrides({});
    setSubFormErrors({});
    navigate(`/payments/subscriptions/${sub.id}/edit`);
  };

  const handleToggleSubStatus = async (id) => {
    if (!currentUserId || pendingSubIds.includes(id)) return;
    const target = subscriptions.find((s) => String(s.id) === String(id));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const nextStatus = target.status === 'Active' ? 'Cancelled' : 'Active';
    const cancellationDate = nextStatus === 'Cancelled' ? getTodayString() : null;
    setPendingSubIds((prev) => [...prev, id]);
    setActionError('');

    try {
      const updatedSub = await updateUserRecord(
        'subscriptions',
        id,
        { status: nextStatus, cancellationDate },
        sessionUserId,
        target
      );
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setSubscriptions((prev) =>
        prev.map((sub) => (String(sub.id) === String(id) ? updatedSub : sub))
      );
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to update subscription status.');
    } finally {
      setPendingSubIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const handleConfirmDeleteSub = async (id) => {
    if (!currentUserId || pendingSubIds.includes(id)) return;
    const target = subscriptions.find((s) => String(s.id) === String(id));
    if (!target) {
      setSubDeleteConfirmId(null);
      return;
    }

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setPendingSubIds((prev) => [...prev, id]);
    setActionError('');

    try {
      await deleteUserRecord('subscriptions', id, sessionUserId, target);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      if (String(routeEditingSub?.id) === String(id)) {
        handleCloseSubModal();
      }
      setSubscriptions((prev) => prev.filter((s) => String(s.id) !== String(id)));
      setSubDeleteConfirmId(null);
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setSubDeleteConfirmId(null);
      setActionError(err.message || 'Unable to delete subscription.');
    } finally {
      setPendingSubIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const handleSubInputChange = (field, value) => {
    if (routeEditingSub) {
      setSubEditOverrides((prev) => ({ ...prev, [field]: value }));
    } else {
      setSubFormData((prev) => ({ ...prev, [field]: value }));
    }
  };

  const handleSubSubmit = async (e) => {
    e.preventDefault();
    if (isSavingSub) return;
    const errors = {};

    if (!activeSubFormData.name.trim()) errors.name = 'Service name is required';
    if (!activeSubFormData.price || Number(activeSubFormData.price) <= 0) errors.price = 'Valid price required';
    if (!activeSubFormData.nextRenewal) errors.nextRenewal = 'Renewal date is required';

    if (Object.keys(errors).length > 0) {
      setSubFormErrors(errors);
      return;
    }

    if (!currentUserId) {
      setSubFormErrors({ submit: 'Authentication required. Please log in again.' });
      return;
    }

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsSavingSub(true);
    setSubFormErrors({});

    try {
      if (routeEditingSub) {
        const { id: targetSubId, ...subUpdates } = {
          id: routeEditingSub.id,
          ...activeSubFormData,
          price: Number(activeSubFormData.price)
        };
        const updatedSub = await updateUserRecord(
          'subscriptions',
          targetSubId,
          subUpdates,
          sessionUserId,
          routeEditingSub
        );
        if (!isSameActiveSession(sessionUserId, sessionId)) return;
        setSubscriptions((prev) =>
          prev.map((s) => (String(s.id) === String(targetSubId) ? updatedSub : s))
        );
      } else {
        const createdSub = await createUserRecord(
          'subscriptions',
          {
            id: Date.now(),
            ...activeSubFormData,
            price: Number(activeSubFormData.price)
          },
          sessionUserId
        );
        if (!isSameActiveSession(sessionUserId, sessionId)) return;
        setSubscriptions((prev) => [createdSub, ...prev]);
      }

      handleCloseSubModal();
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setSubFormErrors({ submit: err.message || 'Unable to save subscription to JSON Server.' });
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsSavingSub(false);
      }
    }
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

  const totalSubPages = Math.ceil(filteredSubscriptions.length / SUBS_PER_PAGE);
  const safeSubPage = totalSubPages > 0 ? Math.min(subCurrentPage, totalSubPages) : 1;
  const subStartIndex = (safeSubPage - 1) * SUBS_PER_PAGE;
  const paginatedSubscriptions = filteredSubscriptions.slice(
    subStartIndex,
    subStartIndex + SUBS_PER_PAGE
  );

  const hasActiveSubFilters =
    subSearchTerm.trim() !== '' ||
    subCategoryFilter !== 'All' ||
    subStatusFilter !== 'All';

  const handleResetSubFilters = () => {
    setSubSearchTerm('');
    setSubCategoryFilter('All');
    setSubStatusFilter('All');
    setSubCurrentPage(1);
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

      {(loadError || actionError || routeSubError) && (
        <div
          className="form-error-banner"
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>⚠️ {routeSubError || loadError || actionError}</span>
          {loadError && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRetryPayments}
              disabled={isLoading}
              style={{ flexShrink: 0, padding: '6px 12px', fontSize: '12px' }}
            >
              {isLoading ? 'Retrying...' : 'Retry'}
            </button>
          )}
        </div>
      )}

      <section className="stats-row">
        <StatCard label="Monthly Subscriptions" number={formatCurrency(monthlySubscriptionTotal)} />
        <StatCard label="Pending Bills" number={`${pendingBills.length} (${formatCurrency(pendingBillsTotal)})`} />
        <StatCard label="Active Subscriptions" number={activeSubscriptions.length} />
        <StatCard label="Due in Next 7 Days" number={totalUpcomingPayments7Days} />
      </section>

      {(() => {
        const todayStr = getTodayString();
        const paidBills = bills.filter((b) => b.status === 'Paid');
        const overdueBills = bills.filter(
          (b) => b.status !== 'Paid' && Boolean(b.dueDate) && b.dueDate < todayStr
        );
        const upcomingPendingBills = bills.filter(
          (b) => b.status !== 'Paid' && (!b.dueDate || b.dueDate >= todayStr)
        );

        const paidBillsTotal = paidBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
        const overdueBillsTotal = overdueBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
        const upcomingPendingTotal = upcomingPendingBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
        const annualSubscriptionTotal = monthlySubscriptionTotal * 12;

        const now = new Date();
        const monthBuckets = [];
        for (let offset = -5; offset <= 0; offset += 1) {
          const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
          const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
          monthBuckets.push({ monthKey, label, total: 0 });
        }

        paidBills.forEach((b) => {
          const dateVal = b.paidDate || b.dueDate;
          if (!dateVal || typeof dateVal !== 'string' || dateVal.length < 7) return;
          const key = dateVal.slice(0, 7);
          const bucket = monthBuckets.find((m) => m.monthKey === key);
          if (bucket) {
            bucket.total += Number(b.amount) || 0;
          }
        });

        const maxMonthTotal = Math.max(...monthBuckets.map((m) => m.total), 0);
        const hasAnyMonthlyPaid = monthBuckets.some((m) => m.total > 0);

        const categoryMap = {};
        let totalBillSpending = 0;
        bills.forEach((b) => {
          const amt = Number(b.amount) || 0;
          const cat = b.category || 'General';
          categoryMap[cat] = (categoryMap[cat] || 0) + amt;
          totalBillSpending += amt;
        });

        const categoryBreakdown = Object.entries(categoryMap)
          .map(([category, total]) => ({
            category,
            total,
            percent: totalBillSpending > 0 ? Math.round((total / totalBillSpending) * 100) : 0
          }))
          .sort((a, b) => b.total - a.total);

        return (
          <section className="unified-module-section payment-analytics-section">
            <div className="unified-section-header">
              <div className="section-title-group">
                <h2 className="section-title">Payment Analytics</h2>
                <p className="section-subtitle">
                  Financial breakdown across paid, upcoming, overdue bills, and subscription commitments.
                </p>
              </div>
            </div>

            <div className="payment-analytics-summary">
              <div className="payment-summary-card">
                <span className="payment-summary-label">Paid Bills</span>
                <strong className="payment-summary-value">{formatCurrency(paidBillsTotal)}</strong>
              </div>
              <div className="payment-summary-card">
                <span className="payment-summary-label">Pending (Upcoming)</span>
                <strong className="payment-summary-value">{formatCurrency(upcomingPendingTotal)}</strong>
              </div>
              <div className="payment-summary-card payment-summary-overdue">
                <span className="payment-summary-label">Overdue Bills</span>
                <strong className="payment-summary-value">{formatCurrency(overdueBillsTotal)}</strong>
              </div>
              <div className="payment-summary-card">
                <span className="payment-summary-label">Monthly Subscriptions</span>
                <strong className="payment-summary-value">{formatCurrency(monthlySubscriptionTotal)}</strong>
              </div>
              <div className="payment-summary-card">
                <span className="payment-summary-label">Annual Subscriptions</span>
                <strong className="payment-summary-value">{formatCurrency(annualSubscriptionTotal)}</strong>
              </div>
            </div>

            <div className="payment-analytics-grid">
              <div className="payment-analytics-panel">
                <h3 className="payment-panel-title">6-Month Paid Bills (by Payment / Due Date)</h3>
                {!hasAnyMonthlyPaid ? (
                  <p className="payment-panel-empty">
                    No paid bill records found in the last 6 months.
                  </p>
                ) : (
                  <div className="payment-bar-chart">
                    {monthBuckets.map((m) => {
                      const heightPct = maxMonthTotal > 0 ? Math.round((m.total / maxMonthTotal) * 100) : 0;
                      return (
                        <div key={m.monthKey} className="payment-bar-col">
                          <span className="payment-bar-amount">{formatCurrency(m.total)}</span>
                          <div className="payment-bar-track">
                            <div
                              className="payment-bar-fill"
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="payment-bar-label">{m.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="payment-analytics-panel">
                <h3 className="payment-panel-title">Bill Amount Distribution</h3>
                <p className="payment-panel-empty">
                  Recorded bill amounts by category, including both paid and unpaid bills.
                </p>
                {categoryBreakdown.length === 0 ? (
                  <p className="payment-panel-empty">
                    Add bills to see bill amount distribution.
                  </p>
                ) : (
                  <div className="payment-category-list">
                    {categoryBreakdown.map((item) => (
                      <div key={item.category} className="payment-category-item">
                        <div className="payment-category-row">
                          <span className="payment-category-name">{item.category}</span>
                          <span className="payment-category-meta">
                            {formatCurrency(item.total)} ({item.percent}%)
                          </span>
                        </div>
                        <div className="payment-progress-track">
                          <div
                            className="payment-progress-fill"
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}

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
                      disabled={isSavingBill}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary" disabled={isSavingBill}>
                      {isSavingBill ? 'Saving...' : 'Save Bill'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {isLoading && bills.length === 0 ? (
          <div className="empty-docs-card">
            <h3 className="empty-docs-title">Loading bills...</h3>
            <p className="empty-docs-subtitle">Fetching your bills from JSON Server.</p>
          </div>
        ) : loadError && bills.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">⚠️</span>
            <h3 className="empty-docs-title">Unable to load bills</h3>
            <p className="empty-docs-subtitle">
              JSON Server could not be reached. Please start the server and click Retry.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={handleRetryPayments}
              disabled={isLoading}
            >
              {isLoading ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        ) : bills.length === 0 ? (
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
              onChange={(e) => {
                setSubSearchTerm(e.target.value);
                setSubCurrentPage(1);
              }}
            />
          </div>

          <div className="filters-row">
            <div className="filter-item">
              <label htmlFor="sub-filter-category">Category</label>
              <select
                id="sub-filter-category"
                value={subCategoryFilter}
                onChange={(e) => {
                  setSubCategoryFilter(e.target.value);
                  setSubCurrentPage(1);
                }}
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
                onChange={(e) => {
                  setSubStatusFilter(e.target.value);
                  setSubCurrentPage(1);
                }}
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

        {(isLoading || isWaitingForPayments) && subscriptions.length === 0 ? (
          <div className="empty-docs-card">
            <h3 className="empty-docs-title">Loading subscriptions...</h3>
            <p className="empty-docs-subtitle">Fetching your subscriptions from JSON Server.</p>
          </div>
        ) : loadError && subscriptions.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">⚠️</span>
            <h3 className="empty-docs-title">Unable to load subscriptions</h3>
            <p className="empty-docs-subtitle">
              JSON Server could not be reached. Please start the server and click Retry.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={handleRetryPayments}
              disabled={isLoading}
            >
              {isLoading ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        ) : filteredSubscriptions.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">🔁</span>
            <h3 className="empty-docs-title">No subscriptions found</h3>
            <p className="empty-docs-subtitle">Click "+ Add Subscription" to start tracking your recurring renewals.</p>
          </div>
        ) : (
          <>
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
                  {paginatedSubscriptions.map((sub) => {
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

          {filteredSubscriptions.length > SUBS_PER_PAGE && (
            <nav className="payments-pagination" aria-label="Subscriptions pagination">
              <span className="payments-pagination-info">
                Page {safeSubPage} of {totalSubPages} ({filteredSubscriptions.length} subscriptions)
              </span>
              <div className="payments-pagination-controls">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSubCurrentPage(safeSubPage - 1)}
                  disabled={safeSubPage <= 1}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSubCurrentPage(safeSubPage + 1)}
                  disabled={safeSubPage >= totalSubPages}
                >
                  Next →
                </button>
              </div>
            </nav>
          )}
          </>
        )}
      </section>

      {showSubModal && (
        <div
          className="modal-overlay"
          onClick={handleCloseSubModal}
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
                {routeEditingSub ? 'Edit Subscription' : 'Add New Subscription'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseSubModal}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {subFormErrors.submit && (
                <div className="form-error-banner" role="alert">
                  ⚠️ {subFormErrors.submit}
                </div>
              )}

              <form onSubmit={handleSubSubmit}>
                <div className="payments-form-grid">
                  <div className="form-group payments-field-full">
                    <label htmlFor="sub-name">Service Name *</label>
                    <input
                      id="sub-name"
                      type="text"
                      value={activeSubFormData.name}
                      onChange={(e) => handleSubInputChange('name', e.target.value)}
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
                      value={activeSubFormData.category}
                      onChange={(e) => handleSubInputChange('category', e.target.value)}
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
                      value={activeSubFormData.billingCycle}
                      onChange={(e) => handleSubInputChange('billingCycle', e.target.value)}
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
                      value={activeSubFormData.price}
                      onChange={(e) => handleSubInputChange('price', e.target.value)}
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
                      value={activeSubFormData.nextRenewal}
                      onChange={(e) => handleSubInputChange('nextRenewal', e.target.value)}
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
                      value={activeSubFormData.notes}
                      onChange={(e) => handleSubInputChange('notes', e.target.value)}
                      placeholder="Optional details or plan info"
                    />
                  </div>
                </div>

                <div className="payments-form-actions">
                  <button
                    type="button"
                    onClick={handleCloseSubModal}
                    className="btn-secondary"
                    disabled={isSavingSub}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" disabled={isSavingSub}>
                    {isSavingSub ? 'Saving...' : routeEditingSub ? 'Save Changes' : 'Create Subscription'}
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
