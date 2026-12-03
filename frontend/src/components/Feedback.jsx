import { AlertCircle, LoaderCircle } from "lucide-react";

export function Loading({ label = "Loading verified data…" }) {
  return <div className="loading-state"><LoaderCircle className="spin" size={22} /><span>{label}</span></div>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="feedback-card error-state">
      <AlertCircle size={20} />
      <div><strong>Data could not be loaded</strong><p>{message}</p></div>
      {onRetry && <button className="button button-secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, message }) {
  return <div className="empty-state"><div className="empty-orbit">—</div><strong>{title}</strong><p>{message}</p></div>;
}
