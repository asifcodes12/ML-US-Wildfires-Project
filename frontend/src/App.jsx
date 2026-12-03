import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell.jsx";

const About = lazy(() => import("./pages/About.jsx"));
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const History = lazy(() => import("./pages/History.jsx"));
const Home = lazy(() => import("./pages/Home.jsx"));
const MapPage = lazy(() => import("./pages/MapPage.jsx"));
const Prediction = lazy(() => import("./pages/Prediction.jsx"));

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="predict" element={<Prediction />} />
        <Route path="map" element={<MapPage />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="history" element={<History />} />
        <Route path="about" element={<About />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
