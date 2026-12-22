// Design tokens: única fuente de verdad para color, espaciado, radios y tipografía.
// Antes cada pantalla repetía los mismos hex/rgba a mano y terminaban
// desalineándose entre sí; ahora se ajustan aquí una vez y aplican en toda la app.

export const colors = {
  // Paleta del logo (2026-12-22), la misma de la web en modo oscuro: azul marino
  // en vez del pizarra #0F172A de Tailwind y verde agua en vez del lila.
  bg: '#06182C',
  // Acento: enlaces, selección, íconos activos.
  primary: '#5FD3B5',
  // Botón principal: verde del logo con texto azul marino (blanco no llega a 4.5:1).
  primaryStrong: '#04A781',
  onPrimary: '#001A35',
  // Línea del saldo en las gráficas: distinta del verde de "entra".
  saldo: '#8FC1EE',
  // Fondo de las hojas que suben desde abajo.
  sheet: '#0E2540',
  success: '#3DCB9A',
  danger: '#F87171',

  text: '#fff',
  textMuted: 'rgba(255,255,255,0.4)',
  textFaint: 'rgba(255,255,255,0.35)',

  surface: 'rgba(255,255,255,0.05)',
  border: 'rgba(255,255,255,0.08)',
  // Campos de formulario.
  inputBg: 'rgba(255,255,255,0.06)',
  inputBorder: 'rgba(255,255,255,0.12)',
  placeholder: 'rgba(255,255,255,0.35)',
  // Placa clara del logo: su barra azul marino se pierde sobre el fondo oscuro.
  logoPlate: '#FFFFFF',
  warning: '#FBBF24',
  orange: '#FB923C',
  // Bordes semánticos: el color indica de qué es la tarjeta.
  borderIncome: 'rgba(61,203,154,0.2)',
  borderExpense: 'rgba(248,113,113,0.2)',
  borderAccent: 'rgba(95,211,181,0.2)',
}

export const radius = { sm: 12, md: 14, lg: 16, xl: 20 }

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 }

// Tipografía de encabezados: un solo lugar define tamaño/peso/color de los
// títulos y subtítulos de pantalla, así todas las vistas se ven parejas.
export const typography = {
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  subtitle: { color: colors.textFaint, fontSize: 13 },
}
