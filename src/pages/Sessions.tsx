import { useEffect, useState } from 'react';
import { getSessions, deleteSession, renameSession } from '../lib/db';
import type { Session } from '../lib/types';
import './Sessions.css';

export default function Sessions() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  useEffect(() => { load(); }, []);

  async function load() {
    try {
      setSessions(await getSessions());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this session?')) return;
    await deleteSession(id);
    setSessions(s => s.filter(x => x.id !== id));
  }

  async function handleRename(id: string) {
    if (!editName.trim()) return;
    await renameSession(id, editName.trim());
    setSessions(s => s.map(x => x.id === id ? { ...x, name: editName.trim() } : x));
    setEditingId(null);
  }

  function startEdit(s: Session) {
    setEditingId(s.id);
    setEditName(s.name);
  }

  if (loading) return <div className="page-center"><div className="spinner" /></div>;
  if (error) return <div className="page-center"><p className="error-text">{error}</p></div>;

  return (
    <div className="sessions-page">
      <header className="page-header">
        <h1 className="page-title">Sessions</h1>
        <p className="page-subtitle">{sessions.length} saved session{sessions.length !== 1 ? 's' : ''}</p>
      </header>

      {sessions.length === 0 ? (
        <div className="page-center">
          <p className="empty-text">No sessions yet. Use the Chrome extension to save your first session.</p>
        </div>
      ) : (
        <ul className="session-list">
          {sessions.map(s => (
            <li key={s.id} className="session-card">
              <div className="session-info">
                {editingId === s.id ? (
                  <form
                    className="rename-form"
                    onSubmit={e => { e.preventDefault(); handleRename(s.id); }}
                  >
                    <input
                      className="rename-input"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      autoFocus
                    />
                    <button type="submit" className="btn-sm btn-primary">Save</button>
                    <button type="button" className="btn-sm btn-ghost" onClick={() => setEditingId(null)}>Cancel</button>
                  </form>
                ) : (
                  <div className="session-name-row">
                    <span className="session-name">{s.name}</span>
                    <button className="btn-icon" onClick={() => startEdit(s)} title="Rename">✎</button>
                  </div>
                )}
                <div className="session-meta">
                  <span>{new Date(s.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="dot">·</span>
                  <span>{s.tab_count} tab{s.tab_count !== 1 ? 's' : ''}</span>
                </div>
              </div>
              <div className="session-actions">
                <button className="btn-sm btn-danger" onClick={() => handleDelete(s.id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
