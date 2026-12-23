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

Registras lo que entra y lo que sale, y Aura hace las cuentas: cuánto te queda de verdad este mes, con cuánto cerrarías los próximos meses y qué pasa con tu saldo si haces esa compra.

Tres preguntas antes de mover tu dinero

¿Cuánto me queda de verdad?
Aura descuenta tus gastos fijos, variables, cuotas y compromisos para mostrarte el dinero que de verdad tienes disponible.

¿Cómo vienen mis próximos meses?
La proyección usa tu historial y tus gastos fijos para estimar con cuánto cierras cada mes, y marca los que quedarían en negativo.

¿Qué pasa si hago este gasto?
Simula una compra, un préstamo o un gasto mensual nuevo y compara tu saldo futuro con y sin esa decisión. Si te convence, la agregas a tus gastos con un toque.

Qué más puedes hacer

• Dile a Aura: escribe o dicta "gasté 12 en almuerzo y 3 en taxi" y se registran los dos.
• Gastos fijos, variables, puntuales y a cuotas, cada uno contado como corresponde, y puedes revisar cualquier mes.
• Presupuesto por categorías, con un aviso cuando te acercas al límite.
• Cuentas con personas: quién te debe, a quién le debes y cuánto falta.
• Reportes de tu mes para ver en qué se va tu plata.
• Importa tu estado de cuenta o tu planilla en Excel o CSV, y exporta un respaldo cuando quieras.
• Protege la app con tu huella o con reconocimiento facial.
• Salud financiera (Pro): un puntaje con lo que lo sube, lo que lo baja y consejos.

Tus datos

Tus datos viajan cifrados y no se venden. Puedes borrar tu cuenta y todos tus datos desde la app, en Perfil.

Aura es una herramienta para organizar tus finanzas personales. No presta dinero, no hace pagos, no se conecta a tu banco y no reemplaza la asesoría de un profesional financiero.

Algunas funciones, como la proyección de largo plazo y el puntaje de salud financiera, son del plan Pro.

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

### Gráficos

| Elemento | Requisito | Estado |
|---|---|---|
| Ícono | PNG 512×512, 32 bits, máx. 1 MB | ✅ `docs/play/icon-512.png` (el de `front/public` es de 24 bits, sin alfa) |
| Gráfico de funciones | PNG/JPG **1024×500**, obligatorio | ✅ `docs/play/feature-graphic.png` |
| Capturas de teléfono | Mín. 2, ideal 4–8. Lados entre 320 y 3840 px y **el lado largo no puede pasar del doble del corto** | Pendiente (ver §6) |

Para regenerar el gráfico de funciones (fuente: `docs/play/feature-graphic.html`, con Schibsted Grotesk y el logo):

```powershell
& "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe" --headless=new --disable-gpu --hide-scrollbars `
  --force-device-scale-factor=1 --window-size=1024,500 "--screenshot=$PWD\docs\play\feature-graphic.png" `
  "file:///$($PWD -replace '\\','/')/docs/play/feature-graphic.html"
```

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
| ¿Se pueden borrar algunos datos sin eliminar la cuenta? | **Sí** → `https://aura.binnso.com/eliminar-cuenta#borrar-datos` |

Tipos de datos (todos **recopilados**, ninguno **compartido**: los proveedores que procesan por nosotros, como el servicio de transcripción, no cuentan como "compartir"; solo el audio es **efímero**):

| Categoría → tipo | ¿Obligatorio? | Finalidad |
|---|---|---|
| Información personal → **Nombre** | Obligatorio | Funcionalidad de la app; Administración de la cuenta |
| Información personal → **ID de usuario** (el de la cuenta) | Obligatorio | Funcionalidad de la app; Administración de la cuenta |
| Información personal → **Dirección de correo electrónico** | Obligatorio | Funcionalidad de la app; Administración de la cuenta; Comunicaciones del desarrollador |
| Información financiera → **Otra información financiera** (ingresos, gastos, cuotas, presupuestos) | Obligatorio | Funcionalidad de la app |
| Audio → **Grabaciones de voz o sonido** ("Dile a Aura") | Opcional · **efímero** (el servidor no guarda el audio: lo transcribe y lo descarta) | Funcionalidad de la app |
| Archivos y documentos → **Archivos y documentos** (importar respaldo) | Opcional | Funcionalidad de la app |

No declarar: ubicación, contactos, fotos, identificadores de dispositivo, historial web, salud, mensajes, actividad en apps, diagnóstico.

---

## 4. Países y precio

- Producción → Países/regiones: **Ecuador** (sumar otros cuando se decida).
- Sin productos integrados ni suscripciones de Google Play.

---

## 5. Pendientes antes de enviar a revisión

- [x] Cuenta demo en prod: `revision@binnso.com` (2026-12-22, `sembrar_cuenta_demo`; Pro de cortesía). El buzón no existe a propósito: la contraseña solo está en el gestor (no se puede recuperar por correo). Antes de cada revisión: `--refrescar`.
- [x] Gráfico de funciones 1024×500.
- [ ] Capturas del teléfono — §6.
- [x] Revisión técnica del manifiesto (permisos, backup, ícono de notificación) — 2026-12-21.
- [ ] Probar el APK `preview` en un teléfono real (no Expo Go): login, Dile a Aura por voz, huella, importar/exportar, una notificación, y los formularios (modales) con **navegación de 3 botones**, para que el botón Guardar no quede debajo de la barra.
- [ ] Credenciales de la cuenta demo en el formulario "Acceso a la app" (**no** commitearlas aquí: van en el gestor de contraseñas).
- [x] Build `production` (.aab): 1.4.0 (versionCode 2), 2026-12-22, commit `cfe75dc`, build `31c9cea7`.
- [x] App creada en Play Console (`com.binnso.aura`, es-419, gratis, protección automática activada) y **2 (1.4.0) publicada en Prueba interna** el 2026-12-22 (lista de testers "Equipo BINNSO"). Mientras no esté la ficha, Play la muestra como "com.binnso.aura (unreviewed)".
- [ ] Quitar `react-native-webview` de `package.json` (no se usa en `src/`; solo suma peso al APK) — opcional.

---

## 6. Cuenta demo y capturas

### 6.1 La cuenta demo (para los revisores de Google y para las capturas)

**Atajo (recomendado):** en el servidor, el comando del backend la crea completa, con Pro de cortesía y todos los datos de la tabla de abajo, en un solo paso:

```bash
cd /var/www/aura/back && source .venv/bin/activate
python manage.py sembrar_cuenta_demo --email revision@binnso.com            # la primera vez (pide la contraseña)
python manage.py sembrar_cuenta_demo --email revision@binnso.com --refrescar # antes de cada revisión: datos al día
```

Los pasos 0 a 3 de abajo son la alternativa a mano.

0. **No usar la demo que se muestra a clientes**: otros conocen su contraseña y Google entra de nuevo en cada actualización, así que la cuenta de revisión tiene que ser estable por años. Atajo: en la demo de clientes, **Importar / Respaldo → Exportar**, y en la cuenta nueva **Importar** ese archivo (mismos datos, sin registrar todo a mano). La demo de clientes sí sirve para las capturas.
1. **Registrarla en prod** (aura.binnso.com o la app) con un correo de la empresa que nadie use, p. ej. `revision@binnso.com`. Contraseña larga y **guardada en el gestor**, no en el repo. El registro no pide confirmar el correo.
2. **Darle Pro de cortesía** desde el superadmin (asignación de plan tipo **"Cortesía"**, sin fecha de fin): así el revisor ve todas las funciones sin pagar nada.
3. **Datos inventados pero creíbles** (nunca datos reales de nadie). Registrar con fechas de **2–3 meses atrás** para que haya historial y la proyección se vea rica:

| Qué | Registro sugerido |
|---|---|
| Ingreso puntual | "Ahorros iniciales" — $1.500 (hace 3 meses) |
| Ingreso fijo | "Sueldo" — $1.200 mensual |
| Gastos fijos | Arriendo $350 · Internet $30 · Plan celular $15 · Gimnasio $25 |
| Gastos variables | Supermercado ~$220/mes · Transporte ~$60/mes (con montos reales distintos cada mes) |
| Gastos puntuales | "Regalo de cumpleaños" $40 · "Mantenimiento del carro" $120 |
| Gasto a cuotas | "Celular nuevo" $600 en 12 cuotas |
| Cuentas con personas | "Andrés me debe" $25 · "Le debo a Sofi" $15 |
| Presupuesto | Límites en Comida, Transporte y Entretenimiento (uno cerca del límite se ve bien) |
| Simulador | Préstamo $900, 12 cuotas, tasa 16 %, tocar **Simular**; capturar la tarjeta **Resultado** ("Te alcanza", cuota y total). No tocar "Guardar en mis gastos" |

Que el saldo quede **positivo y sano**: es lo que verá la gente en la tienda.

### 6.2 Las capturas (de 4 a 8)

Orden sugerido (lo primero que se ve en la tienda va primero):

1. **Mi dinero** — "Te queda este mes".
2. **Proyección** — la gráfica de los próximos meses.
3. **Simulador** — la laptop simulada contra tu saldo futuro.
4. **Dile a Aura** — con una frase como "gasté 12 en almuerzo y 3 en taxi".
5. **Lo gastado** — fijos con la vista por mes.
6. **Salud financiera** — el puntaje.

Antes de capturar: batería cargada, sin notificaciones en la barra, modo no molestar, hora "limpia". Captura con **Encendido + Bajar volumen**.

⚠️ **Proporción**: Play rechaza capturas cuyo lado largo pase del **doble** del corto. Casi todos los celulares actuales son 20:9 (p. ej. 1080×2400 = 2,22) → **hay que recortarlas** a 1080×2160 o menos (quitando parte de la barra de estado / navegación). Alternativa: enmarcarlas en un lienzo 1080×1920 con un titular arriba, con el mismo estilo de `docs/play/feature-graphic.html`.
