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
      fgColor="#003893"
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
 * with the centered HSP delivery Multani archway emblem, ready for WhatsApp sharing or printing.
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
    // Remove external <image> inside SVG before Blob serialization; we stamp the PNG emblem directly onto canvas
    clonedSvg.querySelectorAll('image').forEach((node) => node.remove());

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

      const emblemImage = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = HSP_QR_LOGO_SVG_DATA_URI;
      });

      const canvas = document.createElement('canvas');
      const W = 1024;
      const H = 1240;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;

      // Crisp ivory-white background matching the brand emblem
      ctx.fillStyle = '#F9F9F6';
      ctx.fillRect(0, 0, W, H);

      // Royal Multani Midnight Blue top header band
      const headerGrad = ctx.createLinearGradient(0, 0, W, 186);
      headerGrad.addColorStop(0, '#061229');
      headerGrad.addColorStop(0.5, '#003893');
      headerGrad.addColorStop(1, '#061229');
      ctx.fillStyle = headerGrad;
      ctx.fillRect(0, 0, W, 186);

      // Turquoise-to-Heritage-Gold bottom divider under header
      const accentGrad = ctx.createLinearGradient(0, 0, W, 0);
      accentGrad.addColorStop(0, '#00A8CC');
      accentGrad.addColorStop(0.5, '#F2CA52');
      accentGrad.addColorStop(1, '#00A8CC');
      ctx.fillStyle = accentGrad;
      ctx.fillRect(0, 180, W, 8);

      // Header text
      ctx.fillStyle = '#F2CA52';
      ctx.font = '800 56px Poppins, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HSP delivery', W / 2, 92);

      ctx.fillStyle = '#E0F2FE';
      ctx.font = '600 26px Inter, Arial, sans-serif';
      ctx.fillText('1-Click App Download · Scan with Phone Camera (Android & iOS)', W / 2, 144);

      // Outer Royal Blue frame around QR
      const qrSize = 740;
      const qrX = Math.round((W - qrSize) / 2);
      const qrY = 236;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28);
      ctx.strokeStyle = '#003893';
      ctx.lineWidth = 6;
      ctx.strokeRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28);

      ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

      // Stamp crisp official Multani archway emblem cleanly in the excavated QR center
      if (emblemImage) {
        const badgeSize = Math.round(qrSize * 0.25);
        const bx = Math.round(qrX + (qrSize - badgeSize) / 2);
        const by = Math.round(qrY + (qrSize - badgeSize) / 2);
        ctx.fillStyle = '#F9F9F6';
        ctx.fillRect(bx - 8, by - 8, badgeSize + 16, badgeSize + 16);
        ctx.strokeStyle = '#E2B743';
        ctx.lineWidth = 4;
        ctx.strokeRect(bx - 8, by - 8, badgeSize + 16, badgeSize + 16);
        ctx.drawImage(emblemImage, bx, by, badgeSize, badgeSize);
      }

      // Footer instructions
      ctx.fillStyle = '#003893';
      ctx.font = '700 28px Poppins, Arial, sans-serif';
      ctx.fillText('Scan QR → Tap 1-Click Install on Android or iPhone Safari', W / 2, 1054);

      ctx.fillStyle = '#00809E';
      ctx.font = '600 22px Inter, Arial, sans-serif';
      ctx.fillText('Auto-Updates Enabled · Customer · Rider · Business Owner', W / 2, 1106);

      ctx.fillStyle = '#475569';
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
