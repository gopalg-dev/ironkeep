import { Pencil } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import Svg from 'react-native-svg'
import { useResolveClassNames } from 'uniwind'
import { TokenCircle, TokenLine, TokenPath, TokenText } from '@/components/svg-tokens'
import { CAPTION, NUMBER } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { axisDate, axisLabelWidth, axisNumber, chartDay, chartPosition, timeAxis, valueAxis } from '@/lib/chart-scale'
import { longDate } from '@/lib/format'
import { cn, styleNumber } from '@/lib/utils'
import { BTN_GHOST, BTN_SM2_TEXT } from './button-styles'
import { ChartTooltip } from './chart-tooltip'
import { Button } from './ui/button'
import { Icon } from './ui/icon'

export interface ChartPoint {
  date: string
  value: number
}
interface LineChartProps<P extends ChartPoint> {
  points: P[]
  heightClassName?: string
  accentClassName?: string
  format?: (value: number) => string
  accessibilityLabel?: string
  edit?: { label: string; onEdit: (point: P) => void; prefix?: string }
  /** Selected calendar window; sparse observations must not shrink it. */
  timeDomain?: [number, number]
  minimumStep?: number
  unit?: string
}

/** Linear date/value scales, round grid ticks and a selection that never changes either domain. */
export function LineChart<P extends ChartPoint>({
  points,
  heightClassName = 'h-40',
  accentClassName = 'accent-primary',
  format = String,
  accessibilityLabel,
  edit,
  timeDomain,
  minimumStep = 0,
  unit = '',
}: LineChartProps<P>) {
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState<ChartPoint | null>(null)
  const [showTooltip, setShowTooltip] = useState(false)
  const { fontScale } = useWindowDimensions()
  const box = useResolveClassNames(heightClassName)
  const label = useResolveClassNames('text-xs')
  const height = styleNumber(box.height, 160) * Math.max(1, fontScale)
  const fontSize = styleNumber(label.fontSize, 12) * fontScale
  const rows = points
    .filter((p) => Number.isFinite(p.value) && Number.isFinite(chartDay(p.date)))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .filter((p) => !timeDomain || (chartDay(p.date) >= timeDomain[0] && chartDay(p.date) <= timeDomain[1]))
  const yAxis = valueAxis(
    rows.map((p) => p.value),
    minimumStep,
    false,
    fontScale > 1.3 ? 3 : 5,
  )
  const labels = yAxis.ticks.map((t) => axisNumber(t, yAxis.step))
  const axisW = axisLabelWidth(yAxis, fontSize)
  const right = Math.max(axisW, width - 12)
  const bottom = height - fontSize - 12
  const top = fontSize / 2 + 6
  const xAxis = timeAxis(
    rows.map((p) => chartDay(p.date)),
    timeDomain?.[0],
    timeDomain?.[1],
    Math.max(2, Math.floor((right - axisW) / (fontSize * 7)) + 1),
  )
  const x = (p: ChartPoint) => chartPosition(chartDay(p.date), xAxis.domain, [axisW, right])
  const y = (v: number) => chartPosition(v, yAxis.domain, [bottom, top])
  const index = picked ? rows.findIndex((p) => p.date === picked.date && (edit || p.value === picked.value)) : -1
  const at = index < 0 ? rows.length - 1 : index
  const current = rows[at]
  const currentLabel = current
    ? `${longDate(current.date)} · ${edit?.prefix ?? ''}${format(current.value)}${unit ? ` ${unit}` : ''}`
    : ''
  const path = rows.map((p, i) => `${i ? 'L' : 'M'}${x(p)} ${y(p.value)}`).join(' ')
  const select = (point: ChartPoint | undefined, toggle = false) => {
    if (!point) return
    if (edit) setShowTooltip(!(toggle && showTooltip && point.date === picked?.date))
    setPicked(point)
  }
  return (
    <>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{
          text: current ? `${longDate(current.date)}, ${format(current.value)} ${unit}` : 'No data',
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'activate') select(current, true)
          else
            select(rows[Math.max(0, Math.min(rows.length - 1, at + (nativeEvent.actionName === 'increment' ? 1 : -1)))])
        }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={(e) => {
          const location = e.nativeEvent.locationX
          select(
            rows.reduce<ChartPoint | undefined>(
              (best, p) => (!best || Math.abs(x(p) - location) < Math.abs(x(best) - location) ? p : best),
              undefined,
            ),
            true,
          )
        }}
        className="min-w-0"
      >
        {!edit || !current ? (
          <Text className={cn(CAPTION, NUMBER, 'mb-2')}>{currentLabel || 'No data in this range'}</Text>
        ) : null}
        {width > axisW && rows.length > 0 ? (
          <Svg width={width} height={height} pointerEvents="none">
            {yAxis.ticks.map((t) => (
              <TokenLine
                key={t}
                x1={axisW}
                x2={right}
                y1={y(t)}
                y2={y(t)}
                strokeWidth={1}
                strokeClassName="accent-border"
              />
            ))}
            {yAxis.ticks.map((t, i) => (
              <TokenText
                key={t}
                x={axisW - 8}
                y={y(t) + fontSize * 0.35}
                fontSize={fontSize}
                textAnchor="end"
                fillClassName="accent-muted-foreground"
              >
                {labels[i]}
              </TokenText>
            ))}
            {xAxis.ticks.map((t) => (
              <TokenText
                key={t}
                x={chartPosition(t, xAxis.domain, [axisW, right])}
                y={height - 2}
                fontSize={fontSize}
                textAnchor={t === xAxis.domain[0] ? 'start' : t === xAxis.domain[1] ? 'end' : 'middle'}
                fillClassName="accent-muted-foreground"
              >
                {axisDate(t, xAxis.domain)}
              </TokenText>
            ))}
            <TokenPath
              d={path}
              fill="none"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeClassName={accentClassName}
            />
            {edit
              ? rows.map((point) => (
                  <TokenCircle
                    key={point.date}
                    cx={x(point)}
                    cy={y(point.value)}
                    r={2.5}
                    fillClassName={accentClassName}
                  />
                ))
              : null}
            {current ? (
              <>
                <TokenLine
                  x1={x(current)}
                  x2={x(current)}
                  y1={top}
                  y2={bottom}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  strokeClassName="accent-muted-foreground"
                />
                <TokenCircle cx={x(current)} cy={y(current.value)} r={5} fillClassName={accentClassName} />
                {edit && showTooltip && index >= 0 ? (
                  <ChartTooltip
                    x={x(current)}
                    y={y(current.value)}
                    width={width}
                    bottom={bottom}
                    fontSize={fontSize}
                    date={longDate(current.date)}
                    value={`${format(current.value)} ${unit}`}
                  />
                ) : null}
              </>
            ) : null}
          </Svg>
        ) : null}
      </Pressable>
      {edit && current ? (
        <View className="mt-2 flex-row flex-wrap items-center justify-between gap-x-2">
          <Text className={cn(CAPTION, NUMBER, 'shrink')} accessibilityLiveRegion="polite">
            {currentLabel}
          </Text>
          <Button
            variant="ghost"
            className={cn(BTN_GHOST, 'px-2')}
            accessibilityLabel={`Edit ${edit.label}, ${longDate(current.date)}`}
            onPress={() => {
              setShowTooltip(false)
              edit.onEdit(current)
            }}
          >
            <Icon as={Pencil} className="size-4 text-foreground" />
            <Text className={BTN_SM2_TEXT}>Edit</Text>
          </Button>
        </View>
      ) : null}
    </>
  )
}
