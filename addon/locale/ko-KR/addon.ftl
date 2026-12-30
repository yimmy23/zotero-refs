item-section-references-head-text =
    .label = 참고문헌
item-section-references-sidenav-tooltip =
    .tooltiptext = 참고문헌
item-section-citations-head-text =
    .label = 피인용
item-section-citations-sidenav-tooltip =
    .tooltiptext = 이 항목을 인용한 문헌
item-section-related-head-text =
    .label = 추천 논문
item-section-related-sidenav-tooltip =
    .tooltiptext = 추천 논문
item-section-graph-head-text =
    .label = 인용 그래프
item-section-graph-sidenav-tooltip =
    .tooltiptext = 이 항목의 인용 그래프

panel-count-suffix = 개의 참고문헌
panel-no-source = 참고문헌 출처가 없습니다 — 리더에서 PDF를 열거나 항목에 DOI / arXiv / PMID를 추가하세요
panel-api-fail = Web API에서 참고문헌을 찾지 못했습니다
panel-copy-all-done = 모든 참고문헌을 복사했습니다
panel-copy-all-tip = 두 번 클릭하여 모든 참고문헌 복사
panel-refresh-tip = 클릭: 새로 고침 · 길게 누르기: 캐시 없이 다시 가져오기 · Ctrl+클릭: 현재 페이지부터 분석(학위논문)
panel-parsing = PDF 분석 중…
panel-requesting = 참고문헌 가져오는 중…
panel-copied = 복사됨
popup-source-local = 로컬(인용문에서 분석)
panel-import-all = 모두 가져오기
panel-import-all-tip = 모든(또는 필터링된) 참고문헌을 라이브러리로 가져와 관련 항목으로 연결합니다
panel-export-tip = 목록 복사 — 클릭: 일반 텍스트 · Ctrl+클릭: Markdown · Shift+클릭: CSV
panel-export-done = 참고문헌을 복사했습니다
panel-search-placeholder = 참고문헌 필터링…
panel-cached = 캐시
row-api-only-tip = 온라인에서만 찾음 — PDF에 인쇄된 항목과 일치하지 않습니다

citations-count-suffix = 회 인용됨
citations-load-more = 더 불러오기
citations-load = 인용한 논문 불러오기

related-count-suffix = 개의 관련 논문
related-refresh = 새로 고침
related-search-placeholder = 관련 논문 필터링…
related-refresh-tip = 새 추천 가져오기
related-manual = Zotero에서 연결됨
related-manual-tip = 수동으로 만든 기존 관계이며, 알고리즘 추천이 아닙니다.
related-source-rank = { $source } #{ $rank }
related-ranking = 종합 추천 · { $sources }
related-ranking-tip = 각 출처의 목록 순위를 역순위 융합으로 결합했습니다. 순위와 순서는 유사 확률이나 근거의 질을 나타내지 않으며, 인용 수 가중치는 사용하지 않습니다.
related-loading-more = 다른 출처 불러오는 중 · { $sources }
related-partial = 일부 추천 · { $sources }
related-no-identifier = 온라인 추천을 보려면 DOI, PMID 또는 arXiv ID를 추가하세요.

graph-loading = 인용 그래프 만드는 중…
graph-unavailable = 인용 그래프를 사용할 수 없습니다. DOI / PMID를 확인하거나 다시 시도하세요.
graph-rebuild = 다시 만들기

menu-references =
    .label = 참고문헌
menu-fetch-refs =
    .label = 참고문헌 가져와서 캐시에 저장
menu-import-refs =
    .label = 모든 참고문헌 가져오기
menu-copy-refs =
    .label = 참고문헌 복사

graph-legend-origin = 이 논문
graph-legend-reference = 참고문헌
graph-legend-citation = 인용한 문헌
graph-legend-related = OpenAlex 추천
graph-legend-hint = 채워진 원: 라이브러리에 있음 · 화살표: 인용
graph-legend-edge-tip = 채워진 노드: 라이브러리에 있음. 화살표: 인용하는 쪽 → 인용되는 쪽. 점선: OpenAlex 추천(확인된 인용이 아님). 가는 선: 서지 결합(공통 참고문헌).

import-confirm = 참고문헌 { $count }개를 라이브러리로 가져와 이 항목과 연결할까요? 첨부 파일은 Zotero 설정에 따라 다운로드됩니다. 중단하려면 진행 창을 클릭하세요.
import-cancel-hint = 여기를 클릭하여 중단
import-stopping = 중지하는 중 — 현재 참고문헌 처리를 마치고 있습니다…
import-cancelled = 중단됨 — { $ok }개 가져옴, { $left }개 처리 안 함
import-finished = { $ok }개를 가져와 연결했습니다
import-failed = { $count }개를 가져오지 못했습니다:
import-failed-more = … 외 { $count }개

row-tip = 클릭: 복사 · 길게 누르기: 편집 · Ctrl/⌘+클릭: 라이브러리에서 보기 또는 온라인으로 열기 · 마우스 올리기: 세부 정보
row-tip-readonly = 클릭: 복사 · Ctrl/⌘+클릭: 라이브러리에서 보기 또는 온라인으로 열기 · 마우스 올리기: 세부 정보
row-import-tip = 라이브러리로 가져와 이 항목과 연결 · Ctrl/⌘+클릭: 컬렉션 선택
row-relate-tip = 라이브러리의 기존 항목 연결 · Ctrl/⌘+클릭: 컬렉션 선택
row-unlink-tip = 연결 해제(항목은 라이브러리에 남습니다)
row-details = 세부 정보
row-details-tip = 세부 정보 열기 · 인용문에서 Alt+Enter · Escape로 돌아가기
retracted-badge = 철회됨
retracted-tip = OpenAlex / PubMed에 철회된 논문으로 표시되어 있습니다
retracted-import-confirm = 이 문헌은 철회된 것으로 표시되어 있습니다. 그래도 가져올까요?
citations-filter-placeholder = 인용한 문헌 필터링…
graph-menu-import = 라이브러리로 가져와 연결
graph-menu-locate = 라이브러리에서 보기
graph-menu-open-doi = DOI 열기
graph-menu-pubmed = PubMed에서 열기
graph-menu-scholar = Google Scholar에서 검색
graph-menu-copy = 인용 복사
graph-menu-recenter = 이 문헌을 중심으로 그래프 다시 그리기
graph-back-home = 이 항목으로 돌아가기
graph-centered-on = 그래프 중심:
popup-import = + 가져오기

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = 인용된 횟수({ $source })
tag-refcount-tip = 참고문헌 수({ $source })
tag-download-tip = CNKI 다운로드 수
tag-oa-tip = 오픈 액세스({ $status })
tag-oa-pdf-tip = 오픈 액세스 PDF 전문
tag-scholar-tip = Google Scholar에서 이 제목 검색
tag-pubmed-search-tip = PubMed에서 이 제목 검색
popup-untitled = 문헌

# source-badge tooltips
source-tip-pdf = PDF 텍스트 레이어에서 분석
source-tip-crossref = Crossref — DOI 공식 등록 기관 메타데이터
source-tip-semanticscholar = Semantic Scholar — Allen Institute for AI의 AI 기반 연구 도구
source-tip-openalex = OpenAlex — 완전히 개방된 학술 문헌 목록
source-tip-pubmed = PubMed — NLM의 생의학 문헌
source-tip-unpaywall = Unpaywall — 오픈 액세스 상태
source-tip-readpaper = ReadPaper — 논문 읽기 플랫폼
source-tip-connectedpapers = Connected Papers — 학술 논문의 시각적 탐색
source-tip-cnki = CNKI — 중국 지식 인프라
source-tip-arxiv = arXiv — 오픈 액세스 프리프린트 아카이브
source-tip-zotero = 이 문헌은 Zotero 라이브러리에 있습니다

# progress-window headlines / lines
progress-refs = 참고문헌
progress-refs-local = [로컬] 참고문헌
progress-refs-pending = [대기 중] 참고문헌
progress-refs-done = [완료] 참고문헌
progress-refs-fail = [실패] 참고문헌
progress-searching-url = URL 찾는 중
progress-no-url = URL을 찾지 못함
progress-importing = 문헌 가져오는 중
progress-import-done = [완료] 가져오기
progress-import-fail = [실패] 가져오기
progress-unlinking = 연결 해제 중
progress-unlinked = 해제됨
panel-requesting-source = { $source }에서 참고문헌 가져오는 중…
importer-search-doi = DOI 찾는 중
importer-importing = 가져오는 중
importer-create = 항목 만드는 중
parser-read-text = 텍스트 읽기
parser-analyze = 레이아웃 분석
parser-review = 참고문헌 구분 확인 중…
parser-done = 완료
graph-status-lookup = OpenAlex에서 문헌 찾는 중…
graph-status-refs = 참고문헌 { $count }개 불러오는 중…
graph-status-citing = 인용한 문헌 불러오는 중…
graph-status-related = 관련 문헌 불러오는 중…
graph-status-match = 라이브러리와 대조하는 중…
graph-status-edges = 연결 만드는 중…
graph-status-ready = 그래프 준비됨: 노드 { $nodes }개, 연결 { $edges }개

panel-clear-search = 필터 지우기
panel-no-matches = 필터와 일치하는 논문이 없습니다. 검색어를 줄여 보세요.
panel-loading = 참고문헌 불러오는 중…
panel-ready = 새로 고쳐 이 논문의 참고문헌을 불러오세요.
panel-empty = 참고문헌이 없습니다. PDF를 열거나 항목의 DOI, PMID, arXiv ID를 확인한 뒤 새로 고치세요.
panel-not-found = 온라인 출처에 이 항목의 참고문헌이 없습니다. 식별자를 확인하거나 PDF를 연 뒤 새로 고치세요.
panel-not-found-pdf = PDF와 온라인 출처에서 참고문헌 목록을 찾지 못했습니다.
panel-load-failed = 결과를 불러오지 못했습니다. 다시 시도하세요.
panel-retry = 다시 시도
panel-refresh = 새로 고침
panel-check-boundaries = 일부 결과입니다. 참고문헌 구분을 확인하세요.
panel-review-failed = 확인을 완료하지 못했습니다. 로컬 결과를 유지했습니다.
panel-edits-preserved = 편집한 목록을 유지했습니다: 새로 고친 뒤 일부 인용을 대응시키지 못했습니다
panel-actions = 추가 작업
panel-fetch-fresh = 다시 가져오기 · 캐시 사용 안 함
panel-from-page = 현재 PDF 페이지부터 분석
panel-export-text = 목록을 일반 텍스트로 복사
panel-export-markdown = 목록을 Markdown으로 복사
panel-export-csv = 목록을 CSV로 복사
citations-empty = 이 출처에서 반환한 인용 문헌이 없습니다.
citations-ready = 아래 버튼을 눌러 이 항목을 인용한 논문을 가져오세요.
panel-partial = 일부 결과
panel-pdf-pending = 이전에 저장한 결과 · PDF 불러오는 중
related-empty = 아직 관련 논문이 없습니다. 새로 고쳐 추천을 찾아보세요.
related-empty-result = 이 출처들에서 반환한 추천이 없습니다.
related-partial-empty = 응답한 출처에 추천이 없으며 다른 출처는 사용할 수 없습니다.
popup-detail-label = 문헌 세부 정보
popup-translate-failed = 번역에 실패했습니다
popup-publication-label = 출판 정보
popup-notes-label = 메모
popup-abstract-label = 요약
popup-citation-label = 원래 인용문
popup-copy = 복사
popup-copy-tip = 전문 복사
popup-translate = 번역
popup-translating = 번역 중…
popup-original = 원문
popup-sources-label = 출처
graph-nodes = 노드
popup-first-authors-label = 제1저자
popup-corresponding-authors-label = 교신저자
popup-link-pdf = 전문
popup-fulltext-tip = 이용 가능한 전문 열기
popup-link-doi = 논문 페이지
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Zotero에서 보기
popup-open-reader = Zotero 리더에서 열기
popup-cited-count = { $count }회 인용됨
popup-reference-count = 참고문헌 { $count }개
popup-first-listed-author-label = 첫 번째로 표기된 저자
popup-last-listed-author-label = 마지막으로 표기된 저자
popup-cofirst-authors-label = 공동 제1저자
popup-cocorresponding-authors-label = 공동 교신저자
popup-abstract-source = 요약 출처: { $source }

popup-rank = 학술지 지표
panel-help = 상호작용 안내
panel-help-close = 상호작용 안내 닫기
panel-help-body = 클릭하면 복사 · 길게 누르면 편집 · 마우스를 올리면 세부 정보
    { $key } + 클릭하면 라이브러리에서 보거나 온라인으로 열기
api-pending = 저장 대기 중
api-saved = 저장됨
api-unsaved = 저장되지 않음
api-unverified = 확인되지 않음
api-testing = 확인 중…
api-passed = 확인됨
api-invalid = 키가 잘못되었거나 접근이 거부되었습니다
api-limited = 요청 횟수 또는 할당량 한도에 도달했습니다
api-configuration = 모델과 엔드포인트를 확인하세요
api-network = 연결에 실패했습니다. 나중에 다시 시도하세요.
api-unexpected = 예상하지 못한 응답입니다. 설정과 출력 형식을 확인하세요.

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
