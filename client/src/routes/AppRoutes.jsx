import { Navigate, Route, Routes } from 'react-router-dom';
import FoundationStatusPage from '../pages/FoundationStatusPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<FoundationStatusPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
