import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onInstalledRolePrompt?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onInstalledRolePrompt,
}) => {
  const { isInstallable, isInstalled, install, openInstallModal } = usePWAInstall();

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
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 shadow-[0_4px_18px_rgba(245,158,11,0.3)] transition-all whitespace-nowrap shrink-0"
    >
      <Download className="w-3.5 h-3.5 stroke-[2.5]" />
      Install App
    </button>
  );
};
