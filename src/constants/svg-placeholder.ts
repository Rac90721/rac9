/**
 * SVG 占位图生成（data URI）：渐变底 + 装饰圆 + 食物线性图标。
 * 用于 Banner / 评价图片——零外部图床依赖（国内可访问性、HTTPS 混合内容、加载速度全免疫），
 * 后端提供真实图片字段后由业务方替换为 image_url。
 */

export type PlaceholderIcon = 'bowl' | 'cup' | 'bag' | 'star' | 'bottle'

const ICON_PATHS: Record<PlaceholderIcon, string> = {
  bowl: '<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M8 12V7m8 5V7"/>',
  cup: '<path d="M6 9h12l-1 10a2 2 0 0 1-2 1.8H9A2 2 0 0 1 7 19L6 9z"/><path d="M10 3v6m4-4v4"/>',
  bag: '<path d="M5 10h14l-1.5 9a2 2 0 0 1-2 1.7h-7A2 2 0 0 1 6.5 19L5 10z"/><path d="M9 10l1.5-4m4.5 4L13.5 6"/>',
  star: '<path d="M12 3l2.7 5.6 6.3.8-4.6 4.4 1.2 6.2-5.6-3-5.6 3 1.2-6.2L3 9.4l6.3-.8L12 3z"/>',
  bottle: '<path d="M10 3h4M9.5 3v5.5L6 17.5A2.5 2.5 0 0 0 8.4 21h7.2a2.5 2.5 0 0 0 2.4-3.5L14.5 8.5V3"/><path d="M8 14h8"/>',
}

export function svgPlaceholderDataUri(
  colors: [string, string],
  icon: PlaceholderIcon,
  width = 400,
  height = 240,
): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/>` +
    `</linearGradient></defs>` +
    `<rect width="${width}" height="${height}" fill="url(#g)"/>` +
    `<circle cx="${width * 0.85}" cy="${height * 0.22}" r="${width * 0.16}" fill="#fff" opacity="0.14"/>` +
    `<circle cx="${width * 0.12}" cy="${height * 0.85}" r="${width * 0.1}" fill="#fff" opacity="0.1"/>` +
    `<g transform="translate(${width / 2 - 36} ${height / 2 - 36}) scale(3)" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity="0.92">${ICON_PATHS[icon]}</g>` +
    `</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
