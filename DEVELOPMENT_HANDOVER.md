# 和歌みくじ 개발 인수인계

2026-12-07(KST) 기준. 和歌みくじ는 오구라 백인일수 100수를 한국어와 일본어로 읽고 감정 뽑기, 브라우저 내 문장 추천, MY図鑑 수집을 할 수 있는 사이트다.

| 구분 | 확인 결과 |
| --- | --- |
| 운영 사이트 | https://qazx7520.github.io/oracle/ |
| 운영 브랜치 및 Pages 배포 | `main` · `185093b6c03e4d37560865e4be7d1df9d85e9d5b` |
| 보고된 v2.5 개발 브랜치·최종 커밋 | `v2.5/kokoro-plaza` · `a1557d3` (전체 SHA 미확보) |
| 보고된 직전 구현 커밋 | `d500e7a` (전체 SHA 미확보) |
| 이 인수인계 | [recovery/v2.5-handover](https://github.com/qazx7520/oracle/tree/recovery/v2.5-handover). 운영본 기준의 인수인계용 브랜치이며 여기에 v2.5 마음광장 소스는 없다. 정확한 SHA는 원격 브랜치나 `git rev-parse HEAD`에서 확인한다. |

## 복구 조사 결과

현재 Cloud 환경의 체크아웃과 연결된 worktree, 로컬·원격 브랜치, reflog, `git fsck --full --no-reflogs --unreachable`, 접근 가능한 파일 및 첨부를 검사했다. GitHub의 `main`, `dev/waka-v2`, 태그·릴리스·워크플로 산출물과 커밋 API를 조회했다. Pages 산출물은 운영 정적 파일이다. 이전 개발 작업 경로 `/workspace/oracle-v24`, v2.5 브랜치 및 Git 객체, 미커밋 마음광장 소스, v2.5 보고서와 테스트 파일을 확보하지 못했다. 보고된 코드의 구현 여부·완전성·비밀정보 유무를 이 환경에서 재검증할 수 없다.

## 현재 열리는 코드와 테스트

- `index.html`은 서비스 소개, 카드 뽑기와 도감의 운영 산출물이다. `recommend-local.js`와 `recommend-ui.js`가 문장 추천을 브라우저에서 처리한다. `cards/`, `waka_assets/`, `bgm/`에 이미지와 음악, `site/`에 해당 정적 사이트 스크립트, `guide/`와 `ja/guide/`에 안내가 있다. 운영본 실행에는 환경 변수나 DB가 필요 없다.
- 카드 WebP 파일 100개가 001~100 순서로 존재하는지 확인했다. 도감의 `waka-oracle-collection-v4`와 즐겨찾기 `waka-mikuji-favorite-cards-v1`가 코드에 남아 있다. 사용자의 실제 저장 데이터에 접근하지 않았다.
- 실제 운영 URL의 Chromium에서 한국어 모바일 너비와 일본어 데스크톱 너비로 서비스 소개, 존댓말 질문, 감정 선택 후 확정, 문장 추천 이유, 이용 안내, 광장 요청 없음까지 확인했다. 실기기나 다른 브라우저 엔진 결과는 미검증이다.
- 운영본을 로컬에서 보려면 체크아웃 디렉터리를 `oracle`로 이름 붙이고 그 상위 폴더에서 `python -m http.server 8929 --bind 127.0.0.1`을 실행한다. `http://127.0.0.1:8929/oracle/`을 연다. 이 checkout의 `main`에는 v2.5 npm 테스트나 Python API 테스트 러너가 없다.

## 찾으면 보존해야 할 v2.5 자료

이전 작업 보고 기준으로 아래 파일과 기능을 확인해야 한다. 현재 checkout에 있는 파일로 간주하지 않는다.

- `plaza/index.html`, `plaza/plaza.js`, `plaza/plaza.css`, `plaza/server.py`, `plaza/schema.sql`과 빌드에 연결된 진입점. Python 표준 라이브러리와 SQLite, 익명 세션, 사용자·운영자 권한, 트랜잭션으로 게시글과 공감·댓글·신고를 검증했다는 보고가 있었다.
- 한국어·일본어 마음광장과 시·일기·문장·와카 감상, 선택적 와카 첨부, 닉네임, 공개·나만 보기, 수정·삭제, 공감·취소, 댓글·읽지 않은 응원, 신고·차단·운영자 관리.
- `package.json`, `scripts/build-site.cjs`, `test/v25-build.test.cjs`, `test/v25-plaza-api.py`, `test/v25-browser.cjs`, `docs/V2.5_*.md`, `docs/NEXT_WEEK_PLAN.md`, `docs/images/v25/`. 단위·빌드 12개와 API 6개는 이전에 보고된 결과이며 이번엔 원본 부재로 재실행하지 못했다.
- 보고된 개발 실행 방식은 `WAKA_PLAZA=1`, `WAKA_OUTPUT`, `WAKA_SITE_URL`을 설정한 `npm run build`와 `python plaza/server.py --static … --db … --mount /oracle/`이다. SQLite 경로는 정적 산출물 밖에 둔다. 실제 실행 방법과 설정값은 복구한 소스의 문서와 대조한다.

## 다음 환경에서 이어받는 순서

1. 원래 checkout의 `git status`, `git worktree list`, `git branch -avv`, `git reflog --all`, `git cat-file -t a1557d3`으로 원본 여부를 확인한다. 원래 Cloud 환경의 worktree, Git bundle, 혹은 소스 ZIP만 신뢰할 수 있는 인수 대상으로 삼는다. 소스 ZIP에 Git 이력이 없다면 파일 검증 후의 새 SHA와 과거 SHA를 구분한다.
2. 원본과 신규 변경 사항을 별도로 보존하고 개발 보고서·정적 파일·SQLite 스키마·테스트를 대조한다. 실제 DB·인증정보·환경 파일이 없도록 파일과 push/backup 대상 이력을 검수한다.
3. `v2.5/kokoro-plaza`에 복구된 소스를 push한다. 동일 이름의 기존 원격 브랜치가 있다면 이력을 먼저 대조하고 강제 push를 쓰지 않는다. 다른 폴더에서 clone해 동일 SHA·트리를 확인하고 npm 및 API 테스트를 다시 실행한다. 검증된 전체 트리와 이력으로 ZIP·bundle을 만든 뒤 별도 폴더에서 압축 해제와 clone을 확인한다.
4. 소스 인계가 끝난 뒤 `v2.6/private-beta`를 올바른 기준에서 시작한다. 외부 인증·권한·동기화·신고·삭제, 실제 기기와 Firefox·WebKit, 접근 제한 베타를 검증한다. 출시에는 081~100 감수와 이용 권리, 정책, 운영 대응 검증이 남아 있다.

별도 승인 후 운영용 정적 결과물을 배포하며 기존 주소와 저장 키를 보존한다. 장애 시 배포 커밋을 revert하고 Pages가 승인된 버전의 파일을 제공하는지 확인한다. 현재 기준은 `185093b6c03e4d37560865e4be7d1df9d85e9d5b`이다. 마음광장을 일반 공개하거나 운영 DB를 변경할 근거로 이 인수인계를 사용하지 않는다.
