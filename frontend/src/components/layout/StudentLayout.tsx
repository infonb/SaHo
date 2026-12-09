import { Outlet } from 'react-router-dom';
import Topbar from './Topbar';

export default function StudentLayout() {
  return (
    <div className="appShell">
      <Topbar title="My dashboard" dashboardPath="/student/dashboard" />
      <main className="layoutMain" style={{ marginLeft: 0, width: '100%' }}>
        <Outlet />
      </main>
    </div>
  );
}
