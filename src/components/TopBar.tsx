import React, { useRef } from 'react';
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Settings,
  Sliders,
  QrCode,
  Minus,
  Square,
} from 'lucide-react';
import { UserProfile, Track } from '../types/music';
import { DesktopNavPage } from './Sidebar';

interface TopBarProps {
  activeView: 'ytmusic' | 'library' | 'custom_playlist' | 'stage';
  onViewChange?: (view: 'ytmusic' | 'library' | 'custom_playlist' | 'stage') => void;
  ytSubTab?: 'liked' | 'playlists' | 'search';
  onYtSubTabChange?: (tab: 'liked' | 'playlists' | 'search') => void;
  navPage?: DesktopNavPage;
  onSelectNavPage?: (page: DesktopNavPage) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  userProfile: UserProfile;
  onOpenAuthModal: () => void;
  onOpenSettings?: () => void;
  onOpenEqualizer?: () => void;
  onOpenSyncQr?: () => void;
  onHistoryBack?: () => void;
  canGoBack?: boolean;
  onPlayTrack?: (track: Track) => void;
  titleOverride?: string;
  onSearchSubmit?: (query: string) => void;
  onToggleSidebarPlayer?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  navPage = 'foryou',
  onSelectNavPage,
  searchQuery,
  onSearchChange,
  userProfile,
  onOpenAuthModal,
  onOpenSettings,
  onOpenEqualizer,
  onOpenSyncQr,
  onHistoryBack,
  canGoBack = false,
  titleOverride,
  onSearchSubmit,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  const getDisplayTitle = () => {
    if (titleOverride) return titleOverride;
    if (navPage === 'foryou') return 'Beranda';
    if (navPage === 'search') return 'Pencarian';
    if (navPage === 'songs') return 'Semua Lagu';
    if (navPage === 'library') return 'Album & Koleksi';
    if (navPage === 'liked') return 'Lagu yang Disukai';
    if (navPage === 'offline') return 'Tersimpan Offline';
    if (navPage === 'album') return 'Album';
    if (navPage === 'artist') return 'Artis';
    return 'Simple Music';
  };

  return (
    <header className="h-14 px-5 bg-[#000000] flex items-center justify-between gap-4 select-none app-drag flex-shrink-0 z-20">
      {/* KIRI: Navigation Capsule < | > & Judul Halaman */}
      <div className="flex items-center gap-3 min-w-0 app-no-drag">
        {/* Navigation History Capsule */}
        <div className="flex items-center h-7 rounded-full bg-[#18181C] px-1">
          <button
            onClick={onHistoryBack}
            disabled={!canGoBack}
            className="w-6 h-6 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-white disabled:opacity-30 transition-all cursor-pointer active:scale-95"
            aria-label="Kembali"
            title="Kembali"
          >
            <ChevronLeft size={14} strokeWidth={2.2} />
          </button>
          <div className="w-[1px] h-3 bg-white/10 my-auto" />
          <button
            disabled
            className="w-6 h-6 rounded-full flex items-center justify-center text-[#8E8E93] opacity-30 cursor-not-allowed"
            aria-label="Maju"
            title="Maju"
          >
            <ChevronRight size={14} strokeWidth={2.2} />
          </button>
        </div>

        <h1 className="text-sm font-semibold text-white tracking-tight truncate max-w-[200px] md:max-w-xs">
          {getDisplayTitle()}
        </h1>
      </div>

      {/* TENGAH: Sleek Search Bar */}
      <div className="flex-1 flex justify-center max-w-md mx-auto px-2 app-no-drag">
        <div className="w-full h-8.5 rounded-full bg-[#18181C] hover:bg-[#202026] focus-within:bg-[#202026] flex items-center px-3.5 gap-2.5 transition-all">
          <Search size={14} strokeWidth={2} className="text-[#8E8E93] flex-shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => {
              if (navPage !== 'search' && onSelectNavPage) {
                onSelectNavPage('search');
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const trimmed = searchQuery.trim();
                if (trimmed && onSearchSubmit) {
                  onSearchSubmit(trimmed);
                }
              } else if (e.key === 'Escape') {
                onSearchChange('');
              }
            }}
            placeholder="Cari lagu, artis, atau album..."
            className="bg-transparent text-xs font-medium text-white placeholder-[#71717A] focus:outline-none w-full"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="p-1 rounded-full text-[#8E8E93] hover:text-white transition-colors flex-shrink-0 cursor-pointer"
              aria-label="Hapus pencarian"
            >
              <X size={13} strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* KANAN: Tools & Windows Window Controls */}
      <div className="flex items-center gap-1.5 flex-shrink-0 app-no-drag">
        {/* Equalizer */}
        {onOpenEqualizer && (
          <button
            onClick={onOpenEqualizer}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Pengatur Suara / Equalizer"
            aria-label="Equalizer"
          >
            <Sliders size={15} />
          </button>
        )}

        {/* QR Device Sync */}
        {onOpenSyncQr && (
          <button
            onClick={onOpenSyncQr}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Sinkronisasi Perangkat"
            aria-label="Sinkronisasi Perangkat"
          >
            <QrCode size={15} />
          </button>
        )}

        {/* Settings */}
        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Pengaturan"
            aria-label="Pengaturan"
          >
            <Settings size={15} />
          </button>
        )}

        {/* User Profile Avatar */}
        <button
          onClick={onOpenAuthModal}
          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white text-xs font-semibold overflow-hidden transition-all cursor-pointer ml-1"
          title={userProfile?.isLoggedIn ? userProfile.username : 'Masuk Akun'}
          aria-label="Profil Pengguna"
        >
          {userProfile?.isLoggedIn ? (
            userProfile.username ? userProfile.username.charAt(0).toUpperCase() : 'U'
          ) : (
            <div className="w-2 h-2 rounded-full bg-[#8E8E93]" />
          )}
        </button>

        {/* Windows Window Controls */}
        <div className="flex items-center ml-2 pl-2">
          <button
            onClick={() => window.electronAPI?.minimizeWindow?.()}
            className="w-7 h-7 rounded-md flex items-center justify-center text-[#8E8E93] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Minimalkan"
            aria-label="Minimalkan"
          >
            <Minus size={13} strokeWidth={2} />
          </button>
          <button
            onClick={() => window.electronAPI?.maximizeWindow?.()}
            className="w-7 h-7 rounded-md flex items-center justify-center text-[#8E8E93] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Maksimalkan"
            aria-label="Maksimalkan"
          >
            <Square size={11} strokeWidth={2} />
          </button>
          <button
            onClick={() => window.electronAPI?.closeWindow?.()}
            className="w-7 h-7 rounded-md flex items-center justify-center text-[#8E8E93] hover:text-white hover:bg-red-500/80 transition-colors cursor-pointer"
            title="Tutup"
            aria-label="Tutup"
          >
            <X size={13} strokeWidth={2} />
          </button>
        </div>
      </div>
    </header>
  );
};
