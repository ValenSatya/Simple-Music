import React from 'react';

export type DesktopNavPage =
  | 'foryou'
  | 'new'
  | 'charts'
  | 'radio'
  | 'videos'
  | 'songs'
  | 'library'
  | 'search';

interface TopMenuProps {
  currentPage: DesktopNavPage;
  onSelectPage: (page: DesktopNavPage) => void;
}

export const TopMenu: React.FC<TopMenuProps> = ({ currentPage, onSelectPage }) => {
  // Tabs matching Figma desktop - for you (Node I5246:28026;1846:5239, 569x42px):
  // [ For You | New | Charts | Radio | Music Videos | Songs | Library ]
  const tabs = [
    { id: 'foryou' as const, label: 'For You' },
    { id: 'new' as const, label: 'New' },
    { id: 'charts' as const, label: 'Charts' },
    { id: 'radio' as const, label: 'Radio' },
    { id: 'videos' as const, label: 'Music Videos' },
    { id: 'songs' as const, label: 'Songs' },
    { id: 'library' as const, label: 'Library' },
  ];

  return (
    <nav
      className="liquid-glass flex items-center justify-between h-[42px] px-1.5 rounded-full select-none z-40 transition-all duration-200"
      aria-label="Navigasi Utama Apple Music"
    >
      {tabs.map((tab) => {
        const isActive = currentPage === tab.id;

        return (
          <button
            key={tab.id}
            onClick={() => onSelectPage(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
              isActive
                ? 'liquid-glass-active text-white scale-[1.02]'
                : 'text-[#8E8E93] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
};
