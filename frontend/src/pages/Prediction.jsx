import { useEffect, useState } from "react";
import { ArrowRight, Check, Flame, LoaderCircle, MapPin, Sparkles, Zap } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import WildfireMap from "../components/WildfireMap.jsx";
import { predictFire } from "../services/api.js";
const owners = ["MISSING/NOT SPECIFIED", "PRIVATE", "USFS", "BLM", "STATE", "STATE OR PRIVATE", "COUNTY", "MUNICIPAL/LOCAL", "BIA", "NPS", "FWS", "DOD", "OTHER FEDERAL", "BOR"];
const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"];
function savedLocation() { try { return JSON.parse(localStorage.getItem("wildfire-selected-location") || "null"); } catch { return null; } }
export default function Prediction() {
  const location = useLocation();
  const [form, setForm] = useState(() => { const saved = savedLocation(); return { latitude: location.state?.latitude ?? saved?.latitude ?? "", longitude: location.state?.longitude ?? saved?.longitude ?? "", discovery_date: "", discovery_time: "", state: "", owner: "", }; });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState("");
  useEffect(() => { if (location.state?.latitude != null && location.state?.longitude != null) { setForm((current) => ({ ...current, latitude: location.state.latitude, longitude: location.state.longitude })); } }, [location.state]);
  function update(event) { const { name, value } = event.target; setForm((current) => ({ ...current, [name]: value })); setError(""); setResult(null); }
  function selectFromMap(point) { setForm((current) => ({ ...current, latitude: Number(point.latitude).toFixed(4), longitude: Number(point.longitude).toFixed(4) })); setError(""); setResult(null); }
  async function searchCity(event) { event.preventDefault(); if (!search.trim()) return; setSearching(true); setSearchMsg(""); try { const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(search.trim())}&countrycodes=us&limit=1`, { headers: { Accept: "application/json" } }); const data = await res.json(); if (!data || !data.length) { setSearchMsg("Jagah nahi mili, dobara likho."); return; } setForm((current) => ({ ...current, latitude: Number(data[0].lat).toFixed(4), longitude: Number(data[0].lon).toFixed(4) })); setSearchMsg("Mil gayi: " + data[0].display_name); } catch { setSearchMsg("Search nahi ho saki, map par click karo."); } finally { setSearching(false); } }
  async function submit(event) { event.preventDefault(); setError(""); setResult(null); setLoading(true); try { const response = await predictFire({ discovery_date: form.discovery_date, hour: Number(form.discovery_time.split(":")[0]), latitude: Number(form.latitude), longitude: Number(form.longitude), state: form.state.trim().toUpperCase(), owner: form.owner, }); setResult(response); } catch (requestError) { setError(requestError.response?.data?.detail || requestError.message || "Prediction could not be completed."); } finally { setLoading(false); } }
  const natural = result?.likely_cause === "Natural (lightning)";
  const selectedRecords = form.latitude && form.longitude ? [{ id: "selected", latitude: Number(form.latitude), longitude: Number(form.longitude), cause_group: "natural", name: "Selected location", actual_cause: "Selected", year: "", state: form.state }] : [];
  return (
    <div className="page-enter">
      <PageHeader eyebrow="SAVED MODEL / INFERENCE" title="Cause prediction" description="Estimate likely cause from details available when a fire is discovered." />
      <div className="prediction-layout">
        <section className="panel prediction-form-panel">
          <div className="panel-heading"><div><h2>Incident details</h2><p>Enter discovery-time facts for the existing model pipeline.</p></div><div className="step-count">01 <span>/ 01</span></div></div>
          <form onSubmit={submit} className="prediction-form">
            <div className="form-section-label"><MapPin size={15} /> LOCATION</div>
            <div className="form-row"><label className="field"><span>Search city or place</span><input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. Yosemite, California" /><small>Naam likho, map khud wahan chala jayega</small></label><label className="field"><span>&nbsp;</span><button type="button" className="button button-primary" onClick={searchCity} disabled={searching}>{searching ? "Searching..." : "Search"}</button></label></div>
            {searchMsg && <p className="form-disclaimer">{searchMsg}</p>}
            <WildfireMap records={selectedRecords} onSelect={selectFromMap} height="320px" />
            <p className="form-disclaimer">Map par click karo, latitude aur longitude khud bhar jayenge. Country hamesha United States hai.</p>
            <div className="form-row">
              <label className="field"><span>Latitude</span><input name="latitude" type="number" step="any" min="15" max="72" value={form.latitude} onChange={update} placeholder="37.7749" required /><small>US bounds: 15 to 72</small></label>
              <label className="field"><span>Longitude</span><input name="longitude" type="number" step="any" min="-180" max="-60" value={form.longitude} onChange={update} placeholder="-122.4194" required /><small>US bounds: -180 to -60</small></label>
            </div>
            <div className="form-row">
              <label className="field"><span>Country</span><input type="text" value="United States" readOnly /><small>Project sirf USA ka hai</small></label>
              <label className="field"><span>State</span><select name="state" value={form.state} onChange={update} required><option value="">Select state</option>{US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select><small>State select karo</small></label>
            </div>
            <div className="form-row">
              <label className="field"><span>Land ownership</span><input name="owner" list="owner-options" value={form.owner} onChange={update} placeholder="e.g. PRIVATE" required /><datalist id="owner-options">{owners.map((owner) => <option key={owner} value={owner} />)}</datalist><small>Use a dataset ownership label where possible</small></label>
            </div>
            <div className="form-section-label form-section-spaced"><Sparkles size={15} /> DISCOVERY TIME</div>
            <div className="form-row">
              <label className="field"><span>Discovery date</span><input name="discovery_date" type="date" value={form.discovery_date} onChange={update} required /><small>Use the incident discovery date</small></label>
              <label className="field"><span>Discovery time</span><input name="discovery_time" type="time" value={form.discovery_time} onChange={update} required /><small>Model uses hour-level time features</small></label>
            </div>
            {error && <div className="form-error" role="alert"><span>!</span>{error}</div>}
            <button type="submit" className="button button-primary predict-button" disabled={loading}>{loading ? <><LoaderCircle className="spin" size={17} /> Running saved pipeline...</> : <>Generate estimate <ArrowRight size={16} /></>}</button>
            <p className="form-disclaimer">This estimate supports exploration only. It is not a substitute for an investigation or an official cause determination.</p>
          </form>
        </section>
        <aside className="prediction-aside">
          {result ? (
            <section className={`result-card ${natural ? "result-natural" : "result-human"}`}>
              <div className="result-topline"><span className="result-icon">{natural ? <Zap size={19} /> : <Flame size={19} />}</span><span>MODEL ESTIMATE</span><span className="result-saved"><Check size={13} /> SAVED</span></div>
              <div className="result-eyebrow">MOST LIKELY CAUSE</div>
              <h2>{result.likely_cause}</h2>
              <p>Based on the discovery details provided and the project's saved model.</p>
              <div className="probability-block">
                <div className="probability-row"><span><i className="legend-lightning" /> Natural · Lightning</span><strong>{(result.natural_probability * 100).toFixed(1)}%</strong></div>
                <div className="probability-track"><i className="probability-natural" style={{ width: `${result.natural_probability * 100}%` }} /></div>
                <div className="probability-row"><span><i className="legend-human" /> Human-caused</span><strong>{(result.human_probability * 100).toFixed(1)}%</strong></div>
                <div className="probability-track"><i className="probability-human" style={{ width: `${result.human_probability * 100}%` }} /></div>
              </div>
              <div className="probability-caveat">Model probability estimates are not calibrated; they should not be interpreted as verified real-world likelihoods.</div>
              <div className="result-footer">Prediction #{result.prediction_id} · {new Date(result.created_at).toLocaleString()}</div>
              <Link to="/history" className="button button-result">View prediction history <ArrowRight size={15} /></Link>
            </section>
          ) : (
            <section className="prediction-empty">
              <div className="prediction-empty-art"><div className="empty-ring"><div><Flame size={27} /></div></div></div>
              <div className="eyebrow">READY WHEN YOU ARE</div><h3>Prediction results<br />will appear here</h3>
              <p>Complete the incident details and run the saved model to view a cause estimate.</p>
              <div className="empty-points"><span><Check size={14} /> Existing trained pipeline</span><span><Check size={14} /> No model retraining</span><span><Check size={14} /> Result saved to history</span></div>
              <Link to="/map" className="text-link">Pick coordinates from the map <ArrowRight size={14} /></Link>
            </section>
          )}
          <div className="pipeline-note"><span className="pipeline-dot" /><div><strong>Pipeline status</strong><small>Model probabilities are exposed for transparency, but calibration has not been evaluated.</small></div></div>
        </aside>
      </div>
    </div>
  );
}
