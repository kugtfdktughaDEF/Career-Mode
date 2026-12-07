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
import { DevelopmentPage } from './components/pages/DevelopmentPage';
import { GameCenterPage } from './components/pages/GameCenterPage';
import { GameDetailsPage } from './components/pages/GameDetailsPage';
import { MyCareersPage } from './components/pages/MyCareersPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { SettingsPage } from './components/pages/SettingsPage';
import { StatisticsPage } from './components/pages/StatisticsPage';
import { RoadmapPlaceholder } from './components/ui/RoadmapPlaceholder';
import { getNavItem } from './constants/navigation';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CareerProvider } from './context/CareerContext';
import { NavSectionId } from './types/career';

function CareerModeRouter() {
  const { user, authReady } = useAuth();
  const [activeNav, setActiveNav] = useState<NavSectionId>('dashboard');
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);

  const handleNavigate = (id: NavSectionId) => {
    setSelectedGameId(null);
    setActiveNav(id);
  };

  const handleSelectGame = (gameId: string) => {
    setSelectedGameId(gameId);
    setActiveNav('play');
  };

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
        return <DashboardPage onNavigate={handleNavigate} onSelectGame={handleSelectGame} />;
      case 'my-careers':
        return <MyCareersPage onNavigate={handleNavigate} />;
      case 'create-player':
        return <CreatePlayerPage onNavigate={handleNavigate} />;
      case 'play':
        if (selectedGameId) {
          return (
            <GameDetailsPage
              gameId={selectedGameId}
              onBack={() => setSelectedGameId(null)}
            />
          );
        }
        return <GameCenterPage onNavigate={handleNavigate} onSelectGame={handleSelectGame} />;
      case 'development':
        return <DevelopmentPage onNavigate={handleNavigate} />;
      case 'statistics':
        return <StatisticsPage onNavigate={handleNavigate} onSelectGame={handleSelectGame} />;
      case 'profile':
        return <ProfilePage onNavigate={handleNavigate} />;
      case 'settings':
        return <SettingsPage />;
      default: {
        const navItem = getNavItem(activeNav);
        return <RoadmapPlaceholder item={navItem} onNavigate={handleNavigate} />;
      }
    }
  };

  return (
    <CareerProvider>
      <AppShell activeNav={activeNav} onNavigate={handleNavigate}>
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
