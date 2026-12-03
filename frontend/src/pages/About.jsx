import { ArrowUpRight, Database, GitBranch, Layers3, ShieldAlert, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";

const steps = [
  ["01", "Source data", "FPA-FOD SQLite records with known cause labels. The project cleaner drops unknown causes and invalid coordinates during training."],
  ["02", "Discovery-time features", "Date, hour, coordinates, state and land owner are transformed by the existing stateless feature builder."],
  ["03", "Saved pipeline", "The model artifact contains the existing feature transformation, preprocessing and selected classifier. Inference does not retrain."],
  ["04", "Estimated cause", "The API returns model probability scores for Lightning (class 1) and non-Lightning known causes (class 0)."],
];

export default function About() {
  return (
    <div className="page-enter">
      <PageHeader eyebrow="PROJECT / DOCUMENTATION" title="About this project" description="A full-stack interface for the existing US Wildfire Cause Prediction machine-learning project." />
      <section className="about-hero panel">
        <div className="about-icon"><Layers3 size={23} /></div>
        <div><div className="eyebrow">END-TO-END MACHINE LEARNING</div><h2>One existing model. A clearer way to explore it.</h2><p>This application keeps the project's trained pipeline and feature engineering intact, and adds a web interface for historical analytics, geographic exploration and saved predictions.</p></div>
        <a className="external-link" href="https://github.com/asifcodes12/ML-US-Wildfires-Project" target="_blank" rel="noreferrer">GitHub repository <ArrowUpRight size={15} /></a>
      </section>

      <section className="about-grid">
        <article className="panel about-section">
          <div className="panel-heading"><div><h2>How a prediction works</h2><p>Existing model inference flow</p></div><Sparkles size={18} className="section-icon" /></div>
          <div className="pipeline-steps">{steps.map(([number, title, text]) => <div className="pipeline-step" key={number}><span className="pipeline-number">{number}</span><div><h3>{title}</h3><p>{text}</p></div></div>)}</div>
        </article>
        <article className="panel about-section">
          <div className="panel-heading"><div><h2>Project stack</h2><p>Technologies already in use or added for this UI</p></div><GitBranch size={18} className="section-icon" /></div>
          <div className="stack-list">
            <div><span>Machine learning</span><strong>scikit-learn · XGBoost · pandas · joblib</strong></div>
            <div><span>Backend</span><strong>Python · FastAPI · Pydantic · SQLite</strong></div>
            <div><span>Frontend</span><strong>React · Vite · Axios · Recharts</strong></div>
            <div><span>Mapping</span><strong>Leaflet · OpenStreetMap</strong></div>
          </div>
        </article>
        <article className="panel about-section data-source-card">
          <div className="panel-heading"><div><h2>Dataset & scope</h2><p>Historical context, not live incident monitoring</p></div><Database size={18} className="section-icon" /></div>
          <p>Fire Program Analysis Fire-Occurrence Database (FPA-FOD), containing US wildfire records from 1992 through 2015. The local project stores the SQLite database under <code>dataset/</code>; the dataset file is not appropriate for source-control upload.</p>
          <ul><li>Training target: Lightning = natural; other known causes = human-related.</li><li>Training excludes “Missing/Undefined” and “Miscellaneous” cause labels.</li><li>The model uses discovery-time features; outcome features such as fire size and containment are excluded.</li><li>County is not part of the saved model's feature inputs.</li></ul>
        </article>
        <article className="panel about-section caution-card">
          <div className="panel-heading"><div><h2>Limitations & responsible use</h2><p>Context required for model estimates</p></div><ShieldAlert size={18} className="section-icon" /></div>
          <p>The existing project documents a random train/validation/test split, not a strict temporal or geographic holdout. Similar events can occur across splits, and performance may differ across time or region.</p>
          <p>The frontend labels returned scores as model estimates because probability calibration was not evaluated in the existing reports. Use the model for demonstration and exploration, not official investigations or emergency response.</p>
        </article>
      </section>
      <div className="about-cta"><div><strong>Explore the model against actual historical records.</strong><span>Browse reports or run a prediction using the saved pipeline.</span></div><Link to="/dashboard" className="button button-primary">Open dashboard <ArrowUpRight size={15} /></Link></div>
    </div>
  );
}
