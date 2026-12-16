import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { addTask } from '../../redux/tasksSlice.js';
import StatCard from '../../components/common/StatCard/StatCard.jsx';
import StatusBadge from '../../components/common/StatusBadge/StatusBadge.jsx';
import SearchBox from '../../components/common/SearchBox/SearchBox.jsx';
import SmartAppointmentModal from '../../components/appointments/SmartAppointmentModal.jsx';
import AttachmentViewerModal from '../../components/appointments/AttachmentViewerModal.jsx';
import {
  getCurrentUser,
  getUserRecords,
  createUserRecord,
  updateUserRecord,
  deleteUserRecord,
  removeStoredAttachment,
  getActiveSessionId,
  isSameActiveSession
} from '../../services/api.js';
import {
  APPOINTMENT_CATEGORIES,
  CATEGORY_ICONS,
  normalizeCategoryName
} from '../../utils/appointmentExtractor.js';
import './Appointments.css';

const APPTS_PER_PAGE = 6;

function getTodayString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function Appointments() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  const [appointments, setAppointments] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);
  const [availableWarranties, setAvailableWarranties] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(currentUserId));
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingApptIds, setPendingApptIds] = useState([]);

  const [scheduleTypeFilter, setScheduleTypeFilter] = useState('All');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState('All');

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeSectionTab, setActiveSectionTab] = useState('all');
  const [sortBy, setSortBy] = useState('dateAsc');
  const [currentPage, setCurrentPage] = useState(1);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editOverrides, setEditOverrides] = useState({});

  const [showDocModal, setShowDocModal] = useState(false);
  const [viewingAttachment, setViewingAttachment] = useState(null);
  const [actionNotice, setActionNotice] = useState('');

  const loadAppointmentsData = useCallback(async (userId) => {
    const [apptsData, vehData, warData, remindersData] = await Promise.all([
      getUserRecords('appointments', userId),
      getUserRecords('vehicles', userId),
      getUserRecords('warranties', userId),
      getUserRecords('reminders', userId)
    ]);
    return { apptsData, vehData, warData, remindersData };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    let ignore = false;
    const sessionId = getActiveSessionId();
    loadAppointmentsData(currentUserId)
      .then(({ apptsData, vehData, warData, remindersData }) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setAppointments(apptsData);
        setReminders(remindersData || []);
        setAvailableVehicles(vehData);
        setAvailableWarranties(warData);
        setLoadedUserId(currentUserId);
        setLoadError('');
      })
      .catch((err) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setLoadError(err.message || 'Unable to load appointments from JSON Server.');
      })
      .finally(() => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [currentUserId, loadAppointmentsData]);

  const handleRetryAppointments = async () => {
    if (!currentUserId || isLoading) return;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsLoading(true);
    setLoadError('');

    try {
      const { apptsData, vehData, warData, remindersData } = await loadAppointmentsData(sessionUserId);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setAppointments(apptsData);
      setReminders(remindersData || []);
      setAvailableVehicles(vehData);
      setAvailableWarranties(warData);
      setLoadedUserId(sessionUserId);
      setLoadError('');
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setLoadError(err.message || 'Unable to load appointments from JSON Server.');
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsLoading(false);
      }
    }
  };

  const [addFormData, setAddFormData] = useState({
    title: '',
    category: 'Medical',
    date: '',
    time: '10:00',
    provider: '',
    location: '',
    meetingLink: '',
    referenceNumber: '',
    notes: '',
    status: 'Upcoming',
    attachment: null,
    linkedVehicleId: '',
    linkedWarrantyId: '',
    createPrepTask: false,
    createReminder: true,
    reminderPriority: 'Medium'
  });

  const [formErrors, setFormErrors] = useState({});
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const isWaitingForAppointments =
    Boolean(currentUserId) &&
    (isLoading || (loadedUserId !== currentUserId && !loadError));

  const routeEditingAppt = appointmentId
    ? appointments.find(
        (a) =>
          String(a.id) === String(appointmentId) &&
          Boolean(currentUserId) &&
          a.userId === currentUserId
      ) || null
    : null;

  const showModal = isAddModalOpen || Boolean(routeEditingAppt);
  const routeApptError = location.state?.routeApptError || '';

  const formData = routeEditingAppt
    ? {
        title: routeEditingAppt.title || '',
        category: normalizeCategoryName(routeEditingAppt.category),
        date: routeEditingAppt.date || '',
        time: routeEditingAppt.time || '10:00',
        provider: routeEditingAppt.provider || '',
        location: routeEditingAppt.location || '',
        meetingLink: routeEditingAppt.meetingLink || '',
        referenceNumber: routeEditingAppt.referenceNumber || '',
        notes: routeEditingAppt.notes || '',
        status: routeEditingAppt.status || 'Upcoming',
        attachment: routeEditingAppt.attachment || null,
        linkedVehicleId: routeEditingAppt.linkedVehicleId ? String(routeEditingAppt.linkedVehicleId) : '',
        linkedWarrantyId: routeEditingAppt.linkedWarrantyId ? String(routeEditingAppt.linkedWarrantyId) : '',
        createPrepTask: false,
        createReminder: false,
        reminderPriority: 'Medium',
        ...editOverrides
      }
    : addFormData;

  useEffect(() => {
    if (!appointmentId || isWaitingForAppointments || routeEditingAppt) {
      return;
    }

    navigate('/appointments', {
      replace: true,
      state: loadError
        ? undefined
        : {
            routeApptError: 'The requested appointment could not be found or is inaccessible.'
          }
    });
  }, [appointmentId, isWaitingForAppointments, routeEditingAppt, loadError, navigate]);

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    setEditOverrides({});
    setFormErrors({});
    if (appointmentId) {
      navigate('/appointments');
    }
  };

  const formatDisplayDate = (dateString) => {
    if (!dateString) return 'N/A';
    const parts = dateString.split('-');
    if (parts.length === 3) {
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const monthIndex = parseInt(parts[1], 10) - 1;
      return `${parseInt(parts[2], 10)} ${monthNames[monthIndex]} ${parts[0]}`;
    }
    return dateString;
  };

  const formatDisplayTime = (timeString) => {
    if (!timeString) return '';
    const parts = timeString.split(':');
    if (parts.length >= 2) {
      let hours = parseInt(parts[0], 10);
      const minutes = parts[1];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      return `${hours}:${minutes} ${ampm}`;
    }
    return timeString;
  };

  const handleCreateDocumentAppointment = async (newAppt, linkedWarnings = [], savedLinkedReminder = null) => {
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const savedAppt = await createUserRecord('appointments', newAppt, sessionUserId);
    if (!isSameActiveSession(sessionUserId, sessionId)) return;
    setAppointments((prev) => [savedAppt, ...prev]);
    if (savedLinkedReminder && savedLinkedReminder.id) {
      setReminders((prev) =>
        prev.some((r) => String(r.id) === String(savedLinkedReminder.id))
          ? prev
          : [...prev, savedLinkedReminder]
      );
    }
    if (linkedWarnings.length > 0) {
      setActionNotice(
        `Appointment "${savedAppt.title}" saved, but failed to save linked: ${linkedWarnings.join(', ')}.`
      );
    } else {
      setActionNotice(
        `Appointment "${savedAppt.title}" created successfully from document! (${savedAppt.category})`
      );
    }
    setTimeout(() => setActionNotice(''), 6000);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue = type === 'checkbox' ? checked : value;
    if (routeEditingAppt) {
      setEditOverrides((prev) => ({
        ...prev,
        [name]: nextValue
      }));
    } else {
      setAddFormData((prev) => ({
        ...prev,
        [name]: nextValue
      }));
    }
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.title.trim()) {
      errors.title = 'Title cannot be empty';
    }
    if (!formData.date) {
      errors.date = 'Date is required';
    }
    if (!formData.time) {
      errors.time = 'Time is required';
    }
    return errors;
  };

  const handleOpenAddModal = () => {
    setEditOverrides({});
    if (appointmentId) {
      navigate('/appointments');
    }
    setAddFormData({
      title: '',
      category: 'Medical',
      date: getTodayString(),
      time: '10:00',
      provider: '',
      location: '',
      meetingLink: '',
      referenceNumber: '',
      notes: '',
      status: 'Upcoming',
      attachment: null,
      linkedVehicleId: '',
      linkedWarrantyId: '',
      createPrepTask: false,
      createReminder: true,
      reminderPriority: 'Medium'
    });
    setFormErrors({});
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (appt) => {
    if (!appt || !appt.id) return;
    setIsAddModalOpen(false);
    setEditOverrides({});
    setFormErrors({});
    navigate(`/appointments/${appt.id}/edit`);
  };

  const handleSaveAppointment = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    if (!currentUserId) {
      setFormErrors({ submit: 'Authentication required. Please log in again.' });
      return;
    }

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const apptId = routeEditingAppt?.id || Date.now();
    setIsSubmitting(true);
    setFormErrors({});

    try {
      if (routeEditingAppt) {
        const { id: targetApptId, ...apptUpdates } = {
          id: routeEditingAppt.id,
          title: formData.title.trim(),
          category: formData.category,
          date: formData.date,
          time: formData.time,
          provider: formData.provider.trim(),
          location: formData.location.trim() || (formData.meetingLink ? 'Online Video Call' : ''),
          meetingLink: formData.meetingLink.trim(),
          referenceNumber: formData.referenceNumber.trim(),
          notes: formData.notes.trim(),
          status: formData.status,
          linkedVehicleId: formData.linkedVehicleId || null,
          linkedWarrantyId: formData.linkedWarrantyId || null,
          attachment: formData.attachment !== undefined ? formData.attachment : routeEditingAppt?.attachment || null
        };
        const savedAppt = await updateUserRecord(
          'appointments',
          targetApptId,
          apptUpdates,
          sessionUserId,
          routeEditingAppt
        );
        if (!isSameActiveSession(sessionUserId, sessionId)) return;
        setAppointments((prev) =>
          prev.map((a) => (String(a.id) === String(targetApptId) ? savedAppt : a))
        );
        setActionNotice(`Appointment "${savedAppt.title}" updated successfully.`);
      } else {
        const newApptPayload = {
          id: apptId,
          title: formData.title.trim(),
          category: formData.category,
          date: formData.date,
          time: formData.time,
          provider: formData.provider.trim(),
          location: formData.location.trim() || (formData.meetingLink ? 'Online Video Call' : 'Scheduled Venue'),
          meetingLink: formData.meetingLink.trim(),
          referenceNumber: formData.referenceNumber.trim(),
          notes: formData.notes.trim(),
          status: formData.status,
          attachment: formData.attachment || null,
          linkedVehicleId: formData.linkedVehicleId || null,
          linkedWarrantyId: formData.linkedWarrantyId || null
        };
        const savedAppt = await createUserRecord('appointments', newApptPayload, sessionUserId);
        if (!isSameActiveSession(sessionUserId, sessionId)) return;
        setAppointments((prev) => [savedAppt, ...prev]);

        const linkedWarnings = [];

        if (formData.createPrepTask) {
          let taskTitle;
          let taskCategory = 'General';

          if (formData.category === 'Vehicle Service') {
            const veh = availableVehicles.find((v) => String(v.id) === String(formData.linkedVehicleId));
            taskTitle = `Carry RC, Insurance, and PUC for ${veh ? veh.name : 'Vehicle'} service`;
            taskCategory = 'Vehicles';
          } else if (formData.category === 'Work / Interview') {
            taskTitle = `Review résumé & portfolio for ${formData.title}`;
            taskCategory = 'College';
          } else if (formData.category === 'Education / College') {
            taskTitle = `Prepare presentation slides & report for ${formData.title}`;
            taskCategory = 'College';
          } else if (formData.category === 'Home Services / Maintenance') {
            taskTitle = `Clear service workspace and locate purchase invoice/warranty card`;
            taskCategory = 'General';
          } else {
            taskTitle = `Prepare required items for ${formData.title}`;
          }

          if (taskTitle) {
            try {
              const nowIso = new Date().toISOString();
              const newTask = {
                id: Date.now() + 10,
                title: taskTitle,
                category: taskCategory,
                priority: 'High',
                dueDate: formData.date,
                completed: false,
                createdAt: nowIso,
                completedAt: null,
                isSample: false,
                vehicleId: formData.linkedVehicleId || null
              };
              const savedTask = await createUserRecord('tasks', newTask, sessionUserId);
              if (isSameActiveSession(sessionUserId, sessionId)) {
                dispatch(addTask(savedTask));
              }
            } catch {
              linkedWarnings.push('preparation task');
            }
          }
        }

        if (formData.createReminder && formData.date) {
          try {
            const newReminder = {
              id: `rem-${Date.now()}`,
              title: `${formData.title.trim()} (${formData.category})`,
              date: formData.date,
              category: 'Appointments',
              priority: formData.reminderPriority || 'Medium',
              completed: false,
              isSample: false,
              linkedModule: 'Appointments',
              linkedId: savedAppt.id
            };
            const savedReminder = await createUserRecord('reminders', newReminder, sessionUserId);
            if (isSameActiveSession(sessionUserId, sessionId) && savedReminder && savedReminder.id) {
              setReminders((prev) =>
                prev.some((r) => String(r.id) === String(savedReminder.id))
                  ? prev
                  : [...prev, savedReminder]
              );
            }
          } catch {
            linkedWarnings.push('linked reminder');
          }
        }

        if (!isSameActiveSession(sessionUserId, sessionId)) return;

        if (linkedWarnings.length > 0) {
          setActionNotice(
            `Appointment "${savedAppt.title}" added, but failed to save linked: ${linkedWarnings.join(', ')}.`
          );
        } else {
          setActionNotice(`Appointment "${savedAppt.title}" added successfully.`);
        }
      }

      setTimeout(() => setActionNotice(''), 5000);
      handleCloseModal();
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setFormErrors({ submit: err.message || 'Unable to save appointment to JSON Server.' });
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsSubmitting(false);
      }
    }
  };

  const todayStr = getTodayString();
  const totalAppointmentsCount = (appointments || []).length;
  const todayAppointments = (appointments || []).filter((a) => a && a.date === todayStr && a.status !== 'Completed');
  const upcomingAppointments = (appointments || []).filter((a) => a && a.date > todayStr && a.status !== 'Completed');
  const completedAppointments = (appointments || []).filter((a) => a && a.status === 'Completed');

  const filteredAppointments = useMemo(() => {
    const todayDate = getTodayString();
    return appointments
      .filter((appt) => {
        if (!appt) return false;
        const normalizedCat = normalizeCategoryName(appt.category);

        const matchesSearch =
          appt.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          appt.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (appt.provider && appt.provider.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (appt.location && appt.location.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (appt.referenceNumber && appt.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (appt.notes && appt.notes.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesCategory =
          selectedCategory === 'All' ||
          appt.category === selectedCategory ||
          normalizedCat === selectedCategory;

        let matchesTab = true;
        if (activeSectionTab === 'today') {
          matchesTab = appt.date === todayDate && appt.status !== 'Completed';
        } else if (activeSectionTab === 'upcoming') {
          matchesTab = appt.date > todayDate && appt.status !== 'Completed';
        } else if (activeSectionTab === 'completed') {
          matchesTab = appt.status === 'Completed';
        }

        return matchesSearch && matchesCategory && matchesTab;
      })
      .sort((a, b) => {
        if (sortBy === 'dateAsc') {
          const dateTimeA = `${a.date} ${a.time}`;
          const dateTimeB = `${b.date} ${b.time}`;
          return dateTimeA.localeCompare(dateTimeB);
        } else if (sortBy === 'dateDesc') {
          const dateTimeA = `${a.date} ${a.time}`;
          const dateTimeB = `${b.date} ${b.time}`;
          return dateTimeB.localeCompare(dateTimeA);
        } else if (sortBy === 'titleAsc') {
          return a.title.localeCompare(b.title);
        }
        return 0;
      });
  }, [appointments, searchTerm, selectedCategory, activeSectionTab, sortBy]);

  const handleDeleteAppointment = async (id) => {
    if (!currentUserId || pendingApptIds.includes(id)) return;
    const target = appointments.find((a) => String(a.id) === String(id));
    if (!target) {
      setDeleteConfirmId(null);
      return;
    }

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setPendingApptIds((prev) => [...prev, id]);
    try {
      await deleteUserRecord('appointments', id, sessionUserId, target);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      if (target.attachment) {
        removeStoredAttachment(target.attachment);
      }
      if (String(routeEditingAppt?.id) === String(id)) {
        handleCloseModal();
      }
      setAppointments((prev) => prev.filter((a) => String(a.id) !== String(id)));
      const nextTotalPages = Math.max(
        1,
        Math.ceil((filteredAppointments.length - 1) / APPTS_PER_PAGE)
      );
      setCurrentPage((prev) => Math.min(prev, nextTotalPages));
      setDeleteConfirmId(null);
      setActionNotice('Appointment removed.');
      setTimeout(() => setActionNotice(''), 4000);
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setDeleteConfirmId(null);
      setActionNotice(err.message || 'Unable to delete appointment from JSON Server.');
    } finally {
      setPendingApptIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const handleToggleStatus = async (id) => {
    if (!currentUserId || pendingApptIds.includes(id)) return;
    const target = appointments.find((a) => String(a.id) === String(id));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const nextStatus = target.status === 'Completed' ? 'Upcoming' : 'Completed';
    setPendingApptIds((prev) => [...prev, id]);

    try {
      const updatedAppt = await updateUserRecord(
        'appointments',
        id,
        { status: nextStatus },
        sessionUserId,
        target
      );
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setAppointments((prev) =>
        prev.map((a) => (String(a.id) === String(id) ? updatedAppt : a))
      );
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionNotice(err.message || 'Unable to update appointment status.');
    } finally {
      setPendingApptIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const totalApptPages = Math.ceil(filteredAppointments.length / APPTS_PER_PAGE);
  const safeApptPage = totalApptPages > 0 ? Math.min(currentPage, totalApptPages) : 1;
  const apptStartIndex = (safeApptPage - 1) * APPTS_PER_PAGE;
  const paginatedAppointments = filteredAppointments.slice(
    apptStartIndex,
    apptStartIndex + APPTS_PER_PAGE
  );

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">Appointments</h1>
          <p className="page-subtitle">Schedule and manage all your appointments in one place.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowDocModal(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}
            title="Create appointment by uploading and analyzing a confirmation document, slip, or invite"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="12" y1="18" x2="12" y2="12"></line>
              <polyline points="9 15 12 12 15 15"></polyline>
            </svg>
            Upload Document
          </button>
          <button className="btn-primary" onClick={handleOpenAddModal}>
            + Add Appointment
          </button>
        </div>
      </header>

      {(loadError || routeApptError) && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>⚠️ {routeApptError || loadError}</span>
          {loadError && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRetryAppointments}
              disabled={isLoading}
              style={{ flexShrink: 0, padding: '6px 12px', fontSize: '12px' }}
            >
              {isLoading ? 'Retrying...' : 'Retry'}
            </button>
          )}
        </div>
      )}

      {actionNotice && (
        <div className="slip-success-banner" role="status">
          <span>{actionNotice}</span>
          <button
            type="button"
            className="slip-success-close"
            onClick={() => setActionNotice('')}
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* Stats Row */}
      <section className="stats-row">
        <StatCard label="Total Appointments" number={totalAppointmentsCount} />
        <StatCard label="Today" number={todayAppointments.length} />
        <StatCard label="Upcoming" number={upcomingAppointments.length} />
        <StatCard label="Completed" number={completedAppointments.length} />
      </section>

      {(() => {
        const now = new Date();
        const next7Days = [];
        for (let offset = 0; offset < 7; offset += 1) {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
          const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          const dayLabel = offset === 0
            ? 'Today'
            : d.toLocaleDateString('en-IN', { weekday: 'short' });
          const dateLabel = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
          next7Days.push({ dateKey, dayLabel, dateLabel, isToday: offset === 0, allItems: [], filteredItems: [] });
        }

        const dayMap = {};
        next7Days.forEach((day) => {
          dayMap[day.dateKey] = day;
        });

        appointments.forEach((appt) => {
          if (!appt.date || !dayMap[appt.date]) return;
          const isCompleted = appt.status === 'Completed';
          dayMap[appt.date].allItems.push({
            key: `appt-${appt.id}`,
            kind: 'Appointment',
            title: appt.title || 'Appointment',
            time: appt.time || '',
            subtitle: appt.location || appt.provider || appt.category || 'Appointment',
            isCompleted,
            statusLabel: appt.status || 'Scheduled',
            onOpen: () => handleOpenEditModal(appt)
          });
        });

        reminders.forEach((rem) => {
          if (!rem || !rem.date || typeof rem.date !== 'string' || !dayMap[rem.date]) return;
          const isCompleted = Boolean(rem.completed);
          dayMap[rem.date].allItems.push({
            key: `rem-${rem.id}`,
            kind: 'Reminder',
            title: rem.title || 'Reminder',
            time: rem.time || '',
            subtitle: rem.category ? `${rem.category} (${rem.priority || 'Medium'})` : (rem.priority || 'Reminder'),
            isCompleted,
            statusLabel: isCompleted ? 'Completed' : 'Pending',
            onOpen: null
          });
        });

        let upcomingAppts7D = 0;
        let pendingReminders7D = 0;
        let todaysScheduledCount = 0;
        let busiestDay = null;

        next7Days.forEach((day) => {
          day.allItems.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
          day.allItems.forEach((item) => {
            if (item.kind === 'Appointment' && !item.isCompleted) upcomingAppts7D += 1;
            if (item.kind === 'Reminder' && !item.isCompleted) pendingReminders7D += 1;
          });
          if (day.isToday) {
            todaysScheduledCount = day.allItems.length;
          }
          if (!busiestDay || day.allItems.length > busiestDay.allItems.length) {
            busiestDay = day;
          }

          day.filteredItems = day.allItems.filter((item) => {
            const matchesType =
              scheduleTypeFilter === 'All' ||
              (scheduleTypeFilter === 'Appointments' && item.kind === 'Appointment') ||
              (scheduleTypeFilter === 'Reminders' && item.kind === 'Reminder');
            const matchesStatus =
              scheduleStatusFilter === 'All' ||
              (scheduleStatusFilter === 'Active' && !item.isCompleted) ||
              (scheduleStatusFilter === 'Completed' && item.isCompleted);
            return matchesType && matchesStatus;
          });
        });

        const busiestDayText =
          busiestDay && busiestDay.allItems.length > 0
            ? `${busiestDay.dayLabel}, ${busiestDay.dateLabel} (${busiestDay.allItems.length})`
            : 'None';

        return (
          <section className="weekly-planner-section">
            <div className="weekly-planner-header">
              <div>
                <h2 className="weekly-planner-title">Weekly Schedule Planner</h2>
                <p className="weekly-planner-subtitle">
                  7-day overview of your upcoming appointments and reminders starting today.
                </p>
              </div>
              <div className="weekly-planner-filters">
                <select
                  aria-label="Filter schedule by item type"
                  className="filter-select"
                  value={scheduleTypeFilter}
                  onChange={(e) => setScheduleTypeFilter(e.target.value)}
                >
                  <option value="All">All Items</option>
                  <option value="Appointments">Appointments</option>
                  <option value="Reminders">Reminders</option>
                </select>
                <select
                  aria-label="Filter schedule by status"
                  className="filter-select"
                  value={scheduleStatusFilter}
                  onChange={(e) => setScheduleStatusFilter(e.target.value)}
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active / Pending</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            <div className="weekly-summary-grid">
              <div className="weekly-summary-card">
                <span className="weekly-summary-label">Upcoming Appointments (7D)</span>
                <strong className="weekly-summary-value">{upcomingAppts7D}</strong>
              </div>
              <div className="weekly-summary-card">
                <span className="weekly-summary-label">Pending Reminders (7D)</span>
                <strong className="weekly-summary-value">{pendingReminders7D}</strong>
              </div>
              <div className="weekly-summary-card">
                <span className="weekly-summary-label">Today&apos;s Scheduled Items</span>
                <strong className="weekly-summary-value">{todaysScheduledCount}</strong>
              </div>
              <div className="weekly-summary-card">
                <span className="weekly-summary-label">Busiest Day</span>
                <strong className="weekly-summary-value weekly-summary-value-sm">{busiestDayText}</strong>
              </div>
            </div>

            <div className="weekly-days-grid">
              {next7Days.map((day) => (
                <div
                  key={day.dateKey}
                  className={`weekly-day-card ${day.isToday ? 'weekly-day-card-today' : ''}`}
                >
                  <div className="weekly-day-header">
                    <span className="weekly-day-name">{day.dayLabel}</span>
                    <span className="weekly-day-date">{day.dateLabel}</span>
                  </div>
                  {day.filteredItems.length === 0 ? (
                    <p className="weekly-day-empty">No scheduled items</p>
                  ) : (
                    <div className="weekly-day-items">
                      {day.filteredItems.map((item) => (
                        <div
                          key={item.key}
                          className={`weekly-item ${item.kind === 'Appointment' ? 'weekly-item-appt' : 'weekly-item-rem'} ${item.isCompleted ? 'weekly-item-done' : ''}`}
                        >
                          <div className="weekly-item-top">
                            <span className="weekly-item-kind">{item.kind}</span>
                            {item.time && <span className="weekly-item-time">{item.time}</span>}
                          </div>
                          {item.onOpen ? (
                            <button
                              type="button"
                              className="weekly-item-title-btn"
                              onClick={item.onOpen}
                            >
                              {item.title}
                            </button>
                          ) : (
                            <span className="weekly-item-title">{item.title}</span>
                          )}
                          <span className="weekly-item-sub">{item.subtitle}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Search & Filter Controls */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <SearchBox
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search appointments by title, category, provider, location..."
          />
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="search-box-input"
              style={{ width: 'auto', padding: '8px 12px', cursor: 'pointer', height: '37px' }}
              aria-label="Filter by category"
            >
              <option value="All">All Categories ({totalAppointmentsCount})</option>
              {APPOINTMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_ICONS[cat]} {cat}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
              }}
              className="search-box-input"
              style={{ width: 'auto', padding: '8px 12px', cursor: 'pointer', height: '37px' }}
              aria-label="Sort appointments"
            >
              <option value="dateAsc">Date: Earliest First</option>
              <option value="dateDesc">Date: Latest First</option>
              <option value="titleAsc">Title: A to Z</option>
            </select>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="filter-tabs">
          <button
            type="button"
            className={`filter-tab ${activeSectionTab === 'all' ? 'active' : ''}`}
            onClick={() => {
              setActiveSectionTab('all');
              setCurrentPage(1);
            }}
          >
            All ({totalAppointmentsCount})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeSectionTab === 'today' ? 'active' : ''}`}
            onClick={() => {
              setActiveSectionTab('today');
              setCurrentPage(1);
            }}
          >
            Today ({todayAppointments.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeSectionTab === 'upcoming' ? 'active' : ''}`}
            onClick={() => {
              setActiveSectionTab('upcoming');
              setCurrentPage(1);
            }}
          >
            Upcoming ({upcomingAppointments.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeSectionTab === 'completed' ? 'active' : ''}`}
            onClick={() => {
              setActiveSectionTab('completed');
              setCurrentPage(1);
            }}
          >
            Completed ({completedAppointments.length})
          </button>
        </div>
      </div>

      {/* Appointment Cards Grid */}
      {(isLoading || isWaitingForAppointments) && appointments.length === 0 ? (
        <div className="empty-tasks-card">
          <p>Loading appointments from JSON Server...</p>
        </div>
      ) : loadError && appointments.length === 0 ? (
        <div className="empty-tasks-card">
          <p style={{ marginBottom: '10px' }}>Unable to load appointments from JSON Server.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={handleRetryAppointments}
            disabled={isLoading}
          >
            {isLoading ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="empty-tasks-card">
          <p style={{ marginBottom: '10px' }}>No appointments match your search or filter.</p>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '6px 12px', fontSize: '11.5px' }}
              onClick={() => { setSearchTerm(''); setSelectedCategory('All'); setActiveSectionTab('all'); setCurrentPage(1); }}
            >
              Clear Filters
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '6px 12px', fontSize: '11.5px' }}
              onClick={handleOpenAddModal}
            >
              + Add Appointment
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="items-grid">
            {paginatedAppointments.map((appt) => {
            const isCompleted = appt.status === 'Completed';
            const catIcon = CATEGORY_ICONS[appt.category] || CATEGORY_ICONS[normalizeCategoryName(appt.category)] || '📅';
            const isMeetingUrl = appt.meetingLink || (appt.location && (appt.location.startsWith('http://') || appt.location.startsWith('https://')));
            const meetingHref = appt.meetingLink || (isMeetingUrl ? appt.location : '');

            const linkedVeh = appt.linkedVehicleId ? availableVehicles.find(v => String(v.id) === String(appt.linkedVehicleId)) : null;
            const linkedVehicleName = linkedVeh ? linkedVeh.name : null;
            const linkedWar = appt.linkedWarrantyId ? availableWarranties.find(w => String(w.id) === String(appt.linkedWarrantyId)) : null;
            const linkedWarrantyName = linkedWar ? linkedWar.productName : null;

            return (
              <article key={appt.id} className="item-card">
                <div>
                  {/* Category chip & status badge */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="task-badge status-pending" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span>{catIcon}</span>
                        <span>{appt.category}</span>
                      </span>
                      {linkedVehicleName && (
                        <span className="task-badge" style={{ backgroundColor: 'var(--color-soft-gray)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)', fontSize: '10px' }}>
                          🚗 {linkedVehicleName}
                        </span>
                      )}
                      {linkedWarrantyName && (
                        <span className="task-badge" style={{ backgroundColor: 'var(--color-soft-gray)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)', fontSize: '10px' }}>
                          🛠️ {linkedWarrantyName}
                        </span>
                      )}
                    </div>
                    <StatusBadge status={appt.status} />
                  </div>

                  {/* Title */}
                  <h3
                    className="task-title"
                    style={{
                      fontSize: '15px',
                      marginBottom: '12px',
                      textDecoration: isCompleted ? 'line-through' : 'none',
                      color: isCompleted ? 'var(--color-text-secondary)' : 'var(--color-text-primary)'
                    }}
                  >
                    {appt.title}
                  </h3>

                  {/* Key-Value Details */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                    {appt.provider && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ color: 'var(--color-text-muted)' }}>Provider / Contact:</span>
                        <span style={{ color: 'var(--color-text-primary)', fontWeight: 500, textAlign: 'right' }}>{appt.provider}</span>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>Date:</span>
                      <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{formatDisplayDate(appt.date)}</span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>Time:</span>
                      <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>{formatDisplayTime(appt.time)}</span>
                    </div>

                    {appt.location && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ color: 'var(--color-text-muted)' }}>Location / Link:</span>
                        <span style={{ textAlign: 'right', maxWidth: '65%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {isMeetingUrl ? (
                            <a
                              href={meetingHref}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: 'var(--color-text-primary)', textDecoration: 'underline', fontWeight: 600 }}
                            >
                              Join Meeting ↗
                            </a>
                          ) : (
                            <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>{appt.location}</span>
                          )}
                        </span>
                      </div>
                    )}

                    {appt.referenceNumber && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ color: 'var(--color-text-muted)' }}>Ref / Booking:</span>
                        <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>{appt.referenceNumber}</span>
                      </div>
                    )}

                    {appt.notes && (
                      <div style={{ marginTop: '4px', fontSize: '11.5px', color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-bg-page)', padding: '5px 8px', borderRadius: 'var(--radius-badge)' }}>
                        {appt.notes}
                      </div>
                    )}

                    {appt.attachment && (
                      <div style={{ marginTop: '4px' }}>
                        <button
                          type="button"
                          onClick={() => setViewingAttachment({ attachment: appt.attachment, appointmentTitle: appt.title })}
                          className="appt-attachment-btn"
                          title={`View attached document: ${appt.attachment.name}`}
                        >
                          <span>📎</span>
                          <span style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {appt.attachment.name}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="task-card-actions" style={{ display: 'flex', gap: '8px', marginTop: '12px', borderTop: '1px solid var(--color-border)', paddingTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(appt.id)}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }}
                  >
                    {isCompleted ? 'Upcoming' : '✓ Done'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(appt)}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteConfirmId(appt.id)}
                    className="btn-danger"
                    style={{ padding: '5px 8px', fontSize: '11px' }}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
          </div>

          {filteredAppointments.length > APPTS_PER_PAGE && (
            <nav className="appts-pagination" aria-label="Appointments pagination">
              <span className="appts-pagination-info">
                Page {safeApptPage} of {totalApptPages} ({filteredAppointments.length} appointments)
              </span>
              <div className="appts-pagination-controls">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCurrentPage(safeApptPage - 1)}
                  disabled={safeApptPage <= 1}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCurrentPage(safeApptPage + 1)}
                  disabled={safeApptPage >= totalApptPages}
                >
                  Next →
                </button>
              </div>
            </nav>
          )}
        </>
      )}

      {/* Manual Add / Edit Modal (Option A) */}
      {showModal && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-card" style={{ maxWidth: "620px" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {routeEditingAppt ? 'Edit Appointment' : 'Add New Appointment'}
              </h2>
              <button
                type="button"
                onClick={handleCloseModal}
                className="modal-close-btn"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAppointment}>
              <div className="modal-body" style={{ maxHeight: "78vh", overflowY: "auto" }}>
                {formErrors.submit && (
                  <div
                    role="alert"
                    style={{
                      color: 'var(--color-error)',
                      backgroundColor: 'var(--color-error-bg)',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-btn)',
                      fontSize: '12px',
                      marginBottom: '12px',
                      fontWeight: 600
                    }}
                  >
                    ⚠️ {formErrors.submit}
                  </div>
                )}
                {/* Title */}
                <div className="form-group" style={{ marginBottom: "12px" }}>
                  <label>Appointment Title *</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="e.g. Doctor Consultation, Honda Car Service, Tech Interview"
                  />
                  {formErrors.title && (
                    <div style={{ fontSize: "11.5px", color: "var(--color-error)", marginTop: "4px" }}>
                      {formErrors.title}
                    </div>
                  )}
                </div>

                {/* Category */}
                <div className="form-group" style={{ marginBottom: "12px" }}>
                  <label>Category *</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                  >
                    {APPOINTMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_ICONS[cat]} {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Provider & Reference # in 2 columns */}
                <div className="appt-form-grid-2">
                  <div className="form-group">
                    <label>
                      {formData.category === 'Medical' ? 'Doctor / Clinic Name' :
                       formData.category === 'Vehicle Service' ? 'Workshop / Dealer' :
                       formData.category === 'Work / Interview' ? 'Company / Interviewer' :
                       formData.category === 'Education / College' ? 'Professor / Dept' :
                       'Provider / Person'}
                    </label>
                    <input
                      type="text"
                      name="provider"
                      value={formData.provider}
                      onChange={handleInputChange}
                      placeholder="e.g. Dr. Sarah Jenkins, Acme Corp"
                    />
                  </div>

                  <div className="form-group">
                    <label>Reference # / Booking Ref</label>
                    <input
                      type="text"
                      name="referenceNumber"
                      value={formData.referenceNumber}
                      onChange={handleInputChange}
                      placeholder="e.g. SLIP-91, BK-8821"
                    />
                  </div>
                </div>

                {/* Date & Time */}
                <div className="appt-form-grid-2">
                  <div className="form-group">
                    <label>Date *</label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleInputChange}
                    />
                    {formErrors.date && (
                      <div style={{ fontSize: "11.5px", color: "var(--color-error)", marginTop: "4px" }}>
                        {formErrors.date}
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label>Time *</label>
                    <input
                      type="time"
                      name="time"
                      value={formData.time}
                      onChange={handleInputChange}
                    />
                    {formErrors.time && (
                      <div style={{ fontSize: "11.5px", color: "var(--color-error)", marginTop: "4px" }}>
                        {formErrors.time}
                      </div>
                    )}
                  </div>
                </div>

                {/* Location or Meeting Link */}
                <div className="appt-form-grid-2">
                  <div className="form-group">
                    <label>Location / Venue</label>
                    <input
                      type="text"
                      name="location"
                      value={formData.location}
                      onChange={handleInputChange}
                      placeholder="e.g. Room 302, Sector 14"
                    />
                  </div>

                  <div className="form-group">
                    <label>Meeting Link (If Virtual)</label>
                    <input
                      type="url"
                      name="meetingLink"
                      value={formData.meetingLink}
                      onChange={handleInputChange}
                      placeholder="e.g. https://meet.google.com/..."
                    />
                  </div>
                </div>

                {/* Category-Specific Assistance Panel in Manual Mode */}
                <div style={{ backgroundColor: "var(--color-bg-page)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", padding: "12px 14px", marginBottom: "12px" }}>
                  <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--color-text-primary)", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>{CATEGORY_ICONS[formData.category]}</span>
                    <span>{formData.category} Assistance</span>
                  </div>

                  {formData.category === 'Vehicle Service' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {availableVehicles.length > 0 && (
                        <div className="form-group">
                          <label style={{ fontSize: '11.5px' }}>Link to Vehicle Record:</label>
                          <select
                            name="linkedVehicleId"
                            value={formData.linkedVehicleId}
                            onChange={handleInputChange}
                            style={{ fontSize: '12px', padding: '6px' }}
                          >
                            <option value="">-- No vehicle linked --</option>
                            {availableVehicles.map(veh => (
                              <option key={veh.id} value={veh.id}>
                                🚗 {veh.name} {veh.vehicleNumber ? `(${veh.vehicleNumber})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', background: 'var(--color-bg-card)', padding: '6px 8px', borderRadius: 'var(--radius-badge)' }}>
                        ⚠️ <strong>Tip:</strong> Remember to carry Vehicle Registration (RC), Insurance Policy, and PUC.
                      </div>
                      {!routeEditingAppt && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            name="createPrepTask"
                            checked={formData.createPrepTask}
                            onChange={handleInputChange}
                          />
                          <span>Create preparation task: <strong>Carry RC, Insurance, and PUC for service</strong></span>
                        </label>
                      )}
                    </div>
                  )}

                  {formData.category === 'Work / Interview' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                        💡 <strong>Preparation:</strong> Review résumé, job description, and portfolio prior to interview.
                      </div>
                      {!routeEditingAppt && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            name="createPrepTask"
                            checked={formData.createPrepTask}
                            onChange={handleInputChange}
                          />
                          <span>Create preparation task: <strong>Review résumé & portfolio</strong></span>
                        </label>
                      )}
                    </div>
                  )}

                  {formData.category === 'Education / College' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                        🎓 <strong>Reminder:</strong> Carry College ID Card, admit pass, and presentation files.
                      </div>
                      {!routeEditingAppt && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            name="createPrepTask"
                            checked={formData.createPrepTask}
                            onChange={handleInputChange}
                          />
                          <span>Create prep task: <strong>Prepare presentation slides & project report</strong></span>
                        </label>
                      )}
                    </div>
                  )}

                  {formData.category === 'Home Services / Maintenance' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {availableWarranties.length > 0 && (
                        <div className="form-group">
                          <label style={{ fontSize: '11.5px' }}>Link to Appliance / Warranty Record:</label>
                          <select
                            name="linkedWarrantyId"
                            value={formData.linkedWarrantyId}
                            onChange={handleInputChange}
                            style={{ fontSize: '12px', padding: '6px' }}
                          >
                            <option value="">-- No appliance linked --</option>
                            {availableWarranties.map(war => (
                              <option key={war.id} value={war.id}>
                                🛠️ {war.productName} ({war.category || 'Appliance'})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {!routeEditingAppt && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            name="createPrepTask"
                            checked={formData.createPrepTask}
                            onChange={handleInputChange}
                          />
                          <span>Create prep task: <strong>Clear workspace & locate warranty invoice</strong></span>
                        </label>
                      )}
                    </div>
                  )}

                  {formData.category === 'Medical' && (
                    <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                      🩺 <strong>Note:</strong> Carry previous consultation notes and ongoing medication prescription.
                    </div>
                  )}

                  {/* Reminder creation checkbox in manual mode */}
                  {!routeEditingAppt && (
                    <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          name="createReminder"
                          checked={formData.createReminder}
                          onChange={handleInputChange}
                        />
                        <span>Create linked reminder in Reminders module</span>
                      </label>
                      {formData.createReminder && (
                        <div style={{ paddingLeft: '22px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px' }}>
                          <span>Priority:</span>
                          <select
                            name="reminderPriority"
                            value={formData.reminderPriority}
                            onChange={handleInputChange}
                            style={{ padding: '3px 6px', fontSize: '11px', borderRadius: 'var(--radius-badge)', border: '1px solid var(--color-border)' }}
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Status */}
                <div className="form-group" style={{ marginBottom: "12px" }}>
                  <label>Status</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                  >
                    <option value="Upcoming">Upcoming</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                {/* Attachment info if exists */}
                {formData.attachment && (
                  <div className="form-group" style={{ marginBottom: "12px" }}>
                    <label>Attached Document</label>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--color-bg-page)', borderRadius: 'var(--radius-input)', border: '1px solid var(--color-border)' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '280px' }}>
                        📎 {formData.attachment.name}
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: '11px', padding: '3px 8px' }}
                          onClick={() => setViewingAttachment({ attachment: formData.attachment, appointmentTitle: formData.title })}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="btn-danger"
                          style={{ fontSize: '11px', padding: '3px 8px' }}
                          onClick={() =>
                            routeEditingAppt
                              ? setEditOverrides((prev) => ({ ...prev, attachment: null }))
                              : setAddFormData((prev) => ({ ...prev, attachment: null }))
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div className="form-group">
                  <label>Notes & Preparation (Optional)</label>
                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleInputChange}
                    placeholder="Preparation notes, required documents, or instructions..."
                    rows="2"
                    style={{
                      fontFamily: 'inherit',
                      fontSize: '12.5px',
                      padding: '8px 11px',
                      borderRadius: 'var(--radius-input)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-bg-page)',
                      color: 'var(--color-text-primary)',
                      outline: 'none',
                      width: '100%',
                      resize: 'vertical'
                    }}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="btn-secondary"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Saving...' : routeEditingAppt ? 'Save Changes' : 'Add Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
          <div className="modal-card" style={{ maxWidth: "380px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: "24px 20px" }}>
              <div style={{ fontSize: "32px", marginBottom: "8px" }}>🗑️</div>
              <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--color-text-primary)", margin: "0 0 6px 0" }}>
                Delete Appointment?
              </h3>
              <p style={{ fontSize: "13px", color: "var(--color-text-secondary)", margin: "0 0 18px 0", lineHeight: 1.4 }}>
                Are you sure you want to remove this appointment?
              </p>
              <div style={{ display: "flex", justifyContent: "center", gap: "10px" }}>
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteAppointment(deleteConfirmId)}
                  className="btn-danger"
                  style={{ padding: "8px 16px" }}
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Option B: Smart Appointment Document Assistant Modal */}
      <SmartAppointmentModal
        isOpen={showDocModal}
        onClose={() => setShowDocModal(false)}
        onCreateAppointment={handleCreateDocumentAppointment}
        availableVehicles={availableVehicles}
        availableWarranties={availableWarranties}
      />

      {/* Document Attachment Viewer Modal */}
      {viewingAttachment && (
        <AttachmentViewerModal
          isOpen={!!viewingAttachment}
          onClose={() => setViewingAttachment(null)}
          attachment={viewingAttachment.attachment}
          appointmentTitle={viewingAttachment.appointmentTitle}
        />
      )}
    </div>
  );
}

export default Appointments;
