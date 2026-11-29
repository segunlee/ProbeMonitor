#!/usr/bin/env python3
"""Wikimedia Commons에서 탐사선 대표 이미지(썸네일 800px)와 저작자/라이선스를 받아 docs/img/ 와 docs/data/images.js 생성.
사용: python3 -I tools/fetch_images.py   (표준 라이브러리만 사용, 속도 제한 시 재시도)"""
import json, os, re, time, html, urllib.request, urllib.parse
UA = {"User-Agent": "ProbeMonitorBot/1.0 (educational static site)"}
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
# probe id -> (Commons 파일명, 한국어 캡션)
PICK = {
 "voyager1": ("Voyager spacecraft (cropped2).jpg", "보이저 탐사선 (1·2호 동일 설계)"),
 "voyager2": ("Voyager spacecraft (cropped2).jpg", "보이저 탐사선 (1·2호 동일 설계)"),
 "pioneer10": ("Pioneer 10-11 spacecraft.jpg", "파이어니어 10·11호 상상도"),
 "pioneer11": ("Pioneer 10-11 spacecraft.jpg", "파이어니어 10·11호 상상도"),
 "newhorizons": ("New Horizons 1.jpg", "뉴허라이즌스"),
 "parker": ("Parker Solar Probe.jpg", "파커 태양 탐사선"),
 "solo": ("Solar Orbiter spacecraft is prepared for encapsulation in the United Launch Alliance Atlas V payload fairing.jpg", "발사 전 페어링에 실리는 솔라 오비터"),
 "bepicolombo": ("BepiColombo spacecraft stack ESA380846.jpg", "베피콜롬보 결합체"),
 "juice": ("Juice in a nutshell ESA24640426.png", "주스(JUICE) 개요도"),
 "clipper": ("Europa Clipper Team Deploys Magnetometer Boom.jpg", "자력계 붐을 펼치는 유로파 클리퍼"),
 "psyche": ("Psyche Spacecraft Unwrapped (KSC-20220503-PH-ILW01 0062).jpg", "발사 준비 중인 프시케"),
 "hayabusa2": ("20190605 hayabusa-diagram-tpr-01-without-labels.png", "하야부사2 구조도"),
 "osiris": ("OSIRIS-REx Spacecraft Prepared for Mission.jpg", "발사 준비 중인 오시리스-렉스"),
 "dart": ("Artist's illustration of NASA's Double Asteroid Redirection Test Mission.jpg", "DART 상상도"),
 "lucy": ("NHQ202110160001 - Lucy Spacecraft Prelaunch.jpg", "발사 전 루시"),
 "cassini": ("Saturn from Cassini Orbiter (2004-10-06).jpg", "카시니가 촬영한 토성"),
 "galileo": ("Artwork Galileo-Io-Jupiter.JPG", "갈릴레오와 이오·목성 상상도"),
 "ulysses": ("Ulysses spacecraft.jpg", "율리시스"),
 "rosetta": ("Rosetta spacecraft model.png", "로제타 (모형 렌더)"),
 "juno": ("Juno spacecraft model 1.png", "주노 (모형 렌더)"),
 "hera": ("Hera spacecraft design.jpg", "헤라 설계도"),
 "mmx": ("Mmxspacecraft 0.jpg", "MMX"),
 "stardust": ("Cida-stardust-spacecraft.png", "스타더스트"),
 "deepimpact": ("Deep Impact.jpg", "딥 임팩트"),
 "genesis": ("Genesis Spacecraft in Collection Configuration.jpg", "태양풍 포집 형태의 제네시스"),
 "near": ("Near Shoemaker.jpg", "니어 슈메이커"),
 "messenger": ("MESSENGER - spacecraft at mercury - atmercury lg.jpg", "수성의 메신저(상상도)"),
 "dawn": ("Dawn Flight Configuration 2.jpg", "돈 비행 형태"),
 "hayabusa": ("Hayabusa hover.jpg", "이토카와 위의 하야부사(상상도)"),
 "mro": ("Mars Reconnaissance Orbiter spacecraft model.png", "화성 정찰 궤도선 (모형 렌더)"),
 "maven": ("Maven spacecraft full.jpg", "메이븐"),
 "odyssey": ("Mars Odyssey spacecraft model.png", "마스 오디세이 (모형 렌더)"),
 "marsexpress": ("Mars Express illustration highlighting MARSIS antenna.jpg", "마스 익스프레스 (일러스트)"),
 "tgo": ("ExoMars Trace Gas Orbiter Model at ESOC.JPG", "엑소마스 TGO (ESOC 실물 모형)"),
 "tianwen1": ("Tianwen-1 in Mars orbit.jpg", "화성 궤도의 톈원 1호(상상도)"),
 "mom": ("Mars Orbiter Mission Spacecraft.jpg", "망갈리안"),
 "msl": ("Curiosity rover selfie at Mont Mercou Sol 3070 (53677088587).jpg", "큐리오시티 셀피"),
 "perseverance": ("Diagram of the perseverance rover-instruments.jpg", "퍼서비어런스 장비 구성도"),
 "akatsuki": ("Akatsuki CG01.png", "아카쓰키 (CG)"),
 "venusexpress": ("Venus Express in orbit.jpg", "금성 궤도의 비너스 익스프레스(상상도)"),
 "mariner2": ("Mariner 2.jpg", "마리너 2호"),
 "danuri": ("Kplo rendered image.png", "다누리 (렌더링)"),
 "lro": ("NASA's Lunar Reconnaissance Orbiter (LRO) INTEGRATION GODDARD SPACE FLIGHT CENTER - DPLA - c64e8b0a0821ff0607cc09d8f6c5def2.jpg", "조립 중인 LRO"),
 "chandrayaan2": ("Chandrayaan-2 orbiter in clean-room being integrated with payloads.jpg", "조립 중인 찬드라얀 2호 궤도선"),
 "jwst": ("James Webb Space Telescope Mirror37.jpg", "제임스 웹 우주망원경 주경"),
 "soho": ("NASA SOHO spacecraft.png", "소호"),
 "euclid": ("Euclid Spacecraft in Cleanroom (PIA25783) (cropped).jpg", "클린룸의 유클리드"),
 "imap": ("Interstellar Mapping and Acceleration Probe rendering.png", "IMAP (렌더링)"),
 "dscovr": ("Deep Space Climate Observatory (DSCOVR).jpg", "DSCOVR"),
 "spitzer": ("Spitzer space telescope.jpg", "스피처 우주망원경"),
 "kepler": ("Kepler Space Telescope spacecraft model 1.png", "케플러 (모형 렌더)"),
 "gaia": ("Gaia spacecraft.jpeg", "가이아"),
}

def get(url, tries=6):
    for i in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except Exception as e:
            print("  retry", url[-60:], e); time.sleep(20 * (i + 1))
    raise SystemExit("실패: " + url)
files = sorted({v[0] for v in PICK.values()})
pages = []
for i in range(0, len(files), 25):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata",
                                "iiurlwidth": 800, "titles": "|".join("File:" + f for f in files[i:i + 25])})
    pages += list(json.loads(get("https://commons.wikimedia.org/w/api.php?" + q))["query"]["pages"].values()); time.sleep(3)
info = {}
for p in pages:
    ii = p["imageinfo"][0]; m = ii["extmetadata"]; clean = lambda k: html.unescape(re.sub(r"<[^>]+>", "", m.get(k, {}).get("value", ""))).strip()
    info[p["title"][5:]] = {"thumb": ii["thumburl"], "page": ii["descriptionurl"], "author": clean("Artist")[:120] or clean("Credit")[:120],
                            "license": clean("LicenseShortName"), "licenseUrl": m.get("LicenseUrl", {}).get("value", "")}
os.makedirs(os.path.join(ROOT, "img"), exist_ok=True)
saved = {}
for f in files:
    i = info[f]; ext = os.path.splitext(i["thumb"].split("?")[0])[1].lower() or ".jpg"
    name = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(f)[0].lower()).strip("-")[:40] + ext
    path = os.path.join(ROOT, "img", name)
    if not os.path.exists(path):
        open(path, "wb").write(get(i["thumb"])); time.sleep(3)
    saved[f] = name
out = {pid: {"file": "img/" + saved[f], "caption": cap, "author": info[f]["author"], "license": info[f]["license"],
             "licenseUrl": info[f]["licenseUrl"], "page": info[f]["page"]} for pid, (f, cap) in PICK.items()}
with open(os.path.join(ROOT, "data", "images.js"), "w") as fh:
    fh.write("// 자동 생성 — tools/fetch_images.py (Wikimedia Commons). 저작자·라이선스 표기 포함\nwindow.IMAGES = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")
print("saved", len(saved), "files")
