import { useState } from 'react';
import { authApi } from '../api/client.js';

const AUTH_MODES = ['login', 'register', 'verify'];

export default function UserAuthPage({ onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'verify'
  const [slideDir, setSlideDir] = useState('none');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const updateMode = (nextMode) => {
    const prevIdx = AUTH_MODES.indexOf(mode);
    const nextIdx = AUTH_MODES.indexOf(nextMode);
    if (prevIdx !== nextIdx) {
      setSlideDir(nextIdx > prevIdx ? 'right' : 'left');
    }
    setMode(nextMode);
  };

  const switchMode = (nextMode) => {
    updateMode(nextMode);
    setError('');
    setNotice('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const data = await authApi.login({ email: email.trim(), password });
      onAuthSuccess({ token: data.token, user: data.user });
    } catch (err) {
      setError(err.message);
      if (err.status === 403) {
        setNotice('Your email is not verified yet. Enter your OTP below or request a new one.');
        updateMode('verify');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const data = await authApi.createAccount({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setNotice(data.message || 'Account created. Check your email for the OTP.');
      updateMode('verify');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const data = await authApi.verifyOtp({ email: email.trim(), otp: otp.trim() });
      setNotice(data.message || 'Account verified! You can sign in now.');
      setOtp('');
      updateMode('login');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email.trim()) {
      setError('Enter your email address first to resend the OTP.');
      return;
    }
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const data = await authApi.resendOtp({ email: email.trim() });
      setNotice(data.message || 'A new OTP was sent to your email.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="auth-header">
          <span className="eyebrow">Budget &amp; Expense Tracker</span>
          <h1>
            {mode === 'login' && 'Sign in'}
            {mode === 'register' && 'Create account'}
            {mode === 'verify' && 'Verify your email'}
          </h1>
          <p className="muted">
            {mode === 'login' && 'Access your monthly budgets and daily expenses.'}
            {mode === 'register' && 'Register with your email to start tracking spending.'}
            {mode === 'verify' && 'Enter the 6-digit OTP sent to your email address.'}
          </p>
        </div>

        <div
          className="tab-row"
          role="tablist"
          aria-label="Authentication mode"
          style={{
            '--tab-count': 3,
            '--tab-index': Math.max(0, AUTH_MODES.indexOf(mode)),
          }}
        >
          <span className="tab-slider-thumb" aria-hidden="true" />
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Create Account
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'verify' ? 'active' : ''}`}
            onClick={() => switchMode('verify')}
          >
            Verify OTP
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {notice && <div className="alert alert-success">{notice}</div>}

        <div
          key={mode}
          className={`view-transition ${slideDir !== 'none' ? `slide-${slideDir}` : ''}`}
        >
          {mode === 'login' && (
            <form className="stack-form" onSubmit={handleLogin}>
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form className="stack-form" onSubmit={handleRegister}>
              <label className="field">
                <span>Name</span>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </label>
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}

          {mode === 'verify' && (
            <form className="stack-form" onSubmit={handleVerifyOtp}>
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              <label className="field">
                <span>OTP Code</span>
                <input
                  type="text"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP"
                />
              </label>
              <div className="btn-row">
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Verifying...' : 'Verify OTP'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={loading}
                  onClick={handleResendOtp}
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
