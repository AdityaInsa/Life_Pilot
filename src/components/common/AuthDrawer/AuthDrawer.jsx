import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { clearTasks } from '../../../redux/tasksSlice';
import { DEFAULT_DEMO_CATEGORIES, ensureDemoCredentialsInitialized } from '../../../utils/sampleData';
import { apiGet, apiPost, apiDelete, getUserRecords } from '../../../services/api';
import './AuthDrawer.css';

function AuthDrawer({ isOpen, mode = 'login', onSwitchMode, onClose }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailInputRef = useRef(null);
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    const timer = setTimeout(() => {
      if (mode === 'login' && emailInputRef.current) {
        emailInputRef.current.focus();
      } else if (mode === 'register' && nameInputRef.current) {
        nameInputRef.current.focus();
      }
    }, 150);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, mode, onClose]);

  const validateEmail = (str) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str);
  };

  const handleSwitch = (newMode) => {
    setError('');
    setSuccess('');
    if (onSwitchMode) {
      onSwitchMode(newMode);
    }
  };

  const handleClose = () => {
    setError('');
    setSuccess('');
    onClose();
  };

  const getRegisteredUsers = () => {
    ensureDemoCredentialsInitialized();
    try {
      const stored = localStorage.getItem('lifepilot_users');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      return [];
    }
    return [];
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    setSuccess('');

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setError('Please enter both your email address and password.');
      return;
    }

    const registeredUsers = getRegisteredUsers();
    if (registeredUsers.length === 0) {
      setError('No registered users found. Please create an account first.');
      return;
    }

    const normalizedEmail = trimmedEmail.toLowerCase();
    const matchedUser = registeredUsers.find(
      (u) =>
        (u.email || '').trim().toLowerCase() === normalizedEmail &&
        u.password === loginPassword
    );

    if (!matchedUser) {
      setError('Invalid email or password. Please check your credentials.');
      return;
    }

    const sessionUser = {
      id: matchedUser.id,
      name: matchedUser.name,
      email: matchedUser.email
    };
    dispatch(clearTasks());
    localStorage.setItem('lifepilot_current_user', JSON.stringify(sessionUser));

    setIsSubmitting(true);
    setSuccess(`Welcome back, ${matchedUser.name}! Logging in...`);

    setTimeout(() => {
      setIsSubmitting(false);
      handleClose();
      const lastPage = localStorage.getItem('lifepilot_last_page');
      navigate(lastPage || '/dashboard');
    }, 700);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    setSuccess('');

    const trimmedName = regName.trim();
    const trimmedEmail = regEmail.trim();

    if (!trimmedName || !trimmedEmail || !regPassword || !regConfirmPassword) {
      setError('All fields are required. Please fill in every field.');
      return;
    }

    if (!validateEmail(trimmedEmail)) {
      setError('Please enter a valid email address (e.g. user@example.com).');
      return;
    }

    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match. Please verify your password.');
      return;
    }

    const existingUsers = getRegisteredUsers();
    const normalizedEmail = trimmedEmail.toLowerCase();

    const isDuplicate = existingUsers.some(
      (u) => (u.email || '').trim().toLowerCase() === normalizedEmail
    );

    if (isDuplicate) {
      setError('An account with this email already exists. Please log in.');
      return;
    }

    setIsSubmitting(true);
    const newUserId = `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let userCreatedOnServer = false;

    try {
      const serverMatches = await apiGet(`/users?email=${encodeURIComponent(normalizedEmail)}`);
      if (Array.isArray(serverMatches) && serverMatches.length > 0) {
        setError('An account with this email already exists on the server. Please log in.');
        setIsSubmitting(false);
        return;
      }

      await apiPost('/users', {
        id: newUserId,
        name: trimmedName,
        email: normalizedEmail
      });
      userCreatedOnServer = true;

      const existingCategories = await getUserRecords('taskCategories', newUserId);
      const existingNames = new Set(
        existingCategories.map((c) => (c.name || '').trim().toLowerCase())
      );

      for (let i = 0; i < DEFAULT_DEMO_CATEGORIES.length; i += 1) {
        const catName = DEFAULT_DEMO_CATEGORIES[i];
        if (!existingNames.has(catName.toLowerCase())) {
          await apiPost('/taskCategories', {
            id: `cat-${newUserId}-${i + 1}`,
            name: catName,
            userId: newUserId
          });
          existingNames.add(catName.toLowerCase());
        }
      }

      const newUser = {
        id: newUserId,
        name: trimmedName,
        email: normalizedEmail,
        password: regPassword
      };

      const updatedUsers = [...existingUsers, newUser];
      localStorage.setItem('lifepilot_users', JSON.stringify(updatedUsers));

      setSuccess('Account created successfully! Switching to sign in...');

      setTimeout(() => {
        setIsSubmitting(false);
        setLoginEmail(normalizedEmail);
        setLoginPassword('');
        handleSwitch('login');
        setSuccess('Account created! Please enter your password to sign in.');
      }, 1100);
    } catch (err) {
      if (userCreatedOnServer) {
        try {
          await apiDelete(`/users/${encodeURIComponent(newUserId)}`);
        } catch {
          void null;
        }
      }
      setError(
        err.message ||
          'Unable to initialize your account on JSON Server. Please make sure the server is running.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div
        className={`auth-drawer-overlay ${isOpen ? 'active' : ''}`}
        onClick={handleClose}
        aria-hidden={!isOpen}
      />

      <aside
        className={`auth-drawer-panel ${isOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === 'login' ? 'Sign in to LifePilot' : 'Register for LifePilot'
        }
      >
        <div className="auth-drawer-header">
          <div className="auth-drawer-brand">
            <div className="auth-drawer-logo">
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
            <span className="auth-drawer-brand-name">LifePilot</span>
          </div>

          <button
            type="button"
            className="auth-drawer-close"
            onClick={handleClose}
            aria-label="Close authentication panel"
          >
            ✕
          </button>
        </div>

        <div className="auth-drawer-body">
          {mode === 'login' ? (
            <div className="auth-drawer-form-wrap">
              <div className="auth-drawer-title-group">
                <h2 className="auth-drawer-title">Welcome back</h2>
                <p className="auth-drawer-subtitle">
                  Log in to continue to LifePilot.
                </p>
              </div>

              {error && (
                <div className="auth-drawer-alert error" role="alert">
                  <span>⚠️</span>
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="auth-drawer-alert success" role="status">
                  <span>✓</span>
                  <span>{success}</span>
                </div>
              )}

              <form
                onSubmit={handleLoginSubmit}
                className="auth-drawer-form"
                noValidate
              >
                <div className="auth-drawer-field">
                  <label htmlFor="drawer-login-email">Email Address</label>
                  <input
                    ref={emailInputRef}
                    id="drawer-login-email"
                    type="email"
                    placeholder="e.g. alex@example.com"
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="email"
                  />
                </div>

                <div className="auth-drawer-field">
                  <label htmlFor="drawer-login-password">Password</label>
                  <input
                    id="drawer-login-password"
                    type="password"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="current-password"
                  />
                </div>

                <button
                  type="submit"
                  className="auth-drawer-submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Signing in...' : 'Log In'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLoginEmail('aarav.verma@example.in');
                    setLoginPassword('password123');
                    setError('');
                  }}
                  style={{
                    width: '100%',
                    marginTop: '8px',
                    padding: '8px',
                    background: 'rgba(56, 189, 248, 0.08)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    borderRadius: '6px',
                    color: '#0284c7',
                    fontSize: '11.5px',
                    cursor: 'pointer',
                    fontWeight: 500
                  }}
                >
                  👤 Demo Account: Aarav Verma (Ludhiana) — Autofill
                </button>
              </form>

              <div className="auth-drawer-footer">
                <span>Don't have an account?</span>
                <button
                  type="button"
                  className="auth-drawer-switch-btn"
                  onClick={() => handleSwitch('register')}
                >
                  Register
                </button>
              </div>
            </div>
          ) : (
            <div className="auth-drawer-form-wrap">
              <div className="auth-drawer-title-group">
                <h2 className="auth-drawer-title">Create an account</h2>
                <p className="auth-drawer-subtitle">
                  Start organizing your life with LifePilot.
                </p>
              </div>

              {error && (
                <div className="auth-drawer-alert error" role="alert">
                  <span>⚠️</span>
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="auth-drawer-alert success" role="status">
                  <span>✓</span>
                  <span>{success}</span>
                </div>
              )}

              <form
                onSubmit={handleRegisterSubmit}
                className="auth-drawer-form"
                noValidate
              >
                <div className="auth-drawer-field">
                  <label htmlFor="drawer-reg-name">Full Name</label>
                  <input
                    ref={nameInputRef}
                    id="drawer-reg-name"
                    type="text"
                    placeholder="e.g. Alex Johnson"
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="name"
                  />
                </div>

                <div className="auth-drawer-field">
                  <label htmlFor="drawer-reg-email">Email Address</label>
                  <input
                    id="drawer-reg-email"
                    type="email"
                    placeholder="e.g. alex@example.com"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="email"
                  />
                </div>

                <div className="auth-drawer-field">
                  <label htmlFor="drawer-reg-password">
                    Password (6+ characters)
                  </label>
                  <input
                    id="drawer-reg-password"
                    type="password"
                    placeholder="Create a password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="new-password"
                  />
                </div>

                <div className="auth-drawer-field">
                  <label htmlFor="drawer-reg-confirm">Confirm Password</label>
                  <input
                    id="drawer-reg-confirm"
                    type="password"
                    placeholder="Re-enter your password"
                    value={regConfirmPassword}
                    onChange={(e) => {
                      setRegConfirmPassword(e.target.value);
                      setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="new-password"
                  />
                </div>

                <button
                  type="submit"
                  className="auth-drawer-submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Creating account...' : 'Create Account'}
                </button>
              </form>

              <div className="auth-drawer-footer">
                <span>Already have an account?</span>
                <button
                  type="button"
                  className="auth-drawer-switch-btn"
                  onClick={() => handleSwitch('login')}
                >
                  Login
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

export default AuthDrawer;
