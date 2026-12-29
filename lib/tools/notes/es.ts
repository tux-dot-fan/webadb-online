/**
 * Spanish notes for the catalog entries in `lib/tools/catalog.ts`.
 *
 * The key set must match `lib/tools/notes/en.ts` exactly —
 * `lib/tools/notes.test.ts` fails the build if it does not.
 */
export const NOTES: Record<string, string> = {
  // ── Aplicaciones principales de Google y Android ────────────────────
  "com.google.android.googlequicksearchbox": "La barra de búsqueda de Google y el acceso directo a la búsqueda por voz.",
  "com.android.printspooler": "Cola de impresión. Solo importa si imprimes desde el teléfono.",
  "com.google.android.apps.messaging": "Mensajes de Google. La aplicación de SMS en sí forma parte de la imagen del sistema.",
  "com.google.android.apps.docs": "Google Docs, Hojas de cálculo y Presentaciones. Se pueden reinstalar desde Play Store.",
  "com.google.android.apps.photos": "Google Fotos, la galería y el editor. Se puede reinstalar desde Play Store.",
  "com.google.android.apps.maps": "Google Maps, incluidos los mapas sin conexión y el historial de ubicaciones.",
  "com.google.android.youtube": "La aplicación de YouTube. Se puede reinstalar desde Play Store.",
  "com.android.chrome": "Google Chrome. Instala otro navegador antes si lo vas a eliminar.",
  "com.android.vending": "Google Play Store. Sin él no puedes actualizar ni instalar nada.",
  "com.google.android.gms": "Servicios de Google Play. Media Android depende de ellos. No los elimines.",
  "com.google.android.gsf": "Google Services Framework, la base de las cuentas y la sincronización. No lo elimines.",

  // ── Componentes del sistema de Meta / Facebook ──────────────────────
  "com.facebook.system": "El servicio en segundo plano de Facebook. Te vuelve a instalar Facebook una y otra vez.",
  "com.facebook.appmanager": "El instalador de aplicaciones de Facebook. Vuelve a poner Facebook en el teléfono sin avisar.",
  "com.facebook.services": "Telemetría e informes de errores de Facebook. Se puede eliminar sin problema.",
  "com.facebook.katana": "Facebook en sí. Aún puedes volver a instalarlo desde Play Store.",

  // ── Preinstaladas de Microsoft y streaming ──────────────────────────
  "com.microsoft.skydrive": "OneDrive, el cliente de almacenamiento en la nube de Microsoft.",
  "com.microsoft.office.officehubrow": "La fila de accesos directos de Office que aparece en la pantalla de inicio.",
  "com.microsoft.office.outlook": "Correo y calendario de Outlook. Se puede reinstalar desde Play Store.",
  "com.microsoft.emmx": "La versión antigua de la aplicación Outlook. Si usas la nueva, puedes prescindir de esta.",
  "com.amazon.mShop.android.shopping": "La aplicación Amazon Shopping. Se puede reinstalar desde Play Store.",
  "com.netflix.mediaclient": "Netflix. Se puede reinstalar desde Play Store.",

  // ── Samsung One UI ──────────────────────────────────────────────────
  "com.samsung.android.bixby.agent": "Bixby, el asistente de voz. Además, por defecto responde al botón lateral.",
  "com.samsung.android.bixby.wakeup": "El servicio de activación de Bixby, el que escucha «Hola, Bixby».",
  "com.samsung.android.bixbyvision.framework": "Bixby Vision, la superposición de cámara que lee códigos QR y objetos.",
  "com.samsung.android.visionintelligence": "Vision Intelligence, el nombre más reciente de Bixby Vision.",
  "com.samsung.android.app.spage": "Samsung Free, el feed de noticias y redes. Publicidad pura.",
  "com.samsung.android.game.gamehome": "Game Launcher, la barra lateral de juegos y su publicidad.",
  "com.samsung.android.game.gos": "Game Optimizing Service: los ajustes de rendimiento para juegos.",
  "com.samsung.android.game.glf": "Game Plugins, el marco sobre el que se ejecuta Game Launcher.",
  "com.samsung.android.app.tips": "Tips, el contenido de ayuda precargado.",
  "com.samsung.android.spayfw": "El marco de Samsung Pay. Inofensivo si no usas Samsung Pay.",
  "com.sec.android.easyMover.Agent": "Smart Switch, la herramienta para pasar datos de un teléfono a otro.",
  "com.mygalaxy": "Mi Galaxy, la aplicación de cuentas y recompensas de Samsung.",
  "com.sec.android.app.samsungapps": "Galaxy Store. Sin ella pierdes las actualizaciones de las propias aplicaciones de Samsung.",

  // ── Xiaomi MIUI / HyperOS ───────────────────────────────────────────
  "com.miui.analytics": "Mi Analytics: el seguimiento de uso de Xiaomi. Lo primero que hay que quitar.",
  "com.miui.msa.global": "MSA, el servicio de anuncios del sistema de MIUI. Muestra anuncios en todas las aplicaciones.",
  "com.miui.bugreport": "El cargador de informes de errores por el que Xiaomi envía diagnósticos.",
  "com.miui.systemAdSolution": "El componente que sirve los anuncios colocados por MIUI.",
  "com.xiaomi.citadservice": "El servicio de anuncios de Xiaomi, que las aplicaciones del sistema usan para mostrar publicidad.",
  "com.miui.personalassistant": "El feed del asistente en la pantalla de inicio: atajos y anuncios.",
  "com.xiaomi.joyose": "Joyose, el marco de notificaciones push y analítica de Xiaomi.",
  "com.miui.hybrid": "Quick apps, las miniaplicaciones que MIUI puede abrir sin instalarlas.",
  "com.miui.yellowpage": "Yellow Page, el directorio de empresas locales.",
  "com.xiaomi.mipicks": "GetApps, la tienda de aplicaciones de Xiaomi. Necesaria si instalas desde ahí.",
  "com.miui.player": "Mi Music. Se puede reinstalar desde Play Store.",
  "com.miui.video": "Mi Video. Se puede reinstalar desde Play Store.",
  "com.miui.browser": "Mi Browser. Instala otro navegador antes si lo vas a eliminar.",
  "com.miui.voiceassist": "El asistente de voz de MIUI.",
  "com.xiaomi.market": "La Mi App Store. Sin ella no puedes actualizar las propias aplicaciones de Xiaomi.",

  // ── Huawei EMUI / HarmonyOS ─────────────────────────────────────────
  "com.huawei.gamecenter": "GameCenter, el lanzador de juegos y el cliente de juegos en la nube de Huawei.",
  "com.huawei.android.hwid": "Huawei ID, el servicio de cuentas que hay detrás de AppGallery y las funciones en la nube.",
  "com.huawei.browser": "Huawei Browser. Se puede reinstalar desde Play Store.",
  "com.hicloud.android.clone": "Phone Clone, la aplicación de Huawei para pasar datos de un teléfono a otro.",
  "com.huawei.appmarket": "AppGallery, la tienda de aplicaciones de Huawei. Sin ella no puedes actualizar las aplicaciones de Huawei.",

  // ── OPPO / realme / OnePlus ─────────────────────────────────────────
  "com.coloros.browser": "El navegador de ColorOS. Se puede reinstalar desde Play Store.",
  "com.oppo.market": "La OPPO App Market. Necesaria si instalas desde ahí.",
  "com.heytap.market": "La App Market de los teléfonos OPPO, realme y OnePlus más recientes.",

  // ── vivo / iQOO ─────────────────────────────────────────────────────
  "com.vivo.game": "Vivo Game Center, la barra lateral de juegos.",
  "com.vivo.browser": "Vivo Browser. Se puede reinstalar desde Play Store.",
  "com.bbk.appmanager": "La Vivo App Store. Necesaria si instalas desde ahí.",

  // ── Componentes básicos de Android ──────────────────────────────────
  "com.android.systemui": "System UI: la barra de estado, las notificaciones y los ajustes rápidos. No lo elimines nunca.",
  "com.android.settings": "Ajustes. Si lo eliminas, te quedas fuera del teléfono.",
  "com.android.launcher3": "La pantalla de inicio. Si la eliminas, no tendrás forma de abrir aplicaciones.",
  "com.android.launcher": "La pantalla de inicio en algunas versiones de Android.",
  "com.android.phone": "El marcador telefónico y la aplicación de teléfono.",
  "com.android.server.telecom": "Telecom, el servicio detrás de las llamadas y las funciones del operador.",
  "com.android.shell": "El usuario del shell. Si lo eliminas, matas ADB.",
  "com.android.providers.telephony": "El proveedor de telefonía: almacenamiento de contactos y del historial de llamadas.",
  "com.android.location.fused": "Proveedor de ubicación fusionada. El GPS y todo lo basado en la ubicación dejan de funcionar.",
  "com.android.emergency": "Información de emergencia y el gestor de llamadas de emergencia.",
  "com.android.bluetooth": "Bluetooth. El emparejamiento y tus dispositivos de audio dejan de funcionar.",
  "com.android.bips": "El sistema de impresión. Solo importa si imprimes desde el teléfono.",
  "com.android.simapp": "El gestor de SIM, que se usa para configurar una SIM nueva.",
  "com.android.bookmarkprovider": "El proveedor de marcadores del navegador.",
  "com.android.wallpaper.livepicker": "El selector de fondos de pantalla animados.",
  "com.android.virtualization.terminal": "La aplicación de terminal que incluyen algunas compilaciones de Android.",
  "com.android.role.notes.enabled": "El gestor del rol de notas que usa la aplicación de notas de serie.",
};
