import React from 'react';
import {
  PlayCircle,
  Search,
  Music,
  Disc,
  Download,
  Heart,
  Plus,
  Trash2,
  ListMusic,
} from 'lucide-react';
import { CustomPlaylist } from '../types/music';

export type DesktopNavPage =
  | 'foryou'
  | 'search'
  | 'songs'
  | 'library'
  | 'liked'
  | 'offline'
  | 'album'
  | 'artist';

interface SidebarProps {
  navPage: DesktopNavPage;
  onSelectNavPage: (page: DesktopNavPage) => void;
  activeCustomPlaylistId?: string | null;
  onSelectCustomPlaylist?: (id: string) => void;
  customPlaylists?: CustomPlaylist[];
  onOpenCreatePlaylist?: () => void;
  onDeleteCustomPlaylist?: (id: string) => void;
  tracksCount?: number;
  offlineCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = React.memo(({
  navPage,
  onSelectNavPage,
  activeCustomPlaylistId,
  onSelectCustomPlaylist,
  customPlaylists = [],
  onOpenCreatePlaylist,
  onDeleteCustomPlaylist,
  tracksCount = 0,
  offlineCount = 0,
}) => {
  return (
    <aside
      className="w-56 xl:w-60 h-full bg-[#000000] flex flex-col flex-shrink-0 select-none z-30"
      aria-label="Navigasi Utama"
    >
      {/* App Branding & Drag Area */}
      <div className="h-14 px-5 flex items-center gap-3 flex-shrink-0 app-drag">
        <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white shadow-sm">
          <Music size={16} strokeWidth={2.2} />
        </div>
        <div className="flex flex-col min-w-0 app-no-drag">
          <span className="font-bold text-sm tracking-tight text-white leading-tight">
            Simple Music
          </span>
        </div>
      </div>

      {/* Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6 no-scrollbar">
        {/* Section 1: Jelajah */}
        <div>
          <div className="px-3 pb-1.5 text-[10px] font-semibold tracking-wider text-[#71717A] uppercase">
            Jelajah
          </div>
          <nav className="space-y-0.5" aria-label="Jelajah">
            <button
              onClick={() => onSelectNavPage('foryou')}
              className={`w-full px-3 py-2 rounded-lg flex items-center gap-3 text-[13px] font-medium transition-all duration-200 apple-spring active:scale-[0.98] text-left cursor-pointer ${
                navPage === 'foryou' && !activeCustomPlaylistId
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <PlayCircle
                size={16}
                strokeWidth={2}
                className={navPage === 'foryou' && !activeCustomPlaylistId ? 'text-white' : 'text-[#8E8E93]'}
              />
              <span>Beranda</span>
            </button>

            <button
              onClick={() => onSelectNavPage('search')}
              className={`w-full px-3 py-2 rounded-lg flex items-center gap-3 text-[13px] font-medium transition-all duration-200 apple-spring active:scale-[0.98] text-left cursor-pointer ${
                navPage === 'search' && !activeCustomPlaylistId
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Search
                size={16}
                strokeWidth={2}
                className={navPage === 'search' && !activeCustomPlaylistId ? 'text-white' : 'text-[#8E8E93]'}
              />
              <span>Pencarian</span>
            </button>
          </nav>
        </div>

        {/* Section 2: Perpustakaan */}
        <div>
          <div className="px-3 pb-1.5 text-[10px] font-semibold tracking-wider text-[#71717A] uppercase">
            Perpustakaan
          </div>
          <nav className="space-y-0.5" aria-label="Perpustakaan">
            <button
              onClick={() => onSelectNavPage('songs')}
              className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-[13px] font-medium transition-all duration-200 apple-spring active:scale-[0.98] text-left cursor-pointer ${
                navPage === 'songs' && !activeCustomPlaylistId
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Music
                  size={16}
                  strokeWidth={2}
                  className={navPage === 'songs' && !activeCustomPlaylistId ? 'text-white' : 'text-[#8E8E93]'}
                />
                <span className="truncate">Semua Lagu</span>
              </div>
              {tracksCount > 0 && (
                <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                  {tracksCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectNavPage('library')}
              className={`w-full px-3 py-2 rounded-lg flex items-center gap-3 text-[13px] font-medium transition-all duration-200 apple-spring active:scale-[0.98] text-left cursor-pointer ${
                navPage === 'library' && !activeCustomPlaylistId
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Disc
                size={16}
                strokeWidth={2}
                className={navPage === 'library' && !activeCustomPlaylistId ? 'text-white' : 'text-[#8E8E93]'}
              />
              <span>Album & Koleksi</span>
            </button>

            <button
              onClick={() => onSelectNavPage('offline')}
              className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-[13px] font-medium transition-all duration-200 apple-spring active:scale-[0.98] text-left cursor-pointer ${
                navPage === 'offline' && !activeCustomPlaylistId
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Download
                  size={16}
                  strokeWidth={2}
                  className={navPage === 'offline' && !activeCustomPlaylistId ? 'text-white' : 'text-[#8E8E93]'}
                />
                <span className="truncate">Tersimpan Offline</span>
              </div>
              {offlineCount > 0 && (
                <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                  {offlineCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Section 3: Playlist */}
        <div>
          <div className="px-3 pb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#71717A] uppercase">
            <span>Daftar Putar</span>
            {onOpenCreatePlaylist && (
              <button
                onClick={onOpenCreatePlaylist}
                className="p-1 rounded text-[#71717A] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Buat Playlist Baru"
                aria-label="Buat Playlist Baru"
              >
                <Plus size={14} strokeWidth={2.2} />
              </button>
            )}
          </div>
          <nav className="space-y-0.5" aria-label="Daftar Putar">
            <button
              onClick={() => onSelectNavPage('liked')}
              className={`w-full px-3 py-2 rounded-lg flex items-center gap-3 text-[13px] font-medium transition-all text-left cursor-pointer ${
                navPage === 'liked' && !activeCustomPlaylistId
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Heart
                size={16}
                strokeWidth={2}
                className={
                  navPage === 'liked' && !activeCustomPlaylistId
                    ? 'text-white fill-white'
                    : 'text-[#8E8E93]'
                }
              />
              <span>Lagu yang Disukai</span>
            </button>

            {/* Custom User Playlists */}
            {customPlaylists.map((pl) => {
              const isSelected = activeCustomPlaylistId === pl.id;
              return (
                <div
                  key={pl.id}
                  onClick={() => onSelectCustomPlaylist?.(pl.id)}
                  className={`group w-full px-3 py-2 rounded-lg flex items-center justify-between text-[13px] font-medium transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'bg-white/12 text-white font-semibold'
                      : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                    <ListMusic
                      size={16}
                      strokeWidth={2}
                      className={isSelected ? 'text-white flex-shrink-0' : 'text-[#8E8E93] flex-shrink-0'}
                    />
                    <span className="truncate">{pl.name}</span>
                  </div>

                  {onDeleteCustomPlaylist && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Hapus playlist "${pl.name}"?`)) {
                          onDeleteCustomPlaylist(pl.id);
                        }
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#8E8E93] hover:text-red-400 hover:bg-white/10 rounded transition-all"
                      title="Hapus Playlist"
                      aria-label="Hapus Playlist"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              );
            })}

            {customPlaylists.length === 0 && onOpenCreatePlaylist && (
              <button
                onClick={onOpenCreatePlaylist}
                className="w-full mt-2 px-3 py-2 rounded-lg bg-[#161618] hover:bg-[#242428] flex items-center justify-center gap-2 text-xs text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
              >
                <Plus size={13} />
                <span>Buat Playlist</span>
              </button>
            )}
          </nav>
        </div>
      </div>
    </aside>
  );
});
