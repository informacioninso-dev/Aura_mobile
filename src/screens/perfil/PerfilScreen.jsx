import { useState } from 'react'
import { View, StyleSheet, TouchableOpacity, Alert, ScrollView, ActivityIndicator, Switch } from 'react-native'
import { Text, TextInput } from '../../components/ui/Typography'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import { useBiometrics } from '../../hooks/useBiometrics'
import { useTopInset } from '../../hooks/useTopInset'
import ScreenHeader from '../../components/ui/ScreenHeader'
import { colors } from '../../theme/theme'
import appConfig from '../../../app.json'

// La versión sale de app.json: antes decía "v1.0" a mano mientras la app iba en 1.4.0.
const APP_VERSION = appConfig.expo.version

export default function PerfilScreen({ navigation }) {
  const { user, logout } = useAuth()
  const { disponible, habilitado, tipo, toggleHabilitado } = useBiometrics()
  const [seccion, setSeccion] = useState(null)
  const [oldPass, setOldPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [newPass2, setNewPass2] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const [deletePass, setDeletePass] = useState('')
  const [deleteMsg, setDeleteMsg] = useState('')

  async function cambiarPassword() {
    if (newPass !== newPass2) { setMsg('Las contraseñas no coinciden.'); return }
    if (newPass.length < 8) { setMsg('Mínimo 8 caracteres.'); return }
    setLoading(true); setMsg('')
    try {
      await api.post('/usuarios/password/change/', { current_password: oldPass, new_password: newPass })
      setOldPass(''); setNewPass(''); setNewPass2('')
      setSeccion(null)
      // El servidor cierra todas las sesiones al cambiar la contraseña.
      Alert.alert('Contraseña actualizada', 'Vuelve a iniciar sesión con tu nueva contraseña.', [{ text: 'OK', onPress: logout }])
    } catch (e) { setMsg(getApiErrorMessage(e, 'No pudimos cambiar la contraseña. Intenta de nuevo.')) }
    finally { setLoading(false) }
  }

  function confirmarEliminacion() {
    if (!deletePass) { setDeleteMsg('Escribe tu contraseña para confirmar.'); return }
    Alert.alert(
      'Eliminar cuenta',
      'Se borrarán tu cuenta y todos tus datos: ingresos, gastos, cuotas, cuentas y simulaciones. No se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: eliminarCuenta },
      ],
    )
  }

  async function eliminarCuenta() {
    setLoading(true); setDeleteMsg('')
    try {
      await api.post('/usuarios/cuenta/eliminar/', { password: deletePass })
      setDeletePass('')
      Alert.alert('Cuenta eliminada', 'Tus datos fueron eliminados. Gracias por usar Aura.', [{ text: 'OK', onPress: logout }])
    } catch (e) { setDeleteMsg(getApiErrorMessage(e, 'No pudimos eliminar la cuenta. Intenta de nuevo.')) }
    finally { setLoading(false) }
  }

  const plan = user?.plan?.name || 'Gratis'
  const planColor = plan.toLowerCase().includes('pro') ? colors.primary : colors.textMuted
  const topPad = useTopInset()

  return (
    <ScrollView style={s.root} contentContainerStyle={[s.content, { paddingTop: topPad }]}>
      <ScreenHeader title="Mi perfil" />

      {/* Avatar */}
      <View style={s.avatar}>
        <Text style={s.avatarText}>{(user?.first_name?.[0] || user?.email?.[0] || '?').toUpperCase()}</Text>
      </View>
      <Text style={s.nombre}>{user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : 'Usuario'}</Text>
      <Text style={s.email}>{user?.email}</Text>
      <View style={s.planBadge}>
        <Text style={[s.planText, { color: planColor }]}>Plan {plan}</Text>
      </View>

      {/* Secciones */}
      <View style={s.secciones}>
        <MenuItem icon="🔑" label="Cambiar contraseña" onPress={() => setSeccion(seccion === 'pass' ? null : 'pass')} active={seccion === 'pass'} />

        {disponible && (
          <View style={[s.menuItem, { justifyContent: 'space-between' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={s.menuIcon}>{tipo === 'Face ID' ? '😊' : '🔒'}</Text>
              <Text style={s.menuLabel}>{tipo || 'Biometría'}</Text>
            </View>
            <Switch
              value={habilitado}
              onValueChange={toggleHabilitado}
              trackColor={{ false: 'rgba(255,255,255,0.1)', true: 'rgba(4,167,129,0.5)' }}
              thumbColor={habilitado ? colors.primaryStrong : colors.textMuted}
            />
          </View>
        )}

        {seccion === 'pass' && (
          <View style={s.subForm}>
            <TextInput style={s.input} placeholder="Contraseña actual" placeholderTextColor="rgba(255,255,255,0.3)" secureTextEntry value={oldPass} onChangeText={setOldPass} />
            <TextInput style={s.input} placeholder="Nueva contraseña" placeholderTextColor="rgba(255,255,255,0.3)" secureTextEntry value={newPass} onChangeText={setNewPass} />
            <TextInput style={s.input} placeholder="Confirmar nueva" placeholderTextColor="rgba(255,255,255,0.3)" secureTextEntry value={newPass2} onChangeText={setNewPass2} />
            {msg ? <Text style={[s.msg, { color: msg.startsWith('✅') ? colors.success : colors.danger }]}>{msg}</Text> : null}
            <TouchableOpacity style={s.btn} onPress={cambiarPassword} disabled={loading}>
              {loading ? <ActivityIndicator color={colors.text} /> : <Text style={s.btnText}>Guardar</Text>}
            </TouchableOpacity>
          </View>
        )}

        <MenuItem icon="⭐" label="Mi plan" onPress={() => navigation.navigate('Planes')} />
        <MenuItem icon="📊" label="Modo de proyección" onPress={() => Alert.alert('Proyección', `Modo actual: ${user?.projection_mode || 'automática'}`)} />
        <MenuItem icon="🗑️" label="Eliminar cuenta" onPress={() => setSeccion(seccion === 'delete' ? null : 'delete')} active={seccion === 'delete'} />

        {seccion === 'delete' && (
          <View style={s.subForm}>
            <Text style={s.deleteText}>
              Se borrarán tu cuenta y todos tus datos financieros. Los registros de pagos se conservan
              sin datos personales por obligaciones contables.
            </Text>
            <TextInput style={s.input} placeholder="Tu contraseña" placeholderTextColor="rgba(255,255,255,0.3)" secureTextEntry value={deletePass} onChangeText={setDeletePass} />
            {deleteMsg ? <Text style={[s.msg, { color: colors.danger }]}>{deleteMsg}</Text> : null}
            <TouchableOpacity style={[s.btn, s.btnDanger]} onPress={confirmarEliminacion} disabled={loading}>
              {loading ? <ActivityIndicator color={colors.text} /> : <Text style={[s.btnText, s.btnTextDanger]}>Eliminar mi cuenta</Text>}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Logout */}
      <TouchableOpacity style={s.logoutBtn} onPress={() => Alert.alert('Cerrar sesión', '¿Salir de Aura?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Salir', style: 'destructive', onPress: logout }])}>
        <Text style={s.logoutText}>Cerrar sesión</Text>
      </TouchableOpacity>

      <Text style={s.version}>Aura v{APP_VERSION} · aura.binnso.com</Text>
    </ScrollView>
  )
}

function MenuItem({ icon, label, onPress, active }) {
  return (
    <TouchableOpacity style={[s.menuItem, active && s.menuItemActive]} onPress={onPress}>
      <Text style={s.menuIcon}>{icon}</Text>
      <Text style={s.menuLabel}>{label}</Text>
      <Text style={s.menuArrow}>{active ? '▲' : '›'}</Text>
    </TouchableOpacity>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primaryStrong, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { color: colors.onPrimary, fontSize: 32, fontWeight: '700' },
  nombre: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  email: { color: colors.textMuted, fontSize: 14, marginBottom: 10 },
  planBadge: { backgroundColor: 'rgba(95,211,181,0.12)', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 5, marginBottom: 28 },
  planText: { fontSize: 13, fontWeight: '700' },
  secciones: { width: '100%', gap: 2, marginBottom: 24 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 14, gap: 12 },
  menuItemActive: { backgroundColor: 'rgba(4,167,129,0.15)', borderWidth: 1, borderColor: 'rgba(4,167,129,0.3)' },
  menuIcon: { fontSize: 18 },
  menuLabel: { flex: 1, color: colors.text, fontSize: 15 },
  menuArrow: { color: 'rgba(255,255,255,0.3)', fontSize: 16 },
  subForm: { backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 14, gap: 10 },
  input: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: 10, padding: 12, color: colors.text, fontSize: 14 },
  msg: { fontSize: 13 },
  btn: { backgroundColor: colors.primaryStrong, borderRadius: 10, padding: 12, alignItems: 'center' },
  btnTextDanger: { color: '#FFFFFF' },
  btnText: { color: colors.onPrimary, fontWeight: '700' },
  btnDanger: { backgroundColor: colors.danger },
  deleteText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  logoutBtn: { backgroundColor: 'rgba(248,113,113,0.1)', borderWidth: 1, borderColor: 'rgba(248,113,113,0.25)', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 32, marginBottom: 20 },
  logoutText: { color: colors.danger, fontWeight: '700', fontSize: 15 },
  version: { color: 'rgba(255,255,255,0.2)', fontSize: 12 },
})
