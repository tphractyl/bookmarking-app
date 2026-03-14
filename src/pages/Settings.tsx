import './Settings.css';

export default function Settings() {
  return (
    <div className="settings-page">
      <header className="page-header">
        <h1 className="page-title">Settings</h1>
      </header>

      <div className="settings-section">
        <h2 className="settings-heading">Connection</h2>
        <p className="settings-desc">
          This app reads data from Supabase. Configure the connection in your environment variables
          (<code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>).
        </p>
      </div>

      <div className="settings-section">
        <h2 className="settings-heading">Chrome Extension</h2>
        <p className="settings-desc">
          Sessions are created from the Chrome extension. Open Chrome, click the extension icon,
          go to the Bookmarks tab, and use <strong>Save Session</strong> to capture your open tabs.
        </p>
        <p className="settings-desc" style={{ marginTop: 8 }}>
          In the extension Settings tab, add your Supabase URL and anon key to enable cloud saving.
        </p>
      </div>
    </div>
  );
}
