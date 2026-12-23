import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { ActivityIndicator, View, TouchableOpacity, StyleSheet, ScrollView, Platform, Linking } from 'react-native'
import { Text, FONT_FAMILY } from '../components/ui/Typography'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useAuth } from '../context/AuthContext'

import LoginScreen from '../screens/auth/LoginScreen'
import RegistroScreen from '../screens/auth/RegistroScreen'
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen'
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen'
import DashboardScreen from '../screens/dashboard/DashboardScreen'
import IngresosScreen from '../screens/ingresos/IngresosScreen'
import GastosScreen from '../screens/gastos/GastosScreen'
import DeferidosScreen from '../screens/diferidos/DeferidosScreen'
import AsistenteScreen from '../screens/asistente/AsistenteScreen'
import PresupuestoScreen from '../screens/presupuesto/PresupuestoScreen'
import SaludFinancieraScreen from '../screens/salud/SaludFinancieraScreen'
import CobrosScreen from '../screens/cobros/CobrosScreen'
import ProyeccionScreen from '../screens/proyeccion/ProyeccionScreen'
import SimuladorScreen from '../screens/simulador/SimuladorScreen'
import PerfilScreen from '../screens/perfil/PerfilScreen'
import ImportarScreen from '../screens/importar/ImportarScreen'
import ReportesScreen from '../screens/reportes/ReportesScreen'
import PlanesScreen from '../screens/planes/PlanesScreen'
import { colors } from '../theme/theme'

const Stack = createNativeStackNavigator()
const Tab = createBottomTabNavigator()
const MasStack = createNativeStackNavigator()

// El correo de recuperacion trae uid y token en la URL. Con el scheme "aura"
// declarado en app.json, aura://reset-password?uid=..&token=.. abre la pantalla
// con los datos ya cargados; si el correo se abre en el navegador en vez de la
// app, la pantalla permite pegarlos a mano.
// Sin deep linking a proposito: el arbol de navegacion cambia segun haya sesion
// o no, y un config de linking que nombre pantallas ausentes en uno de los dos
// estados hace fallar el arranque. ResetPasswordScreen no lo necesita, porque
// tambien permite pegar el uid y el token del correo a mano.

// Los textos legales viven solo en la web: duplicarlos en la app garantiza que
// tarde o temprano queden desincronizados, y en textos legales eso importa.
const PRIVACY_URL = 'https://aura.binnso.com/privacidad'
const TERMS_URL = 'https://aura.binnso.com/terminos'

// Agrupar por intención (Finanzas / Herramientas / Cuenta) da jerarquía y hace
// más fácil encontrar cada cosa que una lista plana de 11 ítems.
const MAS_SECCIONES = [
  {
    titulo: 'Finanzas',
    items: [
      { icon: '🛡️', label: 'Salud financiera', hint: 'Tu puntaje 0-100', screen: 'SaludFinanciera' },
      { icon: '🎯', label: 'Presupuesto', hint: 'Límites por categoría', screen: 'Presupuesto' },
      { icon: '🧩', label: 'Gastos a cuotas', hint: 'Compras a cuotas', screen: 'Diferidos' },
      { icon: '🐭', label: 'Cuentas con personas', hint: 'Te deben / debes', screen: 'Cobros' },
    ],
  },
  {
    titulo: 'Herramientas',
    items: [
      { icon: '🔮', label: 'Simulador', hint: '¿Qué pasa si...?', screen: 'Simulador' },
      { icon: '📥', label: 'Importar movimientos', hint: 'Desde tu banco', screen: 'Importar' },
      { icon: '📄', label: 'Reportes', hint: 'Resúmenes y descargas', screen: 'Reportes' },
    ],
  },
  {
    titulo: 'Cuenta',
    items: [
      { icon: '⭐', label: 'Mi plan', hint: 'Lo que incluye', screen: 'Planes' },
      { icon: '👤', label: 'Mi perfil', hint: 'Datos y sesión', screen: 'Perfil' },
    ],
  },
]

function MasMenu({ navigation }) {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView style={ms.root} contentContainerStyle={[ms.content, { paddingTop: insets.top + 16 }]}>
      <Text style={ms.title}>Más</Text>
      {MAS_SECCIONES.map((seccion) => (
        <View key={seccion.titulo} style={ms.group}>
          <Text style={ms.groupTitle}>{seccion.titulo}</Text>
          <View style={ms.card}>
            {seccion.items.map((item, i) => (
              <TouchableOpacity
                key={item.screen}
                style={[ms.item, i > 0 && ms.itemBorder]}
                activeOpacity={0.6}
                onPress={() => navigation.navigate(item.screen)}
              >
                <Text style={ms.icon}>{item.icon}</Text>
                <View style={ms.itemText}>
                  <Text style={ms.label}>{item.label}</Text>
                  {item.hint ? <Text style={ms.hint}>{item.hint}</Text> : null}
                </View>
                <Text style={ms.arrow}>›</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ))}

      <View style={ms.legalRow}>
        <TouchableOpacity onPress={() => Linking.openURL(PRIVACY_URL)}>
          <Text style={ms.legalLink}>Aviso de Privacidad</Text>
        </TouchableOpacity>
        <Text style={ms.legalDot}>·</Text>
        <TouchableOpacity onPress={() => Linking.openURL(TERMS_URL)}>
          <Text style={ms.legalLink}>Términos de Uso</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: insets.bottom + 24 }} />
    </ScrollView>
  )
}

const ms = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginBottom: 20 },
  group: { marginBottom: 22 },
  groupTitle: {
    color: colors.textMuted, fontSize: 12, fontWeight: '700',
    letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4,
  },
  card: {
    backgroundColor: colors.surface, borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden',
  },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, gap: 14 },
  itemBorder: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
  icon: { fontSize: 22, width: 28, textAlign: 'center' },
  itemText: { flex: 1 },
  label: { color: colors.text, fontSize: 16, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  arrow: { color: 'rgba(255,255,255,0.3)', fontSize: 22 },
  legalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  legalLink: { color: 'rgba(255,255,255,0.45)', fontSize: 13, textDecorationLine: 'underline' },
  legalDot: { color: 'rgba(255,255,255,0.3)', fontSize: 13 },
})

function MasNavigator() {
  return (
    <MasStack.Navigator screenOptions={{ headerShown: false }}>
      <MasStack.Screen name="MasMenu" component={MasMenu} />
      <MasStack.Screen name="SaludFinanciera" component={SaludFinancieraScreen} />
      <MasStack.Screen name="Cobros" component={CobrosScreen} />
      <MasStack.Screen name="Presupuesto" component={PresupuestoScreen} />
      <MasStack.Screen name="Diferidos" component={DeferidosScreen} />
      <MasStack.Screen name="Importar" component={ImportarScreen} />
      <MasStack.Screen name="Reportes" component={ReportesScreen} />
      <MasStack.Screen name="Planes" component={PlanesScreen} />
      <MasStack.Screen name="Perfil" component={PerfilScreen} />
    </MasStack.Navigator>
  )
}

function AuraTabButton({ onPress, accessibilityState }) {
  const focused = accessibilityState?.selected
  return (
    <TouchableOpacity onPress={onPress} style={fab.wrap} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Dile a Aura" accessibilityState={{ selected: !!focused }}>
      <View style={[fab.btn, focused && fab.btnActive]}>
        <Ionicons name="mic" size={26} color={colors.onPrimary} />
      </View>
      {/* tabBarButton reemplaza el botón entero: sin esto la pestaña no tenía nombre */}
      <Text style={[fab.label, focused && fab.labelActive]} numberOfLines={1}>Dile a Aura</Text>
    </TouchableOpacity>
  )
}

const fab = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
  btn: {
    width: 58, height: 58, borderRadius: 29, marginTop: -22,
    backgroundColor: colors.primaryStrong,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 10, elevation: 10,
  },
  btnActive: { backgroundColor: colors.primary },
  label: { fontFamily: FONT_FAMILY, fontSize: 10.5, fontWeight: '600', marginTop: 4, color: colors.textMuted },
  labelActive: { color: colors.primary },
})

// Íconos vectoriales: los emoji no toman el color activo de la barra (la
// pestaña activa solo crecía 3 px) y cada fabricante de Android los dibuja
// distinto. Relleno = activa, contorno = inactiva.
const TAB_ICONS = { Dashboard: 'home', Ingresos: 'cash', Gastos: 'cart', Más: 'grid' }

function TabIcon({ name, focused, color }) {
  const base = TAB_ICONS[name]
  return <Ionicons name={focused ? base : `${base}-outline`} size={22} color={color} />
}

function MainTabs() {
  const insets = useSafeAreaInsets()
  const baseHeight = Platform.OS === 'ios' ? 84 : 60
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: 'rgba(255,255,255,0.08)',
          height: baseHeight + insets.bottom,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIcon: ({ focused, color }) => <TabIcon name={route.name} focused={focused} color={color} />,
        tabBarLabelStyle: { fontFamily: FONT_FAMILY, fontSize: 10.5, fontWeight: '600', marginTop: 2 },
        tabBarItemStyle: { paddingVertical: 4 },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ tabBarLabel: 'Mi dinero' }} />
      <Tab.Screen name="Ingresos" component={IngresosScreen} options={{ tabBarLabel: 'Lo ganado' }} />
      <Tab.Screen name="Aura" component={AsistenteScreen}
        options={{
          tabBarLabel: 'Dile a Aura',
          tabBarButton: (props) => <AuraTabButton {...props} />,
        }}
      />
      <Tab.Screen name="Gastos" component={GastosScreen} options={{ tabBarLabel: 'Lo gastado' }} />
      <Tab.Screen name="Más" component={MasNavigator} />
    </Tab.Navigator>
  )
}

export default function AppNavigator() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <View style={loadingStyles.root}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={loadingStyles.title}>Aura</Text>
        <Text style={loadingStyles.subtitle}>Cargando tu sesión...</Text>
      </View>
    )
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="Proyeccion" component={ProyeccionScreen} />
            {/* En el stack raíz: se abre igual desde Más y desde Proyección, a pantalla completa. */}
            <Stack.Screen name="Simulador" component={SimuladorScreen} />
          </>
        ) : (
          <Stack.Group>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Registro" component={RegistroScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  )
}

const loadingStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    color: colors.primary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 4,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
  },
})
