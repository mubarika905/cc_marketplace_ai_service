import type { Piece } from "./hoodie";

function luminance(hex: string) {
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [red, green, blue] = channels.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return .2126 * red + .7152 * green + .0722 * blue;
}

export function contrastRatio(a: string, b: string) {
  const light = Math.max(luminance(a), luminance(b));
  const dark = Math.min(luminance(a), luminance(b));
  return (light + .05) / (dark + .05);
}

export function textContrast(piece: Pick<Piece, "colors">, item: Piece["art"][number]) {
  if (item.kind !== "text") return null;
  const colors: Record<string, string> = piece.colors;
  const background = "Body" in colors
    ? (item.view === "Left" || item.view === "Right" ? colors.Sleeves : colors.Body)
    : (item.x < 0 ? colors["Left leg"] : colors["Right leg"]);
  const ratio = contrastRatio(item.color, background);
  const suggested = contrastRatio("#ffffff", background) >= contrastRatio("#000000", background) ? "#ffffff" : "#000000";
  return { background, ratio, suggested, readable: ratio >= 4.5 };
}
