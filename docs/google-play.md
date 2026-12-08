# Google Play — ficha y formularios de Aura

Fuente de verdad de lo que se carga en Play Console para Aura (`com.binnso.aura`).
Si cambias algo en la consola, actualízalo aquí también.

Reglas que no se rompen (ver `MEMORY.md` §4):
- **Nada de precios, enlaces ni instrucciones para pagar Pro fuera de la app** (ni en la ficha ni en la app). Pro se cobra solo en la web.
- Nunca declarar préstamos, crédito, pagos ni inversión: Aura **calcula**, no presta ni mueve dinero.
- Copy: tuteo, "registrar" (no "cargar"), sin "correctamente".

---

## 1. Crear la app

| Campo | Valor |
|---|---|
| Nombre de la app | `Aura: finanzas personales` |
| Idioma predeterminado | Español (Latinoamérica) – es-419 |
| App o juego | App |
| Gratis o de pago | **Gratis** (no se puede cambiar después) |

---

## 2. Ficha principal de la tienda

### Nombre (máx. 30)
```
Aura: finanzas personales
```

### Descripción breve (máx. 80)
```
Antes de gastar, mira si te alcanza. Ordena tu plata y simula tus decisiones.
```

### Descripción completa (máx. 4000)
```
Antes de gastar, mira si te alcanza.

Aura te muestra cuánto te queda de verdad este mes, cómo vienen tus próximos meses y qué pasaría con tu plata si tomas esa decisión. Sin planillas y sin estrés: la calma de tener el control.

LAS TRES RESPUESTAS QUE NECESITAS ANTES DE MOVER TU DINERO

¿Cuánto me queda de verdad?
Aura descuenta tus gastos fijos, variables, cuotas y compromisos para mostrarte el dinero realmente disponible.

¿Cómo vienen mis próximos meses?
La proyección convierte tu historial en una ruta clara. Ve a dónde llega tu plata mes a mes y descubre a tiempo si se viene un mes en rojo.

¿Qué pasa si hago este gasto?
Simula una compra, un préstamo o un nuevo gasto mensual y compara tu saldo futuro antes de comprometerte. Si te convence, agrégalo a tus gastos con un toque.

TODO LO QUE PUEDES HACER CON AURA

• Dile a Aura: registra tus gastos e ingresos por voz o texto, como se lo contarías a un amigo.
• Tus gastos, sin el caos: fijos, variables, puntuales y a cuotas, ordenados y con vista por mes.
• Presupuesto por categorías: ponle límites a tus gastos y mira cómo vas.
• Salud financiera: un puntaje claro para saber cómo estás de un vistazo.
• Cuentas con personas: quién te debe y a quién le debes, siempre claro.
• Reportes de tu mes para entender en qué se va tu plata.
• Arranca con lo que ya tienes: importa tu historial y exporta tus respaldos cuando quieras.
• Avisos antes de que un mes se ponga en rojo.
• Protege tu información con huella o reconocimiento facial.

TU INFORMACIÓN, CUIDADA

Tus datos viajan cifrados y no se venden a nadie. Puedes borrar tu cuenta y todos tus datos cuando quieras desde la app.

Aura es una herramienta informativa para organizar tus finanzas personales. No ofrece préstamos, no mueve tu dinero y no reemplaza la asesoría de un profesional financiero.

Algunas funciones avanzadas, como la proyección de largo plazo, requieren el plan Pro.

Cuidamos tu plata, para que tú vivas tranquilo.
```

### Categoría y contacto

| Campo | Valor |
|---|---|
| Tipo de app / Categoría | App · **Finanzas** |
| Etiquetas | Presupuesto, Finanzas personales (las que ofrezca la consola) |
| Correo de contacto | `soporte@binnso.com` |
| Sitio web | `https://aura.binnso.com` |
| Teléfono | El de la empresa (opcional) |
| Política de privacidad | `https://aura.binnso.com/privacidad` |

### Gráficos (pendiente de preparar)

| Elemento | Requisito |
|---|---|
| Ícono | PNG 512×512, 32 bits, máx. 1 MB (sale de `assets/icon.png`, reescalado) |
| Gráfico de funciones | PNG/JPG **1024×500**, obligatorio |
| Capturas de teléfono | Mín. 2, ideal 4–8, verticales 9:16 (ej. 1080×1920). Con la **cuenta demo**: Dashboard, Proyección, Simulador, Dile a Aura, Gastos, Salud financiera |

---

## 3. Contenido de la app (Política → Contenido de la app)

| Formulario | Respuesta |
|---|---|
| Política de privacidad | `https://aura.binnso.com/privacidad` |
| Acceso a la app | "Todas o algunas funciones están restringidas" → credenciales de la **cuenta demo de prod** (correo + contraseña; con datos registrados). Instrucción: "Inicia sesión con estas credenciales en la pantalla de inicio." |
| Anuncios | No, la app no contiene anuncios |
| Clasificación del contenido | Cuestionario IARC: categoría "Todas las demás apps"; responder **No** a violencia, sexo, lenguaje, drogas, apuestas. Sí hay interacción entre usuarios: **No**. Compra de bienes digitales dentro de la app: **No** |
| Público objetivo | **18 años o más** (solo esa franja). Atrae a niños: **No** |
| Apps de noticias | No |
| Apps gubernamentales | No |
| Funciones financieras | Gestión de finanzas personales / presupuesto. Si la consola no tiene esa opción, elegir la de "ninguna de estas funciones" u "otra" y describir: *"Herramienta de presupuesto y proyección de finanzas personales. No ofrece préstamos, pagos, inversiones ni mueve dinero."* **Nunca** marcar préstamos personales, banca, pagos, cripto ni inversión |
| Apps de salud | No |
| ID de publicidad | No usa el ID de publicidad (no hay SDKs de anuncios ni analítica) |
| Estado de comerciante de la app | **Comerciante** (la cuenta ya está declarada así). Términos: `https://aura.binnso.com/terminos` |

### Seguridad de los datos

Base (revisada en el código, dic 2026): la app no usa SDKs de analítica, anuncios ni reportes de errores; las notificaciones son **locales**; la huella / Face ID no sale del teléfono; no hay foto de perfil en móvil.

| Pregunta | Respuesta |
|---|---|
| ¿Recopila o comparte datos de usuario? | **Sí** (recopila) |
| ¿Los datos se cifran en tránsito? | **Sí** (HTTPS) |
| ¿Se puede pedir borrar los datos? | **Sí** → `https://aura.binnso.com/eliminar-cuenta` |

Tipos de datos (todos **recopilados**, ninguno **compartido**: los proveedores que procesan por nosotros, como el servicio de transcripción, no cuentan como "compartir"; ninguno es **efímero**):

| Categoría → tipo | ¿Obligatorio? | Finalidad |
|---|---|---|
| Información personal → **Nombre** | Obligatorio | Funcionalidad de la app; Administración de la cuenta |
| Información personal → **Dirección de correo electrónico** | Obligatorio | Funcionalidad de la app; Administración de la cuenta; Comunicaciones del desarrollador |
| Información financiera → **Otra información financiera** (ingresos, gastos, cuotas, presupuestos) | Obligatorio | Funcionalidad de la app |
| Audio → **Grabaciones de voz o sonido** ("Dile a Aura") | Opcional | Funcionalidad de la app |
| Archivos y documentos → **Archivos y documentos** (importar respaldo) | Opcional | Funcionalidad de la app |

No declarar: ubicación, contactos, fotos, identificadores de dispositivo, historial web, salud, mensajes, actividad en apps, diagnóstico.

---

## 4. Países y precio

- Producción → Países/regiones: **Ecuador** (sumar otros cuando se decida).
- Sin productos integrados ni suscripciones de Google Play.

---

## 5. Pendientes antes de enviar a revisión

- [ ] Crear la **cuenta demo en prod** con datos (y no borrarla nunca).
- [ ] Gráfico de funciones 1024×500 + capturas.
- [ ] Probar el APK `preview` en un teléfono real (no Expo Go).
- [ ] Build `production` (.aab) → primera subida **manual** a Prueba interna.
- [ ] Quitar `react-native-webview` de `package.json` (no se usa en `src/`; solo suma peso al APK) — opcional.
