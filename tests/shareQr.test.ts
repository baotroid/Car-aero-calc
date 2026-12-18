import { describe, expect, it } from 'vitest';
import { qrSvgForLink } from '../src/state/shareQr';
import { encodeShareParams } from '../src/state/shareUrl';
import { findPreset, paramsFromPreset } from '../src/api/presets';

describe('share link QR code (T6.4)', () => {
  it('renders a non-empty SVG QR for a real share link token', () => {
    const params = paramsFromPreset(findPreset('toyota-camry-xv70-2020')!);
    const link = `https://example.invalid/#p=${encodeShareParams(params)}`;
    const svg = qrSvgForLink(link)!;
    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox="0 0 ');
    expect(svg).toContain('<path');
    // Deterministic for the same link.
    expect(qrSvgForLink(link)).toBe(svg);
  });

  it('returns null for empty input instead of throwing', () => {
    expect(qrSvgForLink('')).toBeNull();
    expect(qrSvgForLink('   ')).toBeNull();
  });
});

