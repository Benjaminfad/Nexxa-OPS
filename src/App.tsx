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
import { AuthProvider } from "@/components/auth/AuthProvider";
import AuthPage from "@/components/auth/AuthPage";
import RequireAuth, { RequireResponder } from "@/components/auth/RequireAuth";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage />} />
            <Route element={<RequireAuth />}>
              <Route element={<Layout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/incidents" element={<IncidentsListPage key="incidents" category="issue" />} />
                <Route path="/incidents/new" element={<RequireResponder><NewIncidentPage key="incident" category="issue" /></RequireResponder>} />
                <Route path="/incidents/:id" element={<IncidentDetailPage />} />
                <Route path="/requests" element={<IncidentsListPage key="requests" category="request" />} />
                <Route path="/requests/new" element={<RequireResponder><NewIncidentPage key="request" category="request" /></RequireResponder>} />
                <Route path="/requests/:id" element={<IncidentDetailPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/playbook" element={<PlaybookPage />} />
                <Route path="/how-to-use" element={<HowToUsePage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
