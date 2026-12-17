# Probe Monitor 2.0

53기의 우주 탐사선과 태양계를 살펴보는 한국어 정적 웹 앱입니다. WebGL 2가 지원되면 Three.js 지도를 열고, 지원되지 않으면 Canvas 2D 지도로 전환합니다.

## 실행과 검증

저장소 루트에서 아래 명령을 실행한 뒤 http://localhost:8765 를 엽니다. ES 모듈과 좌표 파일을 읽기 위해 HTTP 서버가 필요합니다.

```sh
python3 -m http.server 8765 --directory docs
```

좌표 경계와 거리 계산 테스트는 Node.js 22.12 이상에서 실행합니다.

```sh
node --test tools/test_ephemeris.mjs
```

## 탐색

- 목록에서 탐사선을 선택하면 상세 패널이 열립니다. 지구 주변 임무는 지구 중심 지도로 이동합니다. 3D에서 드래그로 회전하고 휠이나 핀치로 확대합니다.
- 목록의 ＋로 최대 3기를 담고 비교 화면을 엽니다. 색상은 선택한 임무의 궤도와 연결됩니다. 필터의 활동 상태는 데이터 기준일 기준입니다.
- 날짜를 입력하거나 시간 바를 드래그합니다. 상세 패널의 주요 시점이나 시간 바의 다이아몬드를 눌러 이동합니다. 모바일에서는 상세 패널의 상단 손잡이로 높이를 조절합니다.

## 좌표와 한계

NASA/JPL Horizons의 황도 J2000 좌표를 정적으로 저장합니다. 시간 범위는 1962-01-01부터 2029-01-01까지이며 실제 좌표 제공 기간은 임무마다 다릅니다. 표본 시각은 TDB 일 단위이고 위치는 표본 간 선형 보간값입니다. 근접 비행이나 달 저궤도에서 오차가 커질 수 있습니다. 광행시간은 기하학적 거리 기준입니다.

기준일 이후 및 교신 종료 후 위치는 예측으로 표시합니다. 일부 화성·금성 임무는 자체 좌표가 끝난 뒤 행성 중심을 대용합니다. 임무 이력과 좌표 제공 기간은 독립적입니다. 과거 이력은 요약이며 모든 조우를 포함하지 않습니다. 행성 표면은 절차적으로 만든 표현이고 천체와 마커의 크기는 과장되어 있습니다.

## 데이터 갱신

기준일을 변경할 경우 tools/fetch_horizons.py의 AS_OF와 임무별 가용 기간을 검토하고 두 파일을 순서대로 갱신합니다. Horizons 호출에는 네트워크가 필요합니다.

```sh
python3 -I tools/fetch_horizons.py
python3 -I tools/fetch_horizons.py --timeline
node --test tools/test_ephemeris.mjs
```

docs/data/probes.js와 docs/missions.js의 임무 설명과 날짜는 수동 관리합니다. 사진과 라이선스는 tools/fetch_images.py와 docs/data/images.js에서 관리합니다. 기존 조사 기록은 [RESULT.md](RESULT.md)에 있습니다.

GitHub Pages와 Netlify는 빌드 없이 docs/를 게시합니다. main에 push하면 자동 게시됩니다.
