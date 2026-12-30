item-section-references-head-text =
    .label = Список литературы
item-section-references-sidenav-tooltip =
    .tooltiptext = Список литературы
item-section-citations-head-text =
    .label = Цитируется в
item-section-citations-sidenav-tooltip =
    .tooltiptext = Работы, цитирующие этот элемент
item-section-related-head-text =
    .label = Рекомендуемые статьи
item-section-related-sidenav-tooltip =
    .tooltiptext = Рекомендуемые статьи
item-section-graph-head-text =
    .label = Граф цитирования
item-section-graph-sidenav-tooltip =
    .tooltiptext = Граф цитирования этого элемента

panel-count-suffix = ссылок на литературу
panel-no-source = Нет источника ссылок: откройте PDF в программе чтения или добавьте к элементу DOI / arXiv / PMID
panel-api-fail = Веб-API не вернули ссылок
panel-copy-all-done = Все ссылки скопированы
panel-copy-all-tip = Двойной щелчок — скопировать все ссылки
panel-refresh-tip = Щелчок: обновить · Долгое нажатие: загрузить без кэша · Ctrl+щелчок: разобрать с текущей страницы (диссертации)
panel-parsing = Разбор PDF…
panel-requesting = Загрузка ссылок…
panel-copied = Скопировано
popup-source-local = Локально (разобрано из текста ссылки)
panel-import-all = Импортировать все
panel-import-all-tip = Импортировать все (или отфильтрованные) ссылки в библиотеку и связать их с этим элементом
panel-export-tip = Копировать список — щелчок: простой текст · Ctrl+щелчок: Markdown · Shift+щелчок: CSV
panel-export-done = Ссылки скопированы
panel-search-placeholder = Фильтр ссылок…
panel-cached = Кэш
row-api-only-tip = Найдено только в сети — не соответствует ни одной записи в PDF

citations-count-suffix = цитирований
citations-load-more = Загрузить ещё
citations-load = Загрузить цитирующие статьи

related-count-suffix = связанных статей
related-refresh = Обновить
related-search-placeholder = Фильтр связанных статей…
related-refresh-tip = Получить новые рекомендации
related-manual = Связано в Zotero
related-manual-tip = Существующая связь, созданная вручную, а не рекомендация алгоритма.
related-source-rank = { $source } #{ $rank }
related-ranking = Сводные рекомендации · { $sources }
related-ranking-tip = Объединяет места в списках источников методом взаимных рангов. Места и порядок не означают вероятность сходства или качество доказательств. Число цитирований не учитывается.
related-loading-more = Загрузка других источников · { $sources }
related-partial = Часть рекомендаций · { $sources }
related-no-identifier = Добавьте DOI, PMID или идентификатор arXiv, чтобы увидеть рекомендации из сети.

graph-loading = Построение графа цитирования…
graph-unavailable = Граф цитирования недоступен. Проверьте DOI / PMID или повторите попытку.
graph-rebuild = Построить заново

menu-references =
    .label = Список литературы
menu-fetch-refs =
    .label = Загрузить ссылки и сохранить в кэше
menu-import-refs =
    .label = Импортировать все ссылки
menu-copy-refs =
    .label = Копировать ссылки

graph-legend-origin = Эта статья
graph-legend-reference = Ссылка
graph-legend-citation = Цитирует её
graph-legend-related = Рекомендация OpenAlex
graph-legend-hint = Закрашено: есть в библиотеке · Стрелка: цитирование
graph-legend-edge-tip = Закрашенный узел: есть в библиотеке. Стрелка: цитирующая работа → цитируемая. Пунктир: рекомендация OpenAlex (не подтверждённое цитирование). Тонкая линия: библиографическое сочетание (общие ссылки).

import-confirm = Импортировать ссылки ({ $count }) в библиотеку и связать их с этим элементом? Вложения загружаются согласно настройкам Zotero. Чтобы остановить, щёлкните окно хода выполнения.
import-cancel-hint = Щёлкните здесь, чтобы остановить
import-stopping = Остановка — завершается обработка текущей ссылки…
import-cancelled = Остановлено — импортировано: { $ok }, не обработано: { $left }
import-finished = Импортировано и связано: { $ok }
import-failed = Не удалось импортировать: { $count }
import-failed-more = … и ещё { $count }

row-tip = Щелчок: копировать · Долгое нажатие: изменить · Ctrl/⌘+щелчок: показать в библиотеке или открыть в сети · Наведение: подробности
row-tip-readonly = Щелчок: копировать · Ctrl/⌘+щелчок: показать в библиотеке или открыть в сети · Наведение: подробности
row-import-tip = Импортировать в библиотеку и связать с этим элементом · Ctrl/⌘+щелчок: выбрать коллекции
row-relate-tip = Связать с уже имеющимся в библиотеке элементом · Ctrl/⌘+щелчок: выбрать коллекции
row-unlink-tip = Удалить связь (элемент останется в библиотеке)
row-details = Подробности
row-details-tip = Открыть подробности · Alt+Enter на ссылке · Escape — назад
retracted-badge = Отозвана
retracted-tip = Отмечена как отозванная в OpenAlex / PubMed
retracted-import-confirm = Эта работа отмечена как отозванная. Всё равно импортировать?
citations-filter-placeholder = Фильтр цитирующих работ…
graph-menu-import = Импортировать в библиотеку и связать
graph-menu-locate = Показать в библиотеке
graph-menu-open-doi = Открыть DOI
graph-menu-pubmed = Открыть в PubMed
graph-menu-scholar = Искать в Google Scholar
graph-menu-copy = Копировать ссылку
graph-menu-recenter = Построить граф вокруг этой работы
graph-back-home = Вернуться к этому элементу
graph-centered-on = Центр графа:
popup-import = + Импорт

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Число цитирований ({ $source })
tag-refcount-tip = Число ссылок ({ $source })
tag-download-tip = Загрузки с CNKI
tag-oa-tip = Открытый доступ ({ $status })
tag-oa-pdf-tip = Полный текст PDF в открытом доступе
tag-scholar-tip = Искать это название в Google Scholar
tag-pubmed-search-tip = Искать это название в PubMed
popup-untitled = Ссылка

# source-badge tooltips
source-tip-pdf = Разобрано из текстового слоя PDF
source-tip-crossref = Crossref — метаданные официального агентства регистрации DOI
source-tip-semanticscholar = Semantic Scholar — исследовательский инструмент на основе ИИ от Allen Institute for AI
source-tip-openalex = OpenAlex — полностью открытый каталог научных работ
source-tip-pubmed = PubMed — биомедицинская литература NLM
source-tip-unpaywall = Unpaywall — сведения об открытом доступе
source-tip-readpaper = ReadPaper — платформа для чтения статей
source-tip-connectedpapers = Connected Papers — наглядный поиск научных статей
source-tip-cnki = CNKI — Национальная инфраструктура знаний Китая
source-tip-arxiv = arXiv — архив препринтов в открытом доступе
source-tip-zotero = Эта работа есть в библиотеке Zotero

# progress-window headlines / lines
progress-refs = Список литературы
progress-refs-local = [Локально] Ссылки
progress-refs-pending = [Ожидание] Ссылки
progress-refs-done = [Готово] Ссылки
progress-refs-fail = [Ошибка] Ссылки
progress-searching-url = Поиск URL
progress-no-url = URL не найден
progress-importing = Импорт ссылки…
progress-import-done = [Готово] Импорт
progress-import-fail = [Ошибка] Импорт
progress-unlinking = Удаление связи
progress-unlinked = Удалено
panel-requesting-source = Загрузка ссылок из { $source }…
importer-search-doi = Поиск DOI
importer-importing = Импорт
importer-create = Создание элемента
parser-read-text = Чтение текста
parser-analyze = Анализ вёрстки
parser-review = Проверка границ ссылок…
parser-done = Готово
graph-status-lookup = Поиск работы в OpenAlex…
graph-status-refs = Загрузка ссылок: { $count }…
graph-status-citing = Загрузка цитирующих работ…
graph-status-related = Загрузка связанных работ…
graph-status-match = Сопоставление с библиотекой…
graph-status-edges = Создание связей…
graph-status-ready = Граф готов: узлов — { $nodes }, связей — { $edges }

panel-clear-search = Очистить фильтр
panel-no-matches = Нет статей, подходящих под фильтр. Попробуйте меньше слов.
panel-loading = Загрузка ссылок…
panel-ready = Нажмите «Обновить», чтобы загрузить ссылки этой статьи.
panel-empty = Ссылки не найдены. Откройте PDF или проверьте DOI, PMID или идентификатор arXiv элемента, затем обновите.
panel-not-found = В онлайн-источниках нет списка литературы этого элемента. Проверьте идентификаторы или откройте PDF и обновите.
panel-not-found-pdf = Список литературы не найден ни в PDF, ни в онлайн-источниках.
panel-load-failed = Не удалось загрузить результаты. Повторите попытку.
panel-retry = Повторить
panel-refresh = Обновить
panel-check-boundaries = Неполные результаты. Проверьте границы ссылок.
panel-review-failed = Проверка не завершена. Локальные результаты сохранены.
panel-edits-preserved = Изменённый список сохранён: после обновления часть ссылок не удалось сопоставить
panel-actions = Другие действия
panel-fetch-fresh = Загрузить заново · без кэша
panel-from-page = Разобрать с текущей страницы PDF
panel-export-text = Копировать список как простой текст
panel-export-markdown = Копировать список как Markdown
panel-export-csv = Копировать список как CSV
citations-empty = Этот источник не вернул цитирующих работ.
citations-ready = Нажмите кнопку ниже, чтобы найти статьи, цитирующие этот элемент.
panel-partial = Неполные результаты
panel-pdf-pending = Ранее сохранённые результаты · загрузка PDF
related-empty = Связанных статей пока нет. Обновите, чтобы найти рекомендации.
related-empty-result = Эти источники не вернули рекомендаций.
related-partial-empty = Ответившие источники не дали рекомендаций; другие источники недоступны.
popup-detail-label = Сведения о ссылке
popup-translate-failed = Не удалось перевести
popup-publication-label = Публикация
popup-notes-label = Заметки
popup-abstract-label = Аннотация
popup-citation-label = Исходная ссылка
popup-copy = Копировать
popup-copy-tip = Копировать полный текст
popup-translate = Перевести
popup-translating = Перевод…
popup-original = Оригинал
popup-sources-label = Источники
graph-nodes = Узлы
popup-first-authors-label = Первый автор
popup-corresponding-authors-label = Автор для переписки
popup-link-pdf = Полный текст
popup-fulltext-tip = Открыть доступный полный текст
popup-link-doi = Страница статьи
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Показать в Zotero
popup-open-reader = Открыть в программе чтения Zotero
popup-cited-count = Цитирований: { $count }
popup-reference-count = Ссылок: { $count }
popup-first-listed-author-label = Первый в списке авторов
popup-last-listed-author-label = Последний в списке авторов
popup-cofirst-authors-label = Равный вклад первых авторов
popup-cocorresponding-authors-label = Равноправные авторы для переписки
popup-abstract-source = Аннотация: { $source }

popup-rank = Показатели журнала
panel-help = Подсказки по управлению
panel-help-close = Закрыть подсказки по управлению
panel-help-body = Щелчок — копировать · Долгое нажатие — изменить · Наведение — подробности
    { $key } + щелчок — показать в библиотеке или открыть в сети
api-pending = Ожидает сохранения
api-saved = Сохранено
api-unsaved = Не сохранено
api-unverified = Не проверен
api-testing = Проверка…
api-passed = Проверен
api-invalid = Ключ недействителен или доступ запрещён
api-limited = Достигнут предел частоты или квоты
api-configuration = Проверьте модель и адрес API
api-network = Не удалось подключиться. Повторите попытку позже.
api-unexpected = Неожиданный ответ. Проверьте настройки и формат вывода.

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
