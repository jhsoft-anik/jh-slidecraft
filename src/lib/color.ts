export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '').trim();
  const full =
    value.length === 3
      ? value
          .split('')
          .map((char) => char + char)
          .join('')
      : value.padEnd(6, '0').slice(0, 6);
  const number = Number.parseInt(full, 16);
  if (Number.isNaN(number)) return [255, 255, 255];
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

export function rgbToHex(red: number, green: number, blue: number): string {
  const channel = (value: number) => Math.round(Math.min(255, Math.max(0, value)));
  return (
    '#' +
    [channel(red), channel(green), channel(blue)]
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixHex(from: string, to: string, amount: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  const t = Math.min(1, Math.max(0, amount));
  return rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

export function withAlpha(hex: string, alpha: number): string {
  const [red, green, blue] = hexToRgb(hex);
  return `rgba(${red}, ${green}, ${blue}, ${Math.min(1, Math.max(0, alpha))})`;
}
