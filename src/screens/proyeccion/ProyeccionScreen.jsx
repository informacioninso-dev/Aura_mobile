import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Text } from '../../components/ui/Typography'
import Ionicons from '@expo/vector-icons/Ionicons'

import api from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import { useAuth } from '../../context/AuthContext'
import { useTopInset } from '../../hooks/useTopInset'
import BalanceChart from '../../components/ui/BalanceChart'
import { MODE_OPTIONS, HISTORY_OPTIONS, getProjectionHelp } from '../../utils/proyeccionOpciones'
import { formatMoney } from '../../utils/formatters'
import { colors } from '../../theme/theme'

const HORIZONTES = [
  { value: 6, label: '6 meses' },
  { value: 12, label: '1 año' },
  { value: 24, label: '2 años' },
  { value: 60, label: '5 años' },
  { value: 120, label: '10 años' },
  { value: 240, label: '20 años' },
  { value: 480, label: '40 años' },
]
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

function shortLabel(monthKey) {
  const [y, m] = String(monthKey || '').split('-').map(Number)
  return m ? `${MESES_CORTOS[m - 1]} ${String(y).slice(2)}` : ''
}

/**
 * Proyección: hacia dónde va tu saldo si sigues como vas. Se abre desde el
 * Dashboard ("Si sigues así"). Probar una decisión vive en su propia pantalla
 * (Simulador): mezclados aquí, nadie sabía cuándo empezaba la simulación ni
 * dónde estaba el resultado.
 */
export default function ProyeccionScreen({ navigation }) {
  const { user, fetchMe } = useAuth()
  const topPad = useTopInset()

  const pro = Boolean(user?.feature_access?.advanced_projection_enabled)
  const maxMeses = Math.max(1, Number(user?.feature_access?.advanced_projection_months || 120))
  const freeMeses = Math.max(2, Number(user?.feature_access?.projection_months || 6))
  const horizontes = pro ? HORIZONTES.filter((h) => h.value <= maxMeses) : []

  // Gratis: 1 mes proyectado (lo impone el backend; se muestra lo que responde).
  const [futuro, setFuturo] = useState(pro ? Math.min(12, maxMeses) : 1)
  const [pasado, setPasado] = useState(pro ? 6 : Math.max(1, freeMeses - Math.floor(freeMeses / 2)))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [scrubbing, setScrubbing] = useState(false)
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false)
  const [modo, setModo] = useState(pro ? (user?.projection_mode || 'automatica') : 'simple')
  const [guardandoModo, setGuardandoModo] = useState(false)
  const [recalculando, setRecalculando] = useState(false)

  const cargar = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data: resp } = await api.get(`/finanzas/proyeccion-acumulada/?months=${futuro}&past_months=${pasado}`)
      setData(resp)
    } catch (err) {
      setError(getApiErrorMessage(err, 'No pudimos cargar tu proyección. Intenta de nuevo.'))
    } finally {
      setLoading(false)
    }
  }, [futuro, pasado])

  useEffect(() => { void cargar() }, [cargar])

  const series = data?.series || []

  const points = useMemo(() => series.map((p) => ({
    key: p.month,
    label: p.label,
    short: shortLabel(p.month),
    balance: Number(p.closing_balance ?? 0),
    ingresos: Number(p.monthly_ingresos ?? 0),
    gastos: Number(p.monthly_gastos ?? 0),
    isReal: Boolean(p.is_real),
    isCurrent: Boolean(p.is_current),
  })), [series])

  // Al cambiar el horizonte, el foco va al último mes (el resultado).
  useEffect(() => {
    if (points.length) setSelected(points.length - 1)
  }, [points.length])

  const last = points[points.length - 1]
  const finalMostrado = last?.balance ?? 0

  async function cambiarModo(next) {
    if (!pro || next === modo || guardandoModo) return
    const previo = modo
    setModo(next)
    setGuardandoModo(true)
    try {
      await api.patch('/usuarios/perfil/', { projection_mode: next })
      await fetchMe()
      await cargar()
    } catch (err) {
      setModo(previo)
      setError(getApiErrorMessage(err, 'No pudimos cambiar el modo. Intenta de nuevo.'))
    } finally {
      setGuardandoModo(false)
    }
  }

  async function recalcular() {
    if (recalculando) return
    setRecalculando(true)
    try {
      await api.post('/finanzas/saldo-mes/recalcular/')
      await cargar()
    } catch (err) {
      setError(getApiErrorMessage(err, 'No pudimos recalcular tu saldo. Intenta de nuevo.'))
    } finally {
      setRecalculando(false)
    }
  }


  return (
    <ScrollView
      style={s.root}
      contentContainerStyle={[s.content, { paddingTop: topPad }]}
      scrollEnabled={!scrubbing}
    >
      <View style={s.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn} accessibilityLabel="Volver" hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.title}>Proyección</Text>
        <TouchableOpacity onPress={() => setAjustesAbiertos((v) => !v)} style={s.backBtn} accessibilityLabel="Ajustes de la proyección" hitSlop={8}>
          <Ionicons name="options-outline" size={20} color={ajustesAbiertos ? colors.primary : colors.text} />
        </TouchableOpacity>
      </View>

      {error ? <Text style={s.error}>{error}</Text> : null}

      {/* Resumen: la respuesta primero */}
      <View style={s.summary}>
        <Text style={s.summaryLabel}>Si sigues así, terminarías con</Text>
        <Text style={[s.summaryValue, { color: finalMostrado >= 0 ? colors.text : colors.danger }]}>{formatMoney(finalMostrado)}</Text>
        <Text style={s.summaryHint}>al cierre de {last?.label || '...'}</Text>
      </View>

      {pro ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {horizontes.map((h) => (
            <TouchableOpacity key={h.value} style={[s.chip, futuro === h.value && s.chipOn]} onPress={() => setFuturo(h.value)}>
              <Text style={[s.chipText, futuro === h.value && s.chipTextOn]}>{h.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <Text style={s.lockedNote}>
          {(() => {
            const m = Number(data?.months ?? futuro)
            return `Con el plan Gratis ves ${m === 1 ? 'el próximo mes' : `${m} meses hacia adelante`}. Con Pro, hasta 40 años.`
          })()}
        </Text>
      )}

      <View style={s.card}>
        {loading && !data ? (
          <View style={s.loader}><ActivityIndicator color={colors.primary} /></View>
        ) : points.length > 1 ? (
          <BalanceChart
            points={points}
            selected={selected ?? points.length - 1}
            onSelect={setSelected}
            onScrubChange={setScrubbing}
          />
        ) : (
          <Text style={s.empty}>Registra tu ingreso y tus gastos fijos para ver hacia dónde va tu saldo.</Text>
        )}
        {loading && data ? <ActivityIndicator style={s.reloading} color={colors.primary} size="small" /> : null}
      </View>

      {ajustesAbiertos ? (
        <View style={s.card}>
          <Text style={s.cardTitle}>Cómo se calcula</Text>
          <Text style={s.groupLabel}>{pro ? 'Modo' : 'Modo · Pro'}</Text>
          <View style={s.chipsWrap}>
            {MODE_OPTIONS.map((o) => (
              <TouchableOpacity key={o.value} disabled={!pro || guardandoModo} style={[s.chip, modo === o.value && s.chipOn, !pro && s.chipOff]} onPress={() => cambiarModo(o.value)}>
                <Text style={[s.chipText, modo === o.value && s.chipTextOn]}>{o.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {pro ? (
            <>
              <Text style={s.groupLabel}>Meses atrás en la gráfica</Text>
              <View style={s.chipsWrap}>
                {HISTORY_OPTIONS.map((o) => (
                  <TouchableOpacity key={o.value} style={[s.chip, pasado === o.value && s.chipOn]} onPress={() => setPasado(o.value)}>
                    <Text style={[s.chipText, pasado === o.value && s.chipTextOn]}>{o.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
          <Text style={s.help}>
            {getProjectionHelp(modo, Number(data?.variable_history_months_used ?? 0), Number(data?.variable_history_observations ?? 0))}
          </Text>
          <TouchableOpacity style={s.secondaryBtn} onPress={recalcular} disabled={recalculando}>
            {recalculando ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="refresh" size={16} color={colors.primary} />}
            <Text style={s.secondaryText}>Recalcular mis saldos</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* El simulador vive en su propia pantalla */}
      <TouchableOpacity style={[s.card, s.simCta]} activeOpacity={0.85} onPress={() => navigation.navigate('Simulador')} accessibilityRole="button">
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.cardTitle}>¿Quieres probar un gasto?</Text>
          <Text style={s.cardSub}>Una compra, un préstamo o un gasto nuevo cada mes: mira si te alcanza antes de hacerlo.</Text>
        </View>
        <View style={s.simBtn}>
          <Text style={s.simBtnText}>Simular</Text>
        </View>
      </TouchableOpacity>

      <View style={{ height: 24 }} />
    </ScrollView>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  error: { color: colors.danger, fontSize: 13, backgroundColor: 'rgba(248,113,113,0.08)', padding: 10, borderRadius: 10 },

  summary: { paddingVertical: 4, gap: 2 },
  summaryLabel: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  summaryValue: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  summaryHint: { color: colors.textMuted, fontSize: 13 },
  lockedNote: { color: colors.textMuted, fontSize: 12 },

  chips: { gap: 8, paddingRight: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: 'rgba(95,211,181,0.18)', borderColor: colors.primary },
  chipOff: { opacity: 0.45 },
  chipText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: colors.primary },

  card: { backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', gap: 10 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  cardSub: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  loader: { height: 260, justifyContent: 'center', alignItems: 'center' },
  reloading: { position: 'absolute', top: 12, right: 12 },
  empty: { color: colors.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 40, lineHeight: 19 },
  groupLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '700', marginTop: 4 },
  help: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: 'rgba(95,211,181,0.3)', borderRadius: 12, paddingVertical: 11 },
  secondaryText: { color: colors.primary, fontSize: 14, fontWeight: '700' },

  simCta: { flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: colors.borderAccent },
  simBtn: { minHeight: 44, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryStrong },
  simBtnText: { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
})
