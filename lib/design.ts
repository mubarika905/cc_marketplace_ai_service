export const views = ["Front", "Back", "Left sleeve", "Right sleeve"] as const;
export type Face = (typeof views)[number];
export type Template = {
  photos: Partial<Record<Face, string>>;
  width: number;
  top: number;
  left: number;
  height: number;
};
export const standard: Template = {
  photos: {},
  width: 40,
  top: 23,
  left: 30,
  height: 36,
};
export function templates(raw: string): Record<string, Template> {
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}
export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
