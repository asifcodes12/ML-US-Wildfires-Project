import { useEffect, useState } from "react";
import { ArrowRight, Crosshair, MapPin, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import ChartPanel from "../components/ChartPanel.jsx";
import { ErrorState, Loading } from "../components/Feedback.jsx";
import PageHeader from "../components/PageHeader.jsx";
import WildfireMap from "../components/WildfireMap.jsx";
import { getWildfires } from "../services/api.js";

export default function MapPage() {
  const [records, setRecords] = useState([]);
  const [state, setState] = useState("");
  const [year, setYear] = useState("");
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const params = { limit: 1500 };
      if (state.trim()) params.state = state.trim().toUpperCase();
      if (year) params.year = Number(year);
      setRecords(await getWildfires(params));
    } catch (requestError) {
      setError(requestError.response?.data?.detail || requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function selectLocation(point) {
    const coordinates = { latitude: Number(point.latitude.toFixed(5)), longitude: Number(point.longitude.toFixed(5)) };
    setSelected(coordinates);
    localStorage.setItem("wildfire-selected-location", JSON.stringify(coordinates));
  }

  return (
    <div className="page-enter">
      <PageHeader eyebrow="FPA-FOD / GEOGRAPHIC EXPLORER" title="Incident map" description="Explore actual fire records and choose coordinates for a model estimate." actions={<button className="button button-secondary" onClick={load}><RefreshCw size={15} /> Refresh map</button>} />
      <ChartPanel title="Recorded wildfire locations" subtitle={`${records.length.toLocaleString()} source records shown · Click any point to choose coordinates`} action={<div className="map-legend"><span><i className="legend-lightning" /> Lightning</span><span><i className="legend-human" /> Human-caused</span></div>}>
        <div className="map-filters">
          <label className="filter-field"><span>State</span><input value={state} onChange={(event) => setState(event.target.value)} placeholder="All states" maxLength={2} /></label>
          <label className="filter-field"><span>Fire year</span><input value={year} onChange={(event) => setYear(event.target.value)} placeholder="All available years" type="number" min="1992" max="2015" /></label>
          <button className="button button-secondary" onClick={load}>Apply filters</button>
          <span className="map-limit-note">Showing up to 1,500 actual records</span>
        </div>
        {error ? <ErrorState message={error} onRetry={load} /> : loading ? <Loading label="Loading actual wildfire locations…" /> : <WildfireMap records={records} onSelect={selectLocation} height="560px" />}
      </ChartPanel>
      <div className="map-selection-row">
        <div className="selected-location"><Crosshair size={17} /><span>{selected ? <>Selected coordinates <strong>{selected.latitude}, {selected.longitude}</strong></> : "Click anywhere on the map to choose prediction coordinates."}</span></div>
        {selected && <Link to="/predict" className="button button-primary"><MapPin size={15} /> Use in prediction <ArrowRight size={15} /></Link>}
      </div>
      <p className="map-disclaimer">Markers show historical wildfire locations from the dataset. Clicking the map chooses a prediction point; the chosen point itself is not added as a historical fire.</p>
    </div>
  );
}
