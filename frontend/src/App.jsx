import { useEffect, useRef, useState } from 'react';
import { notificationApi } from './api/client.js';
import UserAuthPage from './pages/user.jsx';
import BudgetPage from './pages/budget.jsx';
import ExpensePage from './pages/expense.jsx';
import './App.css';

const SESSION_KEY = 'budget_app_session';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function loadSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export default function App() {
  const now = new Date();
  const [session, setSession] = useState(loadSavedSession);
  const [activeTab, setActiveTab] = useState('expenses'); // 'expenses' | 'budgets'
  const [tabSlideDir, setTabSlideDir] = useState('none');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [refreshKey, setRefreshKey] = useState(0);
  const [notifVersion, setNotifVersion] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifWrapRef = useRef(null);

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return;
    setTabSlideDir(nextTab === 'budgets' ? 'right' : 'left');
    setActiveTab(nextTab);
  };

  const handleAuthSuccess = (nextSession) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setNotifications([]);
    setUnreadCount(0);
    setNotifOpen(false);
  };

  useEffect(() => {
    if (!session?.token) return;
    let active = true;
    notificationApi
      .list(session.token)
      .then((data) => {
        if (!active) return;
        setNotifications(data.notifications || []);
        setUnreadCount(Number(data.unreadCount || 0));
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          localStorage.removeItem(SESSION_KEY);
          setSession(null);
        }
      });

    return () => {
      active = false;
    };
  }, [session?.token, notifVersion]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (event) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen]);

  const handleMarkRead = async (item) => {
    if (!session?.token || item.read) return;
    try {
      await notificationApi.markRead(session.token, item._id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  };

  const handleMarkAllRead = async () => {
    if (!session?.token || unreadCount === 0) return;
    try {
      await notificationApi.markAllRead(session.token);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  };

  if (!session) {
    return <UserAuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">Budget &amp; Expense Tracker</div>
          <span className="user-pill">{session.user?.name || session.user?.email}</span>
        </div>

        <div className="topbar-controls">
          <nav
            className="nav-tabs"
            aria-label="Main navigation"
            style={{
              '--tab-count': 2,
              '--tab-index': activeTab === 'expenses' ? 0 : 1,
            }}
          >
            <span className="tab-slider-thumb" aria-hidden="true" />
            <button
              type="button"
              className={`nav-btn ${activeTab === 'expenses' ? 'active' : ''}`}
              onClick={() => handleTabChange('expenses')}
            >
              Expenses
            </button>
            <button
              type="button"
              className={`nav-btn ${activeTab === 'budgets' ? 'active' : ''}`}
              onClick={() => handleTabChange('budgets')}
            >
              Budgets
            </button>
          </nav>

          <div className="period-picker">
            <select
              aria-label="Select month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {MONTHS.map((label, idx) => (
                <option key={label} value={idx + 1}>
                  {label}
                </option>
              ))}
            </select>
            <input
              aria-label="Select year"
              type="number"
              min="2000"
              max="2100"
              value={year}
              onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
              className="year-input"
            />
          </div>

          <div className="notif-wrap" ref={notifWrapRef}>
            <button
              type="button"
              className="btn btn-secondary btn-sm notif-btn"
              aria-label="Budget notifications"
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((open) => !open)}
            >
              <span>Alerts</span>
              {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
            </button>

            {notifOpen && (
              <div className="notif-panel view-transition" role="region" aria-label="Budget notifications">
                <div className="notif-panel-header">
                  <strong>Budget Alerts</strong>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleMarkAllRead}
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <p className="muted notif-empty">No budget threshold alerts yet.</p>
                ) : (
                  <ul className="notif-list">
                    {notifications.map((item) => (
                      <li
                        key={item._id}
                        className={`notif-item ${item.read ? 'is-read' : 'is-unread'}`}
                      >
                        <button
                          type="button"
                          className="notif-item-btn"
                          onClick={() => handleMarkRead(item)}
                        >
                          <div className="notif-item-top">
                            <span
                              className={`badge ${
                                item.threshold >= 90 ? 'badge-danger' : 'badge-warn'
                              }`}
                            >
                              {item.threshold}% used
                            </span>
                            <span className="item-sub">
                              {MONTHS[(item.month || 1) - 1]} {item.year}
                            </span>
                          </div>
                          <div className="notif-message">{item.message}</div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </header>

      <main className="main-content">
        <div
          key={activeTab}
          className={`view-transition ${tabSlideDir !== 'none' ? `slide-${tabSlideDir}` : ''}`}
        >
          {activeTab === 'expenses' ? (
            <ExpensePage
              token={session.token}
              month={month}
              year={year}
              refreshKey={refreshKey}
              onUnauthorized={handleLogout}
              onNotificationChange={() => setNotifVersion((v) => v + 1)}
            />
          ) : (
            <BudgetPage
              token={session.token}
              month={month}
              year={year}
              onUnauthorized={handleLogout}
              onDataChanged={() => {
                setRefreshKey((k) => k + 1);
                setNotifVersion((v) => v + 1);
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}
