import { useEffect, useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import ChartPanel from "../components/ChartPanel.jsx";
import { EmptyState, ErrorState, Loading } from "../components/Feedback.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import WildfireMap from "../components/WildfireMap.jsx";
import { getDashboard, getWildfires } from "../services/api.js";

const COLORS = ["#f3a43b", "#fa674e"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const tooltipStyle = { background: "#151d29", border: "1px solid #293342", borderRadius: 8, color: "#e8edf5" };

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [fires, setFires] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [dashboard, records] = await Promise.all([getDashboard(), getWildfires({ limit: 600 })]);
      setData(dashboard);
      setFires(records);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading) return <Loading label="Loading verified dataset and model reports…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const evaluation = data.model_evaluation;
  const monthly = data.monthly.map((item) => ({ ...item, label: MONTHS[item.month - 1] || String(item.month) }));
  const yearly = data.yearly.map((item) => ({ ...item, label: String(item.year) }));

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="WILDFIRE MONITORING / OVERVIEW"
        title="Wildfire intelligence"
        description="A data-grounded view of recorded fire causes, patterns and model performance."
        actions={<button className="button button-secondary" onClick={load}><RefreshCw size={15} /> Refresh data</button>}
      />
      {data.sample ? <div className="data-notice"><span className="notice-mark">i</span><spanSample><span><span>Sample</spanSample> data: this is the held-out test set (33,204 rows). The full 796 MB FPA-FOD dataset is not bundled on Vercel, so monthly/yearly/state counts are unavailable live.</span></div> : <div className="data-notice"><span className="notice-mark">i</span><span>Cause totals include records with a known cause; records marked "Missing/Undefined" or "Miscellaneous" are excluded from cause comparisons.</span></div>}
      <section className="stats-grid">
         <StatCard label="Total historical records" value={formatNumber(data.total_records)} note="All records in the available FPA-FOD database" variant="records" />
        <StatCard label="Natural · Lightning" value={formatNumber(data.natural_fires)} note={`${formatNumber(data.labeled_records)} records have a classifiable cause`} variant="natural" />
        <StatCard label="Human-caused" value={formatNumber(data.human_fires)} note="Known non-lightning causes" variant="human" />
        <article className="stat-card stat-model">
          <div className="stat-top"><div className="stat-icon icon-model"><span>ML</span></div><span className="model-badge">{evaluation?.available ? "EVALUATED" : "NO REPORT"}</span></div>
          <div className="stat-label">Saved model</div>
          <div className="stat-value stat-value-name">{evaluation?.model_name || "Unavailable"}</div>
          <div className="stat-note">{evaluation?.test_metrics?.roc_auc != null ? `Test ROC-AUC ${(evaluation.test_metrics.roc_auc * 100).toFixed(1)}%` : "Evaluation report not available"}</div>
        </article>
      </section>

      <section className="dashboard-charts">
        <ChartPanel title="Cause distribution" subtitle="Known causes in the source dataset">
          {data.cause_distribution.every((item) => !item.count) ? <EmptyState title="No classifiable cause records" message="The source data did not return known cause totals." /> : (
            <div className="cause-chart-wrap">
              <ResponsiveContainer width="58%" height={205}>
                <PieChart><Pie data={data.cause_distribution} dataKey="count" nameKey="cause" innerRadius={58} outerRadius={84} paddingAngle={4} stroke="none">
                  {data.cause_distribution.map((entry, index) => <Cell key={entry.cause} fill={COLORS[index]} />)}
                </Pie><Tooltip contentStyle={tooltipStyle} formatter={(value) => formatNumber(value)} /></PieChart>
              </ResponsiveContainer>
              <div className="cause-legend">
                {data.cause_distribution.map((item, index) => <div className="legend-row" key={item.cause}><i style={{ background: COLORS[index] }} /><span>{item.cause}</span><strong>{formatNumber(item.count)}</strong></div>)}
              </div>
            </div>
          )}
        </ChartPanel>
        <ChartPanel title="Wildfires by month" subtitle="Aggregated across all years with known causes" action={<span className="chart-period">12 MONTHS</span>}>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={235}>
              <LineChart data={monthly} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="#283342" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#8290a2", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatNumber(value)} />
                <Line type="monotone" dataKey="human" name="Human-caused" stroke={COLORS[1]} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="natural" name="Lightning" stroke={COLORS[0]} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </section>

      <section className="dashboard-bottom">
        <ChartPanel title="Yearly recorded fires" subtitle="Known causes by fire year" action={<Link className="text-link" to="/analytics">Full analytics <ArrowRight size={14} /></Link>}>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={235}>
              <AreaChart data={yearly} margin={{ top: 8, right: 10, bottom: 0, left: -12 }}>
                <defs><linearGradient id="fireGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fa674e" stopOpacity={0.3} /><stop offset="95%" stopColor="#fa674e" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="#283342" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} interval={3} />
                <YAxis tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatNumber(value)} />
                <Area type="monotone" dataKey="total" name="Known-cause records" stroke={COLORS[1]} strokeWidth={2} fill="url(#fireGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
        <ChartPanel title="Geographic distribution" subtitle={`${formatNumber(fires.length)} actual records shown`} action={<Link className="text-link" to="/map">Open full map <ArrowRight size={14} /></Link>}>
          {fires.length ? <WildfireMap records={fires} height="236px" /> : <EmptyState title="No mapped records" message="No actual source records were returned." />}
          <div className="map-legend"><span><i className="legend-lightning" /> Lightning</span><span><i className="legend-human" /> Human-caused</span></div>
        </ChartPanel>
      </section>
      <div className="model-footnote">Evaluation figures come from the saved model comparison report. Prediction scores are not calibrated and should not be treated as operational fire-cause determinations.</div>
    </div>
  );
}
