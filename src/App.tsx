import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/query";
import { I18nProvider } from "./lib/i18n";
import { ConnectionProvider } from "./lib/connection";
import { ToastProvider } from "./components/Toast";
import { AppShell } from "./components/AppShell";
import { Dashboard } from "./pages/Dashboard";

const NewJob = lazy(() => import("./pages/NewJob").then((m) => ({ default: m.NewJob })));
const JobDetail = lazy(() =>
  import("./pages/JobDetail").then((m) => ({ default: m.JobDetail })),
);
const Settings = lazy(() =>
  import("./pages/Settings").then((m) => ({ default: m.Settings })),
);

function RouteFallback() {
  return (
    <>
      <div className="skeleton h-24" />
      <div className="skeleton h-40" />
      <div className="skeleton h-64" />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ToastProvider>
          <ConnectionProvider>
            <HashRouter>
              <AppShell>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/new" element={<NewJob />} />
                    <Route path="/job/:id" element={<JobDetail />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </AppShell>
            </HashRouter>
          </ConnectionProvider>
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
