import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MobileShellLayout } from '../views/layouts/MobileShellLayout';
import { AuthPage } from '../views/pages/AuthPage';
import { ResetPasswordPage } from '../views/pages/ResetPasswordPage';
import { HomePage } from '../views/pages/HomePage';
import { RidesPage } from '../views/pages/RidesPage';
import { RideFormationPage } from '../views/pages/RideFormationPage';
import { MileagePage } from '../views/pages/MileagePage';
import { ClubPage } from '../views/pages/ClubPage';
import { ProfilePage } from '../views/pages/ProfilePage';
import { SuperAdminPage } from '../views/pages/SuperAdminPage';
import { RequireAuth } from './RequireAuth';
import { RequireSuperAdmin } from './RequireSuperAdmin';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<MobileShellLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/rides" element={<RidesPage />} />
            <Route path="/rides/:rideId/formation" element={<RideFormationPage />} />
            <Route path="/mileage" element={<MileagePage />} />
            <Route path="/club" element={<ClubPage />} />
            <Route path="/profile" element={<ProfilePage />} />

            <Route element={<RequireSuperAdmin />}>
              <Route path="/superadmin" element={<SuperAdminPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
