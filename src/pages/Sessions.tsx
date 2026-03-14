import { useEffect, useState, useCallback } from 'react';
import { getSessions, deleteSession, renameSession, searchBookmarks, getRecentBookmarks } from '../lib/db';
import type { Session, SearchResult } from '../lib/types';
import './Sessions.css';

export default function Sessions() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [recentBookmarks, setRecentBookmarks] = useState<SearchResult[]>([]);

  useEffect(() => { load(); getRecentBookmarks().then(setRecentBookmarks).catch(() => {}); }, []);

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim()) { setSearchResults(null); return; }
    const id = setTimeout(async () => {
      setSearchLoading(true);
      try {
        setSearchResults(await searchBookmarks(searchQuery.trim()));
      } catch {
        // silent fail
      } finally {
        setSearchLoading(false);
      }
    }, 350);
    return () => clearTimeout(id);
  }, [searchQuery]);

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

  // Group search results by session
  const groupedResults = useCallback(() => {
    if (!searchResults) return [];
    const map = new Map<string, { session: SearchResult['categories']['sessions']; results: SearchResult[] }>();
    for (const r of searchResults) {
      const sid = r.categories.sessions.id;
      if (!map.has(sid)) map.set(sid, { session: r.categories.sessions, results: [] });
      map.get(sid)!.results.push(r);
    }
    return Array.from(map.values());
  }, [searchResults]);

  if (loading) return <div className="page-center"><div className="spinner" /></div>;
  if (error) return <div className="page-center"><p className="error-text">{error}</p></div>;

  return (
    <div className="sessions-page">
      <header className="page-header">
        <h1 className="page-title">Sessions</h1>
        <p className="page-subtitle">{sessions.length} saved session{sessions.length !== 1 ? 's' : ''}</p>
      </header>

      <div className="search-bar">
        <input
          className="search-input"
          type="search"
          placeholder="Search bookmarks across all sessions…"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      {searchQuery.trim() ? (
        <div className="search-results">
          {searchLoading && <div className="page-center"><div className="spinner" /></div>}
          {!searchLoading && searchResults !== null && searchResults.length === 0 && (
            <p className="empty-text">No bookmarks found for "{searchQuery}".</p>
          )}
          {!searchLoading && groupedResults().map(({ session, results }) => (
            <div key={session.id} className="search-group">
              <div className="search-group-header">
                <span className="search-group-name">{session.name}</span>
                <span className="search-group-date">{new Date(session.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              </div>
              <ul className="search-result-list">
                {results.map(r => (
                  <li key={r.id} className="search-result-item">
                    <div className="search-result-meta">{r.categories.name}</div>
                    <a className="search-result-title" href={r.url} target="_blank" rel="noopener noreferrer">
                      {r.favicon && <img className="search-result-favicon" src={r.favicon} alt="" onError={e => (e.currentTarget.style.display = 'none')} />}
                      {r.title || r.url}
                    </a>
                    <div className="search-result-url">{r.url}</div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <>
          {recentBookmarks.length > 0 && (
            <section className="recent-section">
              <h2 className="section-title">Recently Saved</h2>
              <ul className="recent-list">
                {recentBookmarks.map(r => (
                  <li key={r.id} className="recent-item">
                    {r.favicon && <img className="search-result-favicon" src={r.favicon} alt="" onError={e => (e.currentTarget.style.display = 'none')} />}
                    <div className="recent-item-body">
                      <a className="recent-item-title" href={r.url} target="_blank" rel="noopener noreferrer">{r.title || r.url}</a>
                      <div className="recent-item-meta">
                        <span>{r.categories.sessions.name}</span>
                        <span className="dot">·</span>
                        <span>{r.categories.name}</span>
                        <span className="dot">·</span>
                        <span>{new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {sessions.length === 0 ? (
            <div className="page-center">
              <p className="empty-text">No sessions yet. Use the Chrome extension to save your first session.</p>
            </div>
          ) : (
            <>
              <h2 className="section-title">All Sessions</h2>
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
            </>
          )}
        </>
      )}
    </div>
  );
}
