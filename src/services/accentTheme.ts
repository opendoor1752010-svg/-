import { ThemeMode } from '../types/system';

export interface SystemAccentPreset {
  id: string;
  name: string;
  subtitle: string;
  hex: string;
}

export const SYSTEM_ACCENT_PRESETS: SystemAccentPreset[] = [
  {
    id: 'electric-cyan',
    name: 'السيان الكهربائي',
    subtitle: 'طاقة النظام الكلاسيكية',
    hex: '#00D2FF',
  },
  {
    id: 'monarch-violet',
    name: 'بنفسجي ملك الظلال',
    subtitle: 'هالة السيادة والتجاوز',
    hex: '#9D4EDD',
  },
  {
    id: 'plasma-emerald',
    name: 'الزمرد البلازمي',
    subtitle: 'نبض الحيوية الفائق',
    hex: '#00E59B',
  },
  {
    id: 'solar-amber',
    name: 'الكهرمان الإمبراطوري',
    subtitle: 'توهّج النيازك الذهبي',
    hex: '#FF9F1C',
  },
  {
    id: 'neon-magenta',
    name: 'ماجنتا الشفق',
    subtitle: 'شرارة الاختراق القصوى',
    hex: '#FF2E93',
  },
  {
    id: 'cobalt-nova',
    name: 'نوفا الكوبالت',
    subtitle: 'تردد التركيز العميق',
    hex: '#3A86FF',
  },
];

export const DEFAULT_ACCENT_HEX = '#00D2FF';

export function normalizeHex(hex: string | undefined): string {
  if (!hex) return DEFAULT_ACCENT_HEX;
  const cleaned = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return DEFAULT_ACCENT_HEX;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex);
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function applySystemAccentCssVars(hexInput: string, theme: ThemeMode): void {
  if (typeof document === 'undefined') return;

  const baseHex = normalizeHex(hexInput);
  const { r, g, b } = hexToRgb(baseHex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const lum = relativeLuminance(r, g, b);

  // Readable primary button fill in Day mode (avoid ultra-bright pastel fill washing out white text or vice versa)
  const buttonFillHex =
    theme === 'day' && lum > 0.55
      ? hslToHex(h, Math.max(s, 72), Math.min(l, 44))
      : baseHex;
  const fillRgb = hexToRgb(buttonFillHex);
  const fillLum = relativeLuminance(fillRgb.r, fillRgb.g, fillRgb.b);
  const onAccentHex = fillLum > 0.43 ? '#07090F' : '#FFFFFF';

  // High-contrast text variant for labels, links, active tab labels, and numbers
  const textHex =
    theme === 'dark'
      ? hslToHex(h, Math.max(s, 70), Math.max(66, Math.min(82, l + 14)))
      : hslToHex(h, Math.max(s, 72), Math.min(36, Math.max(24, l - 18)));

  const secondaryGlowHex = hslToHex((h + 28) % 360, Math.min(95, Math.max(65, s)), theme === 'dark' ? 62 : 46);

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--sys-accent', buttonFillHex);
  rootStyle.setProperty('--sys-accent-raw', baseHex);
  rootStyle.setProperty('--sys-accent-rgb', `${r}, ${g}, ${b}`);
  rootStyle.setProperty('--sys-accent-text', textHex);
  rootStyle.setProperty('--sys-accent-on', onAccentHex);
  rootStyle.setProperty('--sys-accent-secondary', secondaryGlowHex);
  rootStyle.setProperty(
    '--sys-accent-soft',
    theme === 'dark'
      ? `rgba(${r}, ${g}, ${b}, 0.14)`
      : `rgba(${r}, ${g}, ${b}, 0.11)`
  );
  rootStyle.setProperty(
    '--sys-accent-border',
    theme === 'dark'
      ? `rgba(${r}, ${g}, ${b}, 0.42)`
      : `rgba(${r}, ${g}, ${b}, 0.48)`
  );
  rootStyle.setProperty(
    '--sys-accent-glow',
    theme === 'dark'
      ? `0 0 0 1px rgba(${r}, ${g}, ${b}, 0.28), 0 8px 28px -12px rgba(${r}, ${g}, ${b}, 0.34)`
      : `0 0 0 1px rgba(${r}, ${g}, ${b}, 0.2), 0 6px 20px -10px rgba(${r}, ${g}, ${b}, 0.22)`
  );
}
