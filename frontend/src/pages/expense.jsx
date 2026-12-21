import { useEffect, useRef, useState } from 'react';
import { expenseApi } from '../api/client.js';

function formatCurrency(amount) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateInput(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonthRangeDefaults(month, year) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  return {
    from: formatDateInput(start),
    to: formatDateInput(end),
  };
}

const STATUS_META = {
  within_budget: { label: 'Within Budget', cls: 'badge-ok' },
  on_limit: { label: 'On Limit', cls: 'badge-warn' },
  over_budget: { label: 'Over Budget', cls: 'badge-danger' },
  no_budget: { label: 'No Budget Set', cls: 'badge-neutral' },
};

export default function ExpensePage({
  token,
  month,
  year,
  refreshKey,
  onUnauthorized,
  onNotificationChange,
}) {
  const [expenses, setExpenses] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [budgetAlert, setBudgetAlert] = useState(null);

  const [viewMode, setViewMode] = useState('month'); // 'month' | 'range'
  const [modeSlideDir, setModeSlideDir] = useState('none');
  const defaultRange = getMonthRangeDefaults(month, year);
  const [fromDate, setFromDate] = useState(defaultRange.from);
  const [toDate, setToDate] = useState(defaultRange.to);
  const [appliedRange, setAppliedRange] = useState(defaultRange);
  const [rangeTotal, setRangeTotal] = useState(0);

  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    onUnauthorizedRef.current = onUnauthorized;
  }, [onUnauthorized]);

  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editNote, setEditNote] = useState('');

  const loadExpensesAndComparison = async (mode = viewMode, range = appliedRange) => {
    setLoading(true);
    setError('');
    try {
      const listPromise =
        mode === 'range'
          ? expenseApi.getByRange(token, range.from, range.to)
          : expenseApi.getByMonth(token, month, year);
      const [listData, compareData] = await Promise.all([
        listPromise,
        expenseApi.compareMonthly(token, month, year),
      ]);
      setExpenses(listData.expenses || []);
      setRangeTotal(Number(listData.totalAmount || 0));
      setComparison(compareData);
    } catch (err) {
      if (err.status === 401) {
        onUnauthorizedRef.current();
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const listPromise =
      viewMode === 'range'
        ? expenseApi.getByRange(token, appliedRange.from, appliedRange.to)
        : expenseApi.getByMonth(token, month, year);

    Promise.all([listPromise, expenseApi.compareMonthly(token, month, year)])
      .then(([listData, compareData]) => {
        if (!active) return;
        setExpenses(listData.expenses || []);
        setRangeTotal(Number(listData.totalAmount || 0));
        setComparison(compareData);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          onUnauthorizedRef.current();
          return;
        }
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, month, year, refreshKey, viewMode, appliedRange]);

  const handleModeChange = (nextMode) => {
    if (nextMode === viewMode) return;
    setError('');
    setLoading(true);
    setModeSlideDir(nextMode === 'range' ? 'right' : 'left');
    setViewMode(nextMode);
  };

  const handleRangeSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!fromDate || !toDate) {
      setError('Please select both start and end dates.');
      return;
    }
    if (fromDate > toDate) {
      setError('Start date must be on or before end date.');
      return;
    }
    setLoading(true);
    setAppliedRange({ from: fromDate, to: toDate });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const data = await expenseApi.create(token, {
        title: title.trim(),
        price: Number(price),
        note: note.trim() || undefined,
      });
      setTitle('');
      setPrice('');
      setNote('');
      setNotice(data.message || 'Expense added successfully');
      if (data.notification) {
        setBudgetAlert(data.notification);
      }
      onNotificationChange?.();
      await loadExpensesAndComparison();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item._id);
    setEditTitle(item.title || '');
    setEditPrice(String(item.price ?? ''));
    setEditNote(item.note || '');
    setError('');
    setNotice('');
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const data = await expenseApi.update(token, editingId, {
        title: editTitle.trim(),
        price: Number(editPrice),
        note: editNote.trim(),
      });
      setEditingId(null);
      setNotice(data.message || 'Expense updated successfully');
      if (data.notification) {
        setBudgetAlert(data.notification);
      }
      onNotificationChange?.();
      await loadExpensesAndComparison();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const statusInfo = STATUS_META[comparison?.status] || STATUS_META.no_budget;
  const pct = comparison?.percentageUsed ?? 0;
  const barWidth = Math.min(Math.max(pct, 0), 100);

  return (
    <div className="expense-layout">
      <section className="summary-grid">
        <div className="stat-card">
          <span className="stat-label">Monthly Budget</span>
          <strong className="stat-value">{formatCurrency(comparison?.totalBudget)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Spent</span>
          <strong className="stat-value">{formatCurrency(comparison?.totalExpenses)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">
            {comparison?.overspentAmount > 0 ? 'Overspent' : 'Remaining'}
          </span>
          <strong
            className={`stat-value ${
              comparison?.overspentAmount > 0 ? 'text-danger' : 'text-ok'
            }`}
          >
            {comparison?.overspentAmount > 0
              ? formatCurrency(comparison.overspentAmount)
              : formatCurrency(comparison?.remainingBudget)}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Status</span>
          <div className="stat-status-row">
            <span className={`badge ${statusInfo.cls}`}>{statusInfo.label}</span>
            {comparison?.percentageUsed !== null && comparison?.percentageUsed !== undefined && (
              <span className="muted">{comparison.percentageUsed}% used</span>
            )}
          </div>
          <div className="progress-track" aria-hidden="true">
            <div
              className={`progress-fill ${
                comparison?.status === 'over_budget' ? 'fill-danger' : ''
              }`}
              style={{ width: `${barWidth}%` }}
            />
          </div>
        </div>
      </section>

      {budgetAlert && (
        <div
          className={`alert alert-banner ${
            budgetAlert.threshold >= 90 ? 'alert-error' : 'alert-warn'
          }`}
          role="status"
        >
          <div>
            <strong>Budget Alert ({budgetAlert.threshold}%):</strong> {budgetAlert.message}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setBudgetAlert(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="page-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2>Add Expense</h2>
              <p className="muted">Record a new expense for the current month.</p>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {notice && <div className="alert alert-success">{notice}</div>}

          <form className="stack-form" onSubmit={handleCreate}>
            <label className="field">
              <span>Title</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Groceries"
              />
            </label>
            <label className="field">
              <span>Amount</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 450"
              />
            </label>
            <label className="field">
              <span>Note (optional)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional details"
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Adding...' : 'Add Expense'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2>{viewMode === 'range' ? 'Expenses by Date Range' : 'Monthly Expenses'}</h2>
              <p className="muted">
                {expenses.length} {expenses.length === 1 ? 'item' : 'items'}
                {viewMode === 'range'
                  ? ` (${appliedRange.from} to ${appliedRange.to}) • Total ${formatCurrency(rangeTotal)}`
                  : ' logged this month'}
              </p>
            </div>
            <div className="btn-row">
              <div
                className="nav-tabs"
                role="tablist"
                aria-label="Expense view mode"
                style={{
                  '--tab-count': 2,
                  '--tab-index': viewMode === 'month' ? 0 : 1,
                }}
              >
                <span className="tab-slider-thumb" aria-hidden="true" />
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'month'}
                  className={`nav-btn ${viewMode === 'month' ? 'active' : ''}`}
                  onClick={() => handleModeChange('month')}
                >
                  This Month
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'range'}
                  className={`nav-btn ${viewMode === 'range' ? 'active' : ''}`}
                  onClick={() => handleModeChange('range')}
                >
                  Date Range
                </button>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => loadExpensesAndComparison()}
                disabled={loading}
              >
                Refresh
              </button>
            </div>
          </div>

          <div className={`collapsible ${viewMode === 'range' ? 'open' : ''}`} aria-hidden={viewMode !== 'range'}>
            <div className="collapsible-inner">
              <form className="range-filter-bar" onSubmit={handleRangeSubmit}>
                <label className="field">
                  <span>From</span>
                  <input
                    type="date"
                    required
                    disabled={viewMode !== 'range'}
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>To</span>
                  <input
                    type="date"
                    required
                    disabled={viewMode !== 'range'}
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </label>
                <button type="submit" className="btn btn-primary btn-sm" disabled={loading || viewMode !== 'range'}>
                  Apply
                </button>
              </form>
            </div>
          </div>

          <div
            key={viewMode}
            className={modeSlideDir !== 'none' ? `view-transition slide-${modeSlideDir}` : ''}
          >
            {loading && expenses.length === 0 ? (
              <p className="muted">Loading expenses...</p>
            ) : !loading && expenses.length === 0 ? (
              <div className="empty-state">
                {viewMode === 'range'
                  ? 'No expenses recorded in this date range.'
                  : 'No expenses recorded for this month yet.'}
              </div>
            ) : (
              <ul className={`item-list ${loading ? 'is-loading' : ''}`}>
                {expenses.map((item) => (
                  <li key={item._id} className="item-row">
                    {editingId === item._id ? (
                      <form className="stack-form full-width view-transition" onSubmit={handleUpdate}>
                        <div className="three-col">
                          <label className="field">
                            <span>Title</span>
                            <input
                              type="text"
                              required
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                            />
                          </label>
                          <label className="field">
                            <span>Amount</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              required
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                            />
                          </label>
                          <label className="field">
                            <span>Note</span>
                            <input
                              type="text"
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                            />
                          </label>
                        </div>
                        <div className="btn-row">
                          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div>
                          <div className="item-title">{item.title}</div>
                          <div className="item-sub">
                            {item.note ? `${item.note} • ` : ''}
                            {formatDateTime(item.createdAt)}
                          </div>
                        </div>
                        <div className="expense-right">
                          <strong className="expense-amount">{formatCurrency(item.price)}</strong>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => startEdit(item)}
                          >
                            Edit
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
