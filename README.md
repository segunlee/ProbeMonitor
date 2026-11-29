# Probe Monitor

우주 탐사선의 비행 경로와 현재(개략) 위치를 2D/3D로 보여주는 정적 웹사이트. 기획: [PLAN.md](PLAN.md), 결과/한계: [RESULT.md](RESULT.md).

## 구조
- `public/` — 배포 대상(index.html, main.js, view3d.js, style.css, data/, vendor/)
- `tools/fetch_horizons.py` — NASA/JPL Horizons에서 좌표를 받아 `public/data/trajectories.js` 생성
- `.github/workflows/pages.yml` — GitHub Pages 자동 배포

## 실행
```
cd public && python3 -m http.server 8765   # → http://localhost:8765  (3D는 file://로 열면 동작하지 않음)
```
## 데이터 갱신
`python3 -I tools/fetch_horizons.py` (스크립트 상단 `AS_OF` 수정 후)

## 배포 (GitHub Pages)
저장소를 GitHub에 올린 뒤 Settings → Pages → Source를 "GitHub Actions"로 설정하면 main push마다 `public/`이 게시된다.
