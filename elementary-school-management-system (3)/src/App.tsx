import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Layout } from "@/components/Layout";
import { Login } from "@/pages/Login";
import { Dashboard } from "@/pages/Dashboard";
import { ResourcePage } from "@/pages/ResourcePage";
import { useConfigs } from "@/pages/configs";
import { Attendance } from "@/pages/Attendance";
import { Grades } from "@/pages/Grades";
import { ReportCards } from "@/pages/ReportCards";
import { Finance } from "@/pages/Finance";
import { Messages } from "@/pages/Messages";
import { Reports } from "@/pages/Reports";
import { Children, AtRisk, AuditLog, Settings } from "@/pages/Misc";

function Resource({ name }: { name: string }) {
  const configs = useConfigs();
  return <ResourcePage config={configs[name]} />;
}

export default function App() {
  const { user, loading } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={user ? <Layout /> : <Navigate to="/login" replace />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="students" element={<Resource name="students" />} />
        <Route path="teachers" element={<Resource name="teachers" />} />
        <Route path="staff" element={<Resource name="staff" />} />
        <Route path="classes" element={<Resource name="classes" />} />
        <Route path="subjects" element={<Resource name="subjects" />} />
        <Route path="academic-years" element={<Resource name="academic-years" />} />
        <Route path="timetable" element={<Resource name="timetable" />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="grades" element={<Grades />} />
        <Route path="exams" element={<Resource name="exams" />} />
        <Route path="homework" element={<Resource name="homework" />} />
        <Route path="report-cards" element={<ReportCards />} />
        <Route path="finance" element={<Finance />} />
        <Route path="discipline" element={<Resource name="discipline" />} />
        <Route path="counseling" element={<Resource name="counseling" />} />
        <Route path="announcements" element={<Resource name="announcements" />} />
        <Route path="library" element={<Resource name="library" />} />
        <Route path="transport" element={<Resource name="transport" />} />
        <Route path="users" element={<Resource name="users" />} />
        <Route path="tickets" element={<Resource name="tickets" />} />
        <Route path="schools" element={<Resource name="schools" />} />
        <Route path="plans" element={<Resource name="plans" />} />
        <Route path="subscriptions" element={<Resource name="subscriptions" />} />
        <Route path="reports" element={<Reports />} />
        <Route path="messages" element={<Messages />} />
        <Route path="children" element={<Children />} />
        <Route path="at-risk" element={<AtRisk />} />
        <Route path="audit" element={<AuditLog />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="/" element={<Navigate to="/app/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/app/dashboard" replace />} />
    </Routes>
  );
}
