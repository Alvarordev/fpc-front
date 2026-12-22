# Verificación de los hallazgos prioritarios con Playwright CLI

Se probó el frontend en `localhost:5417`, la API en `localhost:3417` y una base PostgreSQL desechable con migraciones y `seed:demo`. La revisión del frontend comenzó sobre `024b9d3` más los cambios locales de hallazgos y se integró sobre `3f12fe8` tras publicarse esos cambios. La base del backend fue `e035e66`, que ya incluye disponibilidad por lote y edición de campos borrables de citas. Alertas y n8n quedaron fuera de esta verificación.

| Flujo | Reproducción | Resultado |
| --- | --- | --- |
| D3 · Cierre simultáneo de seguimiento | Con ADMIN, abrir el mismo seguimiento pendiente en dos pestañas. En ambas registrar «Contactado» con notas distintas y confirmar «Completar». | Antes, ambas peticiones recibían 200 y se guardaban dos intentos. Después, las respuestas fueron 200 y 409. Ambas pestañas mostraron «Completado» y PostgreSQL confirmó un solo intento. |
| D2 · Registro de sesión en escritorio | Con VOLUNTEER, abrir una sesión ya iniciada. Probar la cancelación en la versión previa. En la versión corregida, llenar el tema, simular un 500 al guardar y reintentar contra la API local. | La cancelación previa devolvía 403. La acción desapareció del formulario del voluntario. El error conservó el tema. Al reintentar, quedó persistido y la sesión pasó a `COMPLETED`. El formulario carece de termómetro. |
| D2 · Inasistencia en móvil | Con VOLUNTEER, abrir una sesión iniciada en el perfil móvil de Playwright. Elegir «No se presentó» y confirmar. | El selector ofreció solo los resultados permitidos. La API devolvió 200 con `NO_SHOW`. |
| Citas médicas | Con ADMIN, abrir Citas y comprobar el contador y las respuestas de `GET /medical-appointments`. Cambiar de Calendario a Tabla. | Antes, 20 citas visibles de 22. Después, ambas vistas indicaron 22. La página inicial trajo 20 y la segunda trajo 2. |
| Disponibilidad por lote | Con VOLUNTEER, intentar guardar de 08:00 a 10:00 en un día con 09:00 a 10:00 reservado u ocupado. Después guardar 14:00 a 16:00. | El primer lote devolvió 409 y PostgreSQL confirmó que 08:00 a 09:00 no se creó. El segundo devolvió 201 con dos bloques. |
| Protección del borrador de enrolamiento | Con ADMIN, avanzar a Datos, responder el consentimiento, recargar, abrir Carga histórica e intentar iniciar otro enrolamiento. Elegir «Continuar el existente». | Se pidió confirmación. El asistente volvió a Datos con el consentimiento conservado. |

Por código y pruebas se revisaron la validación de Atención, los horarios de enrolamiento, el agente requerido para programar el próximo seguimiento, el descarte de cambios clínicos idénticos y el diagnóstico borrado que aún tiene un tratamiento asociado. La prueba de regresión de la API cubre el primer tratamiento fechado al día siguiente en Lima después de medianoche UTC. No se completó un enrolamiento entero desde el navegador ni se reprodujeron todos los hallazgos de prioridad menor.

Verificaciones de rama: 124 pruebas del frontend, tipos y lint sin errores (tres avisos preexistentes de React Hook Form). En backend pasaron 88 pruebas, compilación, OpenAPI, el contrato de Campañas y el lint de los archivos del nuevo cierre, de la paginación y de la prueba de fecha. Los datos de QA fueron sintéticos.

## Segunda ronda

| Flujo | Comprobación con la aplicación local | Resultado |
| --- | --- | --- |
| Recordatorios del agente | Entrar como AGENT con recordatorios propios pendientes, hechos y descartados, y recordatorios pendientes de otros agentes. Inspeccionar la solicitud y la respuesta de la agenda. | La llamada incluyó `status=PENDING`. La API devolvió los dos pendientes del agente autenticado. |
| Usuarios, perfil demorado o ausente | Retener temporalmente `GET /agents`, abrir la edición y luego liberar la respuesta. Abrir también una cuenta sintética sin perfil. | El modal esperó el perfil y mostró los datos reales al cargar. La cuenta sin vínculo permitió cambiar solo el correo. |
| Usuarios, transacción de edición | Desde el formulario de un agente, cambiar el correo y usar un teléfono rechazado por una restricción instalada en la base QA. Reintentar con un teléfono válido y editar también un perfil de fundación y uno de voluntariado. | PostgreSQL revirtió el correo al rechazar el perfil. El formulario conservó lo escrito. Cada edición válida se guardó con una sola petición. El correo de voluntariado quedó sincronizado con su cuenta. |
| Agenda de voluntariado | Abrir la tabla y el detalle, con una ruta de prueba que devolvería 500 ante cualquier consulta individual de paciente. | Se mostraron los nombres de tres pacientes. La agenda hizo cero consultas individuales de ficha. |

Pasaron 124 pruebas del frontend, 88 del backend, TypeScript, compilación, OpenAPI y el contrato de Campañas. El frontend tiene tres avisos de lint preexistentes. En los archivos del backend revisados, el lint conserva hallazgos preexistentes de formato en voluntarios y de parámetro sin uso en recordatorios históricos.
