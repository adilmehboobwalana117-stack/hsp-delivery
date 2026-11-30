import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { HSP_QR_LOGO_SVG_DATA_URI } from '../utils/appDownload';

interface BrandedHSPQRCodeProps {
  value: string;
  size?: number;
  className?: string;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

/**
 * High-reliability Level-H QR Code with the official black-and-gold
 * "HSP delivery" logo cleanly excavated in the center.
 *
 * Scan reliability engineering:
 * - Level "H" provides 30% error correction capacity.
 * - Center badge is sized to ~25% of QR width (~6.25% of area), leaving >23%
 *   recovery margin for instant phone camera recognition on screens and print.
 * - Generous quiet zone (`marginSize={4}`) guarantees fast autofocus lock.
 */
export const BrandedHSPQRCode: React.FC<BrandedHSPQRCodeProps> = ({
  value,
  size = 148,
  className = '',
  svgRef,
}) => {
  const logoDimension = Math.max(28, Math.round(size * 0.25));

  return (
    <QRCodeSVG
      ref={svgRef}
      value={value}
      size={size}
      bgColor="#FFFFFF"
      fgColor="#09090B"
      level="H"
      marginSize={4}
      className={className}
      title="Scan QR code to install HSP delivery app on Android or iOS"
      imageSettings={{
        src: HSP_QR_LOGO_SVG_DATA_URI,
        height: logoDimension,
        width: logoDimension,
        excavate: true,
      }}
    />
  );
};

/**
 * Exports a crisp 1024×1240 branded PNG card containing the Level-H QR code
 * with the centered HSP delivery emblem, ready for WhatsApp sharing or printing.
 */
export async function downloadBrandedQRPng(
  svgElement: SVGSVGElement | null,
  downloadUrl: string
): Promise<boolean> {
  if (!svgElement || typeof document === 'undefined') {
    return false;
  }

  try {
    const serializer = new XMLSerializer();
    const clonedSvg = svgElement.cloneNode(true) as SVGSVGElement;
    clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clonedSvg.setAttribute('width', '760');
    clonedSvg.setAttribute('height', '760');

    const svgMarkup = serializer.serializeToString(clonedSvg);
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const svgObjectUrl = URL.createObjectURL(svgBlob);

    try {
      const qrImage = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not render QR SVG to canvas'));
        img.src = svgObjectUrl;
      });

      const canvas = document.createElement('canvas');
      const W = 1024;
      const H = 1240;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;

      // Crisp white background for universal print & WhatsApp contrast
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      // Sleek top black-and-gold header band
      ctx.fillStyle = '#07070A';
      ctx.fillRect(0, 0, W, 186);

      // Gold bottom divider under header
      const goldGrad = ctx.createLinearGradient(0, 0, W, 0);
      goldGrad.addColorStop(0, '#D97706');
      goldGrad.addColorStop(0.5, '#FACC15');
      goldGrad.addColorStop(1, '#D97706');
      ctx.fillStyle = goldGrad;
      ctx.fillRect(0, 180, W, 8);

      // Header text
      ctx.fillStyle = '#FACC15';
      ctx.font = '800 56px Poppins, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HSP delivery', W / 2, 92);

      ctx.fillStyle = '#E4E4E7';
      ctx.font = '600 26px Inter, Arial, sans-serif';
      ctx.fillText('Scan with Phone Camera to Install App (Android & iOS)', W / 2, 144);

      // Outer gold frame around QR
      const qrSize = 740;
      const qrX = Math.round((W - qrSize) / 2);
      const qrY = 236;

      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 6;
      ctx.strokeRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28);

      ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

      // Footer instructions
      ctx.fillStyle = '#09090B';
      ctx.font = '700 30px Poppins, Arial, sans-serif';
      ctx.fillText('Android: Scan & Tap Install   ·   iOS: Open in Safari & Add to Home Screen', W / 2, 1054);

      ctx.fillStyle = '#52525B';
      ctx.font = '500 22px Inter, Arial, sans-serif';
      ctx.fillText('Customer · Rider · Business Owner · Hasilpur & Pakistan', W / 2, 1106);

      ctx.fillStyle = '#71717A';
      ctx.font = '500 18px monospace';
      const displayUrl =
        downloadUrl.length > 74 ? `${downloadUrl.slice(0, 71)}...` : downloadUrl;
      ctx.fillText(displayUrl, W / 2, 1168);

      const pngDataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = 'HSP-delivery-QR.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    } finally {
      URL.revokeObjectURL(svgObjectUrl);
    }
  } catch {
    return false;
  }
}
