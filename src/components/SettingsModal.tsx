import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AppSettings,
  DesktopAudioProfile,
  FullLyricAnimationStyle,
  LyricsRomanizeMode,
  MiniLyricAnimationStyle,
  StreamQualityPreference,
  UserProfile,
} from '../types/music';
import {
  MINI_LYRIC_ANIMATIONS,
  FULL_LYRIC_ANIMATIONS,
  getFullLyricMotionProps,
} from '../utils/lyricAnimations';
import {
  X,
  Sparkles,
  User,
  HardDrive,
  Info,
  FolderOpen,
  Trash2,
  Volume2,
  Smartphone,
  QrCode,
  Sun,
  Moon,
  MessageSquareText,
  Check,
} from 'lucide-react';
import { SyncQrModal } from './SyncQrModal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  userProfile: UserProfile;
  onOpenAuthModal: () => void;
  onOpenEqualizer: () => void;
  previewColors?: { primary: string; secondary: string };
  audioSampleRate?: number;
  activeStreamInfo?: {
    formatId: string;
    acodec: string;
    abr: number;
    asr: number;
  } | null;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  userProfile,
  onOpenAuthModal,
  onOpenEqualizer,
  previewColors,
  audioSampleRate = 48000,
  activeStreamInfo,
}) => {
  const [activeTab, setActiveTab] = useState<'visual' | 'lyrics' | 'audio' | 'account' | 'storage' | 'about'>('visual');
  const [cleanCacheNotice, setCleanCacheNotice] = useState(false);
  const [isSyncQrOpen, setIsSyncQrOpen] = useState(false);
  const [previewTick, setPreviewTick] = useState(0);

  // Drive live motion demonstrations in Settings when the Lyrics & Animation tab is open
  useEffect(() => {
    if (!isOpen || activeTab !== 'lyrics') return;
    const id = window.setInterval(() => {
      setPreviewTick((t) => (t + 1) % 600);
    }, 1450);
    return () => window.clearInterval(id);
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const handleThemeChange = (theme: 'dark' | 'light') => {
    onUpdateSettings({
      ...settings,
      theme,
    });
  };

  const handleToggleDynamicLight = (enabled: boolean) => {
    onUpdateSettings({
      ...settings,
      dynamicLighting: {
        ...settings.dynamicLighting,
        enabled,
      },
    });
  };

  const handleIntensityChange = (intensity: 'subtle' | 'medium' | 'vibrant') => {
    onUpdateSettings({
      ...settings,
      dynamicLighting: {
        ...settings.dynamicLighting,
        intensity,
      },
    });
  };

  const handleCrossfadeChange = (val: number) => {
    onUpdateSettings({
      ...settings,
      audio: {
        ...settings.audio,
        crossfadeDuration: val,
        crossfadeEnabled: val > 0,
      },
    });
  };

  const handlePreferStudioToggle = (prefer: boolean) => {
    onUpdateSettings({
      ...settings,
      audio: {
        ...settings.audio,
        preferStudioAudio: prefer,
      },
    });
  };

  const handleAudioProfileChange = (audioProfile: DesktopAudioProfile) => {
    onUpdateSettings({
      ...settings,
      audio: {
        ...settings.audio,
        audioProfile,
      },
    });
  };

  const handleStreamQualityChange = (streamQuality: StreamQualityPreference) => {
    onUpdateSettings({
      ...settings,
      audio: {
        ...settings.audio,
        streamQuality,
      },
    });
  };

  const handleLimiterToggle = (enabled: boolean) => {
    onUpdateSettings({
      ...settings,
      audio: {
        ...settings.audio,
        antiClippingLimiter: enabled,
      },
    });
  };

  const handleRomanizeToggle = (romanize: boolean) => {
    onUpdateSettings({
      ...settings,
      lyrics: {
        ...settings.lyrics,
        romanize,
        romanizeMode: settings.lyrics?.romanizeMode || 'sub',
      },
    });
  };

  const handleRomanizeModeChange = (romanizeMode: LyricsRomanizeMode) => {
    onUpdateSettings({
      ...settings,
      lyrics: {
        ...settings.lyrics,
        romanize: settings.lyrics?.romanize ?? true,
        romanizeMode,
      },
    });
  };

  const handleMiniLyricAnimChange = (miniAnimation: MiniLyricAnimationStyle) => {
    onUpdateSettings({
      ...settings,
      lyrics: {
        ...settings.lyrics,
        romanize: settings.lyrics?.romanize ?? true,
        romanizeMode: settings.lyrics?.romanizeMode || 'sub',
        miniAnimation,
      },
    });
  };

  const handleFullLyricAnimChange = (fullAnimation: FullLyricAnimationStyle) => {
    onUpdateSettings({
      ...settings,
      lyrics: {
        ...settings.lyrics,
        romanize: settings.lyrics?.romanize ?? true,
        romanizeMode: settings.lyrics?.romanizeMode || 'sub',
        fullAnimation,
      },
    });
  };

  const handleOpenDownloads = async () => {
    if (window.electronAPI?.openDownloadsFolder) {
      await window.electronAPI.openDownloadsFolder();
    }
  };

  const handleClearImageCache = () => {
    try {
      localStorage.removeItem('aura_cover_art_cache');
      setCleanCacheNotice(true);
      setTimeout(() => setCleanCacheNotice(false), 2500);
    } catch {}
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-4 select-none font-['Sora']">
      <div className="bg-[#17171A] rounded-[10px] w-full max-w-2xl h-[560px] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#121214] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-semibold text-[#F4F4F0] tracking-tight">Pengaturan Aplikasi</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-[8px] text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#1F1F23] transition-colors cursor-pointer"
            title="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body Workspace */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left Navigation Sidebar */}
          <div className="w-52 bg-[#121214] p-3 flex flex-col gap-1 flex-shrink-0">
            <button
              onClick={() => setActiveTab('visual')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all cursor-pointer text-left ${
                activeTab === 'visual'
                  ? 'bg-[#1F1F23] text-[#F4F4F0] font-semibold'
                  : 'text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#17171A]'
              }`}
            >
              <Sparkles size={16} className={activeTab === 'visual' ? 'text-[#F4F4F0]' : ''} />
              <span>Tampilan & Tema</span>
            </button>

            <button
              onClick={() => setActiveTab('lyrics')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all cursor-pointer text-left ${
                activeTab === 'lyrics'
                  ? 'bg-[#1F1F23] text-[#F4F4F0] font-semibold'
                  : 'text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#17171A]'
              }`}
            >
              <MessageSquareText size={16} className={activeTab === 'lyrics' ? 'text-[#F4F4F0]' : ''} />
              <span>Lirik & Animasi</span>
            </button>

            <button
              onClick={() => setActiveTab('audio')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all cursor-pointer text-left ${
                activeTab === 'audio'
                  ? 'bg-[#1F1F23] text-[#F4F4F0] font-semibold'
                  : 'text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#17171A]'
              }`}
            >
              <Volume2 size={16} className={activeTab === 'audio' ? 'text-[#F4F4F0]' : ''} />
              <span>Audio & Suara</span>
            </button>

            <button
              onClick={() => setActiveTab('account')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all cursor-pointer text-left ${
                activeTab === 'account'
                  ? 'bg-[#1F1F23] text-[#F4F4F0] font-semibold'
                  : 'text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#17171A]'
              }`}
            >
              <User size={16} className={activeTab === 'account' ? 'text-[#F4F4F0]' : ''} />
              <span>Akun Pengguna</span>
            </button>

            <button
              onClick={() => setActiveTab('storage')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all cursor-pointer text-left ${
                activeTab === 'storage'
                  ? 'bg-[#1F1F23] text-[#F4F4F0] font-semibold'
                  : 'text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#17171A]'
              }`}
            >
              <HardDrive size={16} className={activeTab === 'storage' ? 'text-[#F4F4F0]' : ''} />
              <span>Penyimpanan</span>
            </button>

            <button
              onClick={() => setActiveTab('about')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all cursor-pointer text-left mt-auto ${
                activeTab === 'about'
                  ? 'bg-[#1F1F23] text-[#F4F4F0] font-semibold'
                  : 'text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#17171A]'
              }`}
            >
              <Info size={16} className={activeTab === 'about' ? 'text-[#F4F4F0]' : ''} />
              <span>Tentang</span>
            </button>
          </div>

          {/* Right Content Tab */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {/* TAB 1: VISUAL & THEME */}
            {activeTab === 'visual' && (
              <div className="space-y-6">
                {/* Theme Selector */}
                <div>
                  <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Tema Tampilan</h4>
                  <p className="text-xs text-[#8D8D93]">
                    Pilih skema visual aplikasi Simple Music sesuai kenyamanan mata Anda.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      id: 'dark' as const,
                      label: 'Mode Gelap (OLED Black)',
                      desc: 'Monokrom pekat hemat daya & nyaman di mata',
                      icon: Moon,
                    },
                    {
                      id: 'light' as const,
                      label: 'Mode Terang (Snow Light)',
                      desc: 'Tampilan bersih, cerah & minimalis monokrom',
                      icon: Sun,
                    },
                  ].map((item) => {
                    const isSelected = (settings.theme || 'dark') === item.id;
                    const IconComp = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleThemeChange(item.id)}
                        className={`p-3.5 rounded-[10px] text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#34343A] text-[#F4F4F0] shadow-sm'
                            : 'bg-[#1F1F23] text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#28282E]'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <IconComp
                            size={15}
                            className={isSelected ? 'text-[#F4F4F0]' : 'text-[#8D8D93]'}
                          />
                          <p className="text-xs font-semibold text-[#F4F4F0]">{item.label}</p>
                        </div>
                        <p className="text-[10px] text-[#8D8D93] leading-tight">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Dynamic Light (Aura Glow)</h4>
                  <p className="text-xs text-[#8D8D93]">
                    Pendaran atmosferik halus di latar belakang aplikasi yang otomatis beradaptasi dengan warna cover album lagu aktif.
                  </p>
                </div>

                {/* Switch ON/OFF */}
                <div className="flex items-center justify-between p-4 rounded-[10px] bg-[#1F1F23]">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Aktifkan Dynamic Light</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Pendaran warna bernafas halus setiap pergantian lagu.
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleDynamicLight(!settings.dynamicLighting.enabled)}
                    className={`w-10 h-[22px] rounded-[4px] transition-colors relative cursor-pointer ${
                      settings.dynamicLighting.enabled ? 'bg-[#F4F4F0]' : 'bg-[#34343A]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-[2px] transition-transform absolute top-[3px] ${
                        settings.dynamicLighting.enabled
                          ? 'left-[21px] bg-[#0B0B0C]'
                          : 'left-[3px] bg-[#8D8D93]'
                      }`}
                    />
                  </button>
                </div>

                {/* Intensity Options */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[#F4F4F0]">Tingkat Intensitas Cahaya</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: 'subtle' as const, label: 'Halus (Subtle)', desc: 'Pendaran lembut dan tenang' },
                      { id: 'medium' as const, label: 'Sedang (Normal)', desc: 'Keseimbangan kontras optimal' },
                      { id: 'vibrant' as const, label: 'Vibrant (Terang)', desc: 'Warna hidup dan berkarakter' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        disabled={!settings.dynamicLighting.enabled}
                        onClick={() => handleIntensityChange(item.id)}
                        className={`p-3.5 rounded-[8px] text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          settings.dynamicLighting.intensity === item.id
                            ? 'bg-[#34343A] text-[#F4F4F0]'
                            : 'bg-[#1F1F23] text-[#8D8D93] hover:text-[#F4F4F0] hover:bg-[#34343A]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#F4F4F0] mb-1">{item.label}</p>
                        <p className="text-[10px] text-[#8D8D93] leading-tight">{item.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Color Preview Box */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] space-y-2">
                  <p className="text-xs font-semibold text-[#F4F4F0]">Preview Aura Lagu Aktif</p>
                  <div
                    className="h-20 w-full rounded-[8px] flex items-center justify-center transition-all duration-700 relative overflow-hidden"
                    style={{
                      background: settings.dynamicLighting.enabled
                        ? `radial-gradient(circle at 50% 50%, ${previewColors?.primary || '#5B8F9E'} 0%, ${previewColors?.secondary || '#17171A'} 100%)`
                        : '#141416',
                    }}
                  >
                    <span className="text-xs font-medium text-[#F4F4F0] drop-shadow-md z-10">
                      {settings.dynamicLighting.enabled ? 'Aura Aktif' : 'Dynamic Light Nonaktif'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: LYRICS & ANIMATION MOTION */}
            {activeTab === 'lyrics' && (
              <div className="space-y-6">
                {/* Romanisasi Lirik Multi-Bahasa */}
                <div>
                  <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Romanisasi Lirik</h4>
                  <p className="text-xs text-[#8D8D93]">
                    Konversi otomatis lirik non-Latin (Jepang, Korea, Mandarin, Rusia, dan lainnya) ke huruf Latin/Romaji.
                  </p>
                </div>

                <div className="flex items-center justify-between p-4 rounded-[10px] bg-[#1F1F23]">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Aktifkan Romanisasi Otomatis</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Menampilkan pelafalan Latin secara otomatis saat lagu berbahasa asing diputar.
                    </p>
                  </div>
                  <button
                    onClick={() => handleRomanizeToggle(!(settings.lyrics?.romanize ?? true))}
                    className={`w-10 h-[22px] rounded-[4px] transition-colors relative cursor-pointer ${
                      (settings.lyrics?.romanize ?? true) ? 'bg-[#F4F4F0]' : 'bg-[#34343A]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-[2px] transition-transform absolute top-[3px] ${
                        (settings.lyrics?.romanize ?? true)
                          ? 'left-[21px] bg-[#0B0B0C]'
                          : 'left-[3px] bg-[#8D8D93]'
                      }`}
                    />
                  </button>
                </div>

                <div className="p-4 rounded-[10px] bg-[#1F1F23] space-y-2.5">
                  <p className="text-xs font-semibold text-[#F4F4F0]">Mode Tampilan Romanisasi</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { id: 'sub', label: 'Subtitel (Asli + Latin)' },
                      { id: 'replace', label: 'Hanya Teks Latin / Romaji' },
                    ] as const).map((item) => {
                      const activeMode = settings.lyrics?.romanizeMode || 'sub';
                      const isActive = activeMode === item.id;
                      const isDisabled = !(settings.lyrics?.romanize ?? true);
                      return (
                        <button
                          key={item.id}
                          disabled={isDisabled}
                          onClick={() => handleRomanizeModeChange(item.id)}
                          className={`py-2 px-3 rounded-[8px] text-xs font-medium transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            isActive
                              ? 'bg-[#F4F4F0] text-[#0B0B0C] font-semibold'
                              : 'bg-[#34343A] text-[#8D8D93] hover:text-[#F4F4F0]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mini Lyric Animation Selector with Live Motion Previews */}
                <div className="pt-2 space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Animasi Mini Lirik (Side Player)</h4>
                    <p className="text-xs text-[#8D8D93]">
                      Gaya transisi pergantian baris lirik tunggal di atas judul lagu. Pratinjau animasi berjalan langsung pada setiap kartu.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {MINI_LYRIC_ANIMATIONS.map((opt) => {
                      const activeStyle = settings.lyrics?.miniAnimation || 'slide_up';
                      const isSelected = activeStyle === opt.id;
                      const sampleLines = ['And I am wondering...', 'On the city harbor'];
                      const currentIdx = previewTick % 2;

                      return (
                        <button
                          key={opt.id}
                          onClick={() => handleMiniLyricAnimChange(opt.id)}
                          className={`p-3 rounded-[10px] text-left transition-colors cursor-pointer flex flex-col gap-2 ${
                            isSelected
                              ? 'bg-[#34343A] text-[#F4F4F0]'
                              : 'bg-[#1F1F23] text-[#8D8D93] hover:bg-[#28282E]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F4F4F0]">{opt.label}</span>
                            {isSelected && <Check size={14} className="text-[#F4F4F0] flex-shrink-0" />}
                          </div>

                          {/* Live Looping Motion Preview Stage using Motion AnimatePresence */}
                          <div className="w-full h-11 rounded-[6px] bg-[#121214] px-2.5 flex items-center relative overflow-hidden">
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={`mini-${opt.id}-${currentIdx}`}
                                initial={opt.initial}
                                animate={opt.animate}
                                exit={opt.exit}
                                transition={opt.transition}
                                className="block text-xs font-bold text-[#F4F4F0] truncate w-full origin-left"
                              >
                                {sampleLines[currentIdx]}
                              </motion.span>
                            </AnimatePresence>
                          </div>

                          <p className="text-[10px] text-[#8D8D93] leading-tight">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Full Page Lyric Animation Selector with Live Motion Previews */}
                <div className="pt-2 space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Animasi Full Page Lirik</h4>
                    <p className="text-xs text-[#8D8D93]">
                      Gaya pergerakan daftar lirik dengan fisika pegas Motion pada panel lirik dan layar penuh.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {FULL_LYRIC_ANIMATIONS.map((opt) => {
                      const activeStyle = settings.lyrics?.fullAnimation || 'kinetic_scale';
                      const isSelected = activeStyle === opt.id;
                      const activeSampleRow = previewTick % 3;
                      const sampleRows = ['Melodi mengalir tenang', 'Menyapa malam yang sunyi', 'Bersama irama lagu'];

                      return (
                        <button
                          key={opt.id}
                          onClick={() => handleFullLyricAnimChange(opt.id)}
                          className={`p-3 rounded-[10px] text-left transition-colors cursor-pointer flex flex-col gap-2 ${
                            isSelected
                              ? 'bg-[#34343A] text-[#F4F4F0]'
                              : 'bg-[#1F1F23] text-[#8D8D93] hover:bg-[#28282E]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F4F4F0]">{opt.label}</span>
                            {isSelected && <Check size={14} className="text-[#F4F4F0] flex-shrink-0" />}
                          </div>

                          {/* Live 3-Line Looping Full Lyrics Motion Stage powered by Motion */}
                          <div className="w-full h-[68px] rounded-[6px] bg-[#121214] px-3 py-1.5 flex flex-col justify-center gap-0.5 overflow-hidden">
                            {sampleRows.map((text, rowIdx) => {
                              const isAct = rowIdx === activeSampleRow;
                              const isPst = rowIdx < activeSampleRow;
                              const motionCfg = getFullLyricMotionProps(opt.id, isAct, isPst, 0.42);
                              return (
                                <motion.span
                                  key={rowIdx}
                                  initial={false}
                                  animate={motionCfg.animate}
                                  transition={motionCfg.transition}
                                  className="block text-[11px] font-bold leading-tight truncate origin-left text-[#F4F4F0] will-change-transform"
                                  style={
                                    isAct && opt.id === 'spotlight_glow'
                                      ? { textShadow: '0 0 12px rgba(255,255,255,0.6)' }
                                      : undefined
                                  }
                                >
                                  {text}
                                </motion.span>
                              );
                            })}
                          </div>

                          <p className="text-[10px] text-[#8D8D93] leading-tight">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: AUDIO */}
            {activeTab === 'audio' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Audio & Pemrosesan Desktop</h4>
                  <p className="text-xs text-[#8D8D93]">
                    Output perangkat aktif: {(audioSampleRate / 1000).toFixed(1).replace(/\.0$/, '')} kHz
                    {activeStreamInfo
                      ? ` • Stream aktif: ${activeStreamInfo.acodec.toUpperCase()} ${Math.round(activeStreamInfo.asr / 1000)} kHz (${activeStreamInfo.abr} kbps)`
                      : ''}
                  </p>
                </div>

                {/* Desktop Acoustic Profile */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Profil Akustik Desktop</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Pemrosesan DSP presisi untuk menjernihkan vokal, mengurangi dengung frekuensi rendah, atau memperluas panggung stereo.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {([
                      { id: 'pure_direct', label: 'Pure Direct', desc: 'Netral tanpa pewarnaan' },
                      { id: 'studio_clarity', label: 'Studio Clarity', desc: 'Detail & vokal jernih' },
                      { id: 'spatial_wide', label: 'Wide Stage', desc: 'Panggung stereo luas' },
                    ] as const).map((item) => {
                      const activeProfile = settings.audio.audioProfile || 'studio_clarity';
                      const isActive = activeProfile === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleAudioProfileChange(item.id)}
                          className={`p-2.5 rounded-[8px] text-left transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#F4F4F0] text-[#0B0B0C]'
                              : 'bg-[#34343A] text-[#F4F4F0] hover:bg-[#3f3f46]'
                          }`}
                        >
                          <p className="text-xs font-semibold leading-tight">{item.label}</p>
                          <p
                            className={`text-[10px] mt-1 leading-tight ${
                              isActive ? 'text-[#0B0B0C]/75' : 'text-[#8D8D93]'
                            }`}
                          >
                            {item.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Streaming Codec Quality */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Codec & Kualitas Stream</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Opus 48 kHz menghadirkan rentang frekuensi penuh dan respon transien lebih bersih dibanding 22 kHz / AAC standar.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {([
                      { id: 'high_opus', label: 'Opus 48 kHz (Resolusi Tinggi)' },
                      { id: 'compatible_m4a', label: 'AAC M4A (Kompatibel)' },
                    ] as const).map((item) => {
                      const activeQuality = settings.audio.streamQuality || 'high_opus';
                      const isActive = activeQuality === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleStreamQualityChange(item.id)}
                          className={`py-2 px-3 rounded-[8px] text-xs font-medium transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#F4F4F0] text-[#0B0B0C] font-semibold'
                              : 'bg-[#34343A] text-[#8D8D93] hover:text-[#F4F4F0]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Anti-Clipping Safety Limiter */}
                <div className="flex items-center justify-between p-4 rounded-[10px] bg-[#1F1F23]">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Anti-Clipping Safety Limiter</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Mencegah pecah dan distorsi digital saat penguatan bass atau treble di Equalizer aktif.
                    </p>
                  </div>
                  <button
                    onClick={() => handleLimiterToggle(!(settings.audio.antiClippingLimiter ?? true))}
                    className={`w-10 h-[22px] rounded-[4px] transition-colors relative cursor-pointer ${
                      (settings.audio.antiClippingLimiter ?? true) ? 'bg-[#F4F4F0]' : 'bg-[#34343A]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-[2px] transition-transform absolute top-[3px] ${
                        (settings.audio.antiClippingLimiter ?? true)
                          ? 'left-[21px] bg-[#0B0B0C]'
                          : 'left-[3px] bg-[#8D8D93]'
                      }`}
                    />
                  </button>
                </div>

                {/* Crossfade Slider */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#F4F4F0]">Crossfade Transisi Antarlagu</p>
                      <p className="text-[11px] text-[#8D8D93] mt-0.5">
                        Membuat transisi mulus dan menyatu saat pergantian track lagu.
                      </p>
                    </div>
                    <span className="text-xs font-['JetBrains_Mono'] font-medium px-2.5 py-1 rounded-[6px] bg-[#34343A] text-[#F4F4F0]">
                      {settings.audio.crossfadeDuration}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="12"
                    step="1"
                    value={settings.audio.crossfadeDuration}
                    onChange={(e) => handleCrossfadeChange(Number(e.target.value))}
                    className="w-full accent-[#F4F4F0] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#8D8D93] font-['JetBrains_Mono']">
                    <span>Mati (0s)</span>
                    <span>6s</span>
                    <span>12s</span>
                  </div>
                </div>

                {/* Prefer Studio Audio */}
                <div className="flex items-center justify-between p-4 rounded-[10px] bg-[#1F1F23]">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Prioritaskan Audio Studio (Topic)</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Memilih audio track album murni tanpa dialog atau noise video musik.
                    </p>
                  </div>
                  <button
                    onClick={() => handlePreferStudioToggle(!settings.audio.preferStudioAudio)}
                    className={`w-10 h-[22px] rounded-[4px] transition-colors relative cursor-pointer ${
                      settings.audio.preferStudioAudio ? 'bg-[#F4F4F0]' : 'bg-[#34343A]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-[2px] transition-transform absolute top-[3px] ${
                        settings.audio.preferStudioAudio
                          ? 'left-[21px] bg-[#0B0B0C]'
                          : 'left-[3px] bg-[#8D8D93]'
                      }`}
                    />
                  </button>
                </div>

                {/* Equalizer Shortcut */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Equalizer 8-Band Parametrik</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Kustomisasi kurva frekuensi bass, midrange, dan clarity.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenEqualizer();
                    }}
                    className="px-4 py-2 rounded-[8px] bg-[#34343A] hover:bg-[#1F1F23] text-[#F4F4F0] text-xs font-medium transition-all cursor-pointer"
                  >
                    Buka Equalizer
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: ACCOUNT */}
            {activeTab === 'account' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Akun Pengguna</h4>
                  <p className="text-xs text-[#8D8D93]">
                    Profil lokal untuk mengelola daftar putar, histori lagu, dan koleksi favorit Anda.
                  </p>
                </div>

                {userProfile.isLoggedIn ? (
                  <div className="p-5 rounded-[10px] bg-[#1F1F23] space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-[8px] overflow-hidden bg-[#34343A] flex items-center justify-center flex-shrink-0">
                        {userProfile.avatarUrl ? (
                          <img src={userProfile.avatarUrl} alt={userProfile.name} className="w-full h-full object-cover" />
                        ) : (
                          <User size={28} className="text-[#8D8D93]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h5 className="text-sm font-semibold text-[#F4F4F0] truncate">{userProfile.name}</h5>
                        <p className="text-xs text-[#8D8D93] truncate">@{userProfile.username || 'user'}</p>
                        <p className="text-[11px] text-[#F4F4F0] font-medium mt-0.5">● Akun Lokal Aktif</p>
                      </div>
                    </div>

                    <div className="pt-2 flex gap-3">
                      <button
                        onClick={() => {
                          onClose();
                          onOpenAuthModal();
                        }}
                        className="flex-1 py-2.5 rounded-[8px] bg-[#34343A] hover:bg-[#1F1F23] text-[#F4F4F0] text-xs font-medium transition-all cursor-pointer"
                      >
                        Kelola Profil & Avatar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-[10px] bg-[#1F1F23] text-center space-y-3">
                    <div className="w-12 h-12 rounded-[8px] bg-[#34343A] flex items-center justify-center mx-auto text-[#8D8D93]">
                      <User size={24} />
                    </div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Belum Masuk Akun</p>
                    <p className="text-[11px] text-[#8D8D93] max-w-xs mx-auto">
                      Daftar akun lokal gratis untuk memasang foto profil kustom dan mengamankan seluruh koleksi playlist Anda.
                    </p>
                    <button
                      onClick={() => {
                        onClose();
                        onOpenAuthModal();
                      }}
                      className="px-6 py-2.5 rounded-[8px] bg-[#F4F4F0] hover:brightness-95 text-[#0B0B0C] text-xs font-medium transition-all cursor-pointer"
                    >
                      Masuk atau Daftar Akun
                    </button>
                  </div>
                )}

                {/* Mobile App Sync with QR Code */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-[6px] bg-[#34343A] flex items-center justify-center text-[#F4F4F0]">
                        <Smartphone size={16} />
                      </div>
                      <div>
                        <h5 className="text-xs font-semibold text-[#F4F4F0]">Sinkronkan dengan Ponsel</h5>
                        <p className="text-[11px] text-[#8D8D93]">Sambungkan Simple Music Mobile via QR Code</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#8D8D93] leading-relaxed">
                    Pindai QR Code dari aplikasi ponsel Anda untuk menyamakan akun, daftar putar, dan kendali pemutaran lagu secara instan tanpa mengetik alamat IP.
                  </p>
                  <button
                    onClick={() => setIsSyncQrOpen(true)}
                    className="w-full py-2.5 rounded-[8px] bg-[#F4F4F0] hover:brightness-95 text-[#0B0B0C] text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <QrCode size={15} />
                    <span>Tampilkan QR Code Sinkronisasi</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: STORAGE */}
            {activeTab === 'storage' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-sm font-semibold text-[#F4F4F0] mb-1">Penyimpanan & Unduhan</h4>
                  <p className="text-xs text-[#8D8D93]">
                    Pengelolaan direktori file lokal, lagu offline tersimpan, dan data cache.
                  </p>
                </div>

                {/* Downloads Folder */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Folder Unduhan Lagu</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Lagu yang Anda unduh untuk offline tersimpan di folder sistem lokal.
                    </p>
                  </div>
                  <button
                    onClick={handleOpenDownloads}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#34343A] hover:bg-[#1F1F23] text-[#F4F4F0] text-xs font-medium transition-all cursor-pointer"
                  >
                    <FolderOpen size={14} />
                    <span>Buka Folder</span>
                  </button>
                </div>

                {/* Playlist Backup Status */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Penyimpanan Playlist Persisten</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Dual-Layer Backup aktif: seluruh playlist tersimpan otomatis dan aman.
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[#F4F4F0] bg-[#34343A] px-3 py-1 rounded-[6px]">
                    Tersimpan Otomatis
                  </span>
                </div>

                {/* Clear Cover Art Cache */}
                <div className="p-4 rounded-[10px] bg-[#1F1F23] flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#F4F4F0]">Bersihkan Cache Cover Album</p>
                    <p className="text-[11px] text-[#8D8D93] mt-0.5">
                      Hapus cache riwayat gambar album jika ingin membebaskan ruang memori.
                    </p>
                  </div>
                  <button
                    onClick={handleClearImageCache}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#34343A] hover:bg-[#1F1F23] text-[#E07A7A] text-xs font-medium transition-all cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>{cleanCacheNotice ? 'Cache Dibersihkan!' : 'Bersihkan Cache'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: ABOUT */}
            {activeTab === 'about' && (
              <div className="space-y-5 text-center py-6">
                <div className="w-14 h-14 rounded-[10px] bg-[#1F1F23] flex items-center justify-center mx-auto">
                  <div className="w-6 h-6 flex items-center gap-1">
                    <div className="w-2.5 h-6 bg-[#F4F4F0] rounded-[2px]" />
                    <div className="w-2.5 h-4 bg-[#F4F4F0]/60 rounded-[2px]" />
                  </div>
                </div>
                <div>
                  <h4 className="text-base font-semibold text-[#F4F4F0]">Simple Music</h4>
                  <p className="text-xs text-[#8D8D93] mt-0.5">Versi 1.0.0 • High-Fidelity 48kHz Engine</p>
                </div>
                <p className="text-xs text-[#8D8D93] max-w-sm mx-auto leading-relaxed">
                  Aplikasi pemutar musik modern dengan integrasi YouTube Music berkecepatan tinggi, audio engine lokal, dan tata visual atmosferik yang tenang.
                </p>
                <div className="pt-2 text-[11px] text-[#8D8D93] font-['JetBrains_Mono']">
                  Ditenagai oleh Electron • React • Tailwind CSS • Vite
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sync QR Modal */}
      <SyncQrModal isOpen={isSyncQrOpen} onClose={() => setIsSyncQrOpen(false)} />
    </div>
  );
};
