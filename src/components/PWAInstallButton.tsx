import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { HSP_QR_LOGO_SVG_DATA_URI } from '../utils/appDownload';

interface PWAInstallButtonProps {
  onInstalledRolePrompt?: () => void;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onInstalledRolePrompt,
  className = '',
}) => {
  const { isInstallable, isInstalled, installStatus, install, openInstallModal } = usePWAInstall();

  // Hide install button once running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onInstalledRolePrompt?.();
        return;
      }
    }
    openInstallModal('button');
  };

  return (
    <button
      type="button"
      disabled={installStatus === 'prompting'}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 shadow-[0_4px_18px_rgba(245,158,11,0.3)] transition-all whitespace-nowrap shrink-0 disabled:opacity-70 ${className}`}
    >
      <Download className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
      <span>{installStatus === 'prompting' ? 'Installing...' : 'Install App'}</span>
    </button>
  );
};

/**
 * Slim Front-Top PWA Install Bar shown right below the header when opening via
 * QR scan or web link on Android, iOS, or Desktop (auto-hides once installed).
 */
export const TopPWAInstallBanner: React.FC<PWAInstallButtonProps> = ({
  onInstalledRolePrompt,
}) => {
  const { isInstallable, isInstalled, isIOS, installStatus, install, openInstallModal } =
    usePWAInstall();
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onInstalledRolePrompt?.();
        return;
      }
    }
    openInstallModal('qr');
  };

  return (
    <div className="bg-[#110F08] border-b border-amber-500/30 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={HSP_QR_LOGO_SVG_DATA_URI}
            alt="HSP delivery"
            className="w-8 h-8 rounded-lg shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <p className="text-xs sm:text-sm font-extrabold text-white truncate">
              Install HSP delivery App
            </p>
            <p className="text-[11px] font-medium text-zinc-400 truncate">
              {isIOS
                ? 'Add to iPhone Home Screen in Safari'
                : 'Direct Android & iOS install · Faster ordering'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={installStatus === 'prompting'}
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 transition-all whitespace-nowrap shrink-0 disabled:opacity-70"
          >
            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{installStatus === 'prompting' ? 'Installing...' : 'Install Now'}</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss install banner"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
