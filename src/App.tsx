/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { CreatePlayerPage } from './components/pages/CreatePlayerPage';
import { DashboardPage } from './components/pages/DashboardPage';
import { MyCareersPage } from './components/pages/MyCareersPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { SettingsPage } from './components/pages/SettingsPage';
import { RoadmapPlaceholder } from './components/ui/RoadmapPlaceholder';
import { getNavItem } from './constants/navigation';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CareerProvider } from './context/CareerContext';
import { NavSectionId } from './types/career';

function CareerModeRouter() {
  const { user, authReady } = useAuth();
  const [activeNav, setActiveNav] = useState<NavSectionId>('dashboard');

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#121316] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="font-display text-xl font-bold text-white tracking-tight">
            Career Mode
          </div>
          <div className="text-xs text-[#696F7D]">Connecting to workspace...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const renderContent = () => {
    switch (activeNav) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveNav} />;
      case 'my-careers':
        return <MyCareersPage onNavigate={setActiveNav} />;
      case 'create-player':
        return <CreatePlayerPage onNavigate={setActiveNav} />;
      case 'profile':
        return <ProfilePage onNavigate={setActiveNav} />;
      case 'settings':
        return <SettingsPage />;
      default: {
        const navItem = getNavItem(activeNav);
        return <RoadmapPlaceholder item={navItem} onNavigate={setActiveNav} />;
      }
    }
  };

  return (
    <CareerProvider>
      <AppShell activeNav={activeNav} onNavigate={setActiveNav}>
        {renderContent()}
      </AppShell>
    </CareerProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CareerModeRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
