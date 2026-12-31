import { useLocation, useNavigate } from 'react-router-dom';
import { Compass, Eye, EyeOff, LayoutGrid, Menu, Search } from 'lucide-react';
import { useNexus } from '@/context/NexusContext';
import { useTheme } from '@/context/ThemeContext';
import { AppSwitcher } from '@/components/layout/AppSwitcher';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Command Deck';
  if (pathname.startsWith('/games/')) return 'Game Dossier';
  if (pathname === '/games') return 'Games';
  if (pathname === '/calendar') return 'Calendar';
  if (pathname === '/status') return 'System Status';
  if (pathname === '/settings') return 'Settings';
  return 'Aether Nexus';
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { viewMode, setViewMode, openCommandPalette } = useNexus();
  const { privacyBlur, togglePrivacyBlur } = useTheme();

  const isHome = location.pathname === '/';
  const pageTitle = isHome && viewMode === 'constellation' ? 'Constellation' : getPageTitle(location.pathname);

  const handleSelectView = (next: 'deck' | 'constellation') => {
    setViewMode(next);
    if (!isHome) {
      navigate('/');
    }
  };

  return (
    <header className="sticky top-0 z-[var(--z-topbar)] h-[var(--mobile-topbar-height)] md:h-[var(--topbar-height)] w-full nexus-hairline-b bg-[var(--bg)]/85 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
        {/* Left: Mobile menu + Page Context */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="nexus-btn-ghost md:hidden nexus-touch-target min-h-[44px] min-w-[44px] -ml-1.5 p-2"
          >
            <Menu size={20} />
          </button>
          <span className="font-[var(--font-display)] text-sm sm:text-base font-semibold tracking-tight text-[var(--text)] truncate">
            {pageTitle}
          </span>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Ctrl+K Search Trigger */}
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="Open search and command palette (Ctrl+K)"
            className="inline-flex items-center gap-2 min-h-[38px] px-2.5 sm:px-3 rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)] transition-colors"
          >
            <Search size={15} aria-hidden="true" />
            <span className="hidden lg:inline text-xs pr-4">Search ecosystem...</span>
            <span className="hidden sm:inline-flex nexus-kbd">Ctrl K</span>
          </button>

          {/* Deck / Constellation Segmented Toggle */}
          <div
            role="group"
            aria-label="Home workspace mode"
            className="hidden sm:inline-flex items-center p-0.5 rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)]"
          >
            <button
              type="button"
              onClick={() => handleSelectView('deck')}
              aria-pressed={isHome && viewMode === 'deck'}
              title="Command Deck"
              className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-[var(--nx-radius-sm)] text-xs font-medium transition-colors ${
                isHome && viewMode === 'deck'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)] border border-transparent'
              }`}
            >
              <LayoutGrid size={13} aria-hidden="true" />
              <span className="hidden xl:inline">Deck</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('constellation')}
              aria-pressed={isHome && viewMode === 'constellation'}
              title="Constellation map"
              className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-[var(--nx-radius-sm)] text-xs font-medium transition-colors ${
                isHome && viewMode === 'constellation'
                  ? 'bg-[var(--surface-elevated)] text-[var(--accent)] border border-[var(--accent-border)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)] border border-transparent'
              }`}
            >
              <Compass size={13} aria-hidden="true" />
              <span className="hidden xl:inline">Constellation</span>
            </button>
          </div>

          {/* Privacy Blur Toggle */}
          <button
            type="button"
            onClick={togglePrivacyBlur}
            aria-pressed={privacyBlur}
            aria-label={privacyBlur ? 'Disable privacy blur' : 'Enable privacy blur'}
            title={privacyBlur ? 'Privacy blur active (click to reveal)' : 'Blur sensitive stats'}
            className={`nexus-btn-ghost nexus-touch-target min-h-[38px] min-w-[38px] px-2 ${
              privacyBlur ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : ''
            }`}
          >
            {privacyBlur ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>

          {/* 9-dot Aether App Switcher */}
          <AppSwitcher />
        </div>
      </div>
    </header>
  );
}
