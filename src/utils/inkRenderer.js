import { getInkStamp } from '@/utils/inkBrush'

const MAX_DEVICE_PIXEL_RATIO = 2
const COLOR_BACKDROP = '#000'
const FINALE_DURATION_MS = 520

/**
 * 将当前水墨扩散场绘制到目标 Canvas 上。
 * transparent 模式下仅在人物不透明轮廓内显色，不涂黑底，适配破框漫画分镜。
 */
export function drawInkCanvas({
  surface,
  image,
  field,
  width,
  height,
  fit,
  positionX,
  positionY = 0.5,
  transparent = false
}) {
  const stamp = getInkStamp()
  if (!surface || !image || !stamp || !width || !height || !image.naturalWidth) {
    return
  }
  const context = surface.getContext('2d')
  if (!context) {
    return
  }
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO)
  const targetWidth = Math.max(1, Math.round(width * ratio))
  const targetHeight = Math.max(1, Math.round(height * ratio))
  if (surface.width !== targetWidth || surface.height !== targetHeight) {
    surface.width = targetWidth
    surface.height = targetHeight
  }

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.globalCompositeOperation = 'source-over'
  context.globalAlpha = 1
  context.clearRect(0, 0, surface.width, surface.height)

  for (const item of field.getRenderList()) {
    if (item.outerRadius <= 0.5 || item.alpha <= 0.005) {
      continue
    }
    const cos = Math.cos(item.angle) * ratio
    const sin = Math.sin(item.angle) * ratio
    context.setTransform(cos, sin, -sin, cos, item.x * ratio, item.y * ratio)
    context.globalAlpha = item.alpha
    context.drawImage(stamp, -item.outerRadius, -item.outerRadius, item.outerRadius * 2, item.outerRadius * 2)
  }

  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.globalAlpha = 1

  const scale =
    fit === 'cover'
      ? Math.max(width / image.naturalWidth, height / image.naturalHeight)
      : Math.min(width / image.naturalWidth, height / image.naturalHeight)
  const drawWidth = image.naturalWidth * scale
  const drawHeight = image.naturalHeight * scale
  const drawX = (width - drawWidth) * positionX
  const drawY = (height - drawHeight) * positionY

  if (transparent) {
    context.globalCompositeOperation = 'source-in'
    context.drawImage(image, drawX, drawY, drawWidth, drawHeight)
    context.globalCompositeOperation = 'source-over'
    return
  }

  context.globalCompositeOperation = 'source-in'
  context.fillStyle = COLOR_BACKDROP
  context.fillRect(0, 0, width, height)

  context.globalCompositeOperation = 'source-atop'
  context.drawImage(image, drawX, drawY, drawWidth, drawHeight)
  context.globalCompositeOperation = 'source-over'
}

/**
 * 播放卡片水墨扩散满屏后的光泽与波纹收尾动效。
 */
export function startInkFinale({ layer, ring, light, origin, width, height }) {
  if (!layer || !ring || !light || typeof layer.animate !== 'function') {
    return []
  }
  const { x, y } = origin
  const diameter = 2 * Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  ring.style.left = `${x}px`
  ring.style.top = `${y}px`
  ring.style.width = `${diameter}px`
  ring.style.height = `${diameter}px`
  const timing = { duration: FINALE_DURATION_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
  return [
    layer.animate(
      [
        { transform: 'scale(1)', filter: 'brightness(1) saturate(1)' },
        { transform: 'scale(1.07)', filter: 'brightness(1.2) saturate(1.3)', offset: 0.4 },
        { transform: 'scale(1.04)', filter: 'brightness(1.05) saturate(1.12)' }
      ],
      timing
    ),
    ring.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.05)', opacity: 0.95 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }
      ],
      timing
    ),
    light.animate(
      [
        { transform: 'translateX(-120%) skewX(-18deg)', opacity: 0 },
        { opacity: 0.9, offset: 0.35 },
        { transform: 'translateX(120%) skewX(-18deg)', opacity: 0 }
      ],
      timing
    )
  ]
}
