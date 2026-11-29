// 수기 관리 메타데이터. 좌표·거리는 data/trajectories.js(자동 생성, Horizons)에서 id로 결합한다.
// confidence: "official" = 공식 페이지(검색 결과에 나온 URL)로 상태 확인 / "report" = 보도·검색 요약 / "background" = 확정된 과거 사실(지식 기반, 이번 세션에서 재확인 안 함)
(function () {
  const S = {
    horizons: { title: "NASA/JPL Horizons API", url: "https://ssd.jpl.nasa.gov/api/horizons.api" },
    voyager: { title: "NASA — Where Are Voyager 1 and 2 Now?", url: "https://science.nasa.gov/mission/voyager/where-are-voyager-1-and-voyager-2-now/" },
    bepi: { title: "ESA — BepiColombo 수성 도착 최신 소식", url: "https://www.esa.int/Science_Exploration/Space_Science/BepiColombo/Latest_updates_BepiColombo_s_arrival_at_Mercury" },
    haya: { title: "JAXA — Hayabusa2 Torifune 플라이바이 결과 (2026-07-30)", url: "https://global.jaxa.jp/press/2026/07/20260730-1_e.html" },
    parker: { title: "NASA — Parker Solar Probe 블로그 (2026-09-10)", url: "https://science.nasa.gov/blogs/parker-solar-probe/2026/09/10/after-latest-swing-past-sun-nasas-parker-solar-probe-checks-in/" },
    apex: { title: "OSIRIS-APEX 공식 사이트", url: "https://apexweb.lpl.arizona.edu/" },
    clipper: { title: "EPSC 2026 초록 — Europa Clipper 지구 플라이바이(2026-12-03)", url: "https://meetingorganizer.copernicus.org/EPSC2026/EPSC2026-284.html" },
    active: { title: "Wikipedia — List of active Solar System probes", url: "https://en.wikipedia.org/wiki/List_of_active_Solar_System_probes" }
  };

  window.PROBES = [
    {
      id: "voyager1", name: "보이저 1호", nameEn: "Voyager 1", agency: "NASA", launch: 1977, status: "active",
      destination: "목성·토성 플라이바이 후 성간 공간",
      statusNote: "활동 중 · 성간 공간 비행. 전력 감소로 과학 장비를 순차 종료 중(검색 보도 기준 2기 가동).",
      summary: "인류가 만든 가장 멀리 있는 물체. 1979년 목성, 1980년 토성(및 타이탄)을 지나 토성 중력으로 황도면 위쪽으로 휘었고, 2012년 태양권계면을 지나 성간 공간에 들어갔다.",
      path: "지구 → 목성(1979) → 토성(1980) → 황도면 북쪽으로 탈출 → 성간 공간.",
      confidence: "report", sources: [S.voyager, S.horizons]
    },
    {
      id: "voyager2", name: "보이저 2호", nameEn: "Voyager 2", agency: "NASA", launch: 1977, status: "active",
      destination: "목성·토성·천왕성·해왕성 그랜드 투어 후 성간 공간",
      statusNote: "활동 중 · 성간 공간 비행. 전력 감소로 장비 순차 종료 중(검색 보도 기준 3기 가동, 보도 간 불일치 있음).",
      summary: "천왕성(1986)과 해왕성(1989)을 방문한 유일한 탐사선. 2018년 성간 공간에 진입했다.",
      path: "지구 → 목성(1979) → 토성(1981) → 천왕성(1986) → 해왕성(1989) → 황도면 남쪽으로 탈출.",
      confidence: "report", sources: [S.voyager, S.horizons]
    },
    {
      id: "pioneer10", name: "파이어니어 10호", nameEn: "Pioneer 10", agency: "NASA", launch: 1972, status: "ended",
      destination: "목성 플라이바이 후 태양계 밖",
      statusNote: "종료 · 마지막 교신 2003-01-23. 이후 관성 비행(위치는 Horizons 예측 궤도).",
      summary: "소행성대를 통과하고 목성에 최초로 접근한 탐사선(1973). 마지막 신호 이후에도 항성 간 공간으로 계속 나아가고 있다.",
      path: "지구 → 소행성대 → 목성(1973) → 태양계 바깥 방향(황도면 거의 근처).",
      confidence: "background", sources: [S.horizons]
    },
    {
      id: "pioneer11", name: "파이어니어 11호", nameEn: "Pioneer 11", agency: "NASA", launch: 1973, status: "ended",
      destination: "목성·토성 플라이바이 후 태양계 밖",
      statusNote: "종료 · 1995년 교신 두절(임무 종료 1995-09-30 기준). 이후 관성 비행(위치는 Horizons 예측 궤도).",
      summary: "토성에 최초로 접근한 탐사선(1979). 목성(1974) 중력 도움으로 토성으로 향했다.",
      path: "지구 → 목성(1974) → 토성(1979) → 태양계 바깥 방향.",
      confidence: "background", sources: [S.horizons]
    },
    {
      id: "newhorizons", name: "뉴허라이즌스", nameEn: "New Horizons", agency: "NASA", launch: 2006, status: "active",
      destination: "명왕성, 카이퍼 벨트",
      statusNote: "활동 중 · 카이퍼 벨트 확장 임무(검색 요약 기준, 2026-11 직접 확인 못함).",
      summary: "2015년 명왕성을 최초로 근접 탐사하고 2019년 카이퍼 벨트 천체 아로코스(Arrokoth)를 플라이바이했다.",
      path: "지구 → 목성(2007, 중력 도움) → 명왕성(2015) → 아로코스(2019) → 카이퍼 벨트 순항.",
      confidence: "report", sources: [S.active, S.horizons]
    },
    {
      id: "parker", name: "파커 태양 탐사선", nameEn: "Parker Solar Probe", agency: "NASA", launch: 2018, status: "active",
      destination: "태양 코로나(근일점 약 0.046 AU)",
      statusNote: "활동 중 · 2026-09-04 29번째 근일점 통과. 임무는 2029년까지 연장(검색 요약).",
      summary: "금성 중력 도움을 반복해 궤도를 줄이며 태양에 가장 가까이 접근한 인류 물체. 약 88일 주기로 태양을 돈다.",
      path: "지구 → 금성 플라이바이 7회 → 88일 주기 타원 궤도(근일점 약 6백만 km).",
      confidence: "official", sources: [S.parker, S.horizons]
    },
    {
      id: "solo", name: "솔라 오비터", nameEn: "Solar Orbiter", agency: "ESA/NASA", launch: 2020, status: "active",
      destination: "태양 근접 관측, 극 지역 관측",
      statusNote: "활동 중 · 2025년부터 황도면 밖 단계(검색된 EGU 2026 초록 기준).",
      summary: "금성·지구 중력 도움으로 궤도 경사를 점차 키워 태양 극 지역을 최초로 근접 관측한다.",
      path: "지구 → 금성/지구 플라이바이 반복 → 약 0.3 AU 근일점의 경사 궤도.",
      confidence: "report", sources: [S.active, S.horizons]
    },
    {
      id: "bepicolombo", name: "베피콜롬보", nameEn: "BepiColombo", agency: "ESA/JAXA", launch: 2018, status: "active",
      destination: "수성",
      statusNote: "활동 중 · 2026-11-21 수성 궤도 진입(제동 연소가 소프트웨어 문제로 일부만 수행, 75시간 궤도). MPO/Mio 분리 예정 2026-12-09~10.",
      summary: "ESA와 JAXA의 합작 수성 탐사선(MPO+Mio). 8년 비행 끝에 2026-11 수성 궤도에 진입했다. 지도의 궤적은 일심 궤적이며 수성 주변 궤도는 표현하지 못한다.",
      path: "지구 → 지구 1회 → 금성 2회 → 수성 6회 플라이바이 → 궤도 진입(2026-11-21).",
      confidence: "official", sources: [S.bepi, S.horizons]
    },
    {
      id: "juice", name: "주스 (JUICE)", nameEn: "JUICE", agency: "ESA", launch: 2023, status: "active",
      destination: "목성, 가니메데 주위 궤도",
      statusNote: "활동 중 · 순항(검색 요약 기준: 2031년 목성 도착, 이후 가니메데 궤도).",
      summary: "목성의 얼음 위성(가니메데·유로파·칼리스토)을 탐사한다. 지구-금성 중력 도움 연쇄로 이동 중.",
      path: "지구 → 달-지구 플라이바이 → 금성 → 지구 중력 도움 → 목성(2031).",
      confidence: "report", sources: [S.active, S.horizons]
    },
    {
      id: "clipper", name: "유로파 클리퍼", nameEn: "Europa Clipper", agency: "NASA", launch: 2024, status: "active",
      destination: "목성계, 유로파 다중 플라이바이",
      statusNote: "활동 중 · 2026-12-03 지구 중력 도움 예정(지금 지구에서 약 0.03 AU). 목성 도착 2030-04-11.",
      summary: "얼음 위성 유로파의 생명 거주 가능성을 조사한다. 2025-03-01 화성 중력 도움을 거쳤고 곧 지구를 다시 지나 목성으로 향한다.",
      path: "지구 → 화성 플라이바이(2025-03) → 지구 플라이바이(2026-12-03) → 목성(2030).",
      confidence: "report", sources: [S.clipper, S.horizons]
    },
    {
      id: "psyche", name: "프시케", nameEn: "Psyche", agency: "NASA", launch: 2023, status: "active",
      destination: "금속 소행성 (16) Psyche",
      statusNote: "활동 중 · 순항(검색 요약 기준 2023-10 발사; 2029 도착 예정은 사전 지식, 최근 상태 직접 확인 못함).",
      summary: "화성-목성 사이 소행성대의 금속질 소행성을 탐사하는 임무. 화성 중력 도움을 사용한다.",
      path: "지구 → 화성 중력 도움(2026 예정) → 소행성대 Psyche(2029 예정).",
      confidence: "background", sources: [S.active, S.horizons]
    },
    {
      id: "hayabusa2", name: "하야부사2 (#)", nameEn: "Hayabusa2", agency: "JAXA", launch: 2014, status: "active",
      destination: "류구 → (확장) 토리후네 플라이바이 → 1998 KY26",
      statusNote: "활동 중 · 2026-07-05 소행성 Torifune 고속 플라이바이 성공. 다음 목표 1998 KY26.",
      summary: "소행성 류구(Ryugu) 표본을 2020년 지구에 보낸 뒤 확장 임무로 소행성 탐사를 이어간다.",
      path: "지구 → 류구(2018-19) → 지구 표본 귀환(2020) → 토리후네(2026) → 1998 KY26(2031 예정).",
      confidence: "official", sources: [S.haya, S.horizons]
    },
    {
      id: "osiris", name: "오시리스-렉스 / 오시리스-아펙스", nameEn: "OSIRIS-REx / OSIRIS-APEX", agency: "NASA", launch: 2016, status: "active",
      destination: "베누 표본 채취 → (확장) 아포피스",
      statusNote: "활동 중 · OSIRIS-APEX로 확장 임무. 2029년 아포피스 랑데부 예정.",
      summary: "소행성 베누(Bennu) 표본을 2023-09 지구에 보낸 뒤 이름을 바꿔 지구 근접 소행성 아포피스를 탐사하는 확장 임무를 수행한다.",
      path: "지구 → 베누(2018-21) → 표본 귀환(2023) → 태양 근접 궤도 → 아포피스(2029 예정).",
      confidence: "report", sources: [S.apex, S.horizons]
    },
    {
      id: "dart", name: "다트 (DART)", nameEn: "DART", agency: "NASA", launch: 2021, status: "ended",
      destination: "소행성 디모르포스 충돌",
      statusNote: "종료 · 2022-09-26 디모르포스에 충돌(소행성 궤도 변경 시험 성공).",
      summary: "소행성 방어 기술 시험. 운동 에너지 충돌로 디모르포스의 공전 주기를 변화시켰다.",
      path: "지구 → 디디모스 쌍소행성 충돌(2022-09-26).",
      confidence: "background", sources: [S.horizons]
    },
    {
      id: "lucy", name: "루시", nameEn: "Lucy", agency: "NASA", launch: 2021, status: "active",
      destination: "목성 트로이 소행성군",
      statusNote: "활동 중 · 순항(검색 요약 기준, 2026-11 직접 확인 못함).",
      summary: "목성 궤도를 공유하는 트로이 소행성들을 최초로 탐사한다. 소행성대의 Donaldjohanson를 2025년 지나갔다.",
      path: "지구 → 지구 중력 도움 2회 → 소행성대 → 목성 트로이 L4(2027~) → L5(2033).",
      confidence: "report", sources: [S.active, S.horizons]
    },
    {
      id: "cassini", name: "카시니", nameEn: "Cassini–Huygens", agency: "NASA/ESA/ASI", launch: 1997, status: "ended",
      destination: "토성 궤도 탐사",
      statusNote: "종료 · 2017-09-15 토성 대기에 진입해 소멸.",
      summary: "2004년부터 13년간 토성계를 탐사. 호이겐스 착륙선이 타이탄에 내렸다.",
      path: "지구 → 금성 2회 → 지구 → 목성(2000) → 토성 궤도(2004–2017).",
      confidence: "background", sources: [S.horizons]
    },
    {
      id: "galileo", name: "갈릴레오", nameEn: "Galileo", agency: "NASA", launch: 1989, status: "ended",
      destination: "목성 궤도 탐사",
      statusNote: "종료 · 2003-09-21 목성 대기에 진입해 소멸.",
      summary: "목성 궤도를 돈 최초의 탐사선. 대기 탐사 프로브를 투하했다.",
      path: "지구 → 금성 → 지구 2회 → 소행성 가스프라/이다 → 목성(1995–2003).",
      confidence: "background", sources: [S.horizons]
    },
    {
      id: "ulysses", name: "율리시스", nameEn: "Ulysses", agency: "ESA/NASA", launch: 1990, status: "ended",
      destination: "태양 극궤도 경유",
      statusNote: "종료 · 2009-06-30 교신 종료. 이후에도 태양 극궤도 비행(위치는 Horizons 예측 궤도).",
      summary: "목성 중력으로 황도면 밖으로 튕겨 나가 태양 극 지역을 최초로 관측한 탐사선.",
      path: "지구 → 목성 플라이바이(1992) → 태양 극 위를 지나는 큰 경사 궤도(약 6년 주기).",
      confidence: "background", sources: [S.horizons]
    },
    {
      id: "rosetta", name: "로제타", nameEn: "Rosetta", agency: "ESA", launch: 2004, status: "ended",
      destination: "67P/추류모프-게라시멘코 혜성",
      statusNote: "종료 · 2016-09-30 혜성 표면에 하강해 임무 종료.",
      summary: "혜성 궤도를 돈 최초의 탐사선. 필레 착륙선이 혜성에 착륙(2014).",
      path: "지구 → 화성 → 지구 2회 → 소행성 스타인스/루테티아 → 혜성 67P(2014–2016).",
      confidence: "background", sources: [S.horizons]
    }
  ];
})();
