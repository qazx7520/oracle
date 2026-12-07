# 和歌みくじ 개발 인수인계

## 기준 브랜치와 운영 버전

- GitHub는 `qazx7520/oracle`, 운영 사이트는 `https://qazx7520.github.io/oracle/`입니다. 운영 기준으로 먼저 `d6ccd8bb2304b7f2b8c7510614c95b8d1bfeb5c1`의 한·일 마음광장 소개를 통합했습니다.
- 검증할 개발 코드는 [v2.8/visual-enhancement](https://github.com/qazx7520/oracle/tree/v2.8/visual-enhancement)에서 가져옵니다. 전체 SHA는 해당 브랜치의 `git rev-parse HEAD`와 `git ls-remote origin refs/heads/v2.8/visual-enhancement`를 대조합니다. 운영 Pages SHA도 작업 시작 전에 확인합니다.
- v2.5 코드 복구는 종료했습니다. v2.6은 `f94877c83eba116735ebbfeb0ff55a87fc134bd0`에서 새로 구현한 버전입니다. [이전 복구 조사 기록](https://github.com/qazx7520/oracle/blob/f94877c83eba116735ebbfeb0ff55a87fc134bd0/DEVELOPMENT_HANDOVER.md)

## 파일 구조와 실행

- 운영 기준의 기존 `index.html`, `recommend-*.js`, `cards/`, `site/`, `guide/`는 계속 정적 파일로 관리합니다. `plaza/`는 독립 한·일 화면, 연동 스크립트, Python API와 SQLite 스키마입니다. `deploy/private-beta/`는 TLS 설정과 DB 복구 도구, `test/`는 신규 검수입니다.
- `python3 plaza/server.py`로 기존 와카 사이트를 로컬에서 봅니다. `WAKA_PLAZA=1`과 프로젝트 밖의 `WAKA_PLAZA_DB`를 설정해야 마음광장을 엽니다. 공개 첨부 승인 목록 `WAKA_APPROVED_CARDS`는 기본 공란입니다. 실제 코드는 CLI로 발급하고 SQLite에 해시만 저장하며, DB·인증정보는 저장소에 넣지 않습니다.
- `npm test`가 정적 및 API 테스트를 실행합니다. `npm run test:browser`는 설치된 Playwright와 Chromium을 사용합니다. 필요하면 `WAKA_PLAYWRIGHT_PATH`와 `WAKA_BROWSER_PATH`를 지정합니다. `WAKA_CADDY=/path/to/caddy npm run test:gateway`는 8925가 비어 있는 로컬에서 실행합니다.
- [개발 보고서](docs/V2.6_DEVELOPMENT_REPORT.md) · [실행·복구 방법](docs/V2.6_PRIVATE_BETA_GUIDE.md) · [검수 결과](docs/V2.6_TEST_REPORT.md)

## 운영자 확인

출시 전에 접근을 제한한 별도 HTTPS 환경과 DB, 서로 다른 실제 기기, Firefox·WebKit, 신고 운영자 대응을 확인합니다. 081~100 작품 감수, 콘텐츠 이용 권리·정책은 별도 출시 과제입니다. 광장 광고·분석은 적용하지 않았습니다. 운영 사이트 `main` 반영은 별도 승인 후 실시하며, 장애 시 배포 커밋을 revert하고 Pages와 기존 저장 기록을 확인합니다.


## v2.7 변경 및 검수

- Pages 바로가기 반영 커밋은 `a1fd7a3bc4dc65bdfb8100d508b28c1719895275`입니다. 공개 반영 파일은 홈 HTML과 기존 연결 스크립트·CSS 세 개입니다.

- 첫 화면 선택지를 와카 뽑기, 와카 열람, 마음광장으로 정리했습니다. 열람은 도감의 작품 번호순 100수 목록을 바로 엽니다. 마음광장은 공개 Pages에서는 언어별 소개로, 기능이 활성화된 비공개 서버에서는 해당 언어의 참여 화면으로 이동합니다. 상단 서비스 소개와 나의 도감은 유지합니다.
- 기존 Python·SQLite 구현을 사용합니다. 따로 운영하는 서버에서 `WAKA_SITE_HOME=https://qazx7520.github.io/oracle/`을 지정하면 홈과 첨부 작품 열람 링크가 기존 Pages로 돌아갑니다. 첨부 링크에는 카드 ID와 언어만 담습니다.
- `npm test`는 정적 3개와 API 8개를 실행합니다. API는 서로 다른 가상 사용자와 운영자의 권한, 비공개 글, 동시 공감, 댓글, 스팸·요청 제한, 신고·차단, 데이터 삭제와 재시작을 확인합니다. Playwright는 한국어·일본어 안내와 320~1440px 화면, 새 바로가기와 기존 와카 흐름, 공유 글·댓글·공감·신고를 검수합니다.
- 외부 운영 서버 연결은 아직 설정되지 않았습니다. 운영자가 승인한 상시 HTTPS 주소, 접근 제한, 운영과 분리한 SQLite 저장 위치가 필요합니다. [설정 명령과 운영자 테스트](docs/V2.6_PRIVATE_BETA_GUIDE.md)를 사용합니다. 기존 [위기 지원 및 신고 대응 안내](docs/V2.6_MODERATION_GUIDE.md)를 실제 운영자가 따라 검증한 후에만 공개 범위를 넓힙니다.
- 역사 참고본 `index-background.html`, `index-history.html`, `index-old.html`, `indexーprevious.html` 및 현재 브리지 CSS로 사용하지 않는 `plaza/bridge.css`를 발견했습니다. 기존 경로나 이력에 미치는 영향을 별도 확인하기 전까지 보존합니다.

## v2.8 화면과 운영

- 첫 화면에서 설명을 아이보리 읽기 면에, 기존 계절 풍경을 별도 이미지에 배치했습니다. 和歌みくじ 표기와 짙은 적색, 세 가지 바로가기 및 기존 도움말을 적용했습니다.
- 문장 입력과 감정 선택을 구분했습니다. 카드 원본과 뒤집기 동작을 유지하고, 번역·후리가나·추천 네 영역을 읽기 쉽게 정리했습니다. 도감 검색은 작품 번호와 일본어 작가명·등록된 읽기를 지원하고, 작품 번호순 카드에 작가명을 표시합니다.
- 공개 마음광장은 한·일 소개와 공개 준비 안내를 유지합니다. 개발 브랜치의 참여 화면 스타일은 별도 갱신했습니다. 외부 서버와 DB 설정은 그대로입니다.
- [모바일 첫 화면 전후](docs/images/v28/home-mobile-comparison.jpg) · [PC 첫 화면 전후](docs/images/v28/home-desktop-comparison.jpg) · [모바일 뽑기·감상·도감·광장](docs/images/v28/mobile-reading-and-plaza.jpg) · [PC 뽑기](docs/images/v28/desktop-draw.jpg) · [PC 도감](docs/images/v28/desktop-archive.jpg) · [PC 광장](docs/images/v28/desktop-plaza.jpg) · [비공개 작성 화면](docs/images/v28/private-plaza-composer.jpg)
- 실운영 전 화면과 정적 후보를 Chromium의 같은 뷰포트·언어에서 캡처하고 외부 요청을 양쪽에서 차단했습니다. 320·390·768·1440px 한·일 화면, 문장·감정 뽑기, 후리가나, 추천 4칸, 원본 WebP 다운로드, 도감 검색·빈 결과, 기존 저장 기록을 확인했습니다. 정적 검사 3개, API 8개와 기존 비공개 브라우저 시나리오도 통과했습니다. 실제 iPhone·Galaxy 화면은 미검증입니다.
- 저속 성능은 같은 로컬 HTTP에서 390×844 Chromium, 150ms 지연, 다운로드 1.6Mbps, CPU 4배 감속, 캐시 끔, 외부 요청 차단으로 양쪽 각 3회 교차 실행했습니다. 전송량은 1,242,762 → 958,910바이트, FCP와 LCP 중앙값은 3.084 → 3.120초, CLS는 0 → 0입니다. 첫 화면의 광장 본체·API 요청은 양쪽 모두 0건입니다.
- 새 제작이 필요한 이미지는 없습니다. 계절 풍경과 카드 뒷면은 기존 프로젝트 자산을 WebP로 줄여 사용했습니다. 이전의 배경·카드 뒷면 원본과 역사 참고 HTML은 잠재적 참조를 보존하기 위해 남겼습니다. 다음 검수에서는 실제 작은 화면의 긴 일본어 작품명과 느린 연결에서의 이미지 노출을 확인합니다.
- 배포 커밋은 `002026cd4659ca795f2d2e3f078eb2e16917d024`이고 복구 기준은 직전 Pages `a1fd7a3bc4dc65bdfb8100d508b28c1719895275`입니다. 장애 시 배포 커밋을 revert한 뒤 Pages가 직전 화면과 카드·저장 기록을 정상 제공하는지 확인합니다. 카드·원문·번역·추천 데이터와 저장 키는 배포 전 원래 버전과 대조했습니다.
