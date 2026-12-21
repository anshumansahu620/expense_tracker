import { useEffect, useRef, useState } from 'react';
import { budgetApi } from '../api/client.js';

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

function formatPeriod(month, year) {
  const label = MONTHS[Number(month) - 1] || `Month ${month}`;
  return `${label} ${year}`;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export default function BudgetPage({ token, month, year, onUnauthorized, onDataChanged }) {
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    onUnauthorizedRef.current = onUnauthorized;
  }, [onUnauthorized]);

  const [amount, setAmount] = useState('');
  const [formMonth, setFormMonth] = useState(month);
  const [formYear, setFormYear] = useState(year);

  const [editingId, setEditingId] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editMonth, setEditMonth] = useState(month);
  const [editYear, setEditYear] = useState(year);

  const loadBudgets = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await budgetApi.getByMonth(token, month, year);
      setBudgets(data.budgets || []);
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
    budgetApi
      .getByMonth(token, month, year)
      .then((data) => {
        if (!active) return;
        setBudgets(data.budgets || []);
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
  }, [token, month, year]);

  const handleMonthReset = () => {
    setFormMonth(month);
    setFormYear(year);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const data = await budgetApi.create(token, {
        budget: Number(amount),
        month: Number(formMonth),
        year: Number(formYear),
      });
      setAmount('');
      setNotice(data.message || 'Budget added successfully');
      await loadBudgets();
      onDataChanged?.();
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
    setEditAmount(String(item.budget));
    setEditMonth(Number(item.month) || month);
    setEditYear(Number(item.year) || year);
    setError('');
    setNotice('');
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const data = await budgetApi.update(token, editingId, {
        budget: Number(editAmount),
        month: Number(editMonth),
        year: Number(editYear),
      });
      setEditingId(null);
      setNotice(data.message || 'Budget updated successfully');
      await loadBudgets();
      onDataChanged?.();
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

  const handleDelete = async (id) => {
    setError('');
    setNotice('');
    try {
      const data = await budgetApi.remove(token, id);
      setNotice(data.message || 'Budget deleted');
      await loadBudgets();
      onDataChanged?.();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err.message);
    }
  };

  const totalBudget = budgets.reduce((sum, item) => sum + Number(item.budget || 0), 0);

  return (
    <div className="page-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <h2>Set Monthly Budget</h2>
            <p className="muted">Define a spending limit for a specific month and year.</p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={handleMonthReset}>
            Use Selected Month
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {notice && <div className="alert alert-success">{notice}</div>}

        <form className="stack-form" onSubmit={handleCreate}>
          <label className="field">
            <span>Budget Amount</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 25000"
            />
          </label>
          <div className="two-col">
            <label className="field">
              <span>Month</span>
              <select
                value={formMonth}
                onChange={(e) => setFormMonth(Number(e.target.value))}
              >
                {MONTHS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Year</span>
              <input
                type="number"
                min="2000"
                max="2100"
                required
                value={formYear}
                onChange={(e) => setFormYear(Number(e.target.value) || year)}
              />
            </label>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Add Budget'}
          </button>
        </form>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>Active Budgets</h2>
            <p className="muted">
              {budgets.length} {budgets.length === 1 ? 'entry' : 'entries'} • Total{' '}
              <strong>{formatCurrency(totalBudget)}</strong>
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={loadBudgets} disabled={loading}>
            Refresh
          </button>
        </div>

        {loading && budgets.length === 0 ? (
          <p className="muted">Loading budgets...</p>
        ) : !loading && budgets.length === 0 ? (
          <div className="empty-state">No budgets set for this month yet.</div>
        ) : (
          <ul className={`item-list ${loading ? 'is-loading' : ''}`}>
            {budgets.map((item) => (
              <li key={item._id} className="item-row">
                {editingId === item._id ? (
                  <form className="stack-form full-width view-transition" onSubmit={handleUpdate}>
                    <div className="three-col">
                      <label className="field">
                        <span>Amount</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                        />
                      </label>
                      <label className="field">
                        <span>Month</span>
                        <select
                          value={editMonth}
                          onChange={(e) => setEditMonth(Number(e.target.value))}
                        >
                          {MONTHS.map((label, idx) => (
                            <option key={label} value={idx + 1}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>Year</span>
                        <input
                          type="number"
                          min="2000"
                          max="2100"
                          required
                          value={editYear}
                          onChange={(e) => setEditYear(Number(e.target.value) || year)}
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
                      <div className="item-title">{formatCurrency(item.budget)}</div>
                      <div className="item-sub">
                        {formatPeriod(item.month, item.year)}
                      </div>
                    </div>
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(item._id)}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
