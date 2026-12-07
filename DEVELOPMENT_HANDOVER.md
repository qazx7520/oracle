# 和歌みくじ 개발 인수인계

## 기준 브랜치와 운영 버전

- GitHub는 `qazx7520/oracle`, 운영 사이트는 `https://qazx7520.github.io/oracle/`입니다. 운영 SHA 기준은 `185093b6c03e4d37560865e4be7d1df9d85e9d5b`입니다.
- 검증할 개발 코드는 [v2.6/kokoro-plaza-rebuild](https://github.com/qazx7520/oracle/tree/v2.6/kokoro-plaza-rebuild)에서 가져옵니다. 전체 SHA는 해당 브랜치의 `git rev-parse HEAD`와 `git ls-remote origin refs/heads/v2.6/kokoro-plaza-rebuild`를 대조합니다. 운영 Pages SHA도 작업 시작 전에 확인합니다.
- v2.5 코드 복구는 종료했습니다. v2.6은 `f94877c83eba116735ebbfeb0ff55a87fc134bd0`에서 새로 구현한 버전입니다. [이전 복구 조사 기록](https://github.com/qazx7520/oracle/blob/f94877c83eba116735ebbfeb0ff55a87fc134bd0/DEVELOPMENT_HANDOVER.md)

## 파일 구조와 실행

- 운영 기준의 기존 `index.html`, `recommend-*.js`, `cards/`, `site/`, `guide/`는 계속 정적 파일로 관리합니다. `plaza/`는 독립 한·일 화면, 연동 스크립트, Python API와 SQLite 스키마입니다. `deploy/private-beta/`는 TLS 설정과 DB 복구 도구, `test/`는 신규 검수입니다.
- `python3 plaza/server.py`로 기존 와카 사이트를 로컬에서 봅니다. `WAKA_PLAZA=1`과 프로젝트 밖의 `WAKA_PLAZA_DB`를 설정해야 마음광장을 엽니다. 공개 첨부 승인 목록 `WAKA_APPROVED_CARDS`는 기본 공란입니다. 실제 코드는 CLI로 발급하고 SQLite에 해시만 저장하며, DB·인증정보는 저장소에 넣지 않습니다.
- `npm test`가 정적 및 API 테스트를 실행합니다. `npm run test:browser`는 설치된 Playwright와 Chromium을 사용합니다. 필요하면 `WAKA_PLAYWRIGHT_PATH`와 `WAKA_BROWSER_PATH`를 지정합니다. `WAKA_CADDY=/path/to/caddy npm run test:gateway`는 8925가 비어 있는 로컬에서 실행합니다.
- [개발 보고서](docs/V2.6_DEVELOPMENT_REPORT.md) · [실행·복구 방법](docs/V2.6_PRIVATE_BETA_GUIDE.md) · [검수 결과](docs/V2.6_TEST_REPORT.md)

## 운영자 확인

출시 전에 접근을 제한한 별도 HTTPS 환경과 DB, 서로 다른 실제 기기, Firefox·WebKit, 신고 운영자 대응을 확인합니다. 081~100 작품 감수, 콘텐츠 이용 권리·정책은 별도 출시 과제입니다. 광장 광고·분석은 적용하지 않았습니다. 운영 사이트 `main` 반영은 별도 승인 후 실시하며, 장애 시 배포 커밋을 revert하고 Pages와 기존 저장 기록을 확인합니다.
