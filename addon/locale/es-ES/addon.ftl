item-section-references-head-text =
    .label = Referencias
item-section-references-sidenav-tooltip =
    .tooltiptext = Referencias
item-section-citations-head-text =
    .label = Citado por
item-section-citations-sidenav-tooltip =
    .tooltiptext = Trabajos que citan este elemento
item-section-related-head-text =
    .label = Artículos recomendados
item-section-related-sidenav-tooltip =
    .tooltiptext = Artículos recomendados
item-section-graph-head-text =
    .label = Grafo de citas
item-section-graph-sidenav-tooltip =
    .tooltiptext = Grafo de citas de este elemento

panel-count-suffix = referencias
panel-no-source = No hay ninguna fuente de referencias disponible: abre el PDF en el lector o añade un DOI / arXiv / PMID al elemento
panel-api-fail = No se encontraron referencias en las API web
panel-copy-all-done = Todas las referencias copiadas
panel-copy-all-tip = Doble clic para copiar todas las referencias
panel-refresh-tip = Clic: actualizar · Pulsación larga: omitir la caché y volver a obtener · Ctrl+clic: analizar desde la página actual (tesis)
panel-parsing = Analizando el PDF…
panel-requesting = Solicitando referencias…
panel-copied = Copiado
popup-source-local = Local (extraído de la cita)
panel-import-all = Importar todo
panel-import-all-tip = Importar todas las referencias (o las filtradas) a la biblioteca y vincularlas como elementos relacionados
panel-export-tip = Copiar lista — clic: texto sin formato · Ctrl+clic: Markdown · Mayús+clic: CSV
panel-export-done = Referencias copiadas
panel-search-placeholder = Filtrar referencias…
panel-cached = en caché
row-api-only-tip = Encontrada solo en línea: no coincide con ninguna entrada impresa en el PDF

citations-count-suffix = citas
citations-load-more = Cargar más
citations-load = Cargar artículos que lo citan

related-count-suffix = artículos relacionados
related-refresh = Actualizar
related-search-placeholder = Filtrar artículos relacionados…
related-refresh-tip = Obtener recomendaciones nuevas
related-manual = Vinculado en Zotero
related-manual-tip = Una relación manual existente, no una recomendación algorítmica.
related-source-rank = { $source } #{ $rank }
related-ranking = Recomendaciones combinadas · { $sources }
related-ranking-tip = Combina las posiciones en las listas de las fuentes mediante fusión de rangos recíprocos. Estas posiciones y el orden resultante no son probabilidades de similitud ni una medida de la calidad de la evidencia. El número de citas no influye.
related-loading-more = Cargando otras fuentes · { $sources }
related-partial = Recomendaciones parciales · { $sources }
related-no-identifier = Añade un DOI, PMID o identificador de arXiv para obtener recomendaciones en línea.

graph-loading = Creando el grafo de citas…
graph-unavailable = Grafo de citas no disponible. Comprueba el DOI / PMID o inténtalo de nuevo.
graph-rebuild = Reconstruir

menu-references =
    .label = Referencias
menu-fetch-refs =
    .label = Obtener y guardar referencias en caché
menu-import-refs =
    .label = Importar todas las referencias
menu-copy-refs =
    .label = Copiar referencias

graph-legend-origin = este artículo
graph-legend-reference = referencias
graph-legend-citation = trabajos que citan
graph-legend-related = recomendaciones de OpenAlex
graph-legend-hint = Nodos rellenos: en la biblioteca · Flechas: cita
graph-legend-edge-tip = Nodos rellenos: en tu biblioteca. Flechas: trabajo que cita → trabajo citado. Líneas discontinuas: recomendaciones de OpenAlex, no citas confirmadas. Líneas finas: acoplamiento bibliográfico (referencias compartidas).

import-confirm = ¿Importar { $count } referencias a tu biblioteca y relacionarlas con este elemento? Los adjuntos se descargan según tu configuración de Zotero. Haz clic en la ventana de progreso para detener la importación.
import-cancel-hint = Haz clic aquí para detener
import-stopping = Deteniendo: se termina la referencia actual…
import-cancelled = Detenido: { $ok } importadas, { $left } sin tocar
import-finished = Importadas y relacionadas: { $ok }
import-failed = No se pudieron importar: { $count }
import-failed-more = … y { $count } más

row-tip = Clic: copiar · Mantener: editar · Ctrl/⌘+clic: localizar en la biblioteca o abrir en línea · Pasar el ratón: detalles
row-tip-readonly = Clic: copiar · Ctrl/⌘+clic: localizar en la biblioteca o abrir en línea · Pasar el ratón: detalles
row-import-tip = Importar a la biblioteca y relacionar con este elemento · Ctrl/⌘+clic: elegir colección
row-relate-tip = Relacionar el elemento existente de la biblioteca · Ctrl/⌘+clic: elegir colección
row-unlink-tip = Quitar la relación (el elemento permanece en tu biblioteca)
row-details = Detalles
row-details-tip = Abrir detalles · Alt+Intro desde la cita · Escape para volver
retracted-badge = RETRACTADO
retracted-tip = Marcado como retractado por OpenAlex / PubMed
retracted-import-confirm = Este trabajo está marcado como RETRACTADO. ¿Importarlo de todos modos?
citations-filter-placeholder = Filtrar trabajos que citan…
graph-menu-import = Importar a la biblioteca y relacionar
graph-menu-locate = Mostrar en la biblioteca
graph-menu-open-doi = Abrir DOI
graph-menu-pubmed = Abrir en PubMed
graph-menu-scholar = Buscar en Google Scholar
graph-menu-copy = Copiar cita
graph-menu-recenter = Centrar el grafo en este trabajo
graph-back-home = volver a este elemento
graph-centered-on = Grafo centrado en
popup-import = + Importar

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Veces citado ({ $source })
tag-refcount-tip = Número de referencias ({ $source })
tag-download-tip = Número de descargas en CNKI
tag-oa-tip = Acceso abierto ({ $status })
tag-oa-pdf-tip = Texto completo en PDF de acceso abierto
tag-scholar-tip = Buscar este título en Google Scholar
tag-pubmed-search-tip = Buscar este título en PubMed
popup-untitled = Referencia

# source-badge tooltips
source-tip-pdf = Extraído de la capa de texto del PDF
source-tip-crossref = Crossref — metadatos de la agencia oficial de registro de DOI
source-tip-semanticscholar = Semantic Scholar — herramienta de investigación con IA del Allen Institute for AI
source-tip-openalex = OpenAlex — catálogo totalmente abierto de trabajos académicos
source-tip-pubmed = PubMed — bibliografía biomédica de la NLM
source-tip-unpaywall = Unpaywall — estado de acceso abierto
source-tip-readpaper = ReadPaper — plataforma de lectura de artículos
source-tip-connectedpapers = Connected Papers — exploración visual de artículos académicos
source-tip-cnki = CNKI — Infraestructura Nacional del Conocimiento de China
source-tip-arxiv = arXiv — archivo de preprints de acceso abierto
source-tip-zotero = Esta referencia está en tu biblioteca de Zotero

# progress-window headlines / lines
progress-refs = Referencias
progress-refs-local = [Local] Referencias
progress-refs-pending = [Pendiente] Referencias
progress-refs-done = [Listo] Referencias
progress-refs-fail = [Error] Referencias
progress-searching-url = Buscando URL
progress-no-url = No se encontró ninguna URL
progress-importing = Importando referencia
progress-import-done = [Listo] Importación
progress-import-fail = [Error] Importación
progress-unlinking = Quitando relación
progress-unlinked = Quitada
panel-requesting-source = Solicitando referencias de { $source }…
importer-search-doi = Buscando DOI
importer-importing = Importando
importer-create = Creando elemento
parser-read-text = Leer texto
parser-analyze = Analizar diseño
parser-review = Revisando los límites de las referencias…
parser-done = Listo
graph-status-lookup = Buscando el trabajo en OpenAlex…
graph-status-refs = Cargando { $count } referencias…
graph-status-citing = Cargando trabajos que citan…
graph-status-related = Cargando trabajos relacionados…
graph-status-match = Comparando con tu biblioteca…
graph-status-edges = Creando conexiones…
graph-status-ready = Grafo listo: { $nodes } nodos, { $edges } conexiones

panel-clear-search = Borrar filtro
panel-no-matches = Ningún artículo coincide con este filtro. Prueba con menos palabras clave.
panel-loading = Cargando referencias…
panel-ready = Actualiza para cargar las referencias de este artículo.
panel-empty = No se encontraron referencias. Abre el PDF o comprueba el DOI, PMID o identificador de arXiv del elemento y actualiza.
panel-not-found = Ninguna fuente en línea incluye las referencias de este elemento. Comprueba sus identificadores o abre el PDF y actualiza.
panel-not-found-pdf = No se encontró una lista de referencias ni en el PDF ni en línea.
panel-load-failed = No se pudieron cargar los resultados. Inténtalo de nuevo.
panel-retry = Reintentar
panel-refresh = Actualizar
panel-check-boundaries = Resultados parciales. Comprueba los límites de las referencias.
panel-review-failed = La revisión no pudo terminar. Se conservan los resultados locales.
panel-edits-preserved = Se conservó tu lista editada: algunas citas no se pudieron emparejar tras actualizar
panel-actions = Más
panel-fetch-fresh = Volver a obtener · omitir la caché
panel-from-page = Analizar desde la página actual del PDF
panel-export-text = Copiar lista como texto sin formato
panel-export-markdown = Copiar lista como Markdown
panel-export-csv = Copiar lista como CSV
citations-empty = Esta fuente no devolvió artículos que citen este elemento.
citations-ready = Usa el botón de abajo para obtener los artículos que citan este elemento.
panel-partial = Resultados parciales
panel-pdf-pending = Resultados disponibles · El PDF aún se está cargando
related-empty = Aún no hay artículos relacionados. Actualiza para buscar recomendaciones.
related-empty-result = No hay recomendaciones de estas fuentes.
related-partial-empty = La fuente que respondió no devolvió recomendaciones; las demás no están disponibles.
popup-detail-label = Detalles de la referencia
popup-translate-failed = Error al traducir
popup-publication-label = Publicación
popup-notes-label = Notas
popup-abstract-label = Resumen
popup-citation-label = Cita original
popup-copy = Copiar
popup-copy-tip = Copiar el texto completo
popup-translate = Traducir
popup-translating = Traduciendo…
popup-original = Original
popup-sources-label = Fuentes
graph-nodes = nodos
popup-first-authors-label = Primer autor
popup-corresponding-authors-label = Autor de correspondencia
popup-link-pdf = Texto completo
popup-fulltext-tip = Abrir el texto completo disponible
popup-link-doi = Página del artículo
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Ver en Zotero
popup-open-reader = Abrir en el lector de Zotero
popup-cited-count = Citado { $count } veces
popup-reference-count = { $count } referencias
popup-first-listed-author-label = Primero de la lista
popup-last-listed-author-label = Último de la lista
popup-cofirst-authors-label = Primeros autores conjuntos
popup-cocorresponding-authors-label = Correspondencia conjunta
popup-abstract-source = Resumen de { $source }

popup-rank = Métricas de la revista
panel-help = Consejos rápidos
panel-help-close = Cerrar consejos rápidos
panel-help-body = Clic para copiar · Mantener para editar · Pasar el ratón para ver detalles
    { $key } + clic para localizar en la biblioteca o abrir en línea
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
row-cited = Cited by { $count }
row-unnamed = Title not recognized, shown as printed
row-online-only = Found online only, not in the PDF: { $count }
row-working = Working…
row-held = In your library
row-link = Relate to this paper
row-copy = Copy citation
row-more = More actions
row-edit = Correct this citation
row-edit-hint = Enter to save, Esc to cancel
reading-unread = Unread
reading-to-read = To read
reading-reading = Reading
reading-read = Read
reading-not-reading = Not reading

# what can be done
do-add =
    { $count ->
        [1] Add to library
       *[other] Add { $count } papers to library
    }
do-add-linked =
    { $count ->
        [1] Add to library and relate
       *[other] Add { $count } papers and relate them
    }
do-collection = Add to collection
do-open-pdf = Open PDF
do-reveal = Show in library
do-unlink =
    { $count ->
        [1] Remove relation
       *[other] Remove { $count } relations
    }
do-follow = Follow its citations
do-find-entry = Show no. { $number } in the PDF
do-open-page = Open web page
do-copy =
    { $count ->
        [1] Copy citation
       *[other] Copy { $count } citations
    }
do-correct = Correct this citation…

# notices
search-clear = Clear search
notice-close = Dismiss
notice-elsewhere = “{ $paper }”: { $text }
busy-adding = Adding to library { $done } / { $total }
busy-stopping = Stopping after this paper
busy-undo = Undoing
busy-page = Looking for its web page
stop = Stop
undo = Undo
retry = Try again
search-scholar = Search Google Scholar
done-added =
    { $count ->
        [1] Added { $name }
       *[other] Added { $count } papers
    }
done-added-linked =
    { $count ->
        [1] Added and related { $name }
       *[other] Added and related { $count } papers
    }
done-linked =
    { $count ->
        [1] Related { $name }
       *[other] Related { $count } papers
    }
done-unlinked =
    { $count ->
        [1] Removed the relation to { $name }
       *[other] Removed { $count } relations
    }
done-partly = { $added } added, { $failed } failed
done-stopped = Stopped: { $added } added, { $left } left
show-failed = Show these { $count }
failed-add =
    { $count ->
        [1] Could not add { $name }
       *[other] Could not add any of the { $count } papers
    }
failed-page = No web page found for { $name }
failed-action = That did not work. Please try again.

# asked before many papers are added at once
confirm-add-title = Add { $count } papers to your library?
confirm-add-yes = Add { $count } papers
confirm-add =
    { $collections ->
        [0] They are not filed in any collection.
        [1] They go into “{ $collection }”.
       *[other] They go into { $collections } collections.
    }
confirm-add-linked =
    { $collections ->
        [0] They are related to this paper.
        [1] They go into “{ $collection }” and are related to this paper.
       *[other] They go into the { $collections } collections of this paper and are related to it.
    }
confirm-add-files = PDFs are downloaded according to your Zotero settings. You can stop at any time; what was added stays.
confirm-add-retracted = Retracted among them: { $count }.
