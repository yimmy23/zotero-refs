pref-autoRefresh =
    .label = 항목을 볼 때 참고문헌 자동으로 가져오기
pref-notAutoRefreshItemTypes = 제외할 항목 유형
pref-preLoadingPageNum = 미리 읽을 PDF 뒷부분 페이지 수
pref-savePDFReferences =
    .label = PDF에서 분석한 참고문헌을 캐시에 저장
pref-saveAPIReferences =
    .label = Web API에서 가져온 참고문헌을 캐시에 저장

pref-showPopup =
    .label = 참고문헌에 마우스를 올리면 카드 표시
pref-popupDelay = 표시 지연(ms)
pref-popupRemoveDelay = 숨김 지연(ms)
pref-ctrlClickTranslate =
    .label = 카드에서 제목과 초록 번역 제공
pref-translateTitles =
    .label = 포인터를 멈추면 제목 자동 번역
pref-translateService = 번역 서비스
pref-translate-auto = 자동
pref-translate-plugin = Translate for Zotero만 사용
pref-translate-microsoft = Microsoft 번역기만 사용
pref-translate-hint = 자동: 제목은 Microsoft 번역기로 보내고, 실패하면 Translate for Zotero의 Google 번역으로 보냅니다. 둘 다 무료이며, 비용이 들 수 있는 서비스는 클릭할 때만 사용합니다. 초록은 Translate for Zotero에서 선택한 서비스로 보내며, 플러그인이 없거나 실패하면 Microsoft 번역기, 그다음 Google 번역을 사용합니다. 제목은 Translate for Zotero가 설치되어 있거나 Zotero가 중국어, 일본어, 한국어일 때만 자동으로 번역됩니다. 이때 보고 있는 제목과 목록에서 이어지는 제목을 최대 24개까지 Microsoft로 보내며, 실패하면 보고 있는 제목을 Google로 보냅니다. 초록은 클릭할 때만 보냅니다. 번역문은 이 컴퓨터에 저장됩니다.

pref-group-reader = PDF 리더 링크
pref-clickLink =
    .label = 인용이나 내부 링크를 Alt / Option + 클릭하여 분할 화면에서 열기
pref-clickLinkCmd = 분할 방향
pref-split-horizontally =
    .label = 가로
pref-split-vertically =
    .label = 세로

pref-citationsPageSize = 페이지당 인용 수

pref-email = 연락용 이메일
pref-s2ApiKey = Semantic Scholar API 키(선택)
pref-cacheTTLHours = 네트워크 캐시 유지 시간(시간)

pref-group-cnki = CNKI 知网研学(CNKI 참고문헌 목록에만 사용)
pref-cnki-username = 사용자 이름
pref-cnki-password = 비밀번호

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = 설정 분류
pref-nav-list = 참고문헌
pref-nav-review = AI 확인
pref-nav-popup = 호버 카드
pref-nav-accounts = 계정
pref-types-hint = Zotero 유형 이름을 사용하세요. 예: book, letter, note, thesis.
pref-reader-intro = 일반 클릭은 PDF 안에서 이동합니다. Alt / Option을 누른 채 클릭하면 읽던 위치를 유지하면서 대상을 분할 화면에서 엽니다. 인용 호버 미리보기는 Zotero 기본 동작을 유지합니다.
pref-group-cache = 로컬 캐시
pref-cache-hint = 이 세션의 네트워크 응답에 적용됩니다. 0이면 비활성화됩니다. 저장된 참고문헌 목록은 따로 관리됩니다.
pref-email-hint = Crossref에만 전송되며, 주소가 있으면 더 빨리 응답합니다. 비워 두면 전송하지 않습니다.
pref-key-hint = 선택 사항입니다. Semantic Scholar 키를 사용하면 요청 한도가 늘어납니다.
pref-cnki-hint = CNKI 참고문헌 목록에만 사용합니다. 비밀번호는 설정 파일이 아니라 Zotero의 로그인 저장소에 보관됩니다. 어느 한 칸이라도 바꾸면 저장된 세션에서 로그아웃됩니다.

pref-openAlexApiKey = OpenAlex API 키(선택)
pref-openalex-hint = 키가 없으면 하루 할당량이 적습니다. 무료 키를 넣으면 늘어납니다.

pref-review-title = PDF 참고문헌 구분을 AI로 확인
pref-review-intro = 문헌 하나가 둘로 나뉘거나 두 문헌이 합쳐질 때, 온라인 모델이 각 문헌의 시작 위치를 판단할 수 있습니다. 기본적으로 Refs는 참고문헌을 로컬에서 나눕니다.
pref-review-provider = 확인 서비스
pref-review-off = 끔 · 로컬 분석만
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = OpenAI 호환 API
pref-review-setup-off = 항목이 올바르면 꺼진 상태로 두세요. 사용해 보려면 로그인된 CLI를 선택하거나 본인의 API 키를 사용하세요.
pref-review-setup-codex = 터미널에서 codex login을 실행하세요. 처음에는 모델과 경로를 비워 두세요. 여기에 API 키를 입력할 필요가 없습니다.
pref-review-setup-claude = 터미널에서 claude auth login을 실행하세요. 처음에는 모델과 경로를 비워 두세요. 여기에 API 키를 입력할 필요가 없습니다.
pref-review-setup-openai = OpenAI 모델 ID와 API 키를 입력하세요. Responses API와 구조화된 출력을 지원하는 모델을 선택하세요.
pref-review-setup-anthropic = Anthropic 모델 ID와 API 키를 입력하세요. Messages API와 구조화된 출력을 지원하는 모델을 선택하세요.
pref-review-setup-compatible = 모델 ID와 전체 엔드포인트를 입력하면 키 입력란이 활성화됩니다. 서비스가 JSON Schema를 사용하는 Chat Completions를 지원해야 합니다.
pref-review-trigger = 서비스를 선택한 뒤 PDF가 있는 논문을 선택하세요. “참고문헌”에서 섹션 제목 옆의 “다시 읽기”를 클릭하세요.
pref-review-outcome = “참고문헌 구분 확인 중…”은 Refs가 불확실한 구분의 확인을 요청할 때만 나타납니다. 결과를 PDF와 비교하세요.
pref-review-model = 모델 ID
pref-review-model-cli = 선택 사항입니다. 비워 두면 CLI의 기본 모델을 사용합니다.
pref-review-model-api = 필수입니다. 제공업체가 표시한 ID를 사용하고, 서비스를 바꾸면 다시 확인하세요.
pref-review-path = CLI 실행 파일
pref-review-path-hint = 비워 두면 자동으로 찾습니다. 찾지 못하면 실행 파일의 전체 경로를 입력하세요.
pref-review-endpoint = API 엔드포인트
pref-review-endpoint-hint = 예: https://api.example.com/v1/chat/completions
pref-review-endpoint-error = /chat/completions로 끝나는 전체 HTTPS URL을 입력하세요. 인증 정보, 쿼리 매개변수, 끝의 슬래시는 제거하세요.
pref-review-key = API 키
pref-review-key-hint = 서비스 또는 엔드포인트별로 Zotero의 로그인 관리자에 저장됩니다. 키를 삭제하려면 입력란을 비우고 Tab을 누르세요.
pref-review-key-error = Zotero가 이 변경 사항을 저장하지 못했습니다. 키를 확인하고 다시 시도하세요.
pref-review-hint = 위치, 단어 모양, 문장 부호를 나타내는 코드만 전송됩니다. PDF와 인용문은 기기에 남습니다. 새로 고침마다 최대 두 번 요청하며, 할당량을 사용하거나 요금이 발생할 수 있습니다. 실패하면 로컬 결과를 유지합니다.
pref-review-help = 문제 해결 및 FAQ
pref-review-how-question = 어떻게 사용하나요?
pref-review-start-question = 확인 메시지가 표시되지 않는 이유는 무엇인가요?
pref-review-start-answer = 자동으로 불러온 목록은 AI 확인을 사용하지 않습니다. “다시 읽기”를 눌렀을 때만 시작됩니다. 그때도 번호가 명확한 목록은 확인이 필요 없을 수 있습니다.
pref-review-cli-question = 실행 파일은 어떻게 찾나요?
pref-review-cli-answer = macOS 또는 Linux에서는 command -v codex 또는 command -v claude를 실행하세요. Windows에서는 where.exe codex 또는 where.exe claude를 사용한 뒤 해당 .exe 파일을 선택하세요.
pref-review-api-question = 확인을 완료하지 못하면 어떻게 하나요?
pref-review-api-answer = CLI 로그인 상태를 확인하세요. API를 사용한다면 모델 ID, 키, 할당량, JSON Schema 지원 여부를 확인하세요. 호환 엔드포인트에는 /v1 다음 부분까지 포함한 전체 경로가 필요합니다.
pref-review-stop-question = 확인을 끄거나 키를 삭제하려면 어떻게 하나요?
pref-review-stop-answer = 끔을 선택해도 저장된 키는 유지됩니다. 삭제하려면 서비스와 엔드포인트를 선택하고 키 입력란을 비운 뒤 Tab을 누르고, 그다음 끔을 선택하세요.

pref-test-model = 연결 테스트
pref-test-key = 키 확인
pref-test-cost = 테스트는 가상의 예시 하나를 사용하며 소액의 요금이 발생할 수 있습니다. 라이브러리 내용은 전송하지 않습니다.
pref-snow =
    .label = 작은 겨울 깜짝 선물(Zest와 공유)
