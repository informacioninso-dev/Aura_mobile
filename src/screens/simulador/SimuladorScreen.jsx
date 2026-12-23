import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Text, TextInput } from '../../components/ui/Typography'
import Ionicons from '@expo/vector-icons/Ionicons'

import api from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import { useAuth } from '../../context/AuthContext'
import { useTopInset } from '../../hooks/useTopInset'
import BalanceChart from '../../components/ui/BalanceChart'
import { formatMoney } from '../../utils/formatters'
import { TIPOS_SIMULACION, simular } from '../../utils/simulacion'
import { colors } from '../../theme/theme'

// Montos de ejemplo que se parecen a decisiones reales (una laptop, un viaje,
// un carro usado), no saltos de $1.000 a $20.000.
const MONTOS_RAPIDOS = {
  contado: [100, 300, 900, 2000],
  cuotas: [900, 2000, 5000, 15000],
  recurrente: [20, 50, 100, 300],
}
const PLAZOS = {
  cuotas: [6, 12, 24, 36, 48, 60],
  recurrente: [3, 6, 12, 24],
}
const PREGUNTA_MONTO = { contado: '¿Cuánto cuesta?', cuotas: '¿Cuánto te prestan?', recurrente: '¿Cuánto al mes?' }
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const parseMonto = (v) => Number(String(v).replace(',', '.')) || 0

function shortLabel(monthKey) {
  const [y, m] = String(monthKey || '').split('-').map(Number)
  return m ? `${MESES_CORTOS[m - 1]} ${String(y).slice(2)}` : ''
}

function fechaISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function mesDesdeHoy(offset) {
  const hoy = new Date()
  const d = new Date(hoy.getFullYear(), hoy.getMonth() + offset, 1)
  return `${MESES[d.getMonth()]} ${d.getFullYear()}`
}

/**
 * Simulador en tres pasos: qué quieres probar, los datos y "Simular". El
 * resultado sale aparte, con la respuesta primero (te alcanza o no, cuánto
 * pagas) y la gráfica después. Nada se guarda hasta que la persona lo pide.
 * Las fórmulas son las del backend (utils/simulacion.js).
 */
export default function SimuladorScreen({ navigation }) {
  const { user } = useAuth()
  const topPad = useTopInset()
  const scrollRef = useRef(null)
  const resultadoY = useRef(0)
  const irAlResultado = useRef(false)

  const pro = Boolean(user?.feature_access?.advanced_projection_enabled)
  const maxMeses = Math.max(1, Number(user?.feature_access?.advanced_projection_months || 120))
  const freeMeses = Math.max(2, Number(user?.feature_access?.projection_months || 6))
  const pasado = pro ? 1 : Math.max(1, freeMeses - Math.floor(freeMeses / 2))

  const [tipo, setTipo] = useState(null)
  const [monto, setMonto] = useState('')
  const [plazo, setPlazo] = useState(12)
  const [tasa, setTasa] = useState('')
  const [inicioOffset, setInicioOffset] = useState(0)
  const [nombre, setNombre] = useState('')

  const [serie, setSerie] = useState(null) // { months, series, months_respondidos }
  const [cargando, setCargando] = useState(true)
  const [simulando, setSimulando] = useState(false)
  const [error, setError] = useState('')
  const [simulado, setSimulado] = useState(null) // datos con los que se tocó "Simular"
  const [selected, setSelected] = useState(null)
  const [scrubbing, setScrubbing] = useState(false)
  const [agregando, setAgregando] = useState(false)

  const cargarSerie = useCallback(async (months) => {
    const { data } = await api.get(`/finanzas/proyeccion-acumulada/?months=${months}&past_months=${pasado}`)
    const nueva = { months, series: data?.series || [], respondidos: Number(data?.months ?? months) }
    setSerie(nueva)
    return nueva
  }, [pasado])

  useEffect(() => {
    let vivo = true
    cargarSerie(pro ? Math.min(12, maxMeses) : 1)
      .catch((err) => { if (vivo) setError(getApiErrorMessage(err, 'No pudimos cargar tu saldo. Intenta de nuevo.')) })
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
  }, [cargarSerie, pro, maxMeses])

  const montoNum = parseMonto(monto)
  const datos = { tipo, monto: montoNum, tasaAnual: parseMonto(tasa), plazoMeses: tipo === 'contado' ? 1 : plazo, inicioOffset }
  const cambiado = simulado != null && JSON.stringify(simulado) !== JSON.stringify(datos)
  const maxOffset = pro ? 11 : 1
  const sinDatos = !cargando && serie && serie.series.length <= 1

  const series = serie?.series || []
  const sim = useMemo(() => (simulado && series.length ? simular(series, simulado) : null), [simulado, series])

  const points = useMemo(() => series.map((p, i) => ({
    key: p.month,
    label: p.label,
    short: shortLabel(p.month),
    balance: Number(p.closing_balance ?? 0),
    ingresos: Number(p.monthly_ingresos ?? 0),
    gastos: Number(p.monthly_gastos ?? 0),
    simBalance: sim?.puntos[i]?.simBalance ?? null,
    simGastos: sim?.puntos[i]?.simGastos ?? null,
    isReal: Boolean(p.is_real),
    isCurrent: Boolean(p.is_current),
  })), [series, sim])

  useEffect(() => {
    if (!sim || !points.length) return
    setSelected(sim.primerRojoIdx != null ? sim.primerRojoIdx : points.length - 1)
  }, [sim]) // eslint-disable-line react-hooks/exhaustive-deps

  function elegirTipo(next) {
    setTipo(next)
    setMonto('')
    setPlazo(next === 'cuotas' ? 12 : 6)
    setTasa('')
    setInicioOffset(0)
    setSimulado(null)
  }

  function empezarDeNuevo() {
    setTipo(null)
    setMonto('')
    setTasa('')
    setNombre('')
    setInicioOffset(0)
    setSimulado(null)
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  async function simularAhora() {
    if (!tipo || montoNum <= 0 || simulando) return
    setError('')
    setSimulando(true)
    try {
      // La gráfica tiene que llegar hasta que termine de pagarse, y un poco más.
      const necesarios = pro ? Math.min(maxMeses, Math.max(12, inicioOffset + datos.plazoMeses + 2)) : 1
      if (!serie || serie.months < necesarios) await cargarSerie(necesarios)
      irAlResultado.current = true
      setSimulado(datos)
    } catch (err) {
      setError(getApiErrorMessage(err, 'No pudimos simular. Intenta de nuevo.'))
    } finally {
      setSimulando(false)
    }
  }

  function alUbicarResultado(e) {
    resultadoY.current = e.nativeEvent.layout.y
    if (irAlResultado.current) {
      irAlResultado.current = false
      scrollRef.current?.scrollTo({ y: Math.max(0, resultadoY.current - 12), animated: true })
    }
  }

  // Mismo destino que en la web: pago único -> gasto puntual a futuro, gasto
  // mensual -> gasto fijo acotado al plazo, préstamo -> gasto a cuotas.
  async function agregarAMisGastos({ confirmarDuplicado = false } = {}) {
    if (!sim || agregando) return
    const descripcion = nombre.trim()
    if (!descripcion) {
      Alert.alert('Ponle un nombre', 'Escribe qué es (por ejemplo, "Laptop") para guardarlo en tus gastos.')
      return
    }
    const t = simulado.tipo
    const hoy = new Date()
    const inicio = simulado.inicioOffset === 0 ? hoy : new Date(hoy.getFullYear(), hoy.getMonth() + simulado.inicioOffset, 1)
    const finMes = (meses) => new Date(inicio.getFullYear(), inicio.getMonth() + meses, 0)
    setAgregando(true)
    try {
      if (t === 'contado') {
        await api.post('/finanzas/gastos-no-corrientes/', {
          descripcion, categoria: 'otro', monto: sim.terms.total, fecha: fechaISO(inicio),
          incluir_en_proyeccion: true, permitir_futuro: true,
        })
      } else if (t === 'recurrente') {
        await api.post('/finanzas/gastos-corrientes/', {
          descripcion, categoria: 'otro', monto: sim.terms.cuota, tipo_monto: 'fijo', frecuencia: 'mensual',
          fecha_inicio: fechaISO(inicio), fecha_fin: fechaISO(finMes(sim.terms.meses)), activo: true, permitir_futuro: true,
        })
      } else {
        const fin = new Date(inicio.getFullYear(), inicio.getMonth() + sim.terms.meses - 1, inicio.getDate())
        await api.post('/finanzas/diferidos/', {
          descripcion, categoria: 'otro', monto_total: sim.terms.total, num_cuotas: sim.terms.meses,
          cuota_mensual: sim.terms.cuota, fecha_inicio: fechaISO(inicio), fecha_fin: fechaISO(fin),
          activo: true, confirmar_duplicado: confirmarDuplicado,
        })
      }
      const mensajes = {
        contado: 'Quedó agregado como gasto puntual en tu plan.',
        recurrente: 'Quedó agregado a tus gastos fijos.',
        cuotas: 'Quedó agregado a tus gastos a cuotas.',
      }
      Alert.alert('Gasto guardado', mensajes[t])
      empezarDeNuevo()
      await cargarSerie(serie?.months || 12)
    } catch (err) {
      const dup = err?.response?.data?.duplicado
      if (t === 'cuotas' && dup && !confirmarDuplicado) {
        Alert.alert('¿Ya lo tienes registrado?', String(Array.isArray(dup) ? dup.join(' ') : dup), [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Agregar igual', onPress: () => agregarAMisGastos({ confirmarDuplicado: true }) },
        ])
        return
      }
      Alert.alert('No pudimos agregarlo', getApiErrorMessage(err, 'No pudimos agregar a tus gastos. Intenta de nuevo.'))
    } finally {
      setAgregando(false)
    }
  }

  const alcanza = sim ? sim.primerRojoIdx == null : null
  const ultimo = points[points.length - 1]
  const interes = sim && simulado?.tipo === 'cuotas' ? Math.max(0, sim.terms.total - simulado.monto) : 0

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[s.content, { paddingTop: topPad }]}
        scrollEnabled={!scrubbing}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn} accessibilityLabel="Volver" hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={s.intro}>
          <Text style={s.title}>Simulador</Text>
          <Text style={s.sub}>Prueba un gasto antes de hacerlo y mira si te alcanza. Nada se guarda en tus gastos hasta que tú lo decidas.</Text>
        </View>

        {error ? <Text style={s.error}>{error}</Text> : null}

        {cargando ? (
          <View style={s.loader}><ActivityIndicator color={colors.primary} /></View>
        ) : sinDatos ? (
          <View style={s.card}>
            <Text style={s.empty}>Para simular, primero registra tu ingreso y tus gastos fijos. Así Aura sabe con cuánto cuentas cada mes.</Text>
          </View>
        ) : (
          <>
            {/* Paso 1 */}
            <View style={s.card}>
              <Text style={s.step}>Paso 1 de 3</Text>
              <Text style={s.cardTitle}>¿Qué quieres probar?</Text>
              <View style={s.tipoList}>
                {TIPOS_SIMULACION.map((t) => {
                  const on = tipo === t.value
                  return (
                    <TouchableOpacity
                      key={t.value}
                      style={[s.tipoBtn, on && s.tipoBtnOn]}
                      onPress={() => elegirTipo(t.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                    >
                      <View style={[s.tipoIcon, on && s.tipoIconOn]}>
                        <Ionicons name={t.icon} size={20} color={on ? colors.primary : colors.textMuted} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[s.tipoText, on && s.tipoTextOn]}>{t.label}</Text>
                        <Text style={s.tipoHint}>{t.hint}</Text>
                      </View>
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? colors.primary : colors.textFaint} />
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>

            {/* Paso 2 */}
            {tipo ? (
              <View style={s.card}>
                <Text style={s.step}>Paso 2 de 3</Text>
                <Text style={s.cardTitle}>Los datos</Text>

                <Text style={s.groupLabel}>{PREGUNTA_MONTO[tipo]}</Text>
                <View style={s.amountWrap}>
                  <Text style={s.amountPrefix}>$</Text>
                  <TextInput
                    style={s.amountInput}
                    value={monto}
                    onChangeText={setMonto}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={colors.placeholder}
                    accessibilityLabel={PREGUNTA_MONTO[tipo]}
                  />
                </View>
                <View style={s.chipsWrap}>
                  {MONTOS_RAPIDOS[tipo].map((v) => (
                    <TouchableOpacity key={v} style={[s.chip, montoNum === v && s.chipOn]} onPress={() => setMonto(String(v))}>
                      <Text style={[s.chipText, montoNum === v && s.chipTextOn]}>{formatMoney(v, { maximumFractionDigits: 0, minimumFractionDigits: 0 })}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {tipo !== 'contado' ? (
                  <>
                    <Text style={s.groupLabel}>{tipo === 'cuotas' ? '¿En cuántas cuotas?' : '¿Por cuántos meses?'}</Text>
                    <View style={s.chipsWrap}>
                      {PLAZOS[tipo].map((v) => (
                        <TouchableOpacity key={v} style={[s.chip, plazo === v && s.chipOn]} onPress={() => setPlazo(v)}>
                          <Text style={[s.chipText, plazo === v && s.chipTextOn]}>{v} meses</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                ) : null}

                {tipo === 'cuotas' ? (
                  <>
                    <Text style={s.groupLabel}>Tasa de interés anual</Text>
                    <View style={s.amountWrap}>
                      <TextInput
                        style={[s.amountInput, s.rateInput]}
                        value={tasa}
                        onChangeText={setTasa}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor={colors.placeholder}
                        accessibilityLabel="Tasa de interés anual"
                      />
                      <Text style={s.amountPrefix}>%</Text>
                    </View>
                    <Text style={s.help}>Está en la oferta del banco o de la tienda. Si no la sabes, déjala en 0.</Text>
                  </>
                ) : null}

                <Text style={s.groupLabel}>{tipo === 'contado' ? '¿Cuándo lo pagas?' : '¿Desde cuándo?'}</Text>
                <View style={s.stepper}>
                  <TouchableOpacity onPress={() => setInicioOffset((v) => Math.max(0, v - 1))} disabled={inicioOffset === 0} style={s.stepBtn} accessibilityLabel="Un mes antes">
                    <Ionicons name="remove" size={18} color={inicioOffset === 0 ? colors.textFaint : colors.primary} />
                  </TouchableOpacity>
                  <Text style={s.stepText}>{inicioOffset === 0 ? 'Este mes' : mesDesdeHoy(inicioOffset)}</Text>
                  <TouchableOpacity onPress={() => setInicioOffset((v) => Math.min(maxOffset, v + 1))} disabled={inicioOffset >= maxOffset} style={s.stepBtn} accessibilityLabel="Un mes después">
                    <Ionicons name="add" size={18} color={inicioOffset >= maxOffset ? colors.textFaint : colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {/* Paso 3 */}
            {tipo ? (
              <View style={s.simularWrap}>
                <TouchableOpacity
                  style={[s.primaryBtn, (montoNum <= 0 || simulando) && s.btnOff]}
                  onPress={simularAhora}
                  disabled={montoNum <= 0 || simulando}
                  accessibilityRole="button"
                >
                  {simulando
                    ? <ActivityIndicator color={colors.onPrimary} />
                    : <Text style={s.primaryText}>{simulado ? 'Simular de nuevo' : 'Simular'}</Text>}
                </TouchableOpacity>
                {montoNum <= 0 ? <Text style={s.fine}>Escribe un monto para simular.</Text> : null}
              </View>
            ) : null}

            {/* Resultado */}
            {sim ? (
              <View style={[s.card, s.resultCard, cambiado && s.stale]} onLayout={alUbicarResultado}>
                <Text style={s.step}>Resultado</Text>
                {cambiado ? (
                  <Text style={s.staleText}>Cambiaste los datos. Toca "Simular de nuevo" para ver el resultado nuevo.</Text>
                ) : null}

                <View style={[s.verdict, { borderColor: `${alcanza ? colors.success : colors.danger}55`, backgroundColor: `${alcanza ? colors.success : colors.danger}14` }]}>
                  <Ionicons name={alcanza ? 'checkmark-circle' : 'alert-circle'} size={28} color={alcanza ? colors.success : colors.danger} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[s.verdictTitle, { color: alcanza ? colors.success : colors.danger }]}>{alcanza ? 'Te alcanza' : 'No te alcanza'}</Text>
                    <Text style={s.verdictText}>
                      {alcanza
                        ? `Tu saldo más bajo sería ${formatMoney(sim.peorSaldo)}, en ${points[sim.peorIdx]?.label}.`
                        : `Te quedarías en rojo desde ${points[sim.primerRojoIdx]?.label} (${sim.mesesEnRojo} ${sim.mesesEnRojo === 1 ? 'mes' : 'meses'}).`}
                    </Text>
                  </View>
                </View>

                <View style={s.facts}>
                  {simulado.tipo === 'contado' ? (
                    <Fact k="Pagas" v={formatMoney(sim.terms.total)} hint={`una vez, en ${simulado.inicioOffset === 0 ? 'este mes' : mesDesdeHoy(simulado.inicioOffset)}`} />
                  ) : (
                    <Fact
                      k={simulado.tipo === 'cuotas' ? 'Cuota' : 'Pagas'}
                      v={`${formatMoney(sim.terms.cuota)} al mes`}
                      hint={`durante ${sim.terms.meses} meses`}
                    />
                  )}
                  {simulado.tipo !== 'contado' ? (
                    <Fact
                      k="En total"
                      v={formatMoney(sim.terms.total)}
                      hint={interes > 0 ? `${formatMoney(interes)} son de interés` : simulado.tipo === 'cuotas' ? 'sin interés' : null}
                    />
                  ) : null}
                  <Fact
                    k={`Al cierre de ${ultimo?.label || '...'}`}
                    v={formatMoney(sim.final)}
                    hint={`${formatMoney(Math.abs(sim.diferencia))} menos que sin hacerlo`}
                    danger={sim.final < 0}
                  />
                </View>

                {!pro ? (
                  <Text style={s.help}>Con el plan Gratis el simulador mira solo el próximo mes. Con Pro, todo el plazo.</Text>
                ) : null}

                <Text style={s.chartTitle}>Tu saldo con y sin esta decisión</Text>
                <BalanceChart
                  points={points}
                  selected={selected ?? points.length - 1}
                  onSelect={setSelected}
                  onScrubChange={setScrubbing}
                  hasSim
                />

                <View style={s.divider} />
                <Text style={s.cardTitle}>¿Lo vas a hacer?</Text>
                <Text style={s.help}>Guárdalo en tus gastos y Aura lo tendrá en cuenta en tu proyección.</Text>
                <TextInput
                  style={s.input}
                  value={nombre}
                  onChangeText={setNombre}
                  placeholder={simulado.tipo === 'cuotas' ? 'Ej: Laptop' : simulado.tipo === 'recurrente' ? 'Ej: Gimnasio' : 'Ej: Viaje a Galápagos'}
                  placeholderTextColor={colors.placeholder}
                  accessibilityLabel="Nombre del gasto"
                />
                <TouchableOpacity style={[s.primaryBtn, (agregando || cambiado) && s.btnOff]} onPress={() => agregarAMisGastos()} disabled={agregando || cambiado}>
                  {agregando
                    ? <ActivityIndicator color={colors.onPrimary} />
                    : <Text style={s.primaryText}>{simulado.tipo === 'cuotas' ? 'Guardar en mis gastos a cuotas' : 'Guardar en mis gastos'}</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={s.secondaryBtn} onPress={empezarDeNuevo}>
                  <Text style={s.secondaryText}>Probar otra cosa</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Fact({ k, v, hint, danger = false }) {
  return (
    <View style={s.fact}>
      <Text style={s.factK}>{k}</Text>
      <View style={s.factRight}>
        <Text style={[s.factV, danger && { color: colors.danger }]}>{v}</Text>
        {hint ? <Text style={s.factHint}>{hint}</Text> : null}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center' },
  backBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  intro: { gap: 6, marginBottom: 4 },
  title: { color: colors.text, fontSize: 26, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 13, backgroundColor: colors.surface, padding: 10, borderRadius: 10 },
  loader: { height: 200, justifyContent: 'center', alignItems: 'center' },
  empty: { color: colors.textMuted, fontSize: 14, textAlign: 'center', paddingVertical: 24, lineHeight: 20 },

  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 10 },
  step: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  groupLabel: { color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 6 },
  help: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },

  tipoList: { gap: 8 },
  tipoBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.inputBg },
  tipoBtnOn: { borderColor: colors.primary, backgroundColor: colors.borderAccent },
  tipoIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  tipoIconOn: { backgroundColor: colors.borderAccent },
  tipoText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  tipoTextOn: { color: colors.primary },
  tipoHint: { color: colors.textMuted, fontSize: 12, marginTop: 2 },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.borderAccent, borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: colors.primary },

  amountWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 12, paddingHorizontal: 14 },
  amountPrefix: { color: colors.textMuted, fontSize: 20, fontWeight: '700' },
  amountInput: { flex: 1, color: colors.text, fontSize: 26, fontWeight: '700', paddingVertical: 10, marginLeft: 6 },
  rateInput: { fontSize: 18, marginLeft: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.inputBg, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 6 },
  stepBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  stepText: { color: colors.text, fontSize: 15, fontWeight: '700' },

  simularWrap: { gap: 6 },
  primaryBtn: { minHeight: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryStrong },
  primaryText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  btnOff: { opacity: 0.45 },
  secondaryBtn: { minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  secondaryText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  fine: { color: colors.textFaint, fontSize: 12, textAlign: 'center' },

  resultCard: { borderColor: colors.borderAccent },
  stale: { opacity: 0.7 },
  staleText: { color: colors.warning, fontSize: 13, lineHeight: 18 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1 },
  verdictTitle: { fontSize: 22, fontWeight: '700' },
  verdictText: { color: colors.text, fontSize: 14, lineHeight: 19 },
  facts: { borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: colors.border, marginTop: -1 },
  factK: { color: colors.textMuted, fontSize: 14, flexShrink: 1 },
  factRight: { alignItems: 'flex-end' },
  factV: { color: colors.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  factHint: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  chartTitle: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 6 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.inputBg, color: colors.text, paddingHorizontal: 14, fontSize: 15 },
})
