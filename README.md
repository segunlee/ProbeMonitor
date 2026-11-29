# Probe Monitor

우주 탐사선의 비행 경로와 현재(개략) 위치를 보여주는 정적 웹사이트. 기획: [PLAN.md](PLAN.md), 결과/한계: [RESULT.md](RESULT.md).

실행: `python3 -m http.server 8000` → http://localhost:8000
데이터 갱신: `python3 -I tools/fetch_horizons.py` (NASA/JPL Horizons)
