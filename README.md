# Probe Monitor

우주 탐사선의 비행 경로와 현재(개략) 위치를 2D/3D로 보여주는 정적 웹사이트. 기획: [PLAN.md](PLAN.md), 결과/한계: [RESULT.md](RESULT.md).

## 구조
- `docs/` — 배포 대상(index.html, main.js, view3d.js, style.css, data/, vendor/)
- `tools/fetch_images.py` — Wikimedia Commons에서 탐사선 사진과 저작자·라이선스 정보를 받아 `docs/img/`, `docs/data/images.js` 생성
- `tools/fetch_horizons.py` — NASA/JPL Horizons에서 좌표를 받아 `docs/data/trajectories.js` 생성

## 실행
```
cd docs && python3 -m http.server 8765   # → http://localhost:8765  (3D는 file://로 열면 동작하지 않음)
```
## 데이터 갱신
`python3 -I tools/fetch_horizons.py` (스크립트 상단 `AS_OF` 수정 후)

## 배포 (GitHub Pages)
Settings → Pages → Source를 `main` 브랜치의 `/docs` 폴더로 설정(설정 완료). main에 push하면 자동 게시된다. (폴더명이 docs인 이유: 브랜치 기반 Pages는 `/` 또는 `/docs`만 선택 가능)
