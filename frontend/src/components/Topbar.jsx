import { Menu, Search } from "lucide-react";
import { Link } from "react-router-dom";

export default function Topbar({ onMenuClick }) {
  return (
    <header className="topbar">
      <button className="icon-button mobile-menu" onClick={onMenuClick} aria-label="Open navigation"><Menu size={20} /></button>
      <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>US Wildfires</strong></div>
      <div className="topbar-actions">
        <Link to="/analytics" className="topbar-search"><Search size={16} /><span>Explore analytics</span><kbd>↗</kbd></Link>
        <span className="topbar-divider" />
        <div className="data-status"><span className="status-dot" /> Historical dataset</div>
        <div className="avatar" aria-label="Wildfire analytics">WA</div>
      </div>
    </header>
  );
}
