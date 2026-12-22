import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MobileShellLayout } from '../views/layouts/MobileShellLayout';
import { HomePage } from '../views/pages/HomePage';
import { RidesPage } from '../views/pages/RidesPage';
import { MileagePage } from '../views/pages/MileagePage';
import { ClubPage } from '../views/pages/ClubPage';
import { ProfilePage } from '../views/pages/ProfilePage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MobileShellLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/rides" element={<RidesPage />} />
          <Route path="/mileage" element={<MileagePage />} />
          <Route path="/club" element={<ClubPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
