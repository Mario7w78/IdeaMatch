# Avance del integrante 5 — Sprint 2

Fuente de alcance: `context/Reparto_equipo_IdeaMatch.docx` y `context/Catalogo_de_requisitos_y_Product_Backlog_final.xlsx`. El reparto asigna HU25–HU30 y HU41–HU42 al integrante 5. Este documento describe el estado del frontend; no certifica que una HU esté terminada sin prueba con datos reales y QA del equipo.

## Implementado en esta rama

| HU | Frontend | Backend consumido | Validación pendiente |
| --- | --- | --- | --- |
| HU25 | «Mis proyectos» abre postulaciones recibidas y filtra por rol | `GET /api/me/projects`, `GET /api/projects/:id/applications` | Probar creador y 403 ajeno con proyectos reales |
| HU26 | Aceptar candidato, recargar listado y mostrar conflicto sin vacantes | `POST /api/applications/:id/accept` | Confirmar incorporación y vacante con dos cuentas |
| HU27 | Rechazar candidato, recargar y mostrar conflicto de estado | `POST /api/applications/:id/reject` | Confirmar estado y notificación con dos cuentas |
| HU28 | Grilla de miembros con líder y roles | `GET /api/projects/:id/team` | Confirmar líder solo y equipo con aceptados |
| HU29 | Salida voluntaria con confirmación solo para colaborador | `POST /api/projects/:id/leave` | Confirmar vacante libre y acceso al chat revocado por backend |
| HU30 | Remoción por creador con motivo obligatorio y confirmación | `DELETE /api/projects/:id/members/:userId` con `{ reason }` | Confirmar vacante libre y acceso revocado por backend |
| HU41 | Sección de contribuciones validadas en perfil propio y público | `GET /api/users/:id/contributions` | Validar con un evento externo aprobado por el creador |
| HU42 | Sección GitHub, Figma y Trello; vincular, consultar y quitar enlaces | `GET/POST /api/projects/:id/tools`, `DELETE /api/projects/:id/tools/:toolId` | Probar con un proyecto real como creador y colaborador |

Entrada en modo API: `/app/mis-proyectos`. Desde cada proyecto se navega a `/app/proyecto/:id/postulaciones` y `/app/proyecto/:id/equipo`. El detalle, catálogo y perfil usan sus servicios HTTP cuando `VITE_API_URL` está configurada. El servicio HTTP transversal y la autenticación están explicados en `docs/BACKEND_INTEGRATION.md`.

Para el colaborador aceptado, la tabla «Postulaciones» muestra «Ver equipo» en la fila con estado Aceptada. El enlace abre `/app/proyecto/:id/equipo` con el ID de esa postulación; los estados pendientes, rechazados y cancelados no muestran esa acción. «Mis proyectos» sigue mostrando las ideas creadas por el usuario.

## Pendiente de mi asignación

- Validar HU41 y HU42 manualmente con cuentas y datos reales. Las rutas y la forma de respuesta se contrastaron con la rama `feature/configuracion-despliegue` (commit `a830664`); ambas rutas responden en el despliegue actual, aunque sin sesión solo devuelven `401`.
- Pedir la validación QA independiente indicada por el reparto.

## Límites de responsabilidad

No se ha cambiado la UI ni el servicio de chat, notificaciones, categorías, reportes o moderación. La revocación del chat, la transacción de vacantes y la emisión de notificaciones son responsabilidad del backend; estas pantallas muestran el resultado de sus respuestas. Los enlaces a perfiles públicos aún dependen del módulo de perfil mock.

## Prueba sugerida para el equipo

1. Configurar `VITE_API_URL` según `docs/BACKEND_INTEGRATION.md` e iniciar sesión como creador.
2. Abrir «Mis proyectos», entrar a postulaciones y equipo. Crear un proyecto real y postular desde otra cuenta si no existen datos.
3. Aceptar una postulación y comprobar que aparece en el equipo. Desde la cuenta colaboradora, salir; verificar que desaparece de la lista.
4. Repetir con otra postulación, aceptar y cancelar primero el modal de remoción: el miembro debe permanecer. Luego indicar motivo, confirmar y comprobar que desaparece.
5. HU42: desde el detalle de un proyecto propio, vincular un enlace HTTPS de GitHub, Figma o Trello y recargar. El creador debe ver el enlace y su configuración de webhook; un integrante solo debe ver el enlace. Probar un dominio distinto y una URL sin ruta; deben rechazarse. Quitar el enlace y comprobar que desaparece.
6. HU41: enviar un evento de una herramienta vinculada con el correo de un colaborador, validarlo en «Contribuciones» como creador y abrir el perfil del colaborador. Solo deben aparecer las contribuciones validadas; las pendientes y rechazadas no deben aparecer.
7. Ejecutar `npm run lint`, `npm test` y `npm run build` antes de integrar la rama.
