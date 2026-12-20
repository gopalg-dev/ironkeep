import { tooltipBounds } from '@/lib/chart-scale'
import { TokenRect, TokenText } from './svg-tokens'

interface TooltipProps {
  x: number
  y: number
  width: number
  bottom: number
  fontSize: number
  date: string
  value: string
}

export function ChartTooltip({ x, y, width, bottom, fontSize, date, value }: TooltipProps) {
  const box = tooltipBounds(x, y, width, bottom, fontSize)
  const center = box.left + box.width / 2
  return (
    <>
      <TokenRect x={box.left} y={box.top} width={box.width} height={box.height} rx={9} fillClassName="accent-outline" />
      <TokenRect
        x={box.left + 1}
        y={box.top + 1}
        width={box.width - 2}
        height={box.height - 2}
        rx={8}
        fillClassName="accent-popover"
      />
      <TokenText
        x={center}
        y={box.top + 1.45 * box.size}
        fontSize={box.size}
        textAnchor="middle"
        fillClassName="accent-popover-foreground"
      >
        {date}
      </TokenText>
      <TokenText
        x={center}
        y={box.top + 3 * box.size}
        fontSize={box.size * 1.15}
        fontWeight="bold"
        textAnchor="middle"
        fillClassName="accent-popover-foreground"
      >
        {value}
      </TokenText>
    </>
  )
}
