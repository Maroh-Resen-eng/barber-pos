# barber-posACTA DE SELLO — LAB 03 POS RETAIL Y SERVICIOS (MANO NEGRA · 4 SILLAS EXCEL PRO)
Versión vigente: v2.0.0 (Entrega B1 Cascarón/Temas/PWA + Entrega B2 Caja/4 Sillas/Nóminas/Config) | Costo: $0
Arquitectura activa: App modular offline (index.html + styles.css + app_caja.js + app_nominas.js + sw.js + version.json)
Almacenamiento: MN_BARBER_4SILLAS_V2 (nuevo, sin tocar MN_BARBER_POS_V1) | Preferencias: MN_BARBER_DESKTOP_PREFS_V1
Flujo operativo: Arranque directo sin PINs ni semilla; pestañas LUNES–DOMINGO + NÓMINAS (4 barberos + Recepción) + CONFIG & TEMAS
Bugs de Excel cerrados: Eliminado doble conteo de Stile, suma automática de Adicionales, vínculo directo 4 Sillas/Adelantos -> Nóminas
Seguridad y calidad verificadas: 0 exposiciones, 0 alert/confirm/prompt, 45/45 handlers y 23/23 IDs OK, bitácora pasiva silenciosa, CRC_OK
Reglas de campo: Todo editable/borrable en 1 clic; respaldo .json opcional en Config y botón Buscar Actualización OTA activo.
