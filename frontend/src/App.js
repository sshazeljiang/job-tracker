import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import './App.css';

const API = 'http://localhost:3001/api/jobs';

const STATUS_META = {
  applied:             { label: 'Applied',             color: '#6B7FD7', bg: '#EEF1FF' },
  interview_scheduled: { label: 'Interview Scheduled', color: '#D97706', bg: '#FEF3C7' },
  interview_completed: { label: 'Interview Completed', color: '#7C3AED', bg: '#EDE9FE' },
  offer:               { label: 'Offer',               color: '#059669', bg: '#D1FAE5' },
  rejected:            { label: 'Rejected',            color: '#DC2626', bg: '#FEE2E2' },
};

const STATUSES = Object.keys(STATUS_META);

const THEMES = {
  minimal:   { label: '☀️  Clean Minimal',   cls: 'theme-minimal'   },
  dark:      { label: '🌙  Dark Mode',        cls: 'theme-dark'      },
  retro:     { label: '🖥️  Retro Terminal',   cls: 'theme-retro'     },
  editorial: { label: '📰  Editorial',        cls: 'theme-editorial' },
};

// ── Sankey layout (no external deps) ─────────────────────────────────────────
function buildSankey(jobs, width, height) {
  const counts = STATUSES.reduce((a, s) => { a[s] = 0; return a; }, {});
  jobs.forEach(j => { if (counts[j.status] !== undefined) counts[j.status]++; });
  const total = jobs.length;
  if (total === 0) return { nodes: [], links: [] };

  const pad = { l: 90, r: 90, t: 24, b: 24 };
  const nodeW = 16;
  const nodeGap = 12;

  // Columns 0-4
  const colDefs = [
    [{ id: 'source', label: 'All\nApplications', value: total }],
    [{ id: 'applied', label: 'Applied', value: counts.applied }],
    [{ id: 'interview_scheduled', label: 'Interview\nScheduled', value: counts.interview_scheduled }],
    [{ id: 'interview_completed', label: 'Interview\nCompleted', value: counts.interview_completed }],
    [
      { id: 'offer',    label: '🎉 Offer',    value: counts.offer    },
      { id: 'rejected', label: 'Rejected',     value: counts.rejected },
    ],
  ];

  const numCols = colDefs.length;
  const colSpacing = (width - pad.l - pad.r - nodeW) / (numCols - 1);
  const usableH = height - pad.t - pad.b;

  const nodeMap = {};
  colDefs.forEach((col, ci) => {
    const colTotal = col.reduce((s, n) => s + Math.max(n.value, 0.3), 0);
    const totalGaps = nodeGap * (col.length - 1);
    const availH = usableH - totalGaps;
    let y = pad.t;
    col.forEach(n => {
      const h = Math.max(8, (Math.max(n.value, 0.3) / colTotal) * availH);
      nodeMap[n.id] = { ...n, x: pad.l + ci * colSpacing, y, h, w: nodeW, col: ci };
      y += h + nodeGap;
    });
  });

  const rawLinks = [
    { source: 'source', target: 'applied',             value: counts.applied },
    { source: 'source', target: 'interview_scheduled', value: counts.interview_scheduled },
    { source: 'source', target: 'interview_completed', value: counts.interview_completed },
    { source: 'source', target: 'offer',               value: counts.offer },
    { source: 'source', target: 'rejected',            value: counts.rejected },
  ].filter(l => l.value > 0);

  const srcOff = {}, tgtOff = {};
  const links = rawLinks.map((l, i) => {
    const src = nodeMap[l.source], tgt = nodeMap[l.target];
    if (!src || !tgt) return null;
    if (!srcOff[l.source]) srcOff[l.source] = 0;
    if (!tgtOff[l.target]) tgtOff[l.target] = 0;
    const lhSrc = Math.max(2, (l.value / Math.max(src.value, 0.3)) * src.h);
    const lhTgt = Math.max(2, (l.value / Math.max(tgt.value, 0.3)) * tgt.h);
    const sy = src.y + srcOff[l.source];
    const ty = tgt.y + tgtOff[l.target];
    srcOff[l.source] += lhSrc;
    tgtOff[l.target] += lhTgt;
    const x1 = src.x + src.w, x2 = tgt.x, mx = (x1 + x2) / 2;
    const path = `M${x1},${sy} C${mx},${sy} ${mx},${ty} ${x2},${ty} L${x2},${ty+lhTgt} C${mx},${ty+lhTgt} ${mx},${sy+lhSrc} ${x1},${sy+lhSrc} Z`;
    return { ...l, path, color: STATUS_META[l.target]?.color || '#aaa', id: i };
  }).filter(Boolean);

  return { nodes: Object.values(nodeMap), links };
}

// ── Sankey Component ──────────────────────────────────────────────────────────
function SankeyDiagram({ jobs }) {
  const wrapRef = useRef(null);
  const [dims, setDims] = useState({ w: 700, h: 280 });
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth || 700;
      setDims({ w, h: Math.max(200, Math.min(320, w * 0.36)) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { nodes, links } = useMemo(() => buildSankey(jobs, dims.w, dims.h), [jobs, dims]);

  if (jobs.length === 0) {
    return <div ref={wrapRef} className="sankey-empty">Add applications to see the pipeline flow here.</div>;
  }

  return (
    <div ref={wrapRef} className="sankey-wrap">
      <svg width={dims.w} height={dims.h} style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          {links.map(l => (
            <linearGradient key={l.id} id={`sg-${l.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.3" />
              <stop offset="100%" stopColor={l.color} stopOpacity="0.6" />
            </linearGradient>
          ))}
        </defs>

        {links.map(l => (
          <path
            key={l.id}
            d={l.path}
            fill={hovered === l.id ? l.color : `url(#sg-${l.id})`}
            fillOpacity={hovered === l.id ? 0.5 : 1}
            className="sankey-link"
            onMouseEnter={() => setHovered(l.id)}
            onMouseLeave={() => setHovered(null)}
          >
            <title>{`${STATUS_META[l.target]?.label || l.target}: ${l.value}`}</title>
          </path>
        ))}

        {nodes.map(n => {
          const color = n.id === 'source' ? '#94a3b8' : (STATUS_META[n.id]?.color || '#94a3b8');
          const isLeft = n.col === 0;
          const isLast = n.col === 4;
          return (
            <g key={n.id}>
              <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={5} fill={color} className="sankey-node" />
              {n.label.split('\n').map((line, li, arr) => (
                <text
                  key={li}
                  x={isLeft ? n.x - 8 : n.x + n.w + 8}
                  y={n.y + n.h / 2 + (li - (arr.length - 1) / 2) * 13}
                  textAnchor={isLeft ? 'end' : 'start'}
                  dominantBaseline="middle"
                  className="sankey-label"
                >
                  {line}
                </text>
              ))}
              {n.value > 0 && (
                <text
                  x={n.x + n.w / 2} y={n.y + n.h / 2}
                  textAnchor="middle" dominantBaseline="middle"
                  className="sankey-value"
                >
                  {n.value}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── Status Badge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const m = STATUS_META[status] || {};
  return <span className="status-badge" style={{ color: m.color, background: m.bg }}>{m.label || status}</span>;
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Job Form ──────────────────────────────────────────────────────────────────
function JobForm({ initial, onSave, onCancel }) {
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    company: initial?.company || '',
    date: initial?.date || today,
    status: initial?.status || 'applied',
    notes: initial?.notes || '',
  });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  return (
    <form className="job-form" onSubmit={e => { e.preventDefault(); if (form.company.trim()) onSave(form); }}>
      <div className="form-row">
        <label>Company<span className="req">*</span></label>
        <input type="text" value={form.company} onChange={set('company')} placeholder="e.g. Acme Corp" required autoFocus />
      </div>
      <div className="form-row">
        <label>Application Date<span className="req">*</span></label>
        <input type="date" value={form.date} onChange={set('date')} required />
      </div>
      <div className="form-row">
        <label>Status<span className="req">*</span></label>
        <select value={form.status} onChange={set('status')}>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
        </select>
      </div>
      <div className="form-row">
        <label>Notes</label>
        <textarea value={form.notes} onChange={set('notes')} placeholder="Optional notes..." rows={3} />
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{initial ? 'Save Changes' : 'Add Application'}</button>
      </div>
    </form>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [jobs, setJobs]           = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [filterStatus, setFilter] = useState('all');
  const [search, setSearch]       = useState('');
  const [showAdd, setShowAdd]     = useState(false);
  const [editJob, setEditJob]     = useState(null);
  const [deleteJob, setDeleteJob] = useState(null);
  const [sort, setSort]           = useState({ key: 'date', dir: 'desc' });
  const [theme, setTheme]         = useState('minimal');

  const fetchJobs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(API);
      if (!res.ok) throw new Error();
      setJobs(await res.json());
      setError(null);
    } catch {
      setError('Could not connect to server. Make sure the backend is running on port 3001.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchJobs(); }, [fetchJobs]);

  const post   = async form => { await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }); setShowAdd(false); fetchJobs(); };
  const put    = async form => { await fetch(`${API}/${editJob.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }); setEditJob(null); fetchJobs(); };
  const del    = async ()   => { await fetch(`${API}/${deleteJob.id}`, { method: 'DELETE' }); setDeleteJob(null); fetchJobs(); };
  const toggleSort = key   => setSort(s => s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' });

  const counts   = STATUSES.reduce((a, s) => { a[s] = jobs.filter(j => j.status === s).length; return a; }, {});
  const filtered = jobs
    .filter(j => filterStatus === 'all' || j.status === filterStatus)
    .filter(j => j.company?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sort.dir === 'asc' ? (a[sort.key]||'').localeCompare(b[sort.key]||'') : (b[sort.key]||'').localeCompare(a[sort.key]||''));

  const Arrow = ({ col }) => <span className="sort-arrow">{sort.key === col ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : ' ↕'}</span>;

  return (
    <div className={`app ${THEMES[theme].cls}`}>

      {/* ── Header ── */}
      <header className="app-header">
        <div className="header-left">
          <h1 className="app-title">Job Tracker</h1>
          <p className="app-subtitle">{jobs.length} application{jobs.length !== 1 ? 's' : ''} tracked</p>
        </div>
        <div className="header-right">
          <div className="theme-picker">
            <span className="theme-picker-label">Style</span>
            <select className="theme-select" value={theme} onChange={e => setTheme(e.target.value)}>
              {Object.entries(THEMES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ Add Application</button>
        </div>
      </header>

      {/* ── Stats ── */}
      <div className="stats-bar">
        {STATUSES.map(s => (
          <div key={s} className="stat-chip" style={{ '--chip-color': STATUS_META[s].color, '--chip-bg': STATUS_META[s].bg }}>
            <span className="stat-count">{counts[s]}</span>
            <span className="stat-label">{STATUS_META[s].label}</span>
          </div>
        ))}
      </div>

      {/* ── Sankey ── */}
      <section className="sankey-section">
        <div className="section-heading">Application Pipeline</div>
        <SankeyDiagram jobs={jobs} />
      </section>

      {/* ── Toolbar ── */}
      <div className="toolbar">
        <input className="search-input" type="text" placeholder="Search companies…" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="filter-pills">
          <button className={`pill ${filterStatus === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All ({jobs.length})</button>
          {STATUSES.map(s => (
            <button key={s}
              className={`pill ${filterStatus === s ? 'active' : ''}`}
              style={filterStatus === s ? { background: STATUS_META[s].bg, color: STATUS_META[s].color, borderColor: STATUS_META[s].color } : {}}
              onClick={() => setFilter(filterStatus === s ? 'all' : s)}>
              {STATUS_META[s].label} ({counts[s]})
            </button>
          ))}
        </div>
      </div>

      {/* ── Table ── */}
      <div className="table-container">
        {loading ? <div className="empty-state">Loading…</div>
         : error  ? <div className="empty-state error">{error}</div>
         : filtered.length === 0 ? (
           <div className="empty-state">{jobs.length === 0 ? 'No applications yet. Add your first one!' : 'No results match your filter.'}</div>
         ) : (
          <table className="jobs-table">
            <thead><tr>
              <th className="sortable" onClick={() => toggleSort('company')}>Company <Arrow col="company"/></th>
              <th className="sortable" onClick={() => toggleSort('date')}>Date <Arrow col="date"/></th>
              <th className="sortable" onClick={() => toggleSort('status')}>Status <Arrow col="status"/></th>
              <th>Notes</th>
              <th>Actions</th>
            </tr></thead>
            <tbody>
              {filtered.map(job => (
                <tr key={job.id} className="job-row">
                  <td className="company-cell">{job.company}</td>
                  <td className="date-cell">{job.date}</td>
                  <td><StatusBadge status={job.status} /></td>
                  <td className="notes-cell">{job.notes || <span className="no-notes">—</span>}</td>
                  <td className="actions-cell">
                    <button className="icon-btn" onClick={() => setEditJob(job)} title="Edit">✏️</button>
                    <button className="icon-btn" onClick={() => setDeleteJob(job)} title="Delete">🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Modals ── */}
      {showAdd   && <Modal title="New Application"    onClose={() => setShowAdd(false)}  ><JobForm onSave={post} onCancel={() => setShowAdd(false)} /></Modal>}
      {editJob   && <Modal title="Edit Application"   onClose={() => setEditJob(null)}   ><JobForm initial={editJob} onSave={put} onCancel={() => setEditJob(null)} /></Modal>}
      {deleteJob && (
        <Modal title="Delete Application" onClose={() => setDeleteJob(null)}>
          <div className="confirm-body">
            <p>Are you sure you want to delete <strong>{deleteJob.company}</strong>? This cannot be undone.</p>
            <div className="form-actions">
              <button className="btn btn-ghost" onClick={() => setDeleteJob(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={del}>Delete</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
