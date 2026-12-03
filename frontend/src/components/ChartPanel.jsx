export default function ChartPanel({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={`panel chart-panel ${className}`}>
      <div className="panel-heading">
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        {action && <div className="panel-action">{action}</div>}
      </div>
      {children}
    </section>
  );
}
