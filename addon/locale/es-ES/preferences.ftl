pref-autoRefresh =
    .label = Obtener referencias automáticamente al mostrar un elemento
pref-notAutoRefreshItemTypes = Omitir estos tipos de elemento
pref-preLoadingPageNum = Últimas páginas del PDF que se precargan
pref-savePDFReferences =
    .label = Guardar en caché las referencias extraídas del PDF
pref-saveAPIReferences =
    .label = Guardar en caché las referencias obtenidas de API web

pref-showPopup =
    .label = Mostrar una tarjeta flotante al pasar el ratón sobre una referencia
pref-popupDelay = Retardo al mostrar (ms)
pref-popupRemoveDelay = Retardo al ocultar (ms)
pref-ctrlClickTranslate =
    .label = Ofrecer en la tarjeta traducciones de títulos y resúmenes
pref-translateTitles =
    .label = Traducir el título al detener el puntero
pref-translateService = Servicio de traducción
pref-translate-auto = Automático
pref-translate-plugin = Solo Translate for Zotero
pref-translate-microsoft = Solo Microsoft Translator
pref-translate-hint = Automático: los títulos van a Microsoft Translator y, si falla, a Google en Translate for Zotero. Ambos son gratuitos; un servicio que pueda costar dinero solo se usa al hacer clic. Los resúmenes van al servicio elegido en Translate for Zotero; si falta o falla, a Microsoft y después a Google. Los títulos se traducen solos si Translate for Zotero está instalado o si Zotero está en chino, japonés o coreano. Entonces se envían a Microsoft el que se ve y hasta 24 de los siguientes de la lista, y el que se ve a Google si Microsoft falla. Los resúmenes solo se envían al hacer clic. Las traducciones se guardan en este equipo.

pref-group-reader = Enlaces del lector de PDF
pref-clickLink =
    .label = Alt / Option+clic en una cita o enlace interno para abrirlo en vista dividida
pref-clickLinkCmd = Dirección de división
pref-split-horizontally =
    .label = Horizontal
pref-split-vertically =
    .label = Vertical

pref-citationsPageSize = Citas por página

pref-email = Correo de contacto
pref-s2ApiKey = Clave API de Semantic Scholar (opcional)
pref-cacheTTLHours = Duración de la caché de red (horas)

pref-group-cnki = CNKI 知网研学 (solo para listas de referencias de CNKI)
pref-cnki-username = Nombre de usuario
pref-cnki-password = Contraseña

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = Categorías de configuración
pref-nav-list = Referencias
pref-nav-review = Revisión con IA
pref-nav-popup = Tarjetas emergentes
pref-nav-accounts = Cuentas
pref-types-hint = Usa los nombres de tipo de Zotero, por ejemplo: book, letter, note, thesis.
pref-reader-intro = Un clic normal salta dentro del PDF. Mantén pulsada Alt / Option al hacer clic para conservar tu posición y abrir el destino en vista dividida. La vista previa de citas al pasar el ratón sigue siendo la de Zotero.
pref-group-cache = Caché local
pref-cache-hint = Se aplica a las respuestas de red de esta sesión. 0 desactiva esa caché; las listas de referencias guardadas son independientes.
pref-email-hint = Solo se envía a Crossref, que responde más rápido si conoce una dirección. Déjalo vacío para no enviar ninguna.
pref-key-hint = Opcional. Una clave de Semantic Scholar puede aumentar el límite de solicitudes.
pref-cnki-hint = Solo para listas de referencias de CNKI. La contraseña se guarda en el almacén de credenciales de Zotero, no en el archivo de configuración. Cambiar cualquiera de los campos cierra la sesión en caché.

pref-openAlexApiKey = Clave API de OpenAlex (opcional)
pref-openalex-hint = Sin clave, la cuota diaria es pequeña. Una clave gratuita la aumenta.

pref-review-title = Revisar con IA los límites de las referencias del PDF
pref-review-intro = Si una referencia se divide en dos o dos entradas aparecen unidas, un modelo en línea puede ayudar a identificar dónde empieza cada una. De forma predeterminada, Refs separa las referencias en tu dispositivo.
pref-review-provider = Servicio de revisión
pref-review-off = Desactivado · solo local
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = API compatible con OpenAI
pref-review-setup-off = Si las entradas son correctas, deja la revisión desactivada. Para probarla, elige una CLI en la que hayas iniciado sesión o usa tu propia clave API.
pref-review-setup-codex = Ejecuta codex login en un terminal. Empieza dejando el modelo y la ruta en blanco. No necesitas introducir una clave API aquí.
pref-review-setup-claude = Ejecuta claude auth login en un terminal. Empieza dejando el modelo y la ruta en blanco. No necesitas introducir una clave API aquí.
pref-review-setup-openai = Introduce el ID de tu modelo de OpenAI y la clave API. Elige un modelo compatible con Responses API y salidas estructuradas.
pref-review-setup-anthropic = Introduce el ID de tu modelo de Anthropic y la clave API. Elige un modelo compatible con Messages API y salidas estructuradas.
pref-review-setup-compatible = Introduce un ID de modelo y el punto de acceso completo para activar el campo de clave. El servicio debe admitir Chat Completions con JSON Schema.
pref-review-trigger = Tras elegir un servicio, selecciona un artículo con PDF. En «Referencias», pulsa «Volver a leer» junto al título de la sección.
pref-review-outcome = «Revisando los límites de las referencias…» solo aparece cuando Refs solicita comprobar un límite dudoso. Compara el resultado con el PDF.
pref-review-model = ID del modelo
pref-review-model-cli = Opcional. Déjalo en blanco para usar el modelo predeterminado de la CLI.
pref-review-model-api = Obligatorio. Usa el ID indicado por el proveedor. Compruébalo de nuevo al cambiar de servicio.
pref-review-path = Ejecutable de la CLI
pref-review-path-hint = Déjalo en blanco para la detección automática. Si falla, introduce la ruta completa del ejecutable.
pref-review-endpoint = Punto de acceso de la API
pref-review-endpoint-hint = Por ejemplo, https://api.example.com/v1/chat/completions
pref-review-endpoint-error = Introduce una URL HTTPS completa que termine en /chat/completions. Quita credenciales, parámetros de consulta y la barra final.
pref-review-key = Clave API
pref-review-key-hint = Se guarda por separado para cada servicio o punto de acceso en el gestor de credenciales de Zotero. Vacía el campo y pulsa Tab para eliminar la clave.
pref-review-key-error = Zotero no pudo guardar este cambio. Comprueba la clave e inténtalo de nuevo.
pref-review-hint = La revisión solo envía posiciones codificadas, formas de palabras y puntuación. El PDF y el texto de las citas permanecen en tu dispositivo. Cada actualización puede hacer hasta dos solicitudes que consumen cuota o generan cargos. Si la revisión falla, Refs conserva los resultados locales.
pref-review-help = Solución de problemas y preguntas frecuentes
pref-review-how-question = ¿Cómo se usa?
pref-review-start-question = ¿Por qué no vi ningún mensaje de revisión?
pref-review-start-answer = Las listas que se cargan solas omiten la revisión con IA; solo «Volver a leer» la inicia. Aun así, una lista claramente numerada puede no necesitarla.
pref-review-cli-question = ¿Cómo encuentro el ejecutable?
pref-review-cli-answer = En macOS o Linux, ejecuta command -v codex o command -v claude. En Windows, usa where.exe codex o where.exe claude y selecciona el archivo .exe correspondiente.
pref-review-api-question = ¿Y si la revisión no termina?
pref-review-api-answer = Comprueba el inicio de sesión de la CLI. En las API, verifica el ID del modelo, la clave, la cuota restante y la compatibilidad con JSON Schema. Un punto de acceso compatible debe incluir la ruta completa, más allá de /v1.
pref-review-stop-question = ¿Cómo desactivo la revisión o elimino una clave?
pref-review-stop-answer = Elegir Desactivado conserva tus claves. Para eliminar una, selecciona su servicio y punto de acceso, vacía el campo y pulsa Tab antes de desactivar.

pref-test-model = Probar conexión
pref-test-key = Verificar clave
pref-test-cost = Las pruebas usan un ejemplo ficticio y pueden generar un pequeño cargo. No se envía contenido de la biblioteca.
pref-snow =
    .label = Una pequeña sorpresa de invierno (compartida con Zest)
