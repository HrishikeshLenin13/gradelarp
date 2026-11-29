function rgbChannels(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  return hex
    .slice(1)
    .match(/.{2}/g)!
    .map((x) => parseInt(x, 16) / 255);
}
function luminance(hex: string) {
  const values = rgbChannels(hex);
  if (!values) return 0;
  const linear = values.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
export function contrastRatio(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function readableAccent(hex: string, theme: "dark" | "light") {
  const channels = rgbChannels(hex);
  if (!channels) return hex;
  let values = channels.map((c) => Math.round(c * 255));
  let result = hex;
  const background = theme === "light" ? "#edf0f3" : "#26303b";
  const backdrop = luminance(background);
  const ratio = (color: string) => {
    const value = luminance(color);
    return (Math.max(value, backdrop) + 0.05) / (Math.min(value, backdrop) + 0.05);
  };
  for (let i = 0; i < 30 && ratio(result) < 5; i++) {
    values = values.map((c) =>
      theme === "light"
        ? Math.round(c * 0.86)
        : Math.round(c + (255 - c) * 0.14),
    );
    result = "#" + values.map((c) => c.toString(16).padStart(2, "0")).join("");
  }
  return result;
}
export function onAccent(hex: string) {
  return contrastRatio(hex, "#ffffff") >= contrastRatio(hex, "#171c24")
    ? "#ffffff"
    : "#171c24";
}
