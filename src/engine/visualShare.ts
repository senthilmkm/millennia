import React from 'react';
import { Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { COLORS } from '../theme';

export interface VisualCardRow {
  label: string;
  value: string;
  highlightColor?: string;
}

export interface VisualCardPayload {
  badge?: string;
  title: string;
  subtitle: string;
  accentColor?: string;
  rows: VisualCardRow[];
  footerNote?: string;
  fileName?: string;
  fallbackText: string;
}

function wrapCanvasText(
  ctx: any,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: any,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders a Retina-crisp Millennia Obsidian & Gold PNG card on Web,
 * matching the exact visual style of the in-app modal/card.
 */
async function shareOrDownloadWebCard(payload: VisualCardPayload): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  try {
    const W = 920;
    const pad = 44;
    const innerW = W - pad * 2;
    const accent = payload.accentColor || COLORS.gold;

    // Pre-calculate height based on rows & optional footer
    const rowCount = payload.rows.length;
    const headerH = 195;
    const rowH = 74;
    const footerH = payload.footerNote ? 130 : 84;
    const H = Math.max(540, headerH + rowCount * rowH + footerH + pad);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'failed';

    // 1. Deep obsidian space backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#050814');
    bg.addColorStop(0.5, '#0A1022');
    bg.addColorStop(1, '#04060D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial cosmic glow behind header
    const glow = ctx.createRadialGradient(W / 2, 110, 10, W / 2, 110, 420);
    glow.addColorStop(0, 'rgba(232, 197, 123, 0.16)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 420);

    // Subtle deterministic stars
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197 + 53) % (W - 20)) + 10;
      const sy = ((i * 313 + 29) % (H - 20)) + 10;
      const sr = (i % 3) * 0.6 + 0.7;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Outer Gold-Bordered Card Frame (matches modalCard)
    drawRoundedRect(ctx, 22, 22, W - 44, H - 44, 28);
    ctx.fillStyle = 'rgba(10, 16, 32, 0.94)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(232, 197, 123, 0.48)';
    ctx.stroke();

    // 3. Badge + Title + Subtitle
    let curY = 66;
    if (payload.badge) {
      ctx.fillStyle = accent;
      ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(payload.badge.toUpperCase(), pad, curY);
      curY += 36;
    }

    ctx.fillStyle = COLORS.gold;
    ctx.font = '700 30px Georgia, "Times New Roman", serif';
    const titleLines = wrapCanvasText(ctx, payload.title, innerW);
    for (const line of titleLines.slice(0, 2)) {
      ctx.fillText(line, pad, curY);
      curY += 36;
    }

    ctx.fillStyle = COLORS.silver;
    ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(payload.subtitle, pad, curY + 4);
    curY += 28;

    // Divider line
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, curY);
    ctx.lineTo(W - pad, curY);
    ctx.stroke();
    curY += 22;

    // 4. Styled Data Rows (matching timingBox / gridCard)
    for (const row of payload.rows) {
      drawRoundedRect(ctx, pad, curY, innerW, 60, 14);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = '600 17px system-ui, -apple-system, sans-serif';
      ctx.fillText(row.label, pad + 18, curY + 24);

      ctx.fillStyle = row.highlightColor || '#FFFFFF';
      ctx.font = '700 20px system-ui, -apple-system, sans-serif';
      const valTrunc = row.value.length > 56 ? `${row.value.slice(0, 55)}…` : row.value;
      ctx.fillText(valTrunc, pad + 18, curY + 49);

      curY += rowH;
    }

    // 5. Optional footer note
    if (payload.footerNote) {
      ctx.fillStyle = COLORS.silver;
      ctx.font = 'italic 16px Georgia, serif';
      const fLines = wrapCanvasText(ctx, payload.footerNote, innerW);
      let fy = curY + 14;
      for (const line of fLines.slice(0, 2)) {
        ctx.fillText(line, pad, fy);
        fy += 22;
      }
    }

    // 6. Millennia Brand Watermark Footer
    ctx.fillStyle = 'rgba(232, 197, 123, 0.78)';
    ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('✦ MILLENNIA · CELESTIAL ASTROLABE & ALMANAC (1 AD – 2500 AD)', pad, H - 42);

    // Export as PNG Blob
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return 'failed';

    const safeName = `${(payload.fileName || 'millennia-card').replace(/[^a-z0-9-_]/gi, '_')}.png`;
    const file = new File([blob], safeName, { type: 'image/png' });

    // Try Web Share API with image file (iOS Safari, Android Chrome, Edge)
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    if (nav?.share && nav?.canShare && nav.canShare({ files: [file] })) {
      try {
        await nav.share({
          title: payload.title,
          files: [file],
        });
        return 'shared';
      } catch {
        // User cancelled or blocked — fall through to download
      }
    }

    // Instant PNG Download on Desktop Web
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

/**
 * Universal Visual Card Share:
 * - On iOS & Android: captures the exact rendered modal/card as a Retina PNG via react-native-view-shot
 *   and opens the native Share Sheet via expo-sharing.
 * - On Web: renders a matching Obsidian & Gold HD PNG card and shares/downloads it.
 */
export async function shareVisualCard(
  viewRef: React.RefObject<any> | null,
  payload: VisualCardPayload,
  onFallbackShare: (title: string, body: string) => void,
  onToast?: (msg: string) => void
): Promise<void> {
  if (Platform.OS === 'web') {
    const res = await shareOrDownloadWebCard(payload);
    if (res === 'shared') {
      onToast?.('✦ Shared styled card image!');
      return;
    }
    if (res === 'downloaded') {
      onToast?.('⬇ Saved styled Millennia PNG card!');
      return;
    }
    onFallbackShare(payload.title, payload.fallbackText);
    return;
  }

  // Native iOS / Android: pixel-perfect capture of the actual styled card/modal!
  try {
    if (viewRef?.current && (await Sharing.isAvailableAsync())) {
      const uri = await captureRef(viewRef, {
        format: 'png',
        quality: 1,
      });
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: payload.title,
      });
      return;
    }
  } catch {
    // Fall through to text share if capture fails
  }

  onFallbackShare(payload.title, payload.fallbackText);
}
