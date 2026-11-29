#!/usr/bin/env python3
"""JPL Horizons API에서 탐사선/행성 일심(heliocentric) 황도면 좌표를 받아 data/trajectories.js 생성.
사용: python3 -I tools/fetch_horizons.py   (표준 라이브러리만 사용)
"""
import json, re, math, urllib.request, urllib.parse, datetime, sys, os

AS_OF = "2026-11-29"
C_KM_S = 299792.458
AU_KM = 149597870.7
API = "https://ssd.jpl.nasa.gov/api/horizons.api"

# id: (Horizons 대상, 시작, 끝, 스텝(일)) — 끝이 AS_OF이면 '현재', 아니면 종료 시점(최종 위치)
PROBES = {
  "voyager1":   ("-31",  "1977-09-10", AS_OF, 60),
  "voyager2":   ("-32",  "1977-08-21", AS_OF, 60),
  "pioneer10":  ("-23",  "1972-03-04", AS_OF, 45),
  "pioneer11":  ("-24",  "1973-04-07", AS_OF, 30),
  "newhorizons":("-98",  "2006-01-20", AS_OF, 20),
  "parker":     ("-96",  "2018-08-13", AS_OF, 2),
  "solo":       ("-144", "2020-02-11", AS_OF, 3),
  "bepicolombo":("-121", "2018-10-21", AS_OF, 3),
  "juice":      ("-28",  "2023-04-15", AS_OF, 4),
  "clipper":    ("-159", "2024-10-15", AS_OF, 4),
  "psyche":     ("-255", "2023-10-14", AS_OF, 5),
  "hayabusa2":  ("-37",  "2014-12-04", AS_OF, 10),
  "osiris":     ("-64",  "2016-09-09", AS_OF, 8),
  "dart":       ("-135", "2021-11-25", "2022-09-26", 2),
  "lucy":       ("-49",  "2021-10-17", AS_OF, 8),
  "cassini":    ("-82",  "1997-10-16", "2017-09-15 11:00", 10),
  "galileo":    ("-77",  "1989-10-20", "2003-09-21", 10),
  "ulysses":    ("-55",  "1990-10-07", AS_OF, 15),
  "rosetta":    ("-226", "2004-03-03", "2016-09-30", 6),
}
# 종료/교신두절 후에도 궤도를 도는 탐사선: Horizons 예측 궤도로 AS_OF 위치를 추정하고, 마지막 교신/종료 지점을 별도 기록
PREDICTED = {"pioneer10":"2003-01-23 12:00","pioneer11":"1995-09-30 12:00","ulysses":"2009-06-30 12:00"}
PLANETS = {"mercury":("199",88),"venus":("299",225),"earth":("399",365),"mars":("499",687),
           "jupiter":("599",4333),"saturn":("699",10759),"uranus":("799",30687),"neptune":("899",60190)}

def horizons(cmd, start, stop, step, center="500@10"):
    q = {"format":"text","COMMAND":f"'{cmd}'","OBJ_DATA":"NO","MAKE_EPHEM":"YES","EPHEM_TYPE":"VECTORS",
         "CENTER":f"'{center}'","START_TIME":f"'{start}'","STOP_TIME":f"'{stop}'","STEP_SIZE":f"'{step}'",
         "REF_PLANE":"ECLIPTIC","OUT_UNITS":"AU-D","VEC_TABLE":"1","CSV_FORMAT":"YES"}
    url = API + "?" + urllib.parse.urlencode(q)
    txt = urllib.request.urlopen(url, timeout=120).read().decode()
    m = re.search(r"\$\$SOE(.*?)\$\$EOE", txt, re.S)
    if not m:
        raise RuntimeError(txt.strip()[:400])
    name = re.search(r"Target body name: (.*?)\s{2,}", txt)
    rows = []
    for line in m.group(1).strip().splitlines():
        p = [s.strip() for s in line.split(",")]
        rows.append((p[1].replace("A.D. ", ""), float(p[2]), float(p[3]), float(p[4])))
    return (name.group(1) if name else cmd), rows

def plus1(d):
    return (datetime.date.fromisoformat(d) + datetime.timedelta(days=1)).isoformat()

out = {"asOf": AS_OF, "source": "NASA/JPL Horizons API (ssd.jpl.nasa.gov/api/horizons.api), 일심 황도 J2000 직교좌표, AU",
       "probes": {}, "planets": {}}
earth_now = None
# 지구 현재 + 행성
for k,(cid,period) in PLANETS.items():
    _, now = horizons(cid, AS_OF, plus1(AS_OF), "1d")
    _, path = horizons(cid, AS_OF, (datetime.date.fromisoformat(AS_OF)+datetime.timedelta(days=period)).isoformat(), f"{max(2,period//150)}d")
    out["planets"][k] = {"now":[round(v,4) for v in now[0][1:]], "path":[[round(r[1],3),round(r[2],3),round(r[3],3)] for r in path]}
    if k=="earth": earth_now = now[0][1:]
out["earthPathDates"] = None

def earth_at(date):
    _, e = horizons("399", date, plus1(date), "1d")
    return e[0][1:]

for k,(cid,s,e,step) in PROBES.items():
    try:
        name, rows = horizons(cid, s, e, f"{step}d")
        # 마지막(종료/현재) 시점 위치
        if e == AS_OF: _, last = horizons(cid, e, plus1(e), "1d")
        else:
            t0 = datetime.datetime.fromisoformat(e)
            _, last = horizons(cid, e, (t0+datetime.timedelta(minutes=30)).strftime("%Y-%m-%d %H:%M"), "10m")
    except Exception as ex:
        print("FAIL", k, ex, file=sys.stderr); continue
    final = last[0]
    ref_earth = earth_now if e==AS_OF else earth_at(e[:10])
    x,y,z = final[1:]
    r = math.sqrt(x*x+y*y+z*z)
    d = math.sqrt(sum((a-b)**2 for a,b in zip((x,y,z),ref_earth)))
    out["probes"][k] = {
      "horizonsName": name, "horizonsId": cid, "positionDate": e,
      "xyz": [round(x,4),round(y,4),round(z,4)],
      "sunDistAU": round(r,4), "earthDistAU": round(d,4),
      "earthDistKm": round(d*AU_KM), "sunDistKm": round(r*AU_KM),
      "lightTimeMin": round(d*AU_KM/C_KM_S/60,2),
      "eclipticLatDeg": round(math.degrees(math.asin(z/r)),1),
      "path": [[round(p[1],3),round(p[2],3),round(p[3],3)] for p in rows] + [[round(x,3),round(y,3),round(z,3)]],
    }
    rec = out["probes"][k]
    rec["positionKind"] = "predicted" if k in PREDICTED else ("current" if e==AS_OF else "final")
    if k in PREDICTED:
        ed = PREDICTED[k]; t0 = datetime.datetime.fromisoformat(ed)
        _, lc = horizons(cid, ed, (t0+datetime.timedelta(minutes=30)).strftime("%Y-%m-%d %H:%M"), "10m")
        lx,ly,lz = lc[0][1:]
        rec["lastContact"] = {"date": ed[:10], "xy":[round(lx,3),round(ly,3)], "xyz":[round(lx,3),round(ly,3),round(lz,3)], "sunDistAU": round(math.sqrt(lx*lx+ly*ly+lz*lz),3)}
    print(k, name, e, "sun %.3f AU  earth %.3f AU"%(r,d))

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "data")
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "trajectories.js"),"w") as f:
    f.write("// 자동 생성 파일 — tools/fetch_horizons.py (수정하지 말고 스크립트로 갱신)\n")
    f.write("window.TRAJ = " + json.dumps(out, separators=(",",":")) + ";\n")
