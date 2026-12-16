import { useState, useEffect } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { clearTasks } from '../../redux/tasksSlice';
import { ensureDemoCredentialsInitialized } from '../../utils/sampleData';
import './Auth.css';

function Login() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  useEffect(() => {
    ensureDemoCredentialsInitialized();
  }, []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeUser = localStorage.getItem('lifepilot_current_user');
  if (activeUser) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    let registeredUsers = [];
    try {
      const stored = localStorage.getItem('lifepilot_users');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          registeredUsers = parsed;
        }
      }
    } catch {
      registeredUsers = [];
    }

    if (registeredUsers.length === 0) {
      setError('No registered users found. Please register an account first.');
      return;
    }

    const normalizedEmail = trimmedEmail.toLowerCase();
    const matchedUser = registeredUsers.find(
      (u) =>
        (u.email || '').trim().toLowerCase() === normalizedEmail &&
        u.password === password
    );

    if (!matchedUser) {
      setError(
        'Invalid email or password. Please check your credentials and try again.'
      );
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
      const lastPage = localStorage.getItem('lifepilot_last_page');
      navigate(lastPage || '/dashboard');
    }, 1000);
  };

  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="auth-brand-logo">
          <svg
            width="24"
            height="24"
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
        <h1 className="auth-brand-title">LifePilot</h1>
        <p className="auth-brand-subtitle">Your life, organized in one place.</p>
      </header>

      <div className="auth-card">
        <h2 className="auth-card-title">Sign in to your account</h2>
        <p className="auth-card-desc">
          Enter your email and password to access your LifePilot dashboard.
        </p>

        {error && (
          <div className="auth-alert-error" role="alert">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="auth-alert-success" role="status">
            <span>✓</span>
            <span>{success}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="auth-form"
          noValidate
          style={{ marginTop: error || success ? '14px' : '0' }}
        >
          <div className="form-group">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              placeholder="e.g. alex@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              disabled={isSubmitting}
            />
          </div>

          <button
            type="submit"
            className="auth-btn-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => {
              setEmail('aarav.verma@example.in');
              setPassword('password123');
              setError('');
            }}
            style={{
              width: '100%',
              marginTop: '10px',
              padding: '8px',
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '6px',
              color: '#0284c7',
              fontSize: '12px',
              cursor: 'pointer',
              fontWeight: 500
            }}
          >
            👤 Demo Account: Aarav Verma (Ludhiana) — Autofill
          </button>
        </form>

        <div className="auth-footer-links">
          <div>
            Don't have an account? <Link to="/register">Create one here</Link>
          </div>
          <Link to="/" className="auth-back-link">
            ← Return to Welcome Page
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Login;
