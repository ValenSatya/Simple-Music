import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  X,
  RefreshCw,
  Copy,
  Check,
  Smartphone,
  Wifi,
  Globe,
  Radio,
  ListMusic,
} from 'lucide-react';

interface SyncQrModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SyncQrModal: React.FC<SyncQrModalProps> = ({ isOpen, onClose }) => {
  const [qrSvg, setQrSvg] = useState<string>('');
  const [pairingPayload, setPairingPayload] = useState<any | null>(null);
  const [availableIps, setAvailableIps] = useState<string[]>([]);
  const [selectedIp, setSelectedIp] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [transferSuccess, setTransferSuccess] = useState<boolean>(false);
  const [transferredCount, setTransferredCount] = useState<number>(0);

  const fetchPayload = useCallback(async (ipOverride?: string) => {
    if (!window.electronAPI?.getPairingPayload) return;
    setIsLoading(true);
    try {
      const payload = await window.electronAPI.getPairingPayload(ipOverride);
      setPairingPayload(payload);
      if (payload.availableIps && Array.isArray(payload.availableIps)) {
        setAvailableIps(payload.availableIps);
        if (!selectedIp && payload.availableIps.length > 0) {
          setSelectedIp(payload.availableIps[0]);
        }
      }

      // Generate sharp monochrome vector SVG QR Code
      const jsonString = JSON.stringify(payload);
      const svg = await QRCode.toString(jsonString, {
        type: 'svg',
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
        errorCorrectionLevel: 'M',
      });
      setQrSvg(svg);
    } catch (err) {
      console.error('Failed to generate playlist transfer QR:', err);
      // Fallback minimal payload if something went wrong
      try {
        const fallbackStr = JSON.stringify({
          app: 'SimpleMusic',
          type: 'playlist_transfer',
          transferUrl: `http://${selectedIp || '127.0.0.1'}:45454/api/transfer-playlists`,
        });
        const fallbackSvg = await QRCode.toString(fallbackStr, {
          type: 'svg',
          margin: 2,
          color: { dark: '#000000', light: '#ffffff' },
        });
        setQrSvg(fallbackSvg);
      } catch {}
    } finally {
      setIsLoading(false);
    }
  }, [selectedIp]);

  useEffect(() => {
    if (isOpen) {
      setTransferSuccess(false);
      fetchPayload(selectedIp || undefined);
    }
  }, [isOpen, selectedIp, fetchPayload]);

  // Listen for mobile playlist transfer completion
  useEffect(() => {
    if (!isOpen || !window.electronAPI?.onPlaylistTransferred) return;
    const unsub = window.electronAPI.onPlaylistTransferred((info) => {
      setTransferSuccess(true);
      setTransferredCount(info.count);
    });
    return unsub;
  }, [isOpen]);

  const handleIpChange = (ip: string) => {
    setSelectedIp(ip);
    fetchPayload(ip);
  };

  const handleRefresh = async () => {
    if (window.electronAPI?.refreshPairingCode) {
      await window.electronAPI.refreshPairingCode();
    }
    await fetchPayload(selectedIp || undefined);
  };

  const handleCopyCode = () => {
    if (!pairingPayload?.pairingCode) return;
    navigator.clipboard.writeText(pairingPayload.pairingCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyUrl = () => {
    if (!pairingPayload?.transferUrl && !pairingPayload?.serverUrl) return;
    navigator.clipboard.writeText(pairingPayload.transferUrl || pairingPayload.serverUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 select-none font-sans animate-in fade-in duration-200">
      <div className="bg-[#17171A] rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#121214] flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white">
              <Smartphone size={19} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white leading-tight flex items-center gap-2">
                Transfer Playlist ke HP
                {transferSuccess && (
                  <span className="flex items-center gap-1.5 text-xs text-white font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                    <span>Selesai</span>
                  </span>
                )}
              </h3>
              <p className="text-xs text-[#8D8D93] mt-0.5">
                Pindai QR code ini dengan Simple Music di HP untuk mentransfer seluruh playlist
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#8D8D93] hover:text-white transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 scrollbar-none flex-1">
          {/* Transfer Success Banner */}
          {transferSuccess && (
            <div className="p-4 rounded-xl bg-white/10 flex items-center gap-3 animate-in fade-in duration-200">
              <div className="w-7 h-7 rounded-lg bg-white text-black flex items-center justify-center font-bold">
                <Check size={16} />
              </div>
              <div>
                <span className="text-sm font-semibold text-white block">
                  Semua playlist berhasil ditransfer ke HP!
                </span>
                <span className="text-xs text-[#8D8D93]">
                  {transferredCount} playlist berhasil diterima oleh perangkat ponsel Anda.
                </span>
              </div>
            </div>
          )}

          {/* Main QR Code Card */}
          <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-[#121214] relative">
            {isLoading ? (
              <div className="w-64 h-64 rounded-xl bg-white/5 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                <span className="text-xs text-[#8D8D93]">Membuat QR Code...</span>
              </div>
            ) : qrSvg ? (
              <div className="relative group">
                <div
                  className="w-60 h-60 bg-white rounded-xl p-3 flex items-center justify-center shadow-lg shadow-black/40 select-none [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              </div>
            ) : (
              <div className="w-64 h-64 rounded-xl bg-white/5 flex flex-col items-center justify-center text-center p-4">
                <p className="text-xs text-neutral-400">Gagal membuat QR Code.</p>
                <button
                  onClick={handleRefresh}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            {/* Quick pairing PIN code */}
            <div className="mt-4 flex items-center gap-3">
              <div className="text-center">
                <span className="text-[11px] text-[#8D8D93] block uppercase tracking-wider font-semibold">
                  Kode Pairing Cadangan
                </span>
                <span className="font-mono text-lg font-bold text-white tracking-widest px-3 py-1 bg-[#1F1F23] rounded-lg inline-block mt-1">
                  {pairingPayload?.pairingCode || 'SMP-0000'}
                </span>
              </div>
              <button
                onClick={handleCopyCode}
                title="Salin Kode Pairing"
                className="mt-5 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#8D8D93] hover:text-white transition-colors cursor-pointer"
              >
                {copiedCode ? <Check size={16} className="text-white" /> : <Copy size={16} />}
              </button>
              <button
                onClick={handleRefresh}
                title="Segarkan Kode Pairing"
                className="mt-5 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#8D8D93] hover:text-white transition-colors cursor-pointer"
              >
                <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {/* Network Selection and Details */}
          <div className="p-4 rounded-xl bg-[#121214] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Wifi size={14} className="text-[#8D8D93]" />
                <span>Alamat Transfer Wi-Fi / LAN</span>
              </div>
              {availableIps.length > 1 && (
                <span className="text-[11px] text-[#8D8D93]">Tersedia {availableIps.length} jaringan</span>
              )}
            </div>

            {availableIps.length > 1 ? (
              <select
                value={selectedIp}
                onChange={(e) => handleIpChange(e.target.value)}
                className="w-full bg-[#1F1F23] text-white rounded-lg px-3 py-2 text-xs font-mono focus:outline-none"
              >
                {availableIps.map((ip) => (
                  <option key={ip} value={ip}>
                    http://{ip}:45454/api/transfer-playlists
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#1F1F23] font-mono text-xs text-white">
                <span className="truncate">
                  {pairingPayload?.transferUrl || `http://${selectedIp || '127.0.0.1'}:45454/api/transfer-playlists`}
                </span>
                <button
                  onClick={handleCopyUrl}
                  className="ml-2 text-[#8D8D93] hover:text-white transition-colors p-1"
                >
                  {copiedUrl ? <Check size={14} className="text-white" /> : <Copy size={14} />}
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-[#8D8D93]">
              <Globe size={13} />
              <span>Pastikan laptop dan ponsel Anda terhubung ke jaringan Wi-Fi yang sama.</span>
            </div>
          </div>

          {/* Feature Info */}
          <div className="p-3.5 rounded-xl bg-[#121214] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white">
                <ListMusic size={16} />
              </div>
              <div>
                <span className="text-xs font-semibold text-white block">
                  Transfer Seluruh Playlist
                </span>
                <span className="text-[11px] text-[#8D8D93]">
                  Semua lagu, cover, dan urutan playlist otomatis tersinkron
                </span>
              </div>
            </div>
            <span className="text-xs text-white/90 font-medium">Siap Dipindai</span>
          </div>

          {/* Instructions Guide */}
          <div className="text-xs text-[#8D8D93] space-y-1.5 px-1">
            <p className="font-semibold text-white">Langkah Mudah di Ponsel:</p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed text-[11px]">
              <li>Buka aplikasi Simple Music Mobile di ponsel Android Anda.</li>
              <li>Pilih menu Profil atau Library, lalu ketuk "Transfer Playlist".</li>
              <li>Arahkan kamera ponsel ke kotak QR Code di atas.</li>
              <li>Notifikasi "Semua playlist berhasil ditransfer" akan muncul otomatis.</li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#121214] flex justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white text-black font-semibold text-xs hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
