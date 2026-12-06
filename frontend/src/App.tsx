import { Link, Route, Routes } from "react-router";

import { AppShell } from "./AppShell";
import { AuthGate } from "./features/auth/AuthGate";
import { ContactDetail } from "./features/contacts/ContactDetail";
import { ContactsPage } from "./features/contacts/ContactsPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { DealDetail } from "./features/deals/DealDetail";
import { DealsPage } from "./features/deals/DealsPage";
import { OrganizationDetail } from "./features/organizations/OrganizationDetail";
import { OrganizationsPage } from "./features/organizations/OrganizationsPage";
import { PipelinePage } from "./features/pipeline/PipelinePage";
import { EmptyState } from "./ui/common";

export function App() {
  return (
    <AuthGate>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="pipeline" element={<PipelinePage />} />
          <Route path="deals" element={<DealsPage />} />
          <Route path="deals/:id" element={<DealDetail />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="contacts/:id" element={<ContactDetail />} />
          <Route path="organizations" element={<OrganizationsPage />} />
          <Route path="organizations/:id" element={<OrganizationDetail />} />
          <Route
            path="*"
            element={
              <EmptyState title="Page not found">
                <Link className="link" to="/">
                  Go to the dashboard
                </Link>
              </EmptyState>
            }
          />
        </Route>
      </Routes>
    </AuthGate>
  );
}
