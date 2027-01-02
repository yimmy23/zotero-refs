panel-api-fail = Web API에서 참고문헌을 찾지 못했습니다
panel-copy-all-done = 모든 참고문헌을 복사했습니다
panel-parsing = PDF 분석 중…
panel-requesting = 참고문헌 가져오는 중…

related-manual = Zotero에서 연결됨
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = 참고문헌
menu-fetch-refs =
    .label = 참고문헌 가져와서 캐시에 저장
menu-import-refs =
    .label = 모든 참고문헌 가져오기
menu-copy-refs =
    .label = 참고문헌 복사

import-confirm = 참고문헌 { $count }개를 라이브러리로 가져와 이 항목과 연결할까요? 첨부 파일은 Zotero 설정에 따라 다운로드됩니다. 중단하려면 진행 창을 클릭하세요.
import-cancel-hint = 여기를 클릭하여 중단
import-stopping = 중지하는 중 — 현재 참고문헌 처리를 마치고 있습니다…
import-cancelled = 중단됨 — { $ok }개 가져옴, { $left }개 처리 안 함
import-finished = { $ok }개를 가져와 연결했습니다
import-failed = { $count }개를 가져오지 못했습니다:
import-failed-more = … 외 { $count }개

retracted-badge = 철회됨
retracted-tip = OpenAlex / PubMed에 철회된 논문으로 표시되어 있습니다
retracted-import-confirm = 이 문헌은 철회된 것으로 표시되어 있습니다. 그래도 가져올까요?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = 인용된 횟수({ $source })
tag-refcount-tip = 참고문헌 수({ $source })

# progress-window headlines / lines
progress-refs = 참고문헌
progress-refs-done = [완료] 참고문헌
panel-requesting-source = { $source }에서 참고문헌 가져오는 중…
importer-search-doi = DOI 찾는 중
importer-importing = 가져오는 중
importer-create = 항목 만드는 중
parser-read-text = 텍스트 읽기
parser-analyze = 레이아웃 분석
parser-review = 참고문헌 구분 확인 중…
parser-done = 완료

panel-partial = 일부 결과
popup-detail-label = 문헌 세부 정보
popup-abstract-label = 요약
popup-citation-label = 원래 인용문
popup-copy = 복사
popup-translate = 번역
popup-original = 원문
popup-corresponding-authors-label = 교신저자
popup-link-pdf = 전문
popup-link-doi = 논문 페이지
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = 마지막으로 표기된 저자
popup-cofirst-authors-label = 공동 제1저자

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
row-cited = 피인용 { $count }
row-unnamed = 제목을 인식하지 못해 원문 그대로 표시
row-online-only = PDF에는 없고 온라인에서만 찾음: { $count }개
row-working = 처리 중…
row-held = 라이브러리에 있음
row-link = 이 논문과 연결
row-copy = 인용 복사
row-more = 추가 작업
row-edit = 이 인용 수정
row-edit-hint = Enter로 저장, Esc로 취소
row-mentions = 이 논문 본문에서 { $count }회 인용
row-within = 라이브러리의 논문 { $count }편이 인용
reading-unread = 안 읽음
reading-to-read = 읽을 예정
reading-reading = 읽는 중
reading-read = 읽음
reading-not-reading = 읽지 않음으로 정함

# what can be done
do-add =
    { $count ->
        [1] 라이브러리에 추가
       *[other] 논문 { $count }편을 라이브러리에 추가
    }
do-add-linked =
    { $count ->
        [1] 라이브러리에 추가하고 연결
       *[other] 논문 { $count }편을 추가하고 연결
    }
do-collection = 컬렉션에 추가
do-open-pdf = PDF 열기
do-read-pdf = PDF 읽어 오기
do-reveal = 라이브러리에서 보기
do-unlink =
    { $count ->
        [1] 연결 해제
       *[other] { $count }개 연결 해제
    }
do-follow = 이 논문의 인용 따라가기
do-find-entry = PDF에서 { $number }번 보기
do-open-page = 웹페이지 열기
do-copy =
    { $count ->
        [1] 인용 복사
       *[other] 인용 { $count }개 복사
    }
do-copy-words = 선택한 텍스트 복사
do-correct = 이 인용 수정…

# notices
search-clear = 검색 지우기
notice-elsewhere = “{ $paper }”: { $text }
busy-adding = 라이브러리에 추가 중 { $done } / { $total }
busy-stopping = 이 논문까지 처리하고 중지
busy-undo = 실행 취소 중
busy-page = 웹페이지를 찾는 중
stop = 중지
undo = 실행 취소
retry = 다시 시도
search-scholar = Google Scholar에서 검색
done-added =
    { $count ->
        [1] 추가함: { $name }
       *[other] 논문 { $count }편을 추가했습니다
    }
done-added-linked =
    { $count ->
        [1] 추가하고 연결함: { $name }
       *[other] 논문 { $count }편을 추가하고 연결했습니다
    }
done-linked =
    { $count ->
        [1] 연결함: { $name }
       *[other] 논문 { $count }편을 연결했습니다
    }
done-unlinked =
    { $count ->
        [1] 연결 해제함: { $name }
       *[other] { $count }개 연결을 해제했습니다
    }
done-partly = { $added }편 추가, { $failed }편 실패
done-stopped = 중지됨: { $added }편 추가, { $left }편 남음
show-failed = 이 { $count }편 보기
failed-add =
    { $count ->
        [1] 추가하지 못함: { $name }
       *[other] 논문 { $count }편을 모두 추가하지 못했습니다
    }
failed-page = 웹페이지를 찾지 못함: { $name }
failed-action = 작업에 실패했습니다. 다시 시도하세요.
failed-because = { $text }: { $reason }
failed-verification = CNKI에서 인증을 요구합니다. 몇 분 후 다시 시도하세요.

# asked before many papers are added at once
confirm-add-title = 논문 { $count }편을 라이브러리에 추가할까요?
confirm-add-yes = { $count }편 추가
confirm-add =
    { $collections ->
        [0] 어떤 컬렉션에도 넣지 않습니다.
        [1] “{ $collection }”에 넣습니다.
       *[other] 컬렉션 { $collections }개에 넣습니다.
    }
confirm-add-linked =
    { $collections ->
        [0] 이 논문과 연결합니다.
        [1] “{ $collection }”에 넣고 이 논문과 연결합니다.
       *[other] 이 논문이 있는 컬렉션 { $collections }개에 넣고 이 논문과 연결합니다.
    }
confirm-add-files = PDF는 Zotero 설정에 따라 다운로드됩니다. 언제든지 중지할 수 있으며, 이미 추가한 항목은 남습니다.
confirm-add-retracted = 그중 철회된 논문: { $count }편.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = 인용 흐름
item-section-trail-sidenav-tooltip =
    .tooltiptext = 인용 흐름
section-refresh =
    .tooltiptext = 다시 읽기
section-more =
    .tooltiptext = 더 보기
trail = 인용 흐름
tab-references = 참고문헌
tab-citations = 피인용
tab-related = 추천
search = 검색
sort = 정렬 및 필터
close = 닫기
settings = 설정…
compact = 촘촘한 목록
loose = 해당 항목이 없는 수정 사항({ $count })
loose-use =
    { $number ->
        [0] 선택한 항목에 사용
       *[other] { $number }번 항목에 사용
    }
loose-delete = 이 수정 사항 삭제
how-to = 사용 방법
how-to-text = 클릭하면 세부 정보, 두 번 클릭하면 열기, 오른쪽 클릭하면 나머지 작업이 나옵니다. 키보드: 스페이스로 세부 정보, Enter로 열기, /로 검색.

# sort and filter
order-printed = 원문 순서
order-usual = 기본 순서
order-mentioned = 이 논문에서 많이 인용한 순
order-cited = 많이 인용된 순
order-newest = 최신순
only-absent = 라이브러리에 없는 논문만
only-held = 라이브러리에 있는 논문만
only-reviews = 리뷰 논문만
clear-filter = 필터 지우기
search-list = 이 { $count }개에서 검색
search-citations = 전체 { $count }편에서 검색
search-papers = 제목과 초록 검색

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] 모두 라이브러리에 추가
       *[other] 모두 라이브러리에 추가({ $count }편)…
    }
do-copy-list = 전체 목록 복사
do-copy-shown = 표시된 { $count }개 복사
copy-text = 일반 텍스트
copy-markdown = Markdown
copy-csv = CSV
done-copied = 인용 { $count }개를 복사했습니다
do-reread-references = PDF와 웹 다시 읽기
do-reread-citations = 인용한 논문 다시 찾기
do-reread-related = 추천 다시 가져오기
do-read-page = PDF의 현재 페이지부터 거꾸로 읽기

# the line below a list
foot-shown = { $total }개 중 { $shown }개 표시
show-all = 모두 표시
foot-seen = { $seen }편 표시
foot-seen-of = { $total }편 중 { $seen }편 표시
foot-all = 모두 { $seen }편
foot-seen-some =
    { $total ->
        [0] 지금까지 본 { $seen }편 중 { $shown }편
       *[other] 처음 { $seen }편 중 { $shown }편, 모두 { $total }편
    }
show-more = { $count }편 더 보기
show-more-unknown = 더 보기
busy-more = 불러오는 중…
foot-no-id = DOI를 입력하면 추천도 표시됩니다
foot-silent = { $source } 응답 없음
related-own = Zotero에서 연결됨
cited-own = 내 라이브러리({ $count })
cited-online = 온라인에서 찾음
related-tip = 두 출처가 모두 추천한 논문이 먼저 나옵니다. 순서는 유사도나 품질을 뜻하지 않습니다.

# what is going on and what went wrong
busy-pdf = PDF를 읽는 중이며, 먼저 웹에서 찾은 결과를 표시합니다
busy-references = 참고문헌 읽는 중
busy-citations = 이 논문을 인용한 논문을 찾는 중
busy-related = 추천 가져오는 중
failed-references = 일부 온라인 출처가 응답하지 않았습니다. 지금까지 확인된 내용입니다.
failed-citations = 연결되지 않았습니다. 나머지는 아직 가져오지 못했습니다.
failed-related = 추천 출처가 응답하지 않았습니다
note-partial = 이 목록은 아직 완전하지 않습니다
note-unsure = 일부 항목이 잘못 나뉘었을 수 있습니다. PDF와 비교해 보세요.
note-unreviewed = AI 확인이 끝나지 않았습니다. 이 컴퓨터에서 읽은 결과를 표시합니다.
note-loose = 수정 사항 { $count }개에 해당하는 항목이 이 목록에 없습니다. “더 보기”에서 확인하세요.
note-unsaved = 수정 사항을 저장하지 못했습니다. { $file } 파일에 쓸 수 없거나 더 새로운 Refs에서 만든 파일입니다.

# when there is nothing to show
read-now = 지금 읽기
fill-in-doi = DOI 입력
blank-unmatched = 일치하는 논문 없음
blank-unmatched-words = { $count }개 중 “{ $words }”와 일치하는 항목이 없습니다.
blank-unmatched-citations = 이 논문을 인용한 논문 중 “{ $words }”와 일치하는 것이 없습니다.
blank-only-held = 이 { $count }개 모두 아직 라이브러리에 없습니다.
blank-only-absent = 이 { $count }개 모두 라이브러리에 있습니다.
blank-only-reviews = 이 논문을 인용한 논문 중 리뷰 논문을 찾지 못했습니다.
blank-references = 아직 참고문헌을 읽지 않음
blank-references-hint = 먼저 PDF를 읽고, 그다음 온라인 출처를 조회합니다.
blank-offline = 온라인 출처에 연결할 수 없음
blank-offline-hint = 연결을 확인하고 다시 시도하세요.
blank-nowhere = 참고문헌을 찾지 못함
blank-nowhere-hint = PDF에도 웹에도 없습니다. 장마다 목록이 따로 있으면 먼저 그 목록의 마지막 페이지로 이동하세요.
blank-not-online = 온라인 출처에 이 논문의 참고문헌이 없음
blank-open-pdf = PDF를 열면 논문에서 읽어 옵니다.
blank-read-pdf = PDF에서 읽을 수 있습니다. 열 필요는 없습니다.
blank-add-pdf = PDF를 첨부하면 논문에서 읽을 수 있습니다.
blank-no-id-references = 아직 참고문헌을 조회할 수 없음
blank-no-id-or-pdf = DOI, PMID 또는 arXiv ID를 입력하거나 PDF를 첨부하세요.
blank-no-id = 조회하려면 DOI, PMID 또는 arXiv ID를 입력하세요.
blank-no-id-citations = DOI가 없어 인용한 논문을 찾을 수 없음
blank-no-id-related = DOI가 없어 추천할 수 없음
blank-citations = 아직 인용한 논문을 찾지 않음
blank-citations-hint = 먼저 OpenAlex를 조회하고, 결과가 없으면 Semantic Scholar를 조회합니다.
blank-offline-citations = 연결되지 않아 인용한 논문을 알 수 없음
blank-uncited = 인용한 논문을 찾지 못함
blank-uncited-hint = { $source } 수록 자료 기준입니다.
blank-related = 아직 추천 없음
blank-related-hint = OpenAlex와 Semantic Scholar의 추천입니다.
blank-offline-related = 연결되지 않아 추천 없음
blank-unrelated = 추천 논문 없음

# details of a paper
card-authors = { $names } 외
card-mentions = 본문 { $count }회
card-within = 라이브러리 { $count }편
card-first = 제1
card-corresponding = 교신
card-last = 마지막
card-translate-title = 제목 번역
card-translating-title = 제목 번역 중…
card-translated-by = 번역: { $source }
card-translate-tip = { $key } + 클릭: 제목 번역, 번역문 숨기기 또는 표시
card-unfold = 모두 보기, { $count }줄 더 있음
card-fold = 접기
translate-microsoft = Microsoft 번역기
translate-waiting = { $source } 응답 대기 중, { $seconds }초
translate-thinking = { $source }에서 번역 준비 중, { $seconds }초
translate-receiving = { $source }에서 번역 중, { $count }자, { $seconds }초
translate-slow = { $source }에서 아직 번역이 오지 않음, { $seconds }초 경과
translate-stalled = { $source }에서 { $seconds }초 동안 새 내용이 오지 않음, 지금까지 { $count }자
translate-swapped = 첫 번역 서비스가 번역하지 못해 { $source }을(를) 사용했습니다.
translate-same = 이미 이 언어로 쓰여 있습니다.
translate-stopped = 번역을 중지했습니다.
translate-busy = 번역 서비스가 바쁩니다. 잠시 후 다시 시도하세요.
translate-failed = 번역하지 못했습니다. 연결을 확인하거나 다른 서비스를 선택하세요.
translate-stop = 중지
translate-switch = Microsoft 번역기 사용
translate-again = 다시 번역
translate-with = { $source }(으)로 번역
card-notes = 주석 { $count }개
card-asking = 초록을 찾는 중…
card-from = 출처: { $source }
card-link = 연결
trail-back = 이전 논문으로 돌아가기
trail-empty = 아직 논문이 없음
trail-empty-hint = 라이브러리에서 논문을 선택하면 무엇을 바탕으로 하는지, 누가 인용하는지 볼 수 있습니다.
trail-held = 라이브러리에 있음
trail-absent = 라이브러리에 없음
trail-view = 보기
trail-stars = 별 지도
trail-arcs = 호
trail-axis = 피인용 횟수
trail-size-links = 점이 클수록 여기 있는 더 많은 문헌이 인용합니다
trail-size-mentions = 점이 클수록 본문에서 더 자주 언급됩니다
trail-arc = 호 하나가 인용 한 건을 나타냅니다
trail-linked = 여기에서 { $count }편이 인용
trail-uncounted = 피인용 횟수 알 수 없음
trail-ask-links = 문헌 간 인용 관계 조회
trail-drag = 드래그하여 일부 연도만 보기
trail-years = { $years }만 · 모든 연도 표시
trail-undated = { $count }편은 연도가 없어 표에만 표시됩니다
trail-citers =
    { $count ->
        [0] 라이브러리에 이 논문을 인용한 다른 논문이 없음
       *[other] 라이브러리의 논문 { $count }편이 인용
    }
trail-read = 목록 { $count }개 읽음
section-trail =
    .tooltiptext = 인용 흐름
blank-years = 이 { $count }개 중 선택한 연도의 논문이 없습니다.
snow-wish = 새해 복 많이 받으세요
snow-hint = 토닥여 주세요
snow-off = 겨울 깜짝 선물 치우기
