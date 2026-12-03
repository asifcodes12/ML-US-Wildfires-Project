import { CircleMarker, MapContainer, Popup, TileLayer, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect?.({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    },
  });
  return null;
}

export default function WildfireMap({ records = [], onSelect, height = "500px" }) {
  return (
    <div className="map-frame" style={{ height }}>
      <MapContainer center={[39, -98]} zoom={4} minZoom={3} scrollWheelZoom className="leaflet-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onSelect={onSelect} />
        {records.map((fire) => (
          <CircleMarker
            key={fire.id}
            center={[fire.latitude, fire.longitude]}
            radius={5}
            pathOptions={{
              color: fire.cause_group === "natural" ? "#f5a623" : "#ff684d",
              fillColor: fire.cause_group === "natural" ? "#f5a623" : "#ff684d",
              fillOpacity: 0.74,
              weight: 1,
            }}
          >
            <Popup>
              <div className="map-popup">
                <strong>{fire.name || "Unnamed wildfire"}</strong>
                <span>{fire.actual_cause} · {fire.year}</span>
                <span>{fire.state} · {Number(fire.latitude).toFixed(3)}, {Number(fire.longitude).toFixed(3)}</span>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
