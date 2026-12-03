import { useEffect, useState } from "react";
import { ArrowRight, Info } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import ChartPanel from "../components/ChartPanel.jsx";
import { EmptyState, ErrorState, Loading } from "../components/Feedback.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { getAnalytics } from "../services/api.js";

const COLORS = { natural: "#f3a43b", human: "#fa674e" };
const tooltipStyle = { background: "#151d29", border: "1px solid #293342", borderRadius: 8, color: "#e8edf5" };
const metricLabels = { accuracy: "Accuracy", precision: "Precision", recall: "Recall", f1: "F1-score", roc_auc: "ROC-AUC", pr_auc: "PR-AUC" };

function MetricValue({ value }) {
  return value == null ? "—" : `${(value * 100).toFixed(1)}%`;
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await getAnalytics());
    } catch (requestError) {
      setError(requestError.response?.data?.detail || requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);
  if (loading) return <Loading label="Loading source data and evaluation reports…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const evaluation = data.model_evaluation;
  const metrics = evaluation?.test_metrics || {};
  const stateData = data.states.slice(0, 12);
  const ownerData = data.ownership.slice(0, 10);
  const confusion = evaluation?.confusion_matrix;

  return (
    <div className="page-enter">
      <PageHeader eyebrow="SOURCE DATA / MODEL EVALUATION" title="Analytics" description="Historical cause patterns and the saved model's available test-set evaluation." />
      {data.sample ? <div className="data-notice"><Info size={15} /><span>Sample data: this is the held-out test set (33,204) rows. The full 796 MB FPA-FOD dataset is not bundled on Vercel, so monthly/yearly/state counts are unavailable live.</span></div>
       : <div className="data-notice"><Info size={15} /><span>Counts use known-cause source records. "Human-caused" groups every known non-lightning cause; unknown and miscellaneous labels are excluded.</span></div>}<section className="analytics-overview">
        <div className="analytics-overview-copy"><div className="eyebrow">DATASET SNAPSHOT</div><h2>{data.labeled_records.toLocaleString()} <span>classifiable records</span></h2><p>of {data.total_records.toLocaleString()} total records · FPA-FOD 1992–2015</p></div>
        <div className="analytics-overview-stat"><span>Natural · Lightning</span><strong>{data.natural_fires.toLocaleString()}</strong></div>
        <div className="analytics-overview-stat"><span>Human-caused</span><strong>{data.human_fires.toLocaleString()}</strong></div>
      </section>

      <section className="analytics-grid">
        <ChartPanel title="Natural vs human" subtitle="Distribution of known causes">
          <div className="chart-box chart-box-tall">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.cause_distribution} margin={{ top: 16, right: 12, bottom: 8, left: 4 }}>
                <CartesianGrid stroke="#283342" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="cause" tick={{ fill: "#a7b2c1", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => value.toLocaleString()} />
                <Bar dataKey="count" name="Known-cause records" radius={[5, 5, 0, 0]}>{data.cause_distribution.map((_, index) => <Cell key={index} fill={index === 0 ? COLORS.natural : COLORS.human} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
        <ChartPanel title="Wildfires by month" subtitle="All years combined · known causes">
          <div className="chart-box chart-box-tall">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.monthly.map((item) => ({ ...item, month: new Date(2000, item.month - 1).toLocaleString("en-US", { month: "short" }) }))} margin={{ top: 16, right: 8, bottom: 8, left: -12 }}>
                <CartesianGrid stroke="#283342" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => value.toLocaleString()} />
                <Legend wrapperStyle={{ color: "#a7b2c1", fontSize: 11 }} />
                <Bar dataKey="natural" name="Lightning" stackId="a" fill={COLORS.natural} />
                <Bar dataKey="human" name="Human-caused" stackId="a" fill={COLORS.human} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
        <ChartPanel title="Yearly recorded fires" subtitle="Records per discovery year">
          <div className="chart-box chart-box-tall">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={data.yearly} margin={{ top: 16, right: 10, bottom: 8, left: -12 }}>
                <CartesianGrid stroke="#283342" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="year" tick={{ fill: "#8290a2", fontSize: 9 }} axisLine={false} tickLine={false} interval={2} />
                <YAxis tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => value.toLocaleString()} />
                <Bar dataKey="total" name="Known-cause records" fill={COLORS.human} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
        <ChartPanel title="State-wise wildfire records" subtitle="Top states by known-cause records">
          <div className="chart-box chart-box-tall">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={stateData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#283342" strokeDasharray="3 5" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <YAxis type="category" dataKey="state" tick={{ fill: "#a7b2c1", fontSize: 11 }} axisLine={false} tickLine={false} width={34} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => value.toLocaleString()} />
                <Legend wrapperStyle={{ color: "#a7b2c1", fontSize: 11 }} />
                <Bar dataKey="natural" name="Lightning" stackId="a" fill={COLORS.natural} />
                <Bar dataKey="human" name="Human-caused" stackId="a" fill={COLORS.human} radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
        <ChartPanel title="Land ownership" subtitle="Known-cause records by owner description">
          <div className="chart-box chart-box-tall">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={ownerData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 8 }}>
                <CartesianGrid stroke="#283342" strokeDasharray="3 5" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#8290a2", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <YAxis type="category" dataKey="owner" tick={{ fill: "#a7b2c1", fontSize: 10 }} axisLine={false} tickLine={false} width={98} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => value.toLocaleString()} />
                <Bar dataKey="total" name="Known-cause records" fill="#e88939" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </section>

      <section className="model-evaluation-section">
        <ChartPanel title="Model performance" subtitle={evaluation?.available ? `Saved ${evaluation.model_name} · held-out test results in the existing comparison report` : "No model evaluation report is available"}>
          {evaluation?.available ? (
            <div className="evaluation-layout">
              <div className="metric-grid">
                {Object.entries(metricLabels).map(([key, label]) => <div className="metric-tile" key={key}><span>{label}</span><strong><MetricValue value={metrics[key]} /></strong></div>)}
              </div>
              <div className="confusion-wrap">
                <h3>Confusion matrix <span>Actual rows · Predicted columns</span></h3>
                {confusion ? (
                  <div className="confusion-matrix">
                    <div className="matrix-axis matrix-predicted">PREDICTED</div><div className="matrix-axis matrix-actual">ACTUAL</div>
                    <span className="matrix-label label-natural">Human</span><span className="matrix-label label-lightning">Lightning</span>
                    <span className="matrix-row-label row-human">Human</span><div className="matrix-cell matrix-correct cell-tn">{confusion[0][0].toLocaleString()}</div><div className="matrix-cell cell-fp">{confusion[0][1].toLocaleString()}</div>
                    <span className="matrix-row-label row-lightning">Lightning</span><div className="matrix-cell cell-fn">{confusion[1][0].toLocaleString()}</div><div className="matrix-cell matrix-correct cell-tp">{confusion[1][1].toLocaleString()}</div>
                  </div>
                ) : <EmptyState title="Confusion matrix unavailable" message="The evaluation report does not include matrix counts." />}
              </div>
            </div>
          ) : <EmptyState title="No evaluation report found" message="Train or restore the project's evaluation reports to display model metrics." />}
        </ChartPanel>
      </section>
      <div className="analytics-footnote">These metrics describe the model's reported hold-out evaluation, not guaranteed performance in a different region or time period. <Link to="/about">Read the model limitations <ArrowRight size={13} /></Link></div>
    </div>
  );
}
