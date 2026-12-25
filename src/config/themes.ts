// 全站极光主题预设表：建站器与真实网站共用此配置，保证所见即所得

export type AccentThemeId = 'cyan' | 'violet' | 'amber';

export interface AccentThemePreset {
  id: AccentThemeId;
  label: string;
  description: string;
  primaryHex: string;
  secondaryHex: string;
  primaryRgba: string;
  secondaryRgba: string;
  tertiaryRgba: string;
  badgeTextClass: string;
}

export const accentThemes: Record<AccentThemeId, AccentThemePreset> = {
  cyan: {
    id: 'cyan',
    label: '极光青蓝',
    description: '冷峻科技极客风，高对比度蓝绿极光',
    primaryHex: '#38bdf8',
    secondaryHex: '#34d399',
    primaryRgba: 'rgba(56, 189, 248, 0.34)',
    secondaryRgba: 'rgba(129, 140, 248, 0.16)',
    tertiaryRgba: 'rgba(52, 211, 153, 0.25)',
    badgeTextClass: 'text-sky-400',
  },
  violet: {
    id: 'violet',
    label: '赛博紫粉',
    description: '未来感 AI 实验室风格，紫粉渐变光晕',
    primaryHex: '#a78bfa',
    secondaryHex: '#f472b6',
    primaryRgba: 'rgba(167, 139, 250, 0.34)',
    secondaryRgba: 'rgba(244, 114, 182, 0.18)',
    tertiaryRgba: 'rgba(232, 121, 249, 0.22)',
    badgeTextClass: 'text-violet-400',
  },
  amber: {
    id: 'amber',
    label: '琥珀暖金',
    description: '温暖人文写作风格，金橙极光衬托文字',
    primaryHex: '#fbbf24',
    secondaryHex: '#fb923c',
    primaryRgba: 'rgba(251, 191, 36, 0.30)',
    secondaryRgba: 'rgba(251, 146, 60, 0.18)',
    tertiaryRgba: 'rgba(245, 158, 11, 0.22)',
    badgeTextClass: 'text-amber-400',
  },
};
