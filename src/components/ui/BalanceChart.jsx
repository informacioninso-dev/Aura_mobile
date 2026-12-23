import { Fragment, useMemo, useRef, useState } from 'react'
import { PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Text, FONT_FAMILY } from './Typography'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg'
import Ionicons from '@expo/vector-icons/Ionicons'

import { formatMoney, formatMoneyAxis } from '../../utils/formatters'
import { colors } from '../../theme/theme'

const H = 200
const PT = 14
const PB = 22
const PL = 4
const PR = 4

/**
 * Dos vistas, como en la web: "Entra y sale" (ingresos en verde y gastos en
 * rojo de cada mes; sólido lo real, punteado lo proyectado) y "Saldo" (con
 * cuánto cierras cada mes). Van en vistas separadas porque el saldo acumulado
 * a varios años aplasta los montos mensuales si comparten escala.
 * El dedo elige el mes y arriba se lee cuánto tendrías, cuánto entra y cuánto
 * sale. Con una simulación activa se fuerza "Saldo": el cambio se ve contra él.
 *
 * points: [{ key, label, short, balance, simBalance?, ingresos, gastos, simGastos?, isReal, isCurrent }]
 * onScrubChange(bool): avisa al ScrollView padre para que no robe el gesto.
 */
export default function BalanceChart({ points, selected, onSelect, onScrubChange, hasSim = false }) {
  const [width, setWidth] = useState(0)
  const [vista, setVista] = useState('flujo')
  const modo = hasSim ? 'saldo' : vista
  const n = points.length
  const plotW = Math.max(1, width - PL - PR)

  const { min, max } = useMemo(() => {
    const vals = modo === 'flujo'
      ? points.flatMap((p) => [p.ingresos, p.gastos])
      : points.flatMap((p) => (hasSim && p.simBalance != null ? [p.balance, p.simBalance] : [p.balance]))
    const lo = Math.min(...vals, 0)
    const hi = Math.max(...vals, 0)
    const pad = Math.max((hi - lo) * 0.08, 1)
    return { min: lo - (lo < 0 ? pad : 0), max: hi + pad }
  }, [points, hasSim, modo])

  const x = (i) => PL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW)
  const y = (v) => PT + (1 - (v - min) / (max - min || 1)) * (H - PT - PB)
  const zeroY = y(0)

  const idxFromX = (px) => {
    if (n <= 1) return 0
    const i = Math.round(((px - PL) / plotW) * (n - 1))
    return Math.max(0, Math.min(n - 1, i))
  }

  // El responder se crea una vez; lee siempre los valores actuales por ref.
  const live = useRef({})
  live.current = { idxFromX, onSelect, onScrubChange }
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      live.current.onScrubChange?.(true)
      live.current.onSelect(live.current.idxFromX(e.nativeEvent.locationX))
    },
    onPanResponderMove: (e) => {
      live.current.onSelect(live.current.idxFromX(e.nativeEvent.locationX))
    },
    onPanResponderRelease: () => live.current.onScrubChange?.(false),
    onPanResponderTerminate: () => live.current.onScrubChange?.(false),
  })).current

  const pathFor = (key, from, to) => {
    const seg = []
    for (let i = from; i <= to; i++) {
      const v = points[i]?.[key]
      if (v == null) continue
      seg.push(`${seg.length ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    }
    return seg.join(' ')
  }

  const lastReal = points.reduce((acc, p, i) => (p.isReal ? i : acc), -1)
  const currentIdx = points.findIndex((p) => p.isCurrent)
  const realPath = lastReal >= 1 ? pathFor('balance', 0, lastReal) : ''
  const projPath = pathFor('balance', Math.max(0, lastReal), n - 1)
  const simPath = hasSim ? pathFor('simBalance', 0, n - 1) : ''
  const areaFor = (key) => (n > 1 ? `${pathFor(key, 0, n - 1)} L${x(n - 1)},${H - PB} L${x(0)},${H - PB} Z` : '')
  const area = areaFor('balance')
  // Entra y sale: mismo corte real/proyectado que el saldo.
  const flujo = modo === 'flujo' ? ['ingresos', 'gastos'].map((key) => ({
    key,
    color: key === 'ingresos' ? colors.success : colors.danger,
    real: lastReal >= 1 ? pathFor(key, 0, lastReal) : '',
    proj: pathFor(key, Math.max(0, lastReal), n - 1),
    area: areaFor(key),
  })) : []

  const sel = points[selected] || points[n - 1]
  const selIdx = points[selected] ? selected : n - 1
  const simWorse = hasSim && sel?.simBalance != null && sel.simBalance < sel.balance
  const simColor = hasSim && points.some((p) => p.simBalance != null && p.simBalance < 0) ? colors.danger : colors.success

  // Pocas etiquetas: hoy, inicio, fin y una en medio, en ese orden de prioridad.
  // Una etiqueta que quedaría encima de otra ya puesta se omite (si hoy es el
  // segundo mes, "nov 26" y "Hoy" se montaban).
  const LABEL_GAP = 40
  const labelIdx = []
  for (const i of [currentIdx, 0, n - 1, Math.round((n - 1) / 2)]) {
    if (i < 0 || i >= n || labelIdx.includes(i)) continue
    if (labelIdx.every((j) => Math.abs(x(i) - x(j)) >= LABEL_GAP)) labelIdx.push(i)
  }

  return (
    <View>
      {sel ? (
        <View style={s.tooltip}>
          <View style={s.tooltipHead}>
            <TouchableOpacity onPress={() => onSelect(Math.max(0, selIdx - 1))} hitSlop={10} accessibilityLabel="Mes anterior">
              <Ionicons name="chevron-back" size={18} color={selIdx > 0 ? colors.primary : colors.textFaint} />
            </TouchableOpacity>
            <Text style={s.tooltipMonth}>
              {sel.label}
              <Text style={s.tooltipTag}>{sel.isCurrent ? '  · hoy' : sel.isReal ? '  · real' : '  · proyectado'}</Text>
            </Text>
            <TouchableOpacity onPress={() => onSelect(Math.min(n - 1, selIdx + 1))} hitSlop={10} accessibilityLabel="Mes siguiente">
              <Ionicons name="chevron-forward" size={18} color={selIdx < n - 1 ? colors.primary : colors.textFaint} />
            </TouchableOpacity>
          </View>
          <View style={s.tooltipRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.tooltipK}>{hasSim ? 'Sin el cambio' : 'Tendrías'}</Text>
              <Text style={[s.tooltipV, { color: sel.balance >= 0 ? colors.text : colors.danger }]}>{formatMoney(sel.balance)}</Text>
            </View>
            {hasSim && sel.simBalance != null ? (
              <View style={{ flex: 1 }}>
                <Text style={s.tooltipK}>Con el cambio</Text>
                <Text style={[s.tooltipV, { color: sel.simBalance >= 0 ? (simWorse ? colors.warning : colors.success) : colors.danger }]}>
                  {formatMoney(sel.simBalance)}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={s.tooltipFlow}>
            Entra <Text style={{ color: colors.success, fontWeight: '700' }}>{formatMoney(sel.ingresos)}</Text>
            {'  ·  '}Sale <Text style={{ color: colors.danger, fontWeight: '700' }}>{formatMoney(hasSim && sel.simGastos != null ? sel.simGastos : sel.gastos)}</Text>
          </Text>
        </View>
      ) : null}

      {!hasSim ? (
        <View style={s.seg} accessibilityRole="tablist">
          {[{ k: 'flujo', l: 'Entra y sale' }, { k: 'saldo', l: 'Saldo' }].map((o) => (
            <TouchableOpacity
              key={o.k}
              style={[s.segBtn, vista === o.k && s.segBtnOn]}
              onPress={() => setVista(o.k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: vista === o.k }}
            >
              <Text style={[s.segText, vista === o.k && s.segTextOn]}>{o.l}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <View
        style={{ height: H }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        {...responder.panHandlers}
        accessible
        accessibilityLabel="Gráfica de tu saldo mes a mes. Desliza para ver cada mes."
      >
        {width > 0 && n > 0 ? (
          <Svg width={width} height={H}>
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.saldo} stopOpacity="0.28" />
                <Stop offset="1" stopColor={colors.saldo} stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id="area-ingresos" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.success} stopOpacity="0.22" />
                <Stop offset="1" stopColor={colors.success} stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id="area-gastos" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.danger} stopOpacity="0.22" />
                <Stop offset="1" stopColor={colors.danger} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {/* Zona bajo cero: estar en rojo se ve de un vistazo */}
            {min < 0 ? <Rect x={0} y={zeroY} width={width} height={Math.max(0, H - PB - zeroY)} fill={colors.danger} fillOpacity={0.07} /> : null}
            <Line x1={0} x2={width} y1={zeroY} y2={zeroY} stroke={min < 0 ? colors.danger : 'rgba(255,255,255,0.12)'} strokeOpacity={min < 0 ? 0.5 : 1} strokeDasharray="4 4" />
            <SvgText fontFamily={FONT_FAMILY} x={PL + 2} y={PT + 2} fontSize="9" fill={colors.textFaint}>{formatMoneyAxis(max)}</SvgText>
            {min < 0 ? <SvgText fontFamily={FONT_FAMILY} x={PL + 2} y={zeroY - 4} fontSize="9" fill={colors.textFaint}>$0</SvgText> : null}

            {flujo.map((f) => (
              <Fragment key={f.key}>
                {f.area ? <Path d={f.area} fill={`url(#area-${f.key})`} /> : null}
                {f.real ? <Path d={f.real} stroke={f.color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
                {f.proj ? <Path d={f.proj} stroke={f.color} strokeWidth={2} fill="none" strokeDasharray="6 4" strokeLinejoin="round" strokeLinecap="round" /> : null}
              </Fragment>
            ))}

            {modo === 'saldo' && area ? <Path d={area} fill="url(#area)" /> : null}
            {modo === 'saldo' && realPath ? <Path d={realPath} stroke={colors.saldo} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
            {modo === 'saldo' && projPath ? <Path d={projPath} stroke={colors.saldo} strokeWidth={2.5} fill="none" strokeDasharray="6 4" strokeLinejoin="round" strokeLinecap="round" opacity={hasSim ? 0.55 : 1} /> : null}
            {simPath ? <Path d={simPath} stroke={simColor} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}

            {currentIdx >= 0 ? (
              <>
                <Line x1={x(currentIdx)} x2={x(currentIdx)} y1={PT} y2={H - PB} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
              </>
            ) : null}

            {sel ? (
              <>
                <Line x1={x(selIdx)} x2={x(selIdx)} y1={PT - 6} y2={H - PB} stroke={colors.primary} strokeOpacity={0.6} strokeWidth={1.5} />
                {modo === 'flujo' ? (
                  <>
                    <Circle cx={x(selIdx)} cy={y(sel.ingresos)} r={5} fill={colors.success} stroke={colors.bg} strokeWidth={2} />
                    <Circle cx={x(selIdx)} cy={y(sel.gastos)} r={5} fill={colors.danger} stroke={colors.bg} strokeWidth={2} />
                  </>
                ) : (
                  <Circle cx={x(selIdx)} cy={y(sel.balance)} r={5.5} fill={colors.saldo} stroke={colors.bg} strokeWidth={2} />
                )}
                {hasSim && sel.simBalance != null ? (
                  <Circle cx={x(selIdx)} cy={y(sel.simBalance)} r={5.5} fill={simColor} stroke={colors.bg} strokeWidth={2} />
                ) : null}
              </>
            ) : null}

            {labelIdx.map((i) => (
              <SvgText fontFamily={FONT_FAMILY}
                key={i}
                x={Math.min(Math.max(x(i), 16), width - 16)}
                y={H - 6}
                fontSize="10"
                fill={i === currentIdx ? colors.text : colors.textFaint}
                fontWeight={i === currentIdx ? '700' : '400'}
                textAnchor="middle"
              >
                {i === currentIdx ? 'Hoy' : points[i].short}
              </SvgText>
            ))}
          </Svg>
        ) : null}
      </View>

      <View style={s.legend}>
        {modo === 'flujo' ? (
          <>
            <View style={s.legendItem}><View style={[s.legendLine, { backgroundColor: colors.success }]} /><Text style={s.legendText}>Entra</Text></View>
            <View style={s.legendItem}><View style={[s.legendLine, { backgroundColor: colors.danger }]} /><Text style={s.legendText}>Sale</Text></View>
          </>
        ) : (
          <View style={s.legendItem}><View style={[s.legendLine, { backgroundColor: colors.saldo }]} /><Text style={s.legendText}>Tu saldo</Text></View>
        )}
        {hasSim ? <View style={s.legendItem}><View style={[s.legendLine, { backgroundColor: simColor }]} /><Text style={s.legendText}>Con el cambio</Text></View> : null}
        <Text style={s.legendHint}>Punteado: proyectado</Text>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  tooltip: {
    backgroundColor: 'rgba(95,211,181,0.08)', borderWidth: 1, borderColor: 'rgba(95,211,181,0.2)',
    borderRadius: 14, padding: 12, marginBottom: 10, gap: 6,
  },
  tooltipHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tooltipMonth: { color: colors.text, fontSize: 14, fontWeight: '700', textAlign: 'center', flex: 1 },
  tooltipTag: { color: colors.textMuted, fontWeight: '500', fontSize: 12 },
  tooltipRow: { flexDirection: 'row', gap: 12 },
  tooltipK: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  tooltipV: { fontSize: 20, fontWeight: '800' },
  tooltipFlow: { color: colors.textMuted, fontSize: 12 },
  seg: {
    flexDirection: 'row', alignSelf: 'flex-start', marginBottom: 10, padding: 3, gap: 2,
    borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  segBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999 },
  segBtnOn: { backgroundColor: 'rgba(95,211,181,0.18)' },
  segText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  segTextOn: { color: colors.primary },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendLine: { width: 14, height: 3, borderRadius: 2 },
  legendText: { color: colors.textMuted, fontSize: 12 },
  legendHint: { color: colors.textFaint, fontSize: 11, marginLeft: 'auto' },
})
