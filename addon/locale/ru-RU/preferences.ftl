pref-autoRefresh =
    .label = Загружать ссылки автоматически при просмотре элемента
pref-notAutoRefreshItemTypes = Исключённые типы элементов
pref-preLoadingPageNum = Сколько последних страниц PDF загружать заранее
pref-savePDFReferences =
    .label = Кэшировать ссылки, разобранные из PDF
pref-saveAPIReferences =
    .label = Кэшировать ссылки, полученные из веб-API

pref-showPopup =
    .label = Показывать карточку при наведении на ссылку
pref-popupDelay = Задержка показа (мс)
pref-popupRemoveDelay = Задержка скрытия (мс)
pref-ctrlClickTranslate =
    .label = Предлагать в карточке перевод названий и аннотаций
pref-translateTitles =
    .label = Переводить название, когда указатель остановился
pref-translateService = Служба перевода
pref-translate-auto = Автоматически
pref-translate-plugin = Только Translate for Zotero
pref-translate-microsoft = Только Microsoft Translator
pref-translate-hint = Автоматически: названия отправляются в Microsoft Translator, а если он не справился, — в Google через Translate for Zotero. Оба бесплатны; служба, которая может стоить денег, используется только по щелчку. Аннотации отправляются в службу, выбранную в Translate for Zotero; если её нет или она не справилась, — в Microsoft, затем в Google. Названия переводятся сами, если установлен Translate for Zotero или Zotero работает на китайском, японском или корейском. Тогда в Microsoft отправляются текущее название и до 24 следующих в списке, а при неудаче текущее — в Google. Аннотации отправляются только по щелчку. Переводы хранятся на этом компьютере.

pref-group-reader = Ссылки в программе чтения PDF
pref-clickLink =
    .label = Alt / Option + щелчок по цитате или внутренней ссылке открывает её в разделённом окне
pref-clickLinkCmd = Направление разделения
pref-split-horizontally =
    .label = Горизонтально
pref-split-vertically =
    .label = Вертикально

pref-citationsPageSize = Цитирований на странице

pref-email = Контактный адрес эл. почты
pref-s2ApiKey = Ключ API Semantic Scholar (необязательно)
pref-cacheTTLHours = Срок хранения сетевого кэша (часы)

pref-group-cnki = CNKI 知网研学 (только для списков литературы CNKI)
pref-cnki-username = Имя пользователя
pref-cnki-password = Пароль

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = Разделы настроек
pref-nav-list = Список литературы
pref-nav-review = Проверка с ИИ
pref-nav-popup = Всплывающие карточки
pref-nav-accounts = Учётные записи
pref-types-hint = Используйте названия типов Zotero, например book, letter, note, thesis.
pref-reader-intro = Обычный щелчок выполняет переход внутри PDF. Щёлкните, удерживая Alt / Option, чтобы сохранить место чтения и открыть цель в разделённом окне. Предпросмотр цитат при наведении остаётся за Zotero.
pref-group-cache = Локальный кэш
pref-cache-hint = Действует для сетевых ответов этого сеанса; 0 отключает кэш. Сохранённые списки литературы управляются отдельно.
pref-email-hint = Отправляется только в Crossref: с адресом он отвечает быстрее. Оставьте пустым, чтобы ничего не отправлять.
pref-key-hint = Необязательно. С ключом Semantic Scholar предел запросов выше.
pref-cnki-hint = Используется только для списков литературы CNKI. Пароль хранится в хранилище паролей Zotero, а не в файле настроек. Изменение любого поля завершает сохранённый сеанс.

pref-openAlexApiKey = Ключ API OpenAlex (необязательно)
pref-openalex-hint = Без ключа дневная квота невелика. Бесплатный ключ её увеличивает.

pref-review-title = Проверка границ ссылок PDF с помощью ИИ
pref-review-intro = Если одна ссылка разбита на две или две слиты в одну, сетевая модель поможет определить, где начинается каждая. По умолчанию Refs разделяет ссылки локально.
pref-review-provider = Служба проверки
pref-review-off = Выкл. · только локально
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = API, совместимый с OpenAI
pref-review-setup-off = Если записи верны, оставьте проверку выключенной. Чтобы попробовать, выберите CLI, в котором вы уже вошли в систему, или укажите собственный ключ API.
pref-review-setup-codex = Выполните codex login в терминале. Сначала оставьте модель и путь пустыми. Ключ API здесь не нужен.
pref-review-setup-claude = Выполните claude auth login в терминале. Сначала оставьте модель и путь пустыми. Ключ API здесь не нужен.
pref-review-setup-openai = Введите идентификатор модели OpenAI и ключ API. Выберите модель с поддержкой Responses API и структурированного вывода.
pref-review-setup-anthropic = Введите идентификатор модели Anthropic и ключ API. Выберите модель с поддержкой Messages API и структурированного вывода.
pref-review-setup-compatible = Введите идентификатор модели и полный адрес API, чтобы стало доступно поле ключа. Служба должна поддерживать Chat Completions с JSON Schema.
pref-review-trigger = Выбрав службу, выделите статью с PDF. На вкладке «Литература» нажмите «Прочитать заново» рядом с названием раздела.
pref-review-outcome = «Проверка границ ссылок…» появляется, только когда Refs просит помочь с неясными границами. Сравните результат с PDF.
pref-review-model = Идентификатор модели
pref-review-model-cli = Необязательно. Оставьте пустым, чтобы использовать модель CLI по умолчанию.
pref-review-model-api = Обязательно. Используйте идентификатор, указанный поставщиком, и проверяйте его при смене службы.
pref-review-path = Исполняемый файл CLI
pref-review-path-hint = Оставьте пустым для автоматического поиска. Если файл не найден, введите полный путь к нему.
pref-review-endpoint = Адрес API
pref-review-endpoint-hint = Пример: https://api.example.com/v1/chat/completions
pref-review-endpoint-error = Введите полный HTTPS-адрес, заканчивающийся на /chat/completions. Уберите учётные данные, параметры запроса и косую черту в конце.
pref-review-key = Ключ API
pref-review-key-hint = Хранится в менеджере паролей Zotero отдельно для каждой службы или адреса. Чтобы удалить ключ, очистите поле и нажмите Tab.
pref-review-key-error = Zotero не удалось сохранить это изменение. Проверьте ключ и повторите попытку.
pref-review-hint = Для проверки отправляются только закодированные позиции, формы слов и знаки препинания. PDF и текст ссылок остаются на вашем устройстве. Каждое обновление может выполнить до двух запросов, которые расходуют квоту или оплачиваются. Если проверка не удалась, Refs сохраняет локальные результаты.
pref-review-help = Решение проблем и частые вопросы
pref-review-how-question = Как этим пользоваться?
pref-review-start-question = Почему не появляется сообщение о проверке?
pref-review-start-answer = Списки, загруженные автоматически, не проверяются с ИИ; проверку запускает только «Прочитать заново». Но и тогда списку с чёткой нумерацией она может не понадобиться.
pref-review-cli-question = Как найти исполняемый файл?
pref-review-cli-answer = В macOS или Linux выполните command -v codex или command -v claude. В Windows используйте where.exe codex или where.exe claude, затем выберите соответствующий файл .exe.
pref-review-api-question = Что делать, если проверка не завершается?
pref-review-api-answer = Проверьте вход в CLI. Для API проверьте идентификатор модели, ключ, квоту и поддержку JSON Schema. Совместимым службам нужен полный путь, включая часть после /v1.
pref-review-stop-question = Как отключить проверку или удалить ключ?
pref-review-stop-answer = При выборе «Выкл.» сохранённый ключ остаётся. Чтобы удалить его, выберите службу и адрес, очистите поле ключа и нажмите Tab, затем выберите «Выкл.».

pref-test-model = Проверить подключение
pref-test-key = Проверить ключ
pref-test-cost = Для проверки используется вымышленный пример; она может стоить небольшую сумму. Содержимое библиотеки не отправляется.
pref-snow =
    .label = Небольшой зимний сюрприз (общий с Zest)
