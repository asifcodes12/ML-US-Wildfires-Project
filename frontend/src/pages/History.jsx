import { useEffect, useState } from "react";
import { Clock3, Search, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, Loading } from "../components/Feedback.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { deleteHistory, getApiError, getHistory } from "../services/api.js";

export default function History() {
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [cause, setCause] = useState("");
  const [applied, setApplied] = useState({ search: "", cause: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(filters = applied) {
    setLoading(true);
    setError("");
    try {
      setRecords(await getHistory({ ...filters, limit: 500 }));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load({ search: "", cause: "" }); }, []);

  function applyFilters(event) {
    event.preventDefault();
    const filters = { search: search.trim(), cause };
    setApplied(filters);
    load(filters);
  }

  async function remove(id) {
    if (!window.confirm("Delete this prediction from your local history?")) return;
    try {
      await deleteHistory(id);
      setRecords((current) => current.filter((record) => record.id !== id));
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  return (
    <div className="page-enter">
      <PageHeader eyebrow="LOCAL DATABASE / MODEL OUTPUTS" title="Prediction history" description="A private, local record of predictions made through this application." actions={<Link to="/predict" className="button button-primary">New prediction</Link>} />
      <div className="history-notice"><Clock3 size={16} /><span>This list contains model predictions only. It is separate from historical wildfire records and is stored in the local SQLite database.</span></div>
      <section className="panel history-panel">
        <form className="history-toolbar" onSubmit={applyFilters}>
          <label className="history-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search state, cause, or coordinates" /><button type="submit" className="button button-secondary">Search</button></label>
          <label className="filter-field history-cause-filter"><span>Predicted cause</span><select value={cause} onChange={(event) => setCause(event.target.value)}><option value="">All causes</option><option value="Natural (lightning)">Natural · Lightning</option><option value="Human-caused">Human-caused</option></select></label>
        </form>
        {error && <ErrorState message={error} onRetry={() => load()} />}
        {loading ? <Loading label="Loading saved predictions…" /> : records.length === 0 ? (
          <EmptyState title="No saved predictions yet" message={applied.search || applied.cause ? "No history entries match these filters." : "Predictions you run will be stored here, separate from actual wildfire records."} />
        ) : (
          <div className="table-scroll">
            <table className="history-table">
              <thead><tr><th>Prediction</th><th>Incident date</th><th>Location</th><th>Land owner</th><th>Estimated cause</th><th>Created</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {records.map((record) => <tr key={record.id}>
                  <td><span className="prediction-id">#{record.id.toString().padStart(4, "0")}</span></td>
                  <td>{record.discovery_date} <small>{String(record.hour).padStart(2, "0")}:00</small></td>
                  <td><strong>{record.state}</strong><small>{Number(record.latitude).toFixed(3)}, {Number(record.longitude).toFixed(3)}</small></td>
                  <td>{record.owner}</td>
                  <td><span className={`cause-pill ${record.likely_cause === "Natural (lightning)" ? "pill-lightning" : "pill-human"}`}><i />{record.likely_cause}</span></td>
                  <td><span className="table-date">{new Date(record.created_at).toLocaleDateString()}</span><small>{new Date(record.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></td>
                  <td><button className="delete-button" onClick={() => remove(record.id)} aria-label={`Delete prediction ${record.id}`}><Trash2 size={16} /></button></td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
        {!loading && records.length > 0 && <div className="table-footer">Showing {records.length} saved prediction{records.length === 1 ? "" : "s"} · maximum 500</div>}
      </section>
    </div>
  );
}
