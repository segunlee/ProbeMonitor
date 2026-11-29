# vendor

`three.bundle.js` — three.js r187(MIT License, https://github.com/mrdoob/three.js) + `examples/jsm/controls/OrbitControls.js`를
esbuild로 번들·최소화한 단일 ES 모듈. 배포 시 외부 CDN에 의존하지 않기 위해 저장소에 포함했다.

재생성(개발 시 1회):
```
npm pack three   # 압축 해제 후 node_modules/three 로 배치
echo 'export * from "three"; export { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";' > entry.js
npx esbuild entry.js --bundle --minify --format=esm --outfile=three.bundle.js
```
