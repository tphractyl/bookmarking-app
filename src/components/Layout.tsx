import { NavLink, Outlet } from 'react-router-dom';
import './Layout.css';

export default function Layout() {
  return (
    <div className="layout">
      <nav className="sidebar">
        <div className="sidebar-logo">
          <span className="sidebar-logo-dot" />
          Bookmarks
        </div>
        <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          Sessions
        </NavLink>
        <NavLink to="/visualize" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          Visualize
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          Settings
        </NavLink>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
