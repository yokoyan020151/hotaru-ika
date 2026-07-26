// メンバーごとに違う雰囲気を出すための、落ち着いたポップなアイコンセット。
// user_idから決定的に選ぶので、同じ人には毎回同じアイコンが割り当たる。
const AVATAR_ICONS = ["🐱", "☕", "🌿", "🍊", "🐢", "🍞", "🌙", "🐧", "🍵", "🦔", "🍇", "🐝"];

const AVATAR_BG = [
  "#faf2e4", // amber tint
  "#d4e9e2", // green light
  "#e8dff5", // soft lavender
  "#fde8e0", // soft peach
  "#e0f0fa", // soft sky
  "#f2f0d8", // soft moss
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function avatarIcon(userId: string): string {
  const idx = hashString(userId) % AVATAR_ICONS.length;
  return AVATAR_ICONS[idx];
}

export function avatarBg(userId: string): string {
  const idx = hashString(userId + "bg") % AVATAR_BG.length;
  return AVATAR_BG[idx];
}
