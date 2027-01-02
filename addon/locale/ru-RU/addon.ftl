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
popup-abstract-label = Аннотация
popup-citation-label = Исходная ссылка
popup-copy = Копировать
popup-translate = Перевести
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
row-cited = Цитирований: { $count }
row-unnamed = Название не распознано, показано как в тексте
row-online-only = Найдено только в сети, не в PDF: { $count }
row-working = Выполняется…
row-held = В вашей библиотеке
row-link = Связать с этой работой
row-copy = Копировать ссылку
row-more = Другие действия
row-edit = Исправить эту ссылку
row-edit-hint = Enter — сохранить, Esc — отменить
row-mentions = Упоминаний в этой работе: { $count }
row-within = Цитируют в вашей библиотеке: { $count }
reading-unread = Не прочитано
reading-to-read = К прочтению
reading-reading = Читаю
reading-read = Прочитано
reading-not-reading = Не буду читать

# what can be done
do-add =
    { $count ->
        [1] Добавить в библиотеку
       *[other] Добавить в библиотеку ({ $count })
    }
do-add-linked =
    { $count ->
        [1] Добавить в библиотеку и связать
       *[other] Добавить в библиотеку и связать ({ $count })
    }
do-collection = Добавить в коллекцию
do-open-pdf = Открыть PDF
do-read-pdf = Прочитать PDF
do-reveal = Показать в библиотеке
do-unlink =
    { $count ->
        [1] Удалить связь
       *[other] Удалить связи ({ $count })
    }
do-follow = Перейти к её цитированиям
do-find-entry = Показать № { $number } в PDF
do-open-page = Открыть веб-страницу
do-copy =
    { $count ->
        [1] Копировать ссылку
       *[other] Копировать ссылки ({ $count })
    }
do-copy-words = Копировать выделенный текст
do-correct = Исправить эту ссылку…

# notices
search-clear = Очистить поиск
notice-elsewhere = «{ $paper }»: { $text }
busy-adding = Добавление в библиотеку: { $done } / { $total }
busy-stopping = Остановка после этой работы
busy-undo = Отмена
busy-page = Поиск веб-страницы
stop = Остановить
undo = Отменить
retry = Повторить
search-scholar = Искать в Google Scholar
done-added =
    { $count ->
        [1] Добавлено: { $name }
       *[other] Добавлено работ: { $count }
    }
done-added-linked =
    { $count ->
        [1] Добавлено и связано: { $name }
       *[other] Добавлено и связано работ: { $count }
    }
done-linked =
    { $count ->
        [1] Связано: { $name }
       *[other] Связано работ: { $count }
    }
done-unlinked =
    { $count ->
        [1] Связь удалена: { $name }
       *[other] Удалено связей: { $count }
    }
done-partly = Добавлено: { $added }, не удалось: { $failed }
done-stopped = Остановлено. Добавлено: { $added }, осталось: { $left }
show-failed = Показать эти работы ({ $count })
failed-add =
    { $count ->
        [1] Не удалось добавить: { $name }
       *[other] Не удалось добавить ни одной работы из { $count }
    }
failed-page = Веб-страница не найдена: { $name }
failed-action = Не получилось. Попробуйте ещё раз.
failed-because = { $text }: { $reason }
failed-verification = CNKI требует проверку. Повторите попытку через несколько минут.

# asked before many papers are added at once
confirm-add-title = Добавить работы в библиотеку ({ $count })?
confirm-add-yes = Добавить ({ $count })
confirm-add =
    { $collections ->
        [0] Они не попадут ни в одну коллекцию.
        [1] Они попадут в «{ $collection }».
       *[other] Коллекций, в которые они попадут: { $collections }.
    }
confirm-add-linked =
    { $collections ->
        [0] Они будут связаны с этой работой.
        [1] Они попадут в «{ $collection }» и будут связаны с этой работой.
       *[other] Они попадут во все коллекции этой работы ({ $collections }) и будут связаны с ней.
    }
confirm-add-files = PDF загружаются согласно настройкам Zotero. Можно остановить в любой момент; уже добавленное останется.
confirm-add-retracted = Из них отозвано: { $count }.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Связи цитирования
item-section-trail-sidenav-tooltip =
    .tooltiptext = Связи цитирования
section-refresh =
    .tooltiptext = Прочитать заново
section-more =
    .tooltiptext = Ещё
trail = Связи цитирования
tab-references = Литература
tab-citations = Цитируют
tab-related = Рекомендации
search = Поиск
sort = Сортировка и фильтр
close = Закрыть
settings = Настройки…
compact = Компактный список
loose = Исправления без записи ({ $count })
loose-use =
    { $number ->
        [0] Применить к выбранной записи
       *[other] Применить к записи { $number }
    }
loose-delete = Удалить это исправление
how-to = Как пользоваться
how-to-text = Щелчок — подробности, двойной щелчок — открыть, правая кнопка — всё остальное. С клавиатуры: пробел — подробности, Enter — открыть, / — поиск.

# sort and filter
order-printed = Как в тексте
order-usual = Обычный порядок
order-mentioned = Сначала чаще упоминаемые здесь
order-cited = Сначала самые цитируемые
order-newest = Сначала новые
only-absent = Только работы не из библиотеки
only-held = Только работы из библиотеки
only-reviews = Только обзоры
clear-filter = Сбросить фильтр
search-list = Искать среди этих { $count }
search-citations = Искать среди всех { $count }
search-papers = Искать в названиях и аннотациях

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Добавить всё в библиотеку
       *[other] Добавить всё в библиотеку ({ $count })…
    }
do-copy-list = Копировать весь список
do-copy-shown = Копировать показанное ({ $count })
copy-text = Простой текст
copy-markdown = Markdown
copy-csv = CSV
done-copied = Скопировано ссылок: { $count }
do-reread-references = Заново прочитать PDF и сеть
do-reread-citations = Заново найти цитирующие работы
do-reread-related = Заново получить рекомендации
do-read-page = Читать назад от текущей страницы PDF

# the line below a list
foot-shown = Показано { $shown } из { $total }
show-all = Показать все
foot-seen = Показано: { $seen }
foot-seen-of = Показано { $seen } из { $total }
foot-all = Всего: { $seen }
foot-seen-some =
    { $total ->
        [0] { $shown } из { $seen } просмотренных
       *[other] { $shown } из первых { $seen }, всего { $total }
    }
show-more = Показать ещё { $count }
show-more-unknown = Показать ещё
busy-more = Загрузка…
foot-no-id = Добавьте DOI, чтобы получать и рекомендации
foot-silent = Нет ответа от { $source }
related-own = Связано в Zotero
cited-own = В вашей библиотеке ({ $count })
cited-online = Найдено в сети
related-tip = Сначала идёт то, что рекомендуют оба источника. Порядок не говорит ни о сходстве, ни о качестве работы.

# what is going on and what went wrong
busy-pdf = PDF читается, пока показаны данные из сети
busy-references = Чтение списка литературы
busy-citations = Поиск работ, цитирующих эту
busy-related = Получение рекомендаций
failed-references = Некоторые источники в сети не ответили. Показано то, что известно на данный момент.
failed-citations = Нет соединения. Остальное пока не получено.
failed-related = Источники рекомендаций не ответили
note-partial = Этот список ещё не полон
note-unsure = Некоторые записи могли быть разделены неверно. Сверьте их с PDF.
note-unreviewed = Проверка ИИ не завершена. Показаны записи, прочитанные на этом компьютере.
note-loose = Исправления, которым нет записи в этом списке: { $count }. Они находятся в меню «Ещё».
note-unsaved = Исправление не сохранено: файл { $file } недоступен для записи или создан более новой версией Refs.

# when there is nothing to show
read-now = Прочитать сейчас
fill-in-doi = Указать DOI
blank-unmatched = Подходящих работ нет
blank-unmatched-words = Среди этих { $count } нет совпадений с «{ $words }».
blank-unmatched-citations = Среди работ, цитирующих эту, нет совпадений с «{ $words }».
blank-only-held = Из этих { $count } в вашей библиотеке пока нет ни одной.
blank-only-absent = Все эти { $count } есть в вашей библиотеке.
blank-only-reviews = Среди работ, цитирующих эту, обзоров не найдено.
blank-references = Список литературы ещё не прочитан
blank-references-hint = Сначала читается PDF, затем опрашиваются источники в сети.
blank-offline = Источники в сети недоступны
blank-offline-hint = Проверьте соединение и попробуйте ещё раз.
blank-nowhere = Список литературы не найден
blank-nowhere-hint = Его нет ни в PDF, ни в сети. Если у каждой главы свой список, сначала перейдите на последнюю страницу одного из них.
blank-not-online = В сети нет списка литературы этой работы
blank-open-pdf = Откройте PDF, и список будет прочитан из работы.
blank-read-pdf = Его можно прочитать из PDF, не открывая файл.
blank-add-pdf = Приложите PDF, и список можно будет прочитать из работы.
blank-no-id-references = Список литературы пока нельзя найти
blank-no-id-or-pdf = Добавьте DOI, PMID или arXiv ID либо приложите PDF.
blank-no-id = Добавьте DOI, PMID или arXiv ID для поиска.
blank-no-id-citations = Без DOI цитирующие работы не найти
blank-no-id-related = Без DOI рекомендаций не получить
blank-citations = Цитирующие работы ещё не искали
blank-citations-hint = Сначала опрашивается OpenAlex, затем Semantic Scholar, если ответа нет.
blank-offline-citations = Нет соединения, цитирующие работы неизвестны
blank-uncited = Цитирующих работ не найдено
blank-uncited-hint = По данным { $source }.
blank-related = Рекомендаций пока нет
blank-related-hint = Их дают OpenAlex и Semantic Scholar.
blank-offline-related = Нет соединения, поэтому нет рекомендаций
blank-unrelated = Ничего не рекомендовано

# details of a paper
card-authors = { $names } и др.
card-mentions = В тексте: { $count }
card-within = В библиотеке: { $count }
card-first = 1-й
card-corresponding = Корр.
card-last = Посл.
card-translate-title = Перевести название
card-translating-title = Перевод названия…
card-translated-by = Перевод: { $source }
card-translate-tip = { $key } + щелчок — перевести название, скрыть или показать перевод
card-unfold = Показать всё, ещё строк: { $count }
card-fold = Свернуть
translate-microsoft = Microsoft Translator
translate-waiting = Ожидание ответа: { $source }, { $seconds } с
translate-thinking = { $source } готовит перевод, { $seconds } с
translate-receiving = { $source } переводит: символов { $count }, { $seconds } с
translate-slow = { $source } пока ничего не прислал, { $seconds } с
translate-stalled = { $source } не присылает нового уже { $seconds } с, символов пока: { $count }
translate-swapped = Первая служба не дала перевода, поэтому использован { $source }.
translate-same = Текст уже на этом языке.
translate-stopped = Перевод остановлен.
translate-busy = Служба перевода занята. Повторите попытку позже.
translate-failed = Не переведено. Проверьте соединение или выберите другую службу.
translate-stop = Остановить
translate-switch = Использовать Microsoft Translator
translate-again = Перевести заново
translate-with = Перевести через { $source }
card-notes =
    { $count ->
        [one] { $count } аннотация
        [few] { $count } аннотации
       *[other] { $count } аннотаций
    }
card-asking = Поиск аннотации к статье…
card-from = Источник: { $source }
card-link = Связать
trail-back = Вернуться к предыдущей работе
trail-empty = Работа ещё не выбрана
trail-empty-hint = Выберите работу в библиотеке, чтобы увидеть, на что она опирается и кто её цитирует.
trail-held = В вашей библиотеке
trail-absent = Нет в вашей библиотеке
trail-view = Вид
trail-stars = Звёздная карта
trail-arcs = Дуги
trail-axis = Цитирования
trail-size-links = Чем крупнее точка, тем больше работ здесь её цитирует
trail-size-mentions = Чем крупнее точка, тем чаще она упоминается в тексте
trail-arc = Каждая дуга — одна ссылка
trail-linked = цитирований здесь: { $count }
trail-uncounted = число цитирований неизвестно
trail-ask-links = Узнать, кто кого цитирует
trail-drag = Протяните, чтобы видеть только часть лет
trail-years = Только { $years } · Показать все годы
trail-undated = Без года, только в таблице: { $count }
trail-citers =
    { $count ->
        [0] Никакая другая работа в вашей библиотеке её не цитирует
       *[other] Цитируют в вашей библиотеке: { $count }
    }
trail-read = Прочитано списков: { $count }
section-trail =
    .tooltiptext = Связи цитирования
blank-years = Среди этих { $count } нет работ за выбранные годы.
snow-wish = С Новым годом
snow-hint = Похлопайте меня
snow-off = Убрать зимний сюрприз
