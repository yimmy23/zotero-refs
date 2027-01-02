panel-api-fail = No se encontraron referencias en las API web
panel-copy-all-done = Todas las referencias copiadas
panel-parsing = Analizando el PDF…
panel-requesting = Solicitando referencias…

related-manual = Vinculado en Zotero
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = Referencias
menu-fetch-refs =
    .label = Obtener y guardar referencias en caché
menu-import-refs =
    .label = Importar todas las referencias
menu-copy-refs =
    .label = Copiar referencias

import-confirm = ¿Importar { $count } referencias a tu biblioteca y relacionarlas con este elemento? Los adjuntos se descargan según tu configuración de Zotero. Haz clic en la ventana de progreso para detener la importación.
import-cancel-hint = Haz clic aquí para detener
import-stopping = Deteniendo: se termina la referencia actual…
import-cancelled = Detenido: { $ok } importadas, { $left } sin tocar
import-finished = Importadas y relacionadas: { $ok }
import-failed = No se pudieron importar: { $count }
import-failed-more = … y { $count } más

retracted-badge = RETRACTADO
retracted-tip = Marcado como retractado por OpenAlex / PubMed
retracted-import-confirm = Este trabajo está marcado como RETRACTADO. ¿Importarlo de todos modos?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Veces citado ({ $source })
tag-refcount-tip = Número de referencias ({ $source })

# progress-window headlines / lines
progress-refs = Referencias
progress-refs-done = [Listo] Referencias
panel-requesting-source = Solicitando referencias de { $source }…
importer-search-doi = Buscando DOI
importer-importing = Importando
importer-create = Creando elemento
parser-read-text = Leer texto
parser-analyze = Analizar diseño
parser-review = Revisando los límites de las referencias…
parser-done = Listo

panel-partial = Resultados parciales
popup-detail-label = Detalles de la referencia
popup-abstract-label = Resumen
popup-citation-label = Cita original
popup-copy = Copiar
popup-translate = Traducir
popup-original = Original
popup-corresponding-authors-label = Autor de correspondencia
popup-link-pdf = Texto completo
popup-link-doi = Página del artículo
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Último de la lista
popup-cofirst-authors-label = Primeros autores conjuntos

api-pending = Pendiente de guardar
api-saved = Guardado
api-unsaved = Sin guardar
api-unverified = Sin verificar
api-testing = Verificando…
api-passed = Verificado
api-invalid = Clave no válida o acceso denegado
api-limited = Límite de solicitudes o de cuota alcanzado
api-configuration = Comprueba el modelo y el punto de acceso
api-network = Error de conexión. Inténtalo más tarde.
api-unexpected = Respuesta inesperada. Comprueba la configuración y el formato de salida.

# one row of a list
row-cited = Citado { $count } veces
row-unnamed = Título no reconocido, se muestra como está impreso
row-online-only = Solo en línea, no en el PDF: { $count }
row-working = En curso…
row-held = En tu biblioteca
row-link = Relacionar con este artículo
row-copy = Copiar cita
row-more = Más acciones
row-edit = Corregir esta cita
row-edit-hint = Intro para guardar, Esc para cancelar
row-mentions = Mencionado { $count } veces en este artículo
row-within = Citado por { $count } artículos de tu biblioteca
reading-unread = No leído
reading-to-read = Por leer
reading-reading = Leyendo
reading-read = Leído
reading-not-reading = No se leerá

# what can be done
do-add =
    { $count ->
        [1] Añadir a la biblioteca
       *[other] Añadir { $count } artículos a la biblioteca
    }
do-add-linked =
    { $count ->
        [1] Añadir a la biblioteca y relacionar
       *[other] Añadir { $count } artículos y relacionarlos
    }
do-collection = Añadir a una colección
do-open-pdf = Abrir PDF
do-read-pdf = Leer PDF
do-reveal = Mostrar en la biblioteca
do-unlink =
    { $count ->
        [1] Quitar la relación
       *[other] Quitar { $count } relaciones
    }
do-follow = Seguir sus citas
do-find-entry = Mostrar el n.º { $number } en el PDF
do-open-page = Abrir página web
do-copy =
    { $count ->
        [1] Copiar cita
       *[other] Copiar { $count } citas
    }
do-copy-words = Copiar el texto seleccionado
do-correct = Corregir esta cita…

# notices
search-clear = Borrar la búsqueda
notice-elsewhere = «{ $paper }»: { $text }
busy-adding = Añadiendo a la biblioteca { $done } / { $total }
busy-stopping = Se detendrá tras este artículo
busy-undo = Deshaciendo
busy-page = Buscando su página web
stop = Detener
undo = Deshacer
retry = Reintentar
search-scholar = Buscar en Google Scholar
done-added =
    { $count ->
        [1] Añadido: { $name }
       *[other] { $count } artículos añadidos
    }
done-added-linked =
    { $count ->
        [1] Añadido y relacionado: { $name }
       *[other] { $count } artículos añadidos y relacionados
    }
done-linked =
    { $count ->
        [1] Relacionado: { $name }
       *[other] { $count } artículos relacionados
    }
done-unlinked =
    { $count ->
        [1] Relación con { $name } quitada
       *[other] { $count } relaciones quitadas
    }
done-partly = { $added } añadidos, { $failed } con error
done-stopped = Detenido: { $added } añadidos, quedan { $left }
show-failed = Mostrar estos { $count }
failed-add =
    { $count ->
        [1] No se pudo añadir { $name }
       *[other] No se pudo añadir ninguno de los { $count } artículos
    }
failed-page = No se encontró ninguna página web de { $name }
failed-action = No ha funcionado. Inténtalo de nuevo.
failed-because = { $text }: { $reason }
failed-verification = CNKI pide una verificación. Inténtalo de nuevo en unos minutos.

# asked before many papers are added at once
confirm-add-title = ¿Añadir { $count } artículos a tu biblioteca?
confirm-add-yes = Añadir { $count } artículos
confirm-add =
    { $collections ->
        [0] No se guardan en ninguna colección.
        [1] Se guardan en «{ $collection }».
       *[other] Se guardan en { $collections } colecciones.
    }
confirm-add-linked =
    { $collections ->
        [0] Se relacionan con este artículo.
        [1] Se guardan en «{ $collection }» y se relacionan con este artículo.
       *[other] Se guardan en las { $collections } colecciones de este artículo y se relacionan con él.
    }
confirm-add-files = Los PDF se descargan según tu configuración de Zotero. Puedes detenerlo cuando quieras; lo ya añadido se conserva.
confirm-add-retracted = Retractados entre ellos: { $count }.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Rastro de citas
item-section-trail-sidenav-tooltip =
    .tooltiptext = Rastro de citas
section-refresh =
    .tooltiptext = Volver a leer
section-more =
    .tooltiptext = Más
trail = Rastro de citas
tab-references = Referencias
tab-citations = Citado por
tab-related = Recomendados
search = Buscar
sort = Ordenar y filtrar
close = Cerrar
settings = Configuración…
compact = Lista compacta
loose = Correcciones sin entrada ({ $count })
loose-use =
    { $number ->
        [0] Usar en la entrada seleccionada
       *[other] Usar en la entrada { $number }
    }
loose-delete = Eliminar esta corrección
how-to = Cómo se usa
how-to-text = Haz clic para ver los detalles, doble clic para abrir y clic derecho para todo lo demás. Con el teclado: Espacio para los detalles, Intro para abrir, / para buscar.

# sort and filter
order-printed = Como está impreso
order-usual = Orden habitual
order-mentioned = Primero los más mencionados aquí
order-cited = Primero los más citados
order-newest = Primero los más recientes
only-absent = Solo artículos que no están en la biblioteca
only-held = Solo artículos de la biblioteca
only-reviews = Solo revisiones
clear-filter = Quitar el filtro
search-list = Buscar en estas { $count }
search-citations = Buscar en las { $count }
search-papers = Buscar en títulos y resúmenes

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Añadir todo a la biblioteca
       *[other] Añadir todo a la biblioteca ({ $count })…
    }
do-copy-list = Copiar toda la lista
do-copy-shown = Copiar las { $count } mostradas
copy-text = Texto sin formato
copy-markdown = Markdown
copy-csv = CSV
done-copied =
    { $count ->
        [one] 1 cita copiada
       *[other] { $count } citas copiadas
    }
do-reread-references = Volver a leer el PDF y la web
do-reread-citations = Volver a buscar quién lo cita
do-reread-related = Volver a pedir recomendaciones
do-read-page = Leer hacia atrás desde la página actual del PDF

# the line below a list
foot-shown = Se muestran { $shown } de { $total }
show-all = Mostrar todo
foot-seen = Se muestran { $seen }
foot-seen-of = Se muestran { $seen } de { $total }
foot-all = { $seen } en total
foot-seen-some =
    { $total ->
        [0] { $shown } de los { $seen } vistos hasta ahora
       *[other] { $shown } de los primeros { $seen }, { $total } en total
    }
show-more = Mostrar { $count } más
show-more-unknown = Mostrar más
busy-more = Cargando…
foot-no-id = Añade un DOI para tener también recomendaciones
foot-silent = { $source } no responde
related-own = Relacionados en Zotero
cited-own = En tu biblioteca ({ $count })
cited-online = Encontrados en línea
related-tip = Lo que recomiendan ambas fuentes aparece primero. El orden no indica ni el parecido ni la calidad de un artículo.

# what is going on and what went wrong
busy-pdf = Leyendo el PDF; esto es lo que hay en la web
busy-references = Leyendo las referencias
busy-citations = Buscando quién cita este artículo
busy-related = Obteniendo recomendaciones
failed-references = Algunas fuentes en línea no respondieron. Esto es lo que se sabe hasta ahora.
failed-citations = Sin conexión. El resto aún falta.
failed-related = Las fuentes de recomendaciones no respondieron
note-partial = Esta lista aún no está completa
note-unsure = Puede que algunas entradas estén mal separadas. Compáralas con el PDF.
note-unreviewed = La comprobación con IA no terminó. Estas son las entradas leídas en este ordenador.
note-loose =
    { $count ->
        [1] Una de tus correcciones no encaja con ninguna entrada de esta lista. La encontrarás en «Más».
       *[other] { $count } de tus correcciones no encajan con ninguna entrada de esta lista. Las encontrarás en «Más».
    }
note-unsaved = La corrección no se ha guardado. El archivo { $file } no se puede escribir o procede de una versión más reciente de Refs.

# when there is nothing to show
read-now = Leer ahora
fill-in-doi = Rellenar el DOI
blank-unmatched = Ningún artículo coincide
blank-unmatched-words = Ninguna de estas { $count } coincide con «{ $words }».
blank-unmatched-citations = Ningún artículo que cite a este coincide con «{ $words }».
blank-only-held = Ninguno de estos { $count } está aún en tu biblioteca.
blank-only-absent = Estos { $count } están todos en tu biblioteca.
blank-only-reviews = No se encontró ninguna revisión entre los artículos que citan a este.
blank-references = Referencias aún sin leer
blank-references-hint = Primero se lee el PDF y luego se consultan las fuentes en línea.
blank-offline = No se puede acceder a las fuentes en línea
blank-offline-hint = Comprueba tu conexión e inténtalo de nuevo.
blank-nowhere = No se encontraron referencias
blank-nowhere-hint = No están ni en el PDF ni en la web. Si cada capítulo tiene su propia lista, ve primero a la última página de una de ellas.
blank-not-online = Ninguna fuente en línea tiene sus referencias
blank-open-pdf = Abre el PDF y se leerán del artículo.
blank-read-pdf = Se pueden leer del PDF, sin necesidad de abrirlo.
blank-add-pdf = Adjunta el PDF y se podrán leer del artículo.
blank-no-id-references = Aún no se pueden buscar sus referencias
blank-no-id-or-pdf = Añade un DOI, un PMID o un identificador de arXiv, o adjunta el PDF.
blank-no-id = Añade un DOI, un PMID o un identificador de arXiv para buscarlo.
blank-no-id-citations = Sin DOI no se puede saber quién lo cita
blank-no-id-related = Sin DOI no se puede recomendar nada
blank-citations = Aún no se ha buscado quién lo cita
blank-citations-hint = Primero se consulta OpenAlex y, si no tiene respuesta, Semantic Scholar.
blank-offline-citations = Sin conexión, no se sabe quién lo cita
blank-uncited = No se encontraron artículos que lo citen
blank-uncited-hint = Según los datos de { $source }.
blank-related = Aún no hay recomendaciones
blank-related-hint = Proceden de OpenAlex y Semantic Scholar.
blank-offline-related = Sin conexión, no hay recomendaciones
blank-unrelated = No hay nada recomendado

# details of a paper
card-authors = { $names } et al.
card-mentions = { $count }× en el texto
card-within = { $count } en la biblioteca
card-first = 1.º
card-corresponding = Corr.
card-last = Último
card-translate-title = Traducir el título
card-translating-title = Traduciendo el título…
card-translated-by = Traducido por { $source }
card-translate-tip = { $key } + clic traduce el título y oculta o muestra la traducción
card-unfold =
    { $count ->
        [one] Mostrar todo, { $count } línea más
       *[other] Mostrar todo, { $count } líneas más
    }
card-fold = Mostrar menos
translate-microsoft = Microsoft Translator
translate-waiting = Esperando a { $source }, { $seconds } s
translate-thinking = { $source } prepara la traducción, { $seconds } s
translate-receiving = { $source } está traduciendo: { $count } caracteres, { $seconds } s
translate-slow = { $source } aún no ha enviado nada, { $seconds } s
translate-stalled = { $source } lleva { $seconds } s sin enviar nada nuevo, caracteres hasta ahora: { $count }
translate-swapped = El primer servicio no dio ninguna traducción, así que se usó { $source }.
translate-same = El texto ya está en este idioma.
translate-stopped = Traducción detenida.
translate-busy = El servicio de traducción está ocupado. Inténtalo más tarde.
translate-failed = Sin traducir. Comprueba la conexión o elige otro servicio.
translate-stop = Detener
translate-switch = Usar Microsoft Translator
translate-again = Volver a traducir
translate-with = Traducir con { $source }
card-notes =
    { $count ->
        [one] 1 anotación
       *[other] { $count } anotaciones
    }
card-asking = Buscando el resumen…
card-from = De { $source }
card-link = Relacionar
trail-back = Volver al artículo anterior
trail-empty = Aún no hay ningún artículo
trail-empty-hint = Selecciona un artículo de tu biblioteca para ver en qué se apoya y quién lo cita.
trail-held = En tu biblioteca
trail-absent = No está en tu biblioteca
trail-view = Vista
trail-stars = Mapa estelar
trail-arcs = Arcos
trail-axis = Citas
trail-size-links = Cuanto mayor es el punto, más artículos del gráfico lo citan
trail-size-mentions = Cuanto mayor es el punto, más se menciona en el texto
trail-arc = Cada arco es una cita
trail-linked = citado por { $count } en el gráfico
trail-uncounted = número de citas desconocido
trail-ask-links = Buscar las citas entre estos artículos
trail-drag = Arrastra para ver solo algunos años
trail-years = Solo { $years } · Mostrar todos los años
trail-undated =
    { $count ->
        [one] Un artículo no tiene año y solo está en la tabla
       *[other] { $count } artículos no tienen año y solo están en la tabla
    }
trail-citers =
    { $count ->
        [0] Ningún otro artículo de tu biblioteca lo cita
        [one] Un artículo de tu biblioteca lo cita
       *[other] { $count } artículos de tu biblioteca lo citan
    }
trail-read =
    { $count ->
        [one] 1 lista leída
       *[other] { $count } listas leídas
    }
section-trail =
    .tooltiptext = Rastro de citas
blank-years = Ninguno de estos { $count } es de los años elegidos.
snow-wish = Feliz Año Nuevo
snow-hint = Dame una palmadita
snow-off = Guardar la sorpresa de invierno
