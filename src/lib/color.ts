/**
 * Black/white text pick for an arbitrary hex background (e.g. a tag's assigned
 * color, mcfx-urs/urs-backend#7) — keeps a solid-color chip legible regardless
 * of which color was assigned. Black when the relative luminance (linearized
 * sRGB) is above 0.179, the point where black and white text have equal
 * contrast.
 */
export function readableTextColor(hex: string): string {
  const value = hex.replace('#', '')
  const channel = (start: number) => {
    const c = parseInt(value.slice(start, start + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
  return luminance > 0.179 ? '#000000' : '#ffffff'
}
