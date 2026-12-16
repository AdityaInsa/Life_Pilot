import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  clearTasks,
  setTasks,
  setTasksLoading,
  setTasksError
} from '../../../redux/tasksSlice';
import {
  getCurrentUser,
  getUserRecords,
  getActiveSessionId,
  advanceSessionId,
  isSameActiveSession
} from '../../../services/api';
import './Layout.css';

function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 768
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(max-width: 768px)');
    const handleViewportChange = (event) => {
      setIsSidebarCollapsed(event.matches);
    };
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => {
      mediaQuery.removeEventListener('change', handleViewportChange);
    };
  }, []);

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => !prev);
  };

  const handleNavClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      setIsSidebarCollapsed(true);
    }
  };

  useEffect(() => {
    const publicRoutes = ['/', '/login', '/register'];

    if (location.pathname && !publicRoutes.includes(location.pathname)) {
      try {
        localStorage.setItem('lifepilot_last_page', location.pathname);
      } catch (error) {
        void error;
      }
    }
  }, [location.pathname]);

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  useEffect(() => {
    if (!currentUserId) {
      dispatch(clearTasks());
      return;
    }

    let ignore = false;
    const sessionId = getActiveSessionId();
    dispatch(clearTasks());
    dispatch(setTasksLoading(true));

    getUserRecords('tasks', currentUserId)
      .then((tasksData) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        dispatch(setTasks({ tasks: tasksData, userId: currentUserId }));
      })
      .catch((err) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        dispatch(setTasksError(err.message || 'Unable to load tasks from server.'));
      });

    return () => {
      ignore = true;
      advanceSessionId();
    };
  }, [currentUserId, dispatch]);

  const handleLogout = () => {
    advanceSessionId();
    dispatch(clearTasks());
    try {
      localStorage.removeItem('lifepilot_current_user');
      localStorage.removeItem('lifepilot_last_page');
    } catch (error) {
      void error;
    }

    navigate('/', { replace: true });
  };

  const userInitials = currentUser?.name
    ? currentUser.name.slice(0, 2).toUpperCase()
    : 'LP';

  const navigationItems = [
    {
      label: 'Dashboard',
      path: '/dashboard',
      variant: 'teal',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
      )
    },
    {
      label: 'Tasks',
      path: '/tasks',
      variant: 'sky',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      )
    },
    {
      label: 'Vehicles',
      path: '/vehicles',
      variant: 'peach',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
          <circle cx="7" cy="17" r="2" />
          <path d="M9 17h6" />
          <circle cx="17" cy="17" r="2" />
        </svg>
      )
    },
    {
      label: 'Documents & Warranties',
      path: '/documents-warranties',
      variant: 'purple',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
          <path d="M6 6h10" />
          <path d="M6 10h10" />
        </svg>
      )
    },
    {
      label: 'Payments',
      path: '/payments',
      variant: 'mint',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      )
    },
    {
      label: 'Appointments',
      path: '/appointments',
      variant: 'lilac',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      )
    },
    {
      label: 'Reminders',
      path: '/reminders',
      variant: 'peach',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      )
    }
  ];

  return (
    <div className={`app-container ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {!isSidebarCollapsed && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={() => setIsSidebarCollapsed(true)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}
        aria-label="Primary Sidebar"
      >
        <div className="sidebar-header-row">
          {!isSidebarCollapsed && (
            <div className="sidebar-brand">
              <div className="brand-logo">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect
                    x="2"
                    y="2"
                    width="20"
                    height="20"
                    rx="6"
                    stroke="#242424"
                    strokeWidth="2"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="5"
                    stroke="#242424"
                    strokeWidth="2"
                  />
                  <line
                    x1="12"
                    y1="9"
                    x2="12"
                    y2="12"
                    stroke="#242424"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="12"
                    y1="12"
                    x2="15"
                    y2="12"
                    stroke="#242424"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <div className="brand-text">
                <span className="brand-title">LifePilot</span>
                <span className="brand-subtitle">PERSONAL DASHBOARD</span>
              </div>
            </div>
          )}

          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={handleToggleSidebar}
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!isSidebarCollapsed}
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-group">
            {!isSidebarCollapsed && (
              <span className="nav-group-title">MODULES</span>
            )}
            <ul className="nav-list">
              {navigationItems.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    onClick={handleNavClick}
                    aria-label={item.label}
                    title={isSidebarCollapsed ? item.label : undefined}
                    style={{ textDecoration: 'none' }}
                    className={({ isActive }) =>
                      `nav-item ${item.variant || 'default'} ${isActive ? 'active' : ''}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="nav-item-icon" aria-hidden="true">
                          {item.icon}
                        </span>
                        {!isSidebarCollapsed && (
                          <span className="nav-item-text">
                            {item.label}
                          </span>
                        )}
                        {!isSidebarCollapsed && isActive && (
                          <span className="nav-active-dot"></span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="sidebar-footer">
          <div
            className="user-profile"
            title={isSidebarCollapsed ? (currentUser?.name || 'LifePilot Account') : undefined}
          >
            <div className="user-avatar">
              {userInitials}
            </div>

            {!isSidebarCollapsed && (
              <div className="user-info" style={{ overflow: 'hidden' }}>
                <span
                  className="user-name"
                  style={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {currentUser?.name || 'LifePilot Account'}
                </span>

                <span
                  className="user-plan"
                  style={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {currentUser?.email || 'Personal Plan'}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="btn-secondary sidebar-logout-btn"
            aria-label="Log Out"
            title="Sign out of LifePilot"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            {!isSidebarCollapsed && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;