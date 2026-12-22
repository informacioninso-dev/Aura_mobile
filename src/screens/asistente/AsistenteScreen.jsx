import { useState, useRef, useEffect } from 'react'
import { colors } from '../../theme/theme'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Animated, Easing } from 'react-native'
import { Text, TextInput } from '../../components/ui/Typography'
import { Audio } from 'expo-av'
import api from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import { useTopInset } from '../../hooks/useTopInset'
import ScreenHeader from '../../components/ui/ScreenHeader'

const TIPO_LABELS = { ingreso_fijo: 'Ingreso fijo', ingreso_puntual: 'Ingreso puntual', gasto_fijo: 'Gasto fijo', gasto_variable: 'Gasto variable', gasto_puntual: 'Gasto puntual' }
// Los gastos variables viven en el mismo endpoint que los fijos; los distingue tipo_monto.
const ENDPOINT_MAP = { ingreso_fijo: '/finanzas/ingresos/', ingreso_puntual: '/finanzas/ingresos-puntuales/', gasto_fijo: '/finanzas/gastos-corrientes/', gasto_variable: '/finanzas/gastos-corrientes/', gasto_puntual: '/finanzas/gastos-no-corrientes/' }
const TIPOS_RECURRENTES = ['ingreso_fijo', 'gasto_fijo', 'gasto_variable']
const TIPOS_INGRESO = ['ingreso_fijo', 'ingreso_puntual']
const TIPOS_GASTO = ['gasto_fijo', 'gasto_variable', 'gasto_puntual']
const FREQ_LABELS = { diario: 'Diario', semanal: 'Semanal', quincenal: 'Quincenal', mensual: 'Mensual', bimestral: 'Bimestral', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' }
const CATEGORIAS = ['vivienda','alimentacion','transporte','salud','educacion','entretenimiento','ropa','servicios','tecnologia','deudas','ahorro','otro']

function buildPayload(parsed) {
  const esRecurrente = TIPOS_RECURRENTES.includes(parsed.tipo)
  const esIngreso = TIPOS_INGRESO.includes(parsed.tipo)
  if (esRecurrente) return { descripcion: parsed.descripcion, monto: parseFloat(parsed.monto), frecuencia: parsed.frecuencia || 'mensual', fecha_inicio: parsed.fecha || new Date().toISOString().slice(0, 10), activo: true, ...(!esIngreso && { categoria: parsed.categoria || 'otro' }), ...(parsed.tipo === 'gasto_variable' && { tipo_monto: 'variable' }) }
  return { descripcion: parsed.descripcion, monto: parseFloat(parsed.monto), fecha: parsed.fecha || new Date().toISOString().slice(0, 10), ...(!esIngreso && { categoria: parsed.categoria || 'otro' }) }
}

export default function AsistenteScreen() {
  const [texto, setTexto] = useState('')
  const [grabando, setGrabando] = useState(false)
  const [transcribiendo, setTranscribiendo] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [parsed, setParsed] = useState(null)
  // Una frase puede traer varios movimientos ("gasté 12 en almuerzo y 3 en taxi"):
  // el backend responde { movimientos: [...] } y se revisan todos juntos.
  const [parsedList, setParsedList] = useState(null)
  const [edits, setEdits] = useState({})
  const [guardando, setGuardando] = useState(false)
  const [exito, setExito] = useState(false)
  const [error, setError] = useState('')
  const recordingRef = useRef(null)
  const pulseAnim = useRef(new Animated.Value(1)).current

  useEffect(() => {
    if (grabando) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.3, duration: 600, easing: Easing.ease, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, easing: Easing.ease, useNativeDriver: true }),
        ])
      ).start()
    } else {
      pulseAnim.setValue(1)
    }
  }, [grabando])

  useEffect(() => () => {
    if (recordingRef.current) {
      recordingRef.current.stopAndUnloadAsync().catch(() => {})
      recordingRef.current = null
    }
  }, [])

  const campo = (key) => edits[key] !== undefined ? edits[key] : parsed?.[key]
  const setEditar = (key, val) => setEdits((e) => ({ ...e, [key]: val }))

  function resetear() {
    setTexto('')
    setParsed(null)
    setParsedList(null)
    setEdits({})
    setError('')
    setExito(false)
    setGrabando(false)
    setTranscribiendo(false)
    setCargando(false)
    setGuardando(false)
  }

  async function iniciarGrabacion() {
    setError('')
    try {
      const { status, canAskAgain } = await Audio.requestPermissionsAsync()
      if (status !== 'granted') {
        setError(canAskAgain
          ? 'Permiso de micrófono denegado. Intenta de nuevo.'
          : 'Habilita el micrófono en Ajustes → Aplicaciones → Aura → Permisos.')
        return
      }

      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true })

      const rec = new Audio.Recording()
      await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY)
      await rec.startAsync()
      recordingRef.current = rec
      setGrabando(true)
    } catch (e) { setError('No pudimos iniciar la grabación. Intenta de nuevo.') }
  }

  async function detenerGrabacion() {
    if (!recordingRef.current) return
    setGrabando(false)
    setTranscribiendo(true)
    try {
      await recordingRef.current.stopAndUnloadAsync()
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false })
      const uri = recordingRef.current.getURI()
      recordingRef.current = null

      const formData = new FormData()
      formData.append('audio', { uri, type: 'audio/m4a', name: 'audio.m4a' })

      const { data } = await api.post('/finanzas/asistente/transcribir/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      if (data.texto) setTexto(data.texto)
      else setError('No pudimos transcribir el audio. Intenta de nuevo.')
    } catch (e) { setError(getApiErrorMessage(e, 'No pudimos transcribir el audio. Intenta de nuevo.')) }
    finally { setTranscribiendo(false) }
  }

  async function parsear() {
    if (!texto.trim()) return
    setCargando(true); setError('')
    try {
      const { data } = await api.post('/finanzas/asistente/parsear/', { texto })
      if (Array.isArray(data?.movimientos)) {
        if (data.movimientos.length === 1) setParsed(data.movimientos[0])
        else setParsedList(data.movimientos.map((m, i) => ({ ...m, _key: String(i) })))
      } else setParsed(data)
      setEdits({})
    } catch (e) { setError(getApiErrorMessage(e, 'No te entendí bien. Prueba con algo como "gasté $20 en almuerzo".')) }
    finally { setCargando(false) }
  }

  async function confirmar() {
    setGuardando(true); setError('')
    const merged = { ...parsed, ...edits, monto: parseFloat(campo('monto')) || parsed.monto }
    try {
      await api.post(ENDPOINT_MAP[merged.tipo], buildPayload(merged))
      setExito(true)
      setTimeout(resetear, 1600)
    } catch (e) {
      setError(getApiErrorMessage(e, 'No pudimos guardar. Intenta de nuevo.'))
    } finally {
      setGuardando(false)
    }
  }

  function actualizarItem(key, campoItem, val) {
    setParsedList((list) => list.map((m) => (m._key === key ? { ...m, [campoItem]: val } : m)))
  }

  function quitarItem(key) {
    setParsedList((list) => {
      const next = list.filter((m) => m._key !== key)
      return next.length ? next : null
    })
  }

  async function confirmarLista() {
    setGuardando(true); setError('')
    const total = parsedList.length
    const pendientes = []
    for (const m of parsedList) {
      try {
        await api.post(ENDPOINT_MAP[m.tipo], buildPayload({ ...m, monto: parseFloat(m.monto) || m.monto }))
      } catch {
        pendientes.push(m)
      }
    }
    setGuardando(false)
    if (!pendientes.length) {
      setExito(true)
      setTimeout(resetear, 1600)
    } else {
      // Solo quedan en la lista los que fallaron: reintentar no duplica los ya guardados.
      setParsedList(pendientes)
      setError(`Guardamos ${total - pendientes.length} de ${total}. Revisa los que quedan e intenta de nuevo.`)
    }
  }

  const esGasto = TIPOS_GASTO.includes(parsed?.tipo)
  const esFijo = TIPOS_RECURRENTES.includes(parsed?.tipo)
  const topPad = useTopInset()

  if (exito) return (
    <View style={[s.root, s.center]}>
      <Text style={{ fontSize: 56 }}>✅</Text>
      <Text style={s.exitoText}>¡Registrado!</Text>
    </View>
  )

  return (
    <ScrollView style={s.root} contentContainerStyle={[s.content, { paddingTop: topPad }]} keyboardShouldPersistTaps="handled">
      <ScreenHeader title="✨ Dile a Aura" subtitle="Habla o escribe lo que pasó" accent />

      {parsedList ? (
        <>
          <Text style={s.confirmLabel}>
            Encontré <Text style={s.confirmCount}>{parsedList.length}</Text> movimientos. Revísalos y guárdalos:
          </Text>
          {parsedList.map((m) => {
            const gasto = TIPOS_GASTO.includes(m.tipo)
            return (
              <View key={m._key} style={[s.card, { borderColor: gasto ? colors.borderExpense : colors.borderIncome }]}>
                <View style={s.itemHead}>
                  <Text style={[s.tipo, { color: gasto ? colors.danger : colors.success, marginBottom: 0 }]}>{TIPO_LABELS[m.tipo] || 'Movimiento'}</Text>
                  <TouchableOpacity
                    onPress={() => quitarItem(m._key)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${m.descripcion || 'movimiento'}`}
                  >
                    <Text style={s.quitar}>Quitar</Text>
                  </TouchableOpacity>
                </View>
                <View style={s.row}>
                  <TextInput
                    style={[s.fieldInput, { flex: 2, marginRight: 8 }]}
                    value={m.descripcion || ''}
                    onChangeText={(v) => actualizarItem(m._key, 'descripcion', v)}
                    placeholder="Descripción"
                    placeholderTextColor={colors.placeholder}
                  />
                  <TextInput
                    style={[s.fieldInput, { flex: 1 }]}
                    value={String(m.monto ?? '')}
                    onChangeText={(v) => actualizarItem(m._key, 'monto', v)}
                    keyboardType="decimal-pad"
                    placeholder="Monto"
                    placeholderTextColor={colors.placeholder}
                  />
                </View>
              </View>
            )
          })}

          {error ? <Text style={s.error}>{error}</Text> : null}

          <View style={s.row}>
            <TouchableOpacity style={s.btnSecondary} onPress={resetear} disabled={guardando}>
              <Text style={s.btnSecondaryText}>Volver</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btn, s.btnFlex]} onPress={confirmarLista} disabled={guardando}>
              {guardando ? <ActivityIndicator color={colors.text} /> : <Text style={s.btnText}>Guardar los {parsedList.length}</Text>}
            </TouchableOpacity>
          </View>
        </>
      ) : !parsed ? (
        <>
          {/* Botón de micrófono */}
          <View style={s.micSection}>
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <TouchableOpacity
                style={[s.micBtn, grabando && s.micBtnActive]}
                onPress={grabando ? detenerGrabacion : iniciarGrabacion}
                disabled={transcribiendo}
              >
                {transcribiendo
                  ? <ActivityIndicator color={colors.text} size="large" />
                  : <Text style={s.micIcon}>{grabando ? '⏹' : '🎤'}</Text>
                }
              </TouchableOpacity>
            </Animated.View>
            <Text style={s.micLabel}>
              {transcribiendo ? 'Transcribiendo...' : grabando ? 'Toca para detener' : 'Toca para hablar'}
            </Text>
          </View>

          <View style={s.divider}>
            <View style={s.dividerLine} />
            <Text style={s.dividerText}>o escribe</Text>
            <View style={s.dividerLine} />
          </View>

          {/* Input de texto */}
          <TextInput
            style={s.input}
            placeholder='Ej: "gasté $50 en almuerzo hoy"'
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={texto}
            onChangeText={setTexto}
            multiline
            numberOfLines={3}
          />

          {error ? <Text style={s.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[s.btn, !texto.trim() && s.btnDisabled]}
            onPress={parsear}
            disabled={!texto.trim() || cargando}
          >
            {cargando ? <ActivityIndicator color={colors.text} /> : <Text style={s.btnText}>Analizar</Text>}
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={s.confirmLabel}>Revisa y edita si hace falta:</Text>
          <View style={[s.card, { borderColor: esGasto ? 'rgba(248,113,113,0.3)' : 'rgba(61,203,154,0.3)' }]}>
            <Text style={[s.tipo, { color: esGasto ? colors.danger : colors.success }]}>{TIPO_LABELS[parsed.tipo]}</Text>

            <Text style={s.fieldLabel}>Descripción</Text>
            <TextInput style={s.fieldInput} value={campo('descripcion') || ''} onChangeText={(v) => setEditar('descripcion', v)} placeholderTextColor="rgba(255,255,255,0.3)" />

            <Text style={s.fieldLabel}>Monto</Text>
            <TextInput style={s.fieldInput} value={String(campo('monto') || '')} onChangeText={(v) => setEditar('monto', v)} keyboardType="numeric" />

            {esGasto && (
              <>
                <Text style={s.fieldLabel}>Categoría</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {CATEGORIAS.map((c) => (
                      <TouchableOpacity key={c} onPress={() => setEditar('categoria', c)} style={[s.chip, campo('categoria') === c && s.chipActive]}>
                        <Text style={[s.chipText, campo('categoria') === c && s.chipTextActive]}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </>
            )}

            {esFijo && (
              <>
                <Text style={s.fieldLabel}>Frecuencia</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {Object.entries(FREQ_LABELS).map(([v, l]) => (
                      <TouchableOpacity key={v} onPress={() => setEditar('frecuencia', v)} style={[s.chip, campo('frecuencia') === v && s.chipActive]}>
                        <Text style={[s.chipText, campo('frecuencia') === v && s.chipTextActive]}>{l}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </>
            )}
          </View>

          {error ? <Text style={s.error}>{error}</Text> : null}

          <View style={s.row}>
            <TouchableOpacity style={s.btnSecondary} onPress={resetear}>
              <Text style={s.btnSecondaryText}>Volver</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btn, s.btnFlex]} onPress={confirmar} disabled={guardando}>
              {guardando ? <ActivityIndicator color={colors.text} /> : <Text style={s.btnText}>Confirmar</Text>}
            </TouchableOpacity>
          </View>
        </>
      )}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  center: { justifyContent: 'center', alignItems: 'center' },
  micSection: { alignItems: 'center', marginBottom: 24, gap: 12 },
  micBtn: { width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(4,167,129,0.2)', borderWidth: 2, borderColor: colors.primaryStrong, justifyContent: 'center', alignItems: 'center' },
  micBtnActive: { backgroundColor: colors.borderExpense, borderColor: colors.danger },
  micIcon: { fontSize: 36 },
  micLabel: { color: colors.textMuted, fontSize: 13 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  dividerText: { color: 'rgba(255,255,255,0.3)', fontSize: 12 },
  input: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 14, color: colors.text, fontSize: 15, marginBottom: 12, minHeight: 80, textAlignVertical: 'top' },
  btn: { backgroundColor: colors.primaryStrong, borderRadius: 12, padding: 15, alignItems: 'center' },
  btnFlex: { flex: 2 },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  btnSecondary: { flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 12, padding: 15, alignItems: 'center', marginRight: 10 },
  btnSecondaryText: { color: 'rgba(255,255,255,0.6)', fontWeight: '600' },
  confirmLabel: { color: colors.textMuted, fontSize: 13, marginBottom: 12 },
  confirmCount: { color: colors.text, fontWeight: '700' },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  quitar: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 16, gap: 4 },
  tipo: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  fieldLabel: { color: colors.textFaint, fontSize: 11, marginBottom: 4 },
  fieldInput: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 8, padding: 10, color: colors.text, fontSize: 14, marginBottom: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', backgroundColor: colors.surface },
  chipActive: { backgroundColor: 'rgba(95,211,181,0.16)', borderColor: colors.primary },
  chipText: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  chipTextActive: { color: colors.primary, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, marginBottom: 10 },
  row: { flexDirection: 'row' },
  exitoText: { color: colors.success, fontSize: 20, fontWeight: '700', marginTop: 12 },
})
