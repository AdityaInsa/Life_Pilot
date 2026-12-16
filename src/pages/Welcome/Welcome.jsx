import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthDrawer from '../../components/common/AuthDrawer/AuthDrawer';
import './Welcome.css';

function Welcome() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState('login');

  const getActiveUser = () => {
    try {
      const stored = localStorage.getItem('lifepilot_current_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  };
  const activeUser = getActiveUser();

  const handleOpenAuth = (mode) => {
    setDrawerMode(mode);
    setDrawerOpen(true);
  };

  const handleCloseAuth = () => {
    setDrawerOpen(false);
  };

  return (
    <div className="welcome-screen">
      <header className="welcome-header">
        <div className="welcome-header-inner">
          <Link to="/" className="welcome-brand">
            <div className="welcome-brand-logo">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#242424"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="2" width="20" height="20" rx="6" />
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="9" x2="12" y2="12" />
                <line x1="12" y1="12" x2="15" y2="12" />
              </svg>
            </div>
            <div className="welcome-brand-text">
              <span className="welcome-brand-title">LifePilot</span>
              <span className="welcome-brand-tagline">PERSONAL LIFE ADMIN</span>
            </div>
          </Link>

          <div className="welcome-header-actions">
            {activeUser ? (
              <Link to="/dashboard" className="btn-primary welcome-btn-nav">
                Go to Dashboard →
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleOpenAuth('login')}
                  className="welcome-btn-login"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAuth('register')}
                  className="btn-primary welcome-btn-nav"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="welcome-main">
        <div className="welcome-container">
          <div className="welcome-col-left">
            <div className="welcome-label-badge">
              YOUR PERSONAL LIFE ORGANIZER
            </div>

            <h1 className="welcome-heading">
              Your life, organized in one place.
            </h1>

            <p className="welcome-description">
              Manage your tasks, deadlines, and everyday responsibilities from one simple dashboard.
              Keep the important things in your life organized and easy to track.
            </p>

            <div className="welcome-actions-row">
              {activeUser ? (
                <Link to="/dashboard" className="btn-primary welcome-cta-primary">
                  Open Dashboard →
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('register')}
                    className="btn-primary welcome-cta-primary"
                  >
                    Get Started
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('login')}
                    className="btn-secondary welcome-cta-secondary"
                  >
                    Log In
                  </button>
                </>
              )}
            </div>

            <div className="welcome-features-summary">
              <div className="welcome-feature-pill">
                <span className="welcome-feature-dot"></span>
                <span>Tasks and deadlines</span>
              </div>
              <div className="welcome-feature-pill">
                <span className="welcome-feature-dot"></span>
                <span>Personal records</span>
              </div>
              <div className="welcome-feature-pill">
                <span className="welcome-feature-dot"></span>
                <span>Bills and reminders</span>
              </div>
            </div>
          </div>

          <div className="welcome-col-right" aria-hidden="true">
            <div className="welcome-art-card">
              <div className="welcome-art-badge">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                </svg>
              </div>

              <div className="welcome-art-header">
                <span className="welcome-art-title">Structured Administration</span>
                <span className="welcome-art-subtitle">Clarity for your daily routine</span>
              </div>

              <div className="welcome-art-rows">
                <div className="welcome-art-row">
                  <div className="welcome-art-icon-cell">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#242424"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div className="welcome-art-text">
                    <span className="welcome-art-row-name">Daily Responsibilities</span>
                    <span className="welcome-art-row-detail">Priority tracking & completion</span>
                  </div>
                  <span className="welcome-art-status">Organized</span>
                </div>

                <div className="welcome-art-row">
                  <div className="welcome-art-icon-cell">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#242424"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </div>
                  <div className="welcome-art-text">
                    <span className="welcome-art-row-name">Essential Records</span>
                    <span className="welcome-art-row-detail">Documents, bills & vehicles</span>
                  </div>
                  <span className="welcome-art-status">Centralized</span>
                </div>

                <div className="welcome-art-row">
                  <div className="welcome-art-icon-cell">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#242424"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                  </div>
                  <div className="welcome-art-text">
                    <span className="welcome-art-row-name">Upcoming Deadlines</span>
                    <span className="welcome-art-row-detail">Reminders before they lapse</span>
                  </div>
                  <span className="welcome-art-status">Proactive</span>
                </div>
              </div>

              <div className="welcome-art-footer">
                <span className="welcome-art-quote">
                  One calm, unified place for everyday life.
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="welcome-footer-compact">
        <p className="welcome-footer-text">
          LifePilot — A Personal Life Administration Management System · College Project Demo
        </p>
      </footer>

      <AuthDrawer
        isOpen={drawerOpen}
        mode={drawerMode}
        onSwitchMode={setDrawerMode}
        onClose={handleCloseAuth}
      />
    </div>
  );
}

export default Welcome;
