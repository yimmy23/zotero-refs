panel-api-fail = Веб-API не вернули ссылок
panel-copy-all-done = Все ссылки скопированы
panel-parsing = Разбор PDF…
panel-requesting = Загрузка ссылок…

related-manual = Связано в Zotero
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = Список литературы
menu-fetch-refs =
    .label = Загрузить ссылки и сохранить в кэше
menu-import-refs =
    .label = Импортировать все ссылки
menu-copy-refs =
    .label = Копировать ссылки

import-confirm = Импортировать ссылки ({ $count }) в библиотеку и связать их с этим элементом? Вложения загружаются согласно настройкам Zotero. Чтобы остановить, щёлкните окно хода выполнения.
import-cancel-hint = Щёлкните здесь, чтобы остановить
import-stopping = Остановка — завершается обработка текущей ссылки…
import-cancelled = Остановлено — импортировано: { $ok }, не обработано: { $left }
import-finished = Импортировано и связано: { $ok }
import-failed = Не удалось импортировать: { $count }
import-failed-more = … и ещё { $count }

retracted-badge = Отозвана
retracted-tip = Отмечена как отозванная в OpenAlex / PubMed
retracted-import-confirm = Эта работа отмечена как отозванная. Всё равно импортировать?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Число цитирований ({ $source })
tag-refcount-tip = Число ссылок ({ $source })

# progress-window headlines / lines
progress-refs = Список литературы
progress-refs-done = [Готово] Ссылки
panel-requesting-source = Загрузка ссылок из { $source }…
importer-search-doi = Поиск DOI
importer-importing = Импорт
importer-create = Создание элемента
parser-read-text = Чтение текста
parser-analyze = Анализ вёрстки
parser-review = Проверка границ ссылок…
parser-done = Готово

panel-partial = Неполные результаты
popup-detail-label = Сведения о ссылке
popup-translate-failed = Не удалось перевести
popup-abstract-label = Аннотация
popup-citation-label = Исходная ссылка
popup-copy = Копировать
popup-translate = Перевести
popup-translating = Перевод…
popup-original = Оригинал
popup-corresponding-authors-label = Автор для переписки
popup-link-pdf = Полный текст
popup-link-doi = Страница статьи
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Последний в списке авторов
popup-cofirst-authors-label = Равный вклад первых авторов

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
do-copy-words = Copy selected text
do-correct = Correct this citation…

# notices
search-clear = Clear search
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

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Citation Trail
item-section-trail-sidenav-tooltip =
    .tooltiptext = Citation trail
section-refresh =
    .tooltiptext = Read again
section-more =
    .tooltiptext = More
trail = Citation trail
tab-references = References
tab-citations = Cited by
tab-related = Related
search = Search
sort = Sort and filter
close = Close
settings = Settings…
how-to = How to use
how-to-text = Click for details, double-click to open, right-click for everything else. With the keyboard: Space for details, Enter to open, / to search.

# sort and filter
order-printed = As printed
order-usual = Usual order
order-mentioned = Most mentioned here first
order-cited = Most cited first
order-newest = Newest first
only-absent = Only papers not in the library
only-held = Only papers in the library
only-reviews = Only reviews
clear-filter = Clear filter
search-list = Search these { $count }
search-citations = Search all { $count }
search-papers = Search titles and abstracts

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Add all to library
       *[other] Add all to library ({ $count })…
    }
do-copy-list = Copy the whole list
do-copy-shown = Copy the { $count } shown
copy-text = Plain text
copy-markdown = Markdown
copy-csv = CSV
done-copied =
    { $count ->
        [one] 1 citation copied
       *[other] { $count } citations copied
    }
do-reread-references = Read PDF and web again
do-reread-citations = Look up citing papers again
do-reread-related = Get recommendations again
do-read-page = Read backwards from the current PDF page

# the line below a list
foot-shown = Showing { $shown } of { $total }
show-all = Show all
foot-seen = Showing { $seen }
foot-seen-of = Showing { $seen } of { $total }
foot-all = { $seen } in all
foot-seen-some =
    { $total ->
        [0] { $shown } of the { $seen } seen so far
       *[other] { $shown } of the first { $seen }, { $total } in all
    }
show-more = Show { $count } more
show-more-unknown = Show more
busy-more = Loading…
foot-no-id = Add a DOI to get recommendations, too
foot-silent = No answer from { $source }
related-own = Related in Zotero
related-tip = What both sources recommend comes first. The order says nothing about how similar or how good a paper is.

# what is going on and what went wrong
busy-pdf = Reading the PDF; this is what the web has
busy-references = Reading references
busy-citations = Looking up who cites this paper
busy-related = Getting recommendations
failed-references = Some online sources did not answer. This is what is known so far.
failed-citations = No connection. The rest is still missing.
failed-related = The sources of recommendations did not answer
note-partial = This list is not complete yet
note-unsure = Some entries may be split wrongly. Please compare them with the PDF.
note-unreviewed = The AI check did not finish. These are the entries as read on this computer.
note-kept = Your corrections do not match the new result, so the list was kept as it was

# when there is nothing to show
read-now = Read now
fill-in-doi = Fill in the DOI
blank-unmatched = No matching papers
blank-unmatched-words = None of these { $count } matches “{ $words }”.
blank-unmatched-citations = No paper that cites this one matches “{ $words }”.
blank-only-held = None of these { $count } is in your library yet.
blank-only-absent = All of these { $count } are in your library.
blank-only-reviews = No review was found among the papers that cite this one.
blank-references = References not read yet
blank-references-hint = The PDF is read first if it is open, then the online sources.
blank-offline = Online sources cannot be reached
blank-offline-hint = Check your connection and try again.
blank-offline-pdf = It works offline, too: open the PDF, and they are read from the paper.
blank-nowhere = No references found
blank-nowhere-hint = Neither the PDF nor the web has them. If every chapter has its own list, go to the last page of one first.
blank-not-online = No online source has its references
blank-open-pdf = Open the PDF, and they are read from the paper.
blank-add-pdf = Add the PDF and open it, and they are read from the paper.
blank-no-id-references = Its references cannot be looked up yet
blank-no-id-or-pdf = Add a DOI, PMID or arXiv ID, or attach the PDF.
blank-no-id = Add a DOI, PMID or arXiv ID to look it up.
blank-no-id-citations = Without a DOI, citing papers cannot be found
blank-no-id-related = Without a DOI, nothing can be recommended
blank-citations = Citing papers not looked up yet
blank-citations-hint = OpenAlex is asked first, then Semantic Scholar if it has no answer.
blank-offline-citations = No connection, so citing papers are unknown
blank-uncited = No citing papers found
blank-uncited-hint = As far as { $source } knows.
blank-related = No recommendations yet
blank-related-hint = They come from OpenAlex and Semantic Scholar.
blank-offline-related = No connection, so no recommendations
blank-unrelated = Nothing recommended

# details of a paper
card-authors = { $names } et al.
card-translate-tip = { $key } + click to translate the title
card-cited =
    { $count ->
        [one] citation
       *[other] citations
    }
card-references =
    { $count ->
        [one] reference
       *[other] references
    }
card-asking = Looking for the abstract…
card-from = From { $source }
card-link = Relate
card-page = Page { $page }
