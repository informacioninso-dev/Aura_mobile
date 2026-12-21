// Texto con la fuente de marca (Schibsted Grotesk). React Native no tiene una
// fuente por defecto para toda la app, así que las pantallas importan Text y
// TextInput de aquí en vez de 'react-native'.
//
// La fuente va embebida en el build (plugin expo-font en app.json), con sus
// pesos de 400 a 900: fontWeight sigue funcionando igual que con la del sistema.
// En Expo Go no está embebida y se ve la fuente del sistema: es normal.
import { forwardRef } from 'react'
import { Platform, Text as RNText, TextInput as RNTextInput } from 'react-native'

// Android usa el nombre de la familia XML del plugin; iOS, el nombre interno de la fuente.
export const FONT_FAMILY = Platform.select({
  android: 'SchibstedGrotesk',
  ios: 'Schibsted Grotesk',
  default: undefined,
})

const base = FONT_FAMILY ? { fontFamily: FONT_FAMILY } : null

export const Text = forwardRef(function Text({ style, ...props }, ref) {
  return <RNText ref={ref} {...props} style={[base, style]} />
})

export const TextInput = forwardRef(function TextInput({ style, ...props }, ref) {
  return <RNTextInput ref={ref} {...props} style={[base, style]} />
})
