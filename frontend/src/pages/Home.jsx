import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, BarChart3, Database, Flame, Map, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import { getHealth } from "../services/api.js";

const highlights = [
  { icon: Database, title: "Historical source data", text: "Explore USFS FPA-FOD wildfire records from 1992–2015. The interface does not invent incident locations or totals." },
  { icon: Sparkles, title: "Saved ML pipeline", text: "Submit discovery-time details to the existing scikit-learn pipeline for a natural-versus-human cause estimate." },
  { icon: BarChart3, title: "Evidence-led analytics", text: "Review cause, time, state, ownership and test-set model results from the project's available dataset and reports." },
];

export default function Home() {
  const [health, setHealth] = useState(null);
  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth({ status: "unavailable" }));
  }, []);

  return (
    <div className="home-page">
      <section className="hero-panel">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="pulse-dot" /> WILDFIRE CAUSE INTELLIGENCE</div>
          <h1>Turn incident data<br />into <em>clearer decisions.</em></h1>
          <p>Explore historical US wildfire records and estimate likely causes with the project's saved machine-learning pipeline.</p>
          <div className="hero-actions">
            <Link to="/dashboard" className="button button-primary">Explore dashboard <ArrowRight size={16} /></Link>
            <Link to="/predict" className="button button-quiet"><Sparkles size={16} /> Run a prediction</Link>
          </div>
          <div className="hero-meta"><ShieldCheck size={15} /> Real dataset records · Existing trained model · No simulated incidents</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orb-ring ring-one" /><div className="orb-ring ring-two" /><div className="orb-core"><Flame size={36} /></div>
          <div className="hero-coordinate coord-one"><span>FPA-FOD</span><strong>1992 — 2015</strong></div>
          <div className="hero-coordinate coord-two"><span>CLASSIFICATION</span><strong>Lightning / Human</strong></div>
          <div className="hero-art-caption">A focused view of wildfire patterns across the United States</div>
        </div>
      </section>

      <div className="connection-strip">
        <span className={`connection-indicator ${health?.status === "ok" ? "connected" : ""}`} />
        <span>{health?.status === "ok" ? "API connected" : health?.status === "unavailable" ? "API is not reachable" : "Checking API connection"}</span>
        {health?.status === "ok" && <span className="connection-details">Model {health.model_available ? "available" : "missing"} · Dataset {health.dataset_available ? "available" : "missing"}</span>}
        <span className="strip-spacer" />
        <Link to="/about">How this works <ArrowDownRight size={14} /></Link>
      </div>

      <section className="home-highlights">
        <div className="section-intro"><div className="eyebrow">A PRACTICAL WORKSPACE</div><h2>Built around the evidence</h2><p>Explore the data and model without obscuring where a number came from.</p></div>
        <div className="highlight-grid">
          {highlights.map(({ icon: Icon, title, text }, index) => (
            <article className="highlight-card" key={title}>
              <div className="highlight-number">0{index + 1}</div><div className="highlight-icon"><Icon size={19} /></div>
              <h3>{title}</h3><p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <div className="home-bottom-link"><Map size={16} /><span>Start with the map to inspect actual recorded fire locations.</span><Link to="/map">Open incident map <ArrowRight size={15} /></Link></div>
    </div>
  );
}
