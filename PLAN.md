# Probe Monitor — 기획서 (PLAN)

데이터 기준일: **2026-11-29** (TDB 00:00 기준 위치)

## 1. 목적
지구에서 발사되어 지구 궤도를 벗어난 주요 우주 탐사선의 **① 비행 경로**와 **② 현재(대략) 위치**를 한 화면에서 보여주는 인터랙티브 정적 웹사이트. 탐사선이 "지금 태양·지구에서 얼마나 멀리 있는가"를 직관적으로 파악하는 것이 핵심이다.

## 2. 탐사선 선정 기준
**포함 규칙**: 지구 궤도를 벗어나 행성간/심우주 궤적을 비행했거나 비행 중이며, 그 *궤적 자체*가 임무의 핵심(플라이바이, 순항, 태양 근접·극궤도, 소행성 랑데부/충돌, 외행성계 탐사, 태양권 이탈)인 주요 탐사선.

**제외 규칙(v1)**: 한 행성 주위만 도는/내려앉는 임무(Juno, Mars 궤도선·착륙선, MESSENGER, Tianwen-1 등), 지구-달 계, 지구 근방 L1/L2 천문대(JWST 등), 단순 달 탐사선. 이유: 이 사이트의 주제는 "일심 궤적"이며 위 임무는 좁은 영역에 머물러 개략도에서 구분되지 않는다. (BepiColombo는 8년 순항이 핵심이므로 포함.)

**수록 19기**: Voyager 1/2, Pioneer 10/11, New Horizons, Parker Solar Probe, Solar Orbiter, BepiColombo, JUICE, Europa Clipper, Psyche, Hayabusa2, OSIRIS-REx(OSIRIS-APEX), DART, Lucy, Cassini, Galileo, Ulysses, Rosetta.

## 3. 데이터 출처
| 데이터 | 출처 |
|---|---|
| 경로·현재 위치(일심 황도 J2000 직교좌표, AU) | **NASA/JPL Horizons API** (`ssd.jpl.nasa.gov/api/horizons.api`, VECTORS, CENTER=500@10, REF_PLANE=ECLIPTIC). `tools/fetch_horizons.py`가 받아 `data/trajectories.js` 생성 |
| 지구까지 거리·광행시간 | 위 좌표에서 계산(기하학적 거리 ÷ c). 지구도 Horizons(399) |
| 임무 상태·설명 | 각 미션 공식 페이지(NASA, ESA, JAXA) 및 검색으로 확인한 보도 — URL은 `data/probes.js`의 `sources`와 RESULT.md에 기록 |

## 4. 화면 구성
- **상단 배너**: "개략도 · 축척 아님 · 기준일 2026-11-29" 상시 표시.
- **중앙 메인 뷰**: 2D 평면(Canvas, 황도면 투영) ↔ 3D(three.js, 궤도 회전/줌) 전환. 태양, 8개 행성 궤도·현재 위치, 탐사선 현재 위치 마커. **경로는 기본 숨김, 선택한 탐사선만 표시**(옵션 '모든 경로 보기'). **거리 압축(√) 기본 ON**: 반경을 √r로 변환해 내행성과 심우주 탐사선을 한 화면에 표시(비례 아님, 끌 수 있음). 2D 배율 프리셋 4단계 + 휠 줌 + 드래그.
- **좌측 목록**: 이름/상태/현재 거리, 정렬(태양 거리·지구 거리·발사 연도·이름)과 필터(전체/활동 중/종료).
- **우측 상세 패널**: 임무 개요, 발사 기관·연도, 목적지, 상태, 태양/지구 거리(AU·km), 광행시간, 황위, 경로 설명, 출처 링크. 선택 시 지도에서 경로 하이라이트.
- 한국어 UI.

## 5. 데이터 정확도 방침
1. 거리·좌표는 **Horizons 값만** 사용한다. 임의로 지어내지 않는다.
2. 화면은 개략도다: 황도면에 투영(z 무시)해 그리므로 황도면 밖 탐사선(Voyager 1 등)은 지도상 거리가 실제보다 짧아 보인다. 상세 패널에 **실제 태양 거리(3D)와 황위**를 따로 표시.
3. 위치 종류를 구분해 표기: `current`(현재), `predicted`(교신 두절/종료 후 Horizons 예측 궤도의 추정 현재 위치 — Pioneer 10/11, Ulysses), `final`(파괴·충돌 등 종료 지점 — Cassini, Galileo, DART, Rosetta). 종료 지점과 현재 거리를 섞어 순위 매기지 않는다.
4. 값은 기하학적 거리이며 광행시간 보정(apparent position)을 하지 않는다. 시간 기준은 2026-11-29 00:00 TDB.
5. 임무 상태는 확인 신뢰도(공식 페이지 확인 / 검색 요약만)를 RESULT.md에 명시한다.

## 6. v1 범위 / 제외
**v1 포함**: 위 19기, Canvas 평면도 + three.js 3D 뷰, 목록/정렬/필터, 상세 패널, 배율 전환, 정적 파일(빌드 도구 없음, 바닐라 JS, 외부 CDN 없음), 데이터 파일 분리(`probes.js` 수기 + `trajectories.js` 자동생성).

**v1 제외**: 실시간 자동 갱신/시간 슬라이더, 천체 크기·자전 등 실제 비율의 3D 모델링(3D는 구/마커 아이콘 개략 표현), 실시간 서버 연동(Horizons는 갱신 시 스크립트로 수동 호출), 지구-달 계·행성 위성계 확대, 모바일 전용 UI 최적화, 광행시간 보정, 영문 UI.

## 7. 갱신 방법
`python3 -I tools/fetch_horizons.py` 실행 전 스크립트 상단 `AS_OF`를 갱신 → `data/trajectories.js` 재생성. 상태 문구는 `data/probes.js`를 수기 편집.

## 8. 배포 (무료 정적 호스팅)
조사(2026-11-29, 3rd-party 비교글 + GitHub 공식 문서) 결과 후보:
| 창구 | 무료 한도(조사 기준) | 비고 |
|---|---|---|
| **GitHub Pages (채택)** | 공개 저장소 무료, 사이트 1GB, 대역폭 소프트 100GB/월 (공식 문서) | 저장소 + Actions만으로 끝남, 별도 계정 불필요. 비공개 저장소는 유료 플랜 필요 |
| Cloudflare Pages | 정적 자산 대역폭 무제한(비교글 다수), 빌드 월 500회 | 대역폭 여유가 가장 큼. 다만 제품이 Workers로 통합되는 중이라는 언급 있음 |
| Netlify / Vercel | 대역폭 100GB/월 | Vercel Hobby는 비상업 한정 |

선정 이유: 현재 `gh` 로그인 상태이고 사이트가 순수 정적이라 가장 단순. 트래픽이 커지면 같은 `public/`을 Cloudflare Pages(빌드 명령 없음, 출력 디렉터리 `public`)로 옮기면 된다.

**프로젝트 구성**: 사이트 파일을 `public/`으로 이동(배포 대상), 갱신 스크립트 `tools/`, 문서·설정은 루트. `.github/workflows/pages.yml`이 `public/`을 게시. `public/_headers`(Cloudflare/Netlify 캐시), `netlify.toml`은 대안용. 3D 모듈은 ES 모듈이라 `file://`로는 동작하지 않고 http(s) 서버가 필요하다.
