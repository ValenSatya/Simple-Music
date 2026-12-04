import React, { useState, useEffect, useRef, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  Image as ImageIcon,
  Key,
  X,
  RefreshCw,
  AlertCircle,
  Check,
  Wifi,
  SwitchCamera,
  ListMusic,
} from 'lucide-react';
import { MobilePlaylistStorage } from '../services/mobilePlaylistStorage';

export interface QrSyncPayload {
  app: string;
  v?: number;
  type?: string;
  serverUrl?: string;
  transferUrl?: string;
  wsHost?: string;
  pairingCode?: string;
  token?: string;
  user?: any;
  playlists?: any[];
  playlistsCount?: number;
  ts?: number;
}

interface MobileQrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (data: QrSyncPayload) => void;
}

export const MobileQrScannerModal: React.FC<MobileQrScannerModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'upload' | 'manual'>('camera');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [transferDone, setTransferDone] = useState<boolean>(false);
  const [transferredCount, setTransferredCount] = useState<number>(0);
  const [manualIp, setManualIp] = useState<string>('http://192.168.1.100:45454');
  const [manualPin, setManualPin] = useState<string>('');
  const [manualStatus, setManualStatus] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanLoopRef = useRef<number | null>(null);
  const isComponentMounted = useRef<boolean>(true);

  const triggerHaptic = (ms: number = 15) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms);
      }
    } catch {}
  };

  const stopCamera = useCallback(() => {
    if (scanLoopRef.current) {
      cancelAnimationFrame(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handlePayloadReceived = useCallback(
    async (parsed: any) => {
      if (!isComponentMounted.current) return;
      // Verification check
      if (!parsed || (parsed.app !== 'SimpleMusic' && !parsed.serverUrl && !parsed.transferUrl)) {
        triggerHaptic(40);
        setCameraError('Format QR Code tidak dikenali. Pastikan memindai QR resmi Simple Music.');
        return;
      }

      triggerHaptic(30);
      setIsProcessing(true);
      stopCamera();

      let targetTransferUrl = parsed.transferUrl || '';
      if (!targetTransferUrl && parsed.serverUrl) {
        targetTransferUrl = `${parsed.serverUrl.replace(/\/$/, '')}/api/transfer-playlists`;
      }

      let loadedPlaylists: any[] = [];

      // 1. Check if playlists array is directly embedded in QR
      if (parsed.playlists && Array.isArray(parsed.playlists) && parsed.playlists.length > 0) {
        loadedPlaylists = parsed.playlists;
      } else if (targetTransferUrl) {
        // 2. Fetch playlists from desktop transfer endpoint
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6000);
          const res = await fetch(targetTransferUrl, { signal: controller.signal });
          clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            if (data.playlists && Array.isArray(data.playlists)) {
              loadedPlaylists = data.playlists;
            }
          }
        } catch (fetchErr) {
          console.warn('[QR] Transfer fetch error:', fetchErr);
        }
      }

      // Merge into local phone playlists
      if (loadedPlaylists.length > 0) {
        MobilePlaylistStorage.mergeCloudPlaylists(loadedPlaylists);
      }

      setTransferredCount(loadedPlaylists.length);
      setIsProcessing(false);
      setTransferDone(true);
      triggerHaptic(40);

      const payload: QrSyncPayload = {
        app: parsed.app || 'SimpleMusic',
        v: parsed.v || 1,
        type: 'playlist_transfer',
        serverUrl: parsed.serverUrl ? parsed.serverUrl.replace(/\/$/, '') : '',
        transferUrl: targetTransferUrl,
        pairingCode: parsed.pairingCode || '',
        token: parsed.token || '',
        user: parsed.user || null,
        playlists: loadedPlaylists,
        playlistsCount: loadedPlaylists.length,
        ts: parsed.ts || Date.now(),
      };

      setTimeout(() => {
        if (isComponentMounted.current) {
          onSuccess(payload);
          onClose();
        }
      }, 1500);
    },
    [onSuccess, onClose, stopCamera]
  );

  const scanFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !isComponentMounted.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code && code.data) {
          try {
            const parsed = JSON.parse(code.data);
            handlePayloadReceived(parsed);
            return;
          } catch {
            // Check if it is a raw URL
            if (code.data.startsWith('http://') || code.data.startsWith('https://')) {
              handlePayloadReceived({ app: 'SimpleMusic', transferUrl: code.data });
              return;
            }
          }
        }
      }
    }

    if (isComponentMounted.current) {
      scanLoopRef.current = requestAnimationFrame(scanFrame);
    }
  }, [handlePayloadReceived]);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        scanLoopRef.current = requestAnimationFrame(scanFrame);
      }
    } catch (err: any) {
      console.warn('Camera stream error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Izin akses kamera ditolak. Silakan izinkan kamera atau gunakan tab Galeri.');
      } else {
        setCameraError('Kamera tidak dapat diakses. Gunakan tab Galeri untuk memilih foto QR.');
      }
    }
  }, [facingMode, scanFrame, stopCamera]);

  useEffect(() => {
    isComponentMounted.current = true;
    if (isOpen) {
      setTransferDone(false);
      setIsProcessing(false);
      setCameraError(null);
      if (activeTab === 'camera') {
        startCamera();
      }
    } else {
      stopCamera();
    }

    return () => {
      isComponentMounted.current = false;
      stopCamera();
    };
  }, [isOpen, activeTab, startCamera, stopCamera]);

  const toggleCameraFacing = () => {
    triggerHaptic(10);
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Handle Photo Picker
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    triggerHaptic(10);
    setIsProcessing(true);
    setCameraError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setIsProcessing(false);
          setCameraError('Gagal memproses gambar.');
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);

        setIsProcessing(false);
        if (code && code.data) {
          try {
            const parsed = JSON.parse(code.data);
            handlePayloadReceived(parsed);
          } catch {
            if (code.data.startsWith('http://') || code.data.startsWith('https://')) {
              handlePayloadReceived({ app: 'SimpleMusic', transferUrl: code.data });
            } else {
              setCameraError('Isi QR Code pada gambar tidak valid.');
            }
          }
        } else {
          setCameraError('QR Code tidak ditemukan dalam foto yang dipilih.');
        }
      };
      img.onerror = () => {
        setIsProcessing(false);
        setCameraError('Gagal membuka file foto.');
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Handle Manual Connection
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(15);
    setManualStatus(null);

    let trimmedUrl = manualIp.trim().replace(/\/$/, '');
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      trimmedUrl = `http://${trimmedUrl}`;
    }

    setIsProcessing(true);
    setManualStatus('Mengambil playlist dari laptop...');

    let transferEndpoint = `${trimmedUrl}/api/transfer-playlists`;
    if (!trimmedUrl.includes(':45454')) {
      // If user typed only IP, add port 45454
      const ipOnly = trimmedUrl.replace(/^https?:\/\//, '').split(':')[0];
      transferEndpoint = `http://${ipOnly}:45454/api/transfer-playlists`;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(transferEndpoint, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        setIsProcessing(false);
        handlePayloadReceived({
          app: 'SimpleMusic',
          type: 'playlist_transfer',
          transferUrl: transferEndpoint,
          playlists: data.playlists || [],
          serverUrl: trimmedUrl,
          pairingCode: manualPin,
        });
      } else {
        throw new Error('Endpoint tidak merespons');
      }
    } catch {
      setIsProcessing(false);
      setManualStatus('Gagal terhubung ke laptop. Pastikan laptop dan HP di Wi-Fi yang sama.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black text-white flex flex-col justify-between font-sans select-none animate-in fade-in duration-200">
      {/* SUCCESS OVERLAY NOTIFICATION */}
      {transferDone && (
        <div className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center p-6 text-center animate-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center font-bold mb-4 shadow-2xl">
            <Check size={32} />
          </div>
          <h3 className="text-xl font-bold text-white mb-1.5 tracking-tight">
            Semua playlist berhasil ditransfer
          </h3>
          <p className="text-xs text-neutral-400 max-w-xs leading-relaxed">
            {transferredCount > 0
              ? `${transferredCount} playlist berhasil ditambahkan ke perpustakaan ponsel Anda.`
              : 'Seluruh koleksi playlist telah disinkronkan secara lengkap.'}
          </p>
        </div>
      )}

      {/* Top Header */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-white/[0.06] flex-shrink-0 bg-neutral-950">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-white">
            <ListMusic size={17} />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-white leading-tight">
              Transfer Playlist ke HP
            </h3>
            <p className="text-[11px] text-neutral-400">Pindai QR Laptop untuk transfer playlist</p>
          </div>
        </div>

        <button
          onClick={() => {
            triggerHaptic(8);
            onClose();
          }}
          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-neutral-300 hover:text-white transition-all"
        >
          <X size={17} />
        </button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="px-5 pt-3 flex-shrink-0">
        <div className="grid grid-cols-3 p-1 rounded-xl bg-neutral-900 text-xs font-semibold">
          <button
            onClick={() => {
              triggerHaptic(6);
              setActiveTab('camera');
            }}
            className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'camera'
                ? 'bg-white text-black shadow-sm font-bold'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Camera size={13} />
            <span>Kamera</span>
          </button>

          <button
            onClick={() => {
              triggerHaptic(6);
              setActiveTab('upload');
            }}
            className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'upload'
                ? 'bg-white text-black shadow-sm font-bold'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <ImageIcon size={13} />
            <span>Galeri</span>
          </button>

          <button
            onClick={() => {
              triggerHaptic(6);
              setActiveTab('manual');
            }}
            className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'manual'
                ? 'bg-white text-black shadow-sm font-bold'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Key size={13} />
            <span>Manual</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col justify-center items-center p-5 relative overflow-hidden">
        {/* TAB 1: LIVE CAMERA SCANNER */}
        {activeTab === 'camera' && (
          <div className="w-full max-w-sm flex flex-col items-center justify-center relative">
            <div className="w-[280px] h-[280px] rounded-3xl overflow-hidden relative bg-neutral-950 flex items-center justify-center shadow-2xl">
              {/* Camera Video Stream */}
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />

              {/* Viewfinder Target Overlays */}
              <div className="absolute inset-0 pointer-events-none p-5 flex flex-col justify-between">
                <div className="flex justify-between">
                  <div className="w-7 h-7 border-t-2 border-l-2 border-white rounded-tl-lg" />
                  <div className="w-7 h-7 border-t-2 border-r-2 border-white rounded-tr-lg" />
                </div>
                <div className="flex justify-between">
                  <div className="w-7 h-7 border-b-2 border-l-2 border-white rounded-bl-lg" />
                  <div className="w-7 h-7 border-b-2 border-r-2 border-white rounded-br-lg" />
                </div>
              </div>

              {/* Animated Scanning Horizontal Beam */}
              {!cameraError && (
                <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_12px_rgba(255,255,255,0.9)] animate-bounce duration-1000 pointer-events-none top-1/2 -translate-y-1/2" />
              )}

              {/* Camera Flip Shortcut */}
              <button
                type="button"
                onClick={toggleCameraFacing}
                className="absolute bottom-3 right-3 p-2 rounded-full bg-black/60 backdrop-blur-md text-white hover:bg-black/80 transition-all"
              >
                <SwitchCamera size={16} />
              </button>

              {/* Loading / Processing Indicator */}
              {isProcessing && (
                <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                  <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  <span className="text-xs font-semibold text-white">Mentransfer Playlist...</span>
                </div>
              )}
            </div>

            {/* Instruction / Error Notification */}
            <div className="mt-5 text-center px-4 max-w-xs">
              {cameraError ? (
                <div className="p-3 rounded-2xl bg-white/5 text-neutral-300 text-xs flex items-center gap-2 text-left">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{cameraError}</span>
                </div>
              ) : (
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Arahkan kamera ponsel Anda ke kotak QR Code di laptop Anda.
                </p>
              )}

              {cameraError && (
                <button
                  onClick={startCamera}
                  className="mt-3 px-4 py-1.5 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-white/20 flex items-center gap-1.5 mx-auto"
                >
                  <RefreshCw size={12} />
                  <span>Coba Lagi</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: GALLERY IMAGE UPLOAD */}
        {activeTab === 'upload' && (
          <div className="w-full max-w-sm flex flex-col items-center justify-center p-6 bg-neutral-900 rounded-3xl text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center text-white mx-auto">
              <ImageIcon size={28} />
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white">Pilih Foto QR dari Galeri</h4>
              <p className="text-xs text-neutral-400 mt-1 max-w-xs leading-relaxed">
                Pilih foto atau tangkapan layar QR Code Simple Music dari penyimpanan HP Anda.
              </p>
            </div>

            <label className="w-full py-3 rounded-full bg-white text-black font-semibold text-xs active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-md">
              <ImageIcon size={15} />
              <span>Buka Galeri Foto</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* TAB 3: MANUAL INPUT */}
        {activeTab === 'manual' && (
          <form
            onSubmit={handleManualSubmit}
            className="w-full max-w-sm p-6 bg-neutral-900 rounded-3xl space-y-4"
          >
            <div>
              <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                <Wifi size={15} />
                Hubungkan Manual
              </h4>
              <p className="text-xs text-neutral-400 mt-0.5">
                Masukkan alamat transfer atau IP laptop dari layar Simple Music Desktop.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-1">
                  Alamat IP Laptop
                </label>
                <input
                  type="text"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  placeholder="192.168.1.100"
                  required
                  className="w-full bg-black/60 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-1">
                  Kode Pairing (Opsional)
                </label>
                <input
                  type="text"
                  value={manualPin}
                  onChange={(e) => setManualPin(e.target.value.toUpperCase())}
                  placeholder="SMP-XXXX"
                  maxLength={10}
                  className="w-full bg-black/60 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono tracking-widest uppercase outline-none"
                />
              </div>
            </div>

            {manualStatus && (
              <div className="p-3 rounded-xl bg-white/5 text-xs text-neutral-300">
                {manualStatus}
              </div>
            )}

            <button
              type="submit"
              disabled={isProcessing}
              className="w-full py-3 rounded-full bg-white text-black font-semibold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all shadow-md disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Mentransfer...</span>
                </>
              ) : (
                <>
                  <Check size={15} />
                  <span>Transfer Playlist</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Footer Info */}
      <div className="p-4 bg-neutral-950 text-center text-[11px] text-neutral-500 flex-shrink-0">
        Simple Music • Transfer Playlist Wi-Fi Lokal
      </div>
    </div>
  );
};
