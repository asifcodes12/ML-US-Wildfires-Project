import { Suspense, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Loading } from "./Feedback.jsx";
import Sidebar from "./Sidebar.jsx";
import Topbar from "./Topbar.jsx";

export default function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && <button className="sidebar-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
      <div className="app-main">
        <Topbar onMenuClick={() => setMenuOpen((open) => !open)} />
        <main className="page-content" key={location.pathname}>
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="app-footer">
          <span>Wildfire Intelligence</span>
          <span>Historical data: USFS FPA-FOD · 1992–2015</span>
        </footer>
      </div>
    </div>
  );
}
