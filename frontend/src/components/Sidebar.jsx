import {
  Activity,
  BarChart3,
  Flame,
  Home,
  Info,
  Map,
  Radar,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const links = [
  { to: "/", label: "Overview", icon: Home, end: true },
  { to: "/dashboard", label: "Dashboard", icon: Radar },
  { to: "/predict", label: "Cause prediction", icon: Sparkles },
  { to: "/map", label: "Incident map", icon: Map },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/history", label: "Prediction history", icon: ScrollText },
  { to: "/about", label: "About the project", icon: Info },
];

export default function Sidebar({ open, onNavigate }) {
  return (
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="brand">
        <div className="brand-mark"><Flame size={20} fill="currentColor" /></div>
        <div>
          <strong>EMBER<span> / INTELLIGENCE</span></strong>
          <small>WILDFIRE ANALYTICS</small>
        </div>
      </div>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
            {label === "Cause prediction" && <span className="nav-indicator" />}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-status"><span className="status-dot" /> Model workspace</div>
        <div className="sidebar-version"><Activity size={14} /> Data-driven · No simulated incidents</div>
      </div>
    </aside>
  );
}
