import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import Layout from "@/components/layout/Layout";
import DashboardPage from "@/pages/DashboardPage";
import IncidentsListPage from "@/pages/incidents/IncidentsListPage";
import IncidentDetailPage from "@/pages/incidents/IncidentDetailPage";
import NewIncidentPage from "@/pages/incidents/NewIncidentPage";
import AnalyticsPage from "@/pages/analytics/AnalyticsPage";
import PlaybookPage from "@/pages/playbook/PlaybookPage";
import HowToUsePage from "@/pages/help/HowToUsePage";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/incidents" element={<IncidentsListPage />} />
            <Route path="/incidents/new" element={<NewIncidentPage />} />
            <Route path="/incidents/:id" element={<IncidentDetailPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/playbook" element={<PlaybookPage />} />
            <Route path="/how-to-use" element={<HowToUsePage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
