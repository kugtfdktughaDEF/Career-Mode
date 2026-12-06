import React, { useState } from 'react';
import { ChevronDown, Menu, Plus, X } from 'lucide-react';
import { getNavItem, NAVIGATION_GROUPS } from '../../constants/navigation';
import { useAuth } from '../../context/AuthContext';
import { useCareer } from '../../context/CareerContext';
import { NavSectionId } from '../../types/career';

interface AppShellProps {
  activeNav: NavSectionId;
  onNavigate: (id: NavSectionId) => void;
  children: React.ReactNode;
}

export function AppShell({ activeNav, onNavigate, children }: AppShellProps) {
  const { user, userProfile } = useAuth();
  const { careers, activeCareerId, selectCareer } = useCareer();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentItem = getNavItem(activeNav);
  const activeCareers = careers.filter((c) => !c.archived);
  const currentCareer = careers.find((c) => c.id === activeCareerId) || null;

  const handleSelectNav = (id: NavSectionId) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B0C0E] border-r border-white/[0.08]">
      <div className="h-14 px-5 flex items-center justify-between border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap"
        >
          Career Mode
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-2 text-[#9499A6] hover:text-white rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Primary Navigation">
        {NAVIGATION_GROUPS.map((group) => (
          <div key={group.group} className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#696F7D]">
              {group.group}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors text-left min-h-[38px] ${
                    isActive
                      ? 'bg-[#181A1F] text-white font-medium'
                      : 'text-[#9499A6] hover:text-white hover:bg-[#181A1F]/50'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#FF5A1F]' : 'text-[#696F7D]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {!item.implemented && (
                    <span className="text-[10px] text-[#696F7D] shrink-0 ml-2">Soon</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => handleSelectNav('settings')}
          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-md hover:bg-[#181A1F] transition-colors text-left"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={userProfile?.displayName || 'Account avatar'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-md object-cover border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-md bg-[#181A1F] border border-white/10 flex items-center justify-center text-xs font-semibold text-white shrink-0">
              {(userProfile?.displayName || user?.email || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-white truncate">
              {userProfile?.displayName || user?.displayName || 'Manager'}
            </div>
            <div className="text-[11px] text-[#696F7D] truncate">
              {user?.email || ''}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#121316] text-[#F5F6F8] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header className="h-14 px-4 sm:px-6 border-b border-white/[0.08] bg-[#121316]/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#9499A6] hover:text-white rounded-md min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#696F7D] whitespace-nowrap">Career Mode</span>
              <span className="hidden sm:inline text-[#696F7D]" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-white truncate">
                {currentItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {activeCareers.length > 0 && (
              <div className="relative">
                <select
                  aria-label="Active Career"
                  value={activeCareerId || ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      void selectCareer(e.target.value);
                    }
                  }}
                  className="appearance-none bg-[#181A1F] hover:bg-[#1F2229] border border-white/10 text-xs font-medium text-[#F5F6F8] rounded-md pl-3 pr-8 py-2 max-w-[160px] sm:max-w-[220px] truncate focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                >
                  {activeCareers.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#181A1F] text-white">
                      {c.name} ({c.currentStage})
                    </option>
                  ))}
                  {currentCareer?.archived && (
                    <option value={currentCareer.id} className="bg-[#181A1F] text-white">
                      {currentCareer.name} (Archived)
                    </option>
                  )}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#9499A6] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            )}

            <button
              type="button"
              onClick={() => handleSelectNav('create-player')}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Player</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
