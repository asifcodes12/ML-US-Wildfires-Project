import { ArrowDownRight, ArrowUpRight, Database, Flame, Zap } from "lucide-react";

const icons = { records: Database, natural: Zap, human: Flame };

export default function StatCard({ label, value, note, variant = "records", trend }) {
  const Icon = icons[variant] || Database;
  return (
    <article className={`stat-card stat-${variant}`}>
      <div className="stat-top">
        <div className={`stat-icon icon-${variant}`}><Icon size={18} /></div>
        {trend && <span className={`stat-trend ${trend.direction === "up" ? "trend-up" : "trend-down"}`}>{trend.direction === "up" ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{trend.value}</span>}
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </article>
  );
}
