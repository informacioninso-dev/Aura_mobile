import { useState } from 'react'
import { View, FlatList, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Alert } from 'react-native'
import { Text } from '../../components/ui/Typography'
import * as DocumentPicker from 'expo-document-picker'
import * as Sharing from 'expo-sharing'
import { File, Paths } from 'expo-file-system'
import api from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import { formatMoney, formatDate } from '../../utils/formatters'
import { useTopInset } from '../../hooks/useTopInset'
import ScreenHeader from '../../components/ui/ScreenHeader'
import { colors } from '../../theme/theme'
import { useAuth } from '../../context/AuthContext'
import * as LegacyFS from 'expo-file-system/legacy'
import { getAccess } from '../../api/authStorage'
import { API_BASE } from '../../api/client'

const TEMPLATE_CSV = `fecha,descripcion,monto,tipo,categoria
2025-12-01,Sueldo diciembre,1500000,ingreso,
2025-12-05,Supermercado,-85000,gasto,alimentacion
2025-12-10,Arriendo,-600000,gasto,vivienda
2025-12-15,Freelance,200000,ingreso,
2025-12-20,Farmacia,-32000,gasto,salud`

function FilaItem({ fila, selected, onToggle }) {
  const esIngreso = fila.tipo === 'ingreso'
  const color = esIngreso ? colors.success : colors.danger
  return (
    <TouchableOpacity style={[s.filaRow, !selected && s.filaRowOff]} onPress={onToggle} activeOpacity={0.7}>
      <View style={[s.checkbox, selected && s.checkboxOn]}>
        {selected && <Text style={s.checkboxMark}>✓</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.filaDesc} numberOfLines={1}>{fila.descripcion}</Text>
        <Text style={s.filaMeta}>
          {formatDate(fila.fecha)}{fila.categoria ? ` · ${fila.categoria}` : ''}
        </Text>
      </View>
      <Text style={[s.filaMonto, { color }]}>
        {esIngreso ? '+' : '-'}{formatMoney(Math.abs(Number(fila.monto)))}
      </Text>
    </TouchableOpacity>
  )
}

export default function ImportarScreen() {
  const { user } = useAuth()
  const esAsesor = user?.plan?.assignment_tipo === 'asesor'
  const [respaldoCargando, setRespaldoCargando] = useState(false)
  const [respaldoResultado, setRespaldoResultado] = useState(null)
  const [respaldoError, setRespaldoError] = useState('')
  const [fase, setFase] = useState('upload')
  const [archivo, setArchivo] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [seleccion, setSeleccion] = useState([])
  const [resultado, setResultado] = useState(null)

  async function descargarPlantilla() {
    try {
      const file = new File(Paths.cache, 'plantilla_aura.csv')
      file.create({ overwrite: true })
      file.write(TEMPLATE_CSV)
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Plantilla Aura' })
      } else {
        Alert.alert('Plantilla guardada', file.uri)
      }
    } catch {
      Alert.alert('Error', 'No pudimos generar la plantilla. Intenta de nuevo.')
    }
  }

  async function seleccionarArchivo() {
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
    if (res.canceled) return
    const asset = res.assets[0]
    const ext = asset.name.split('.').pop()?.toLowerCase()
    if (!['csv', 'xlsx'].includes(ext)) {
      setError('Solo se aceptan archivos .csv o .xlsx')
      return
    }
    setError('')
    setArchivo(asset)
  }

  async function subirArchivo() {
    if (!archivo) return
    setCargando(true)
    setError('')
    try {
      const ext = archivo.name.split('.').pop()?.toLowerCase()
      const mimeType = archivo.mimeType
        || (ext === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      const formData = new FormData()
      formData.append('archivo', { uri: archivo.uri, name: archivo.name, type: mimeType })

      const { data } = await api.post('/finanzas/importar/preview/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      setPreview(data)
      setSeleccion(data.filas_ok.map((_, index) => index))
      setFase('preview')
    } catch (err) {
      setError(getApiErrorMessage(err, 'No pudimos leer el archivo. Revisa que sea .csv o .xlsx e intenta de nuevo.'))
    } finally {
      setCargando(false)
    }
  }

  function toggleFila(index) {
    setSeleccion((prev) => (
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index].sort((a, b) => a - b)
    ))
  }

  function toggleTodo() {
    if (!preview) return
    setSeleccion((prev) => (
      prev.length === preview.filas_ok.length ? [] : preview.filas_ok.map((_, i) => i)
    ))
  }

  async function confirmar() {
    setCargando(true)
    setError('')
    try {
      const filas = seleccion.map((index) => preview.filas_ok[index])
      const { data } = await api.post('/finanzas/importar/confirmar/', { filas })
      setResultado(data)
      setFase('confirmado')
    } catch (err) {
      setError(getApiErrorMessage(err, 'No pudimos importar los movimientos. Intenta de nuevo.'))
    } finally {
      setCargando(false)
    }
  }

  function reiniciar() {
    setFase('upload')
    setArchivo(null)
    setPreview(null)
    setSeleccion([])
    setResultado(null)
    setError('')
  }

  // Respaldo completo (solo asesor): exportar/importar la cuenta entera en XLSX.
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

  async function exportarCuenta() {
    setRespaldoError('')
    setRespaldoCargando(true)
    try {
      // El binario con header de auth se baja con la API legacy (downloadAsync),
      // que maneja bien archivos y cabeceras; luego se comparte.
      const token = await getAccess()
      const destino = `${LegacyFS.cacheDirectory}respaldo_aura_${new Date().toISOString().slice(0, 10)}.xlsx`
      const { uri, status } = await LegacyFS.downloadAsync(`${API_BASE}finanzas/respaldo/exportar/`, destino, {
        headers: { Authorization: `Bearer ${token}`, 'X-Client': 'mobile' },
      })
      if (status !== 200) throw new Error(`status ${status}`)
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: XLSX_MIME, dialogTitle: 'Respaldo de tu cuenta Aura' })
      } else {
        Alert.alert('Respaldo guardado', uri)
      }
    } catch {
      setRespaldoError('No pudimos exportar la cuenta. Intenta de nuevo.')
    } finally {
      setRespaldoCargando(false)
    }
  }

  async function importarRespaldo() {
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
    if (res.canceled) return
    const asset = res.assets[0]
    if (!asset.name.toLowerCase().endsWith('.xlsx')) {
      setRespaldoError('El respaldo debe ser un archivo .xlsx exportado desde Aura.')
      return
    }
    setRespaldoError('')
    setRespaldoResultado(null)
    setRespaldoCargando(true)
    try {
      const formData = new FormData()
      formData.append('archivo', { uri: asset.uri, name: asset.name, type: XLSX_MIME })
      const { data } = await api.post('/finanzas/respaldo/importar/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setRespaldoResultado(data)
    } catch (err) {
      setRespaldoError(getApiErrorMessage(err, 'No pudimos importar el respaldo. Intenta de nuevo.'))
    } finally {
      setRespaldoCargando(false)
    }
  }

  const topPad = useTopInset()

  if (fase === 'confirmado' && resultado) {
    return (
      <View style={[s.root, s.center]}>
        <Text style={s.successIcon}>✅</Text>
        <Text style={s.successTitle}>¡Listo, todo importado!</Text>
        <View style={s.statsRow}>
          <View style={s.statBox}>
            <Text style={[s.statValue, { color: colors.success }]}>{resultado.ingresos_creados}</Text>
            <Text style={s.statLabel}>ingresos puntuales</Text>
          </View>
          <View style={s.statBox}>
            <Text style={[s.statValue, { color: colors.danger }]}>{resultado.gastos_creados}</Text>
            <Text style={s.statLabel}>gastos puntuales</Text>
          </View>
        </View>
        <Text style={s.successHint}>
          Los movimientos del archivo se guardan como puntuales en su fecha original.
          Así no se vuelven recurrentes ni alteran tus meses futuros.
        </Text>
        <TouchableOpacity style={s.primaryBtn} onPress={reiniciar}>
          <Text style={s.primaryBtnText}>Importar otro archivo</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (fase === 'preview' && preview) {
    const todoSeleccionado = seleccion.length === preview.filas_ok.length && preview.filas_ok.length > 0

    return (
      <View style={[s.root, { paddingTop: topPad }]}>
        <FlatList
          data={preview.filas_ok}
          keyExtractor={(_, index) => String(index)}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 140 }}
          ListHeaderComponent={(
            <View style={{ marginBottom: 12 }}>
              <Text style={s.title}>Revisar importación</Text>
              <Text style={s.sub}>
                {preview.total} filas detectadas, {preview.filas_ok.length} válidas, {preview.filas_error.length} con error.
                Límite: {preview.max_filas_permitidas} filas.
              </Text>

              {!!preview.mapa_columnas && (
                <View style={s.chipsWrap}>
                  {Object.entries(preview.mapa_columnas).map(([campo, columna]) => (
                    <View key={campo} style={s.chip}>
                      <Text style={s.chipText}><Text style={{ color: colors.primary }}>{campo}</Text> ← {columna}</Text>
                    </View>
                  ))}
                </View>
              )}

              {preview.filas_ok.length > 0 && (
                <View style={s.filasHeader}>
                  <Text style={s.filasHeaderText}>Filas válidas ({preview.filas_ok.length})</Text>
                  <TouchableOpacity onPress={toggleTodo}>
                    <Text style={s.linkText}>{todoSeleccionado ? 'Deseleccionar todo' : 'Seleccionar todo'}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
          renderItem={({ item, index }) => (
            <FilaItem fila={item} selected={seleccion.includes(index)} onToggle={() => toggleFila(index)} />
          )}
          ListEmptyComponent={<Text style={s.empty}>No hay filas válidas para importar.</Text>}
          ListFooterComponent={preview.filas_error.length > 0 ? (
            <View style={s.errorCard}>
              <Text style={s.errorTitle}>Filas con error ({preview.filas_error.length}) - no se importarán</Text>
              {preview.filas_error.slice(0, 5).map((filaError, index) => (
                <Text key={index} style={s.errorLine}>Fila {filaError.fila}: {filaError.error}</Text>
              ))}
              {preview.filas_error.length > 5 && (
                <Text style={s.errorMore}>...y {preview.filas_error.length - 5} más</Text>
              )}
            </View>
          ) : null}
        />

        {!!error && <Text style={s.errorMsg}>{error}</Text>}

        <View style={s.footerBar}>
          <TouchableOpacity style={s.secondaryBtn} onPress={reiniciar}>
            <Text style={s.secondaryBtnText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.primaryBtn, { flex: 1 }, (cargando || seleccion.length === 0) && s.btnDisabled]}
            onPress={confirmar}
            disabled={cargando || seleccion.length === 0}
          >
            {cargando
              ? <ActivityIndicator color={colors.text} />
              : <Text style={s.primaryBtnText}>Importar {seleccion.length} filas</Text>}
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  return (
    <ScrollView style={s.root} contentContainerStyle={{ paddingTop: topPad, paddingBottom: 40 }}>
      <ScreenHeader title="Importar movimientos" subtitle="Sube tu estado de cuenta o tu planilla de movimientos en Excel o CSV." />

      <TouchableOpacity style={s.card} onPress={descargarPlantilla}>
        <Text style={s.cardIcon}>📄</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.cardTitle}>Descargar plantilla CSV</Text>
          <Text style={s.cardHint}>Usa este formato como referencia</Text>
        </View>
        <Text style={s.cardArrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity style={s.card} onPress={seleccionarArchivo}>
        <Text style={s.cardIcon}>📁</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.cardTitle}>{archivo ? archivo.name : 'Seleccionar archivo'}</Text>
          <Text style={s.cardHint}>{archivo ? 'Listo para subir' : 'Formatos .csv o .xlsx'}</Text>
        </View>
        <Text style={s.cardArrow}>›</Text>
      </TouchableOpacity>

      {!!error && <Text style={s.errorMsg}>{error}</Text>}

      <TouchableOpacity
        style={[s.primaryBtn, (!archivo || cargando) && s.btnDisabled]}
        onPress={subirArchivo}
        disabled={!archivo || cargando}
      >
        {cargando
          ? <ActivityIndicator color={colors.text} />
          : <Text style={s.primaryBtnText}>Subir y previsualizar</Text>}
      </TouchableOpacity>

      {esAsesor && (
        <View style={s.asesorBox}>
          <Text style={s.asesorTag}>ASESOR · RESPALDO DE CUENTA COMPLETA</Text>
          <Text style={s.asesorHint}>
            Exporta todo (ingresos, gastos fijos/variables y sus consumos, gastos a cuotas, cuentas con personas y categorías) y
            vuelve a importarlo en otra cuenta.
          </Text>

          <TouchableOpacity style={[s.card, respaldoCargando && s.btnDisabled]} onPress={exportarCuenta} disabled={respaldoCargando}>
            <Text style={s.cardIcon}>📤</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>Exportar cuenta (Excel)</Text>
              <Text style={s.cardHint}>{respaldoCargando ? 'Procesando...' : 'Descarga o comparte tu respaldo .xlsx'}</Text>
            </View>
            <Text style={s.cardArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[s.card, respaldoCargando && s.btnDisabled]} onPress={importarRespaldo} disabled={respaldoCargando}>
            <Text style={s.cardIcon}>📥</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>Importar respaldo (.xlsx)</Text>
              <Text style={s.cardHint}>Restaura un respaldo exportado desde Aura</Text>
            </View>
            <Text style={s.cardArrow}>›</Text>
          </TouchableOpacity>

          {!!respaldoError && <Text style={s.errorMsg}>{respaldoError}</Text>}
          {respaldoResultado && (
            <Text style={s.asesorOk}>
              ✅ Importado: {respaldoResultado.conteo?.ingresos ?? 0} ingresos · {respaldoResultado.conteo?.gastos ?? 0} gastos ·{' '}
              {respaldoResultado.conteo?.consumos ?? 0} consumos · {respaldoResultado.conteo?.diferidos ?? 0} cuotas ·{' '}
              {respaldoResultado.conteo?.cuentas ?? 0} cuentas · {respaldoResultado.conteo?.categorias ?? 0} categorías
            </Text>
          )}
        </View>
      )}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  center: { justifyContent: 'center', alignItems: 'center', gap: 12, paddingHorizontal: 32 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', marginBottom: 2 },
  sub: { color: colors.textFaint, fontSize: 13, marginBottom: 16 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: colors.border, marginBottom: 10,
  },
  cardIcon: { fontSize: 22 },
  cardTitle: { color: colors.text, fontWeight: '600', fontSize: 14 },
  cardHint: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
  cardArrow: { color: 'rgba(95,211,181,0.6)', fontSize: 22 },
  primaryBtn: {
    backgroundColor: colors.primaryStrong, borderRadius: 14, paddingVertical: 14,
    alignItems: 'center', justifyContent: 'center', marginTop: 8,
  },
  primaryBtnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 15 },
  secondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  secondaryBtnText: { color: 'rgba(255,255,255,0.7)', fontWeight: '600', fontSize: 15 },
  btnDisabled: { opacity: 0.4 },
  errorMsg: { color: colors.danger, fontSize: 13, marginBottom: 8 },
  asesorBox: {
    marginTop: 20, paddingTop: 16,
    borderTopWidth: 1, borderTopColor: 'rgba(95,211,181,0.25)',
  },
  asesorTag: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginBottom: 6 },
  asesorHint: { color: colors.textFaint, fontSize: 12, lineHeight: 17, marginBottom: 12 },
  asesorOk: { color: colors.success, fontSize: 12, lineHeight: 17, marginTop: 4 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  chipText: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
  filasHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 16, marginBottom: 4,
  },
  filasHeaderText: { color: colors.text, fontWeight: '700', fontSize: 14 },
  linkText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  filaRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.surface, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: colors.border,
  },
  filaRowOff: { opacity: 0.4 },
  checkbox: {
    width: 20, height: 20, borderRadius: 6, borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.primaryStrong, borderColor: colors.primaryStrong },
  checkboxMark: { color: colors.onPrimary, fontSize: 12, fontWeight: '700' },
  filaDesc: { color: colors.text, fontWeight: '600', fontSize: 13 },
  filaMeta: { color: colors.textFaint, fontSize: 11, marginTop: 2, textTransform: 'capitalize' },
  filaMonto: { fontWeight: '700', fontSize: 13 },
  empty: { color: 'rgba(255,255,255,0.3)', textAlign: 'center', marginTop: 24 },
  errorCard: {
    backgroundColor: 'rgba(248,113,113,0.05)', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: 'rgba(248,113,113,0.15)', marginTop: 12,
  },
  errorTitle: { color: colors.danger, fontWeight: '700', fontSize: 13, marginBottom: 6 },
  errorLine: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginBottom: 4 },
  errorMore: { color: 'rgba(255,255,255,0.3)', fontSize: 12 },
  footerBar: {
    position: 'absolute', left: 16, right: 16, bottom: 24,
    flexDirection: 'row', gap: 10,
  },
  successIcon: { fontSize: 48 },
  successTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 32, marginVertical: 8 },
  statBox: { alignItems: 'center' },
  statValue: { fontSize: 28, fontWeight: '700' },
  statLabel: { color: 'rgba(255,255,255,0.45)', fontSize: 13, marginTop: 2 },
  successHint: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginBottom: 8 },
})
