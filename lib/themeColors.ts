// Tailwind class sets the portfolio content uses for each look. Shared
// objects (rather than built per render) keep PortfolioContent memoized.
export type ThemeColors = typeof UNDERWATER_COLORS;

export const UNDERWATER_COLORS = {
  text: 'text-cyan-100', textLighter: 'text-cyan-100/90', highlight: 'text-cyan-300',
  highlightStrong: 'text-cyan-200', border: 'border-cyan-400/20', timeline: 'bg-cyan-400/30',
  timelineDot: 'bg-cyan-500', timelineDotBorder: 'border-[#002851]', cardBg: 'bg-black/20',
  tagBg: 'bg-cyan-900/50', tagHoverBg: 'hover:bg-cyan-800/70', toolTagBg: 'bg-slate-800/50',
  toolTagHoverBg: 'hover:bg-slate-700/70', searchBg: 'bg-slate-900/50', searchBorder: 'border-cyan-400/30',
  searchRing: 'focus:ring-cyan-400', searchPlaceholder: 'placeholder-cyan-200/50', periodBg: 'bg-[#004e92]',
  heroGradient: 'from-cyan-300 to-blue-400', contactIcon: 'text-cyan-300'
};

export const DEEPSEA_COLORS: ThemeColors = {
  text: 'text-emerald-100', textLighter: 'text-emerald-100/80', highlight: 'text-emerald-300',
  highlightStrong: 'text-emerald-200', border: 'border-emerald-400/15', timeline: 'bg-emerald-400/25',
  timelineDot: 'bg-emerald-400', timelineDotBorder: 'border-black', cardBg: 'bg-black/50',
  tagBg: 'bg-emerald-900/40', tagHoverBg: 'hover:bg-emerald-800/60', toolTagBg: 'bg-slate-900/60',
  toolTagHoverBg: 'hover:bg-slate-800/70', searchBg: 'bg-black/60', searchBorder: 'border-emerald-400/25',
  searchRing: 'focus:ring-emerald-400', searchPlaceholder: 'placeholder-emerald-200/40', periodBg: 'bg-[#001208]',
  heroGradient: 'from-emerald-300 to-cyan-400', contactIcon: 'text-emerald-300'
};

// The pixel ecosystem is busier behind the text than the aquarium, so cards
// and the period badges sit on darker backing.
export const PIXEL_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  cardBg: 'bg-[#020b24]/70',
  searchBg: 'bg-[#020b24]/80',
  periodBg: 'bg-[#06306b]',
};

// The pond's content sits on dark green backing, with emerald accents.
export const POND_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-emerald-50', textLighter: 'text-emerald-50/90', highlight: 'text-emerald-300',
  highlightStrong: 'text-emerald-200', border: 'border-emerald-400/20', timeline: 'bg-emerald-400/30',
  timelineDot: 'bg-emerald-500', timelineDotBorder: 'border-[#0b1a14]',
  cardBg: 'bg-[#0b1a14]/75', tagBg: 'bg-emerald-900/50', tagHoverBg: 'hover:bg-emerald-800/70',
  searchBg: 'bg-[#0b1a14]/80', searchBorder: 'border-emerald-400/30', searchRing: 'focus:ring-emerald-400',
  searchPlaceholder: 'placeholder-emerald-200/50', periodBg: 'bg-[#1e4a32]',
  heroGradient: 'from-emerald-300 to-lime-300', contactIcon: 'text-emerald-300',
};

export const SHRINE_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-amber-50', textLighter: 'text-amber-50/90', highlight: 'text-amber-300',
  highlightStrong: 'text-amber-200', border: 'border-amber-400/20', timeline: 'bg-amber-400/30',
  timelineDot: 'bg-orange-500', timelineDotBorder: 'border-[#0a1022]',
  cardBg: 'bg-[#0a1022]/75', tagBg: 'bg-indigo-950/60', tagHoverBg: 'hover:bg-indigo-900/70',
  searchBg: 'bg-[#0a1022]/80', searchBorder: 'border-amber-400/30', searchRing: 'focus:ring-amber-400',
  searchPlaceholder: 'placeholder-amber-200/50', periodBg: 'bg-[#3a2240]',
  heroGradient: 'from-amber-300 to-orange-400', contactIcon: 'text-amber-300',
};

// Sky: content on deep porcelain blue, with gold and cloud-white accents.
export const SKY_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-sky-50', textLighter: 'text-sky-50/90', highlight: 'text-amber-200',
  highlightStrong: 'text-amber-100', border: 'border-amber-200/25', timeline: 'bg-amber-200/35',
  timelineDot: 'bg-amber-300', timelineDotBorder: 'border-[#14284e]',
  cardBg: 'bg-[#14284e]/80', tagBg: 'bg-[#1e3c70]/70', tagHoverBg: 'hover:bg-[#2a5090]/80',
  searchBg: 'bg-[#14284e]/85', searchBorder: 'border-amber-200/30', searchRing: 'focus:ring-amber-300',
  searchPlaceholder: 'placeholder-sky-100/50', periodBg: 'bg-[#2a5090]',
  heroGradient: 'from-amber-100 to-amber-300', contactIcon: 'text-amber-200',
};

// Hot pot: content on dark chili-oil brown, with gold and chili-red accents.
export const HOTPOT_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-orange-50', textLighter: 'text-orange-50/90', highlight: 'text-amber-300',
  highlightStrong: 'text-amber-200', border: 'border-amber-400/25', timeline: 'bg-amber-400/30',
  timelineDot: 'bg-red-500', timelineDotBorder: 'border-[#1e0406]',
  cardBg: 'bg-[#1e0406]/80', tagBg: 'bg-red-950/60', tagHoverBg: 'hover:bg-red-900/70',
  searchBg: 'bg-[#1e0406]/80', searchBorder: 'border-amber-400/30', searchRing: 'focus:ring-amber-400',
  searchPlaceholder: 'placeholder-amber-200/50', periodBg: 'bg-[#4a0c0a]',
  heroGradient: 'from-amber-200 to-orange-400', contactIcon: 'text-amber-300',
};

// Origami: content on deep indigo paper, with vermilion and gold accents.
export const ORIGAMI_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-amber-50', textLighter: 'text-amber-50/90', highlight: 'text-amber-300',
  highlightStrong: 'text-amber-100', border: 'border-amber-100/25', timeline: 'bg-amber-200/35',
  timelineDot: 'bg-red-500', timelineDotBorder: 'border-[#161a3a]',
  cardBg: 'bg-[#161a3a]/85', tagBg: 'bg-[#26306a]/70', tagHoverBg: 'hover:bg-[#33408a]/80',
  searchBg: 'bg-[#161a3a]/85', searchBorder: 'border-amber-200/30', searchRing: 'focus:ring-amber-300',
  searchPlaceholder: 'placeholder-amber-100/50', periodBg: 'bg-[#33408a]',
  heroGradient: 'from-amber-100 to-red-400', contactIcon: 'text-amber-300',
};

// Tundra: content on the winter night's ink, with aurora green and violet accents.
export const TUNDRA_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-indigo-50', textLighter: 'text-indigo-50/90', highlight: 'text-emerald-300',
  highlightStrong: 'text-emerald-100', border: 'border-indigo-200/25', timeline: 'bg-violet-300/35',
  timelineDot: 'bg-emerald-400', timelineDotBorder: 'border-[#0c112c]',
  cardBg: 'bg-[#0c112c]/85', tagBg: 'bg-[#20305c]/70', tagHoverBg: 'hover:bg-[#283a68]/80',
  searchBg: 'bg-[#0c112c]/85', searchBorder: 'border-violet-300/30', searchRing: 'focus:ring-emerald-300',
  searchPlaceholder: 'placeholder-indigo-100/50', periodBg: 'bg-[#283a68]',
  heroGradient: 'from-emerald-200 to-violet-400', contactIcon: 'text-emerald-300',
};

// Ruins: content on deep jungle green-black, with flame-orange and gold accents.
export const RUINS_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-amber-50', textLighter: 'text-amber-50/90', highlight: 'text-amber-300',
  highlightStrong: 'text-amber-100', border: 'border-emerald-200/25', timeline: 'bg-emerald-300/35',
  timelineDot: 'bg-orange-500', timelineDotBorder: 'border-[#0e1e26]',
  cardBg: 'bg-[#0e1e26]/85', tagBg: 'bg-[#1c3e3a]/70', tagHoverBg: 'hover:bg-[#25524a]/80',
  searchBg: 'bg-[#0e1e26]/85', searchBorder: 'border-emerald-300/30', searchRing: 'focus:ring-amber-300',
  searchPlaceholder: 'placeholder-amber-100/50', periodBg: 'bg-[#1c3e3a]',
  heroGradient: 'from-amber-200 to-red-500', contactIcon: 'text-amber-300',
};

// Space: content on deep ink, with starlight violet and comet-teal accents.
export const SPACE_COLORS: ThemeColors = {
  ...UNDERWATER_COLORS,
  text: 'text-indigo-50', textLighter: 'text-indigo-50/90', highlight: 'text-violet-300',
  highlightStrong: 'text-violet-200', border: 'border-violet-400/20', timeline: 'bg-violet-400/30',
  timelineDot: 'bg-pink-400', timelineDotBorder: 'border-[#04030a]',
  cardBg: 'bg-[#08071a]/75', tagBg: 'bg-indigo-950/60', tagHoverBg: 'hover:bg-indigo-900/70',
  searchBg: 'bg-[#08071a]/80', searchBorder: 'border-violet-400/30', searchRing: 'focus:ring-violet-400',
  searchPlaceholder: 'placeholder-violet-200/50', periodBg: 'bg-[#2a1848]',
  heroGradient: 'from-violet-300 to-pink-400', contactIcon: 'text-violet-300',
};
