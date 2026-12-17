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
  "juno":       ("-61",  "2011-08-07", AS_OF, 8),
  "hera":       ("-91",  "2024-10-08", AS_OF, 3),
  "mmx":        ("-239", "2026-10-21", AS_OF, 1),
  "stardust":   ("-29",  "1999-02-08", "2011-03-12", 10),
  "deepimpact": ("-140", "2005-01-13", "2013-08-07", 10),
  "genesis":    ("-47",  "2001-08-12", "2004-09-07", 5),
  "near":       ("-93",  "1996-02-20", "2001-02-27", 5),
  "messenger":  ("-236", "2004-08-04", "2015-04-29", 3),
  "dawn":       ("-203", "2007-09-28", "2018-10-30", 10),
  "hayabusa":   ("-130", "2009-01-27", "2010-06-12", 7),
  "mro":        ("-74",  "2005-08-13", AS_OF, 30),
  "maven":      ("-202", "2013-11-19", AS_OF, 30),
  "odyssey":    ("-53",  "2001-04-08", AS_OF, 45),
  "marsexpress":("-41",  "2003-06-03", AS_OF, 45),
  "tgo":        ("-143", "2016-03-15", AS_OF, 30),
  "tianwen1":   ("-9901491", "2020-07-24", AS_OF, 30),
  "mom":        ("-3",   "2013-11-06", AS_OF, 30),
  "msl":        ("-76",  "2011-11-27", AS_OF, 30),
  "perseverance":("-168","2020-07-31", AS_OF, 20),
  "akatsuki":   ("-5",   "2010-05-22", AS_OF, 30),
  "venusexpress":("-248","2005-11-10", "2014-12-15", 10),
  "mariner2":   ("-2",   "1962-08-28", "1962-12-30", 2),
  "danuri":     ("-155", "2022-08-06", AS_OF, 10),
  "lro":        ("-85",  "2009-06-19", AS_OF, 30),
  "chandrayaan2":("-152","2019-07-23", AS_OF, 20),
  "jwst":       ("-170", "2021-12-27", AS_OF, 10),
  "soho":       ("-21",  "1995-12-04", AS_OF, 30),
  "euclid":     ("-680", "2023-07-03", AS_OF, 10),
  "imap":       ("-43",  "2025-09-25", AS_OF, 2),
  "dscovr":     ("-78",  "2015-02-12", AS_OF, 10),
  "spitzer":    ("-79",  "2003-08-26", "2020-01-29", 20),
  "kepler":     ("-227", "2009-03-08", "2018-10-29", 20),
  "gaia":       ("-139479","2013-12-20", AS_OF, 20),
  "stereoa":    ("-234", "2006-10-27", AS_OF, 20),
}

# 종료/교신두절 후에도 궤도를 도는 탐사선: Horizons 예측 궤도로 AS_OF 위치를 추정하고, 마지막 교신/종료 지점을 별도 기록
PREDICTED = {"pioneer10":"2003-01-23 12:00","pioneer11":"1995-09-30 12:00","ulysses":"2009-06-30 12:00",
  "maven":"2025-12-06 12:00","mom":"2022-04-01 12:00","akatsuki":"2024-04-23 12:00","gaia":"2025-03-27 12:00"}
# 지구 근방 천체: 지구 중심 좌표(경로 = 최근 N일, 간격)도 저장 → 지구 주변 확대 뷰용
GEO = {"danuri":(60,"1d"),"lro":(60,"1d"),"chandrayaan2":(60,"1d"),
  "jwst":(365,"4d"),"soho":(365,"4d"),"euclid":(365,"4d"),"imap":(60,"1d"),"dscovr":(365,"3d")}
# 행성에 구속된 탐사선(궤도선/로버): Horizons 궤도는 도착 전/일부 구간만 제공 → 경로 = 도착 시점까지, 현재 위치 = 해당 행성 위치
BOUND = {"mro":("mars","2006-03-09"),"maven":("mars","2014-09-21"),"odyssey":("mars","2001-10-23"),"marsexpress":("mars","2003-12-24"),
  "tgo":("mars","2016-10-18"),"tianwen1":("mars","2021-02-09"),"mom":("mars","2014-09-23"),"msl":("mars","2012-08-05"),"perseverance":("mars","2021-02-17"),
  "akatsuki":("venus","2015-12-06")}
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

def build_timeline():
    from pathlib import Path
    root = Path(__file__).resolve().parents[1]/"docs/data"
    base = json.loads((root/"trajectories.js").read_text().split("window.TRAJ = ")[1].strip().rstrip(";"))
    assert base["asOf"] == AS_OF
    def day(s):
        return (datetime.datetime.fromisoformat(s)-datetime.datetime(1970,1,1)).total_seconds()/86400
    def samples(cid,start,stop,step,geo=False):
        rows=horizons(cid,start,stop,step,"500@399" if geo else "500@10")[1]
        return [[day(datetime.datetime.strptime(t,"%Y-%b-%d %H:%M:%S.%f").isoformat()),*[round(v,8) for v in xyz]] for t,*xyz in rows]
    end="2029-01-01"
    data={}
    for key,(cid,period) in dict(PLANETS,moon=("301",28)).items():
        print(key,flush=True)
        step=min(15,max(1,period//100))
        data[key]=samples(cid,"1962-01-01","2029-02-01",f"{step}d",key=="moon")
    for key,(cid,start,stop,step) in PROBES.items():
        print(key,flush=True)
        assert key in base["probes"]
        track={"start":day(start),"step":step,"stop":day(stop)}
        if key not in GEO:
            endpoint=BOUND[key][1] if key in BOUND else stop
            track["history"]=samples(cid,start,endpoint,f"{min(step,10)}d")
        if key in BOUND:
            track["bound"]=day(BOUND[key][1])
        elif stop==AS_OF:
            until=end
            for attempt in range(2):
                try:
                    interval=1 if key in GEO else min(step,10)
                    future=samples(cid,AS_OF,until,f"{interval}d",key in GEO)
                    if future[-1][0]<day(until):
                        future.append(samples(cid,until,plus1(until),"1d",key in GEO)[0])
                    track["future"]=future
                    break
                except RuntimeError as error:
                    match=re.search(r"after A.D. (\d{4}-[A-Z]{3}-\d{2})",str(error))
                    if not match: raise
                    until=(datetime.datetime.strptime(match[1],"%Y-%b-%d").date()-datetime.timedelta(days=2)).isoformat()
                    if until<=AS_OF: break
        if key in GEO:
            track["local"]=samples(cid,start,AS_OF,"1d" if key in ["danuri","lro","chandrayaan2"] else "3d",True)
            if "future" in track:
                track["local"]=[r for r in track["local"] if r[0]<day(AS_OF)]+track["future"]
            track.pop("future",None)
        data[key]=track
    (root/"timeline.json").write_text(json.dumps(data,separators=(",",":")))

if "--timeline" in sys.argv:
    build_timeline()
    sys.exit()

out = {"asOf": AS_OF, "source": "NASA/JPL Horizons API (ssd.jpl.nasa.gov/api/horizons.api), 일심 황도 J2000 직교좌표, AU",
       "probes": {}, "planets": {}}
earth_now = None
# 지구 현재 + 행성
for k,(cid,period) in PLANETS.items():
    _, now = horizons(cid, AS_OF, plus1(AS_OF), "1d")
    _, path = horizons(cid, AS_OF, (datetime.date.fromisoformat(AS_OF)+datetime.timedelta(days=period)).isoformat(), f"{max(2,period//150)}d")
    out["planets"][k] = {"now":[round(v,4) for v in now[0][1:]], "path":[[round(r[1],3),round(r[2],3),round(r[3],3)] for r in path]}
    if k=="earth": earth_now = now[0][1:]
_, mnow = horizons("301", AS_OF, plus1(AS_OF), "1d", center="500@399")
_, mpath = horizons("301", AS_OF, (datetime.date.fromisoformat(AS_OF)+datetime.timedelta(days=28)).isoformat(), "6h", center="500@399")
out["moon"] = {"now":[round(v,5) for v in mnow[0][1:]], "path":[[round(r[1],5),round(r[2],5),round(r[3],5)] for r in mpath]}

def earth_at(date):
    _, e = horizons("399", date, plus1(date), "1d")
    return e[0][1:]

for k,(cid,s,e,step) in PROBES.items():
    try:
        bound = BOUND.get(k)
        name, rows = horizons(cid, s, bound[1] if bound else e, f"{step}d")
        # 마지막(종료/현재) 시점 위치
        if bound: last = [("", *out["planets"][bound[0]]["now"])]
        elif e == AS_OF: _, last = horizons(cid, e, plus1(e), "1d")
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
      "path": [[round(p[1],3),round(p[2],3),round(p[3],3)] for p in rows] + ([] if k in BOUND else [[round(x,3),round(y,3),round(z,3)]]),
    }
    rec = out["probes"][k]
    rec["positionKind"] = "bound" if k in BOUND else ("predicted" if k in PREDICTED else ("current" if e==AS_OF else "final"))
    if k in BOUND: rec["boundTo"] = BOUND[k][0]
    if k in PREDICTED and k not in BOUND:
        ed = PREDICTED[k]; t0 = datetime.datetime.fromisoformat(ed)
        _, lc = horizons(cid, ed, (t0+datetime.timedelta(minutes=30)).strftime("%Y-%m-%d %H:%M"), "10m")
        lx,ly,lz = lc[0][1:]
        rec["lastContact"] = {"date": ed[:10], "xy":[round(lx,3),round(ly,3)], "xyz":[round(lx,3),round(ly,3),round(lz,3)], "sunDistAU": round(math.sqrt(lx*lx+ly*ly+lz*lz),3)}
    if k in GEO:
        days, gstep = GEO[k]; end = datetime.date.fromisoformat(AS_OF)
        gstart = max(datetime.date.fromisoformat(s), end - datetime.timedelta(days=days)).isoformat()
        try:
            _, gp = horizons(cid, gstart, plus1(AS_OF), gstep, center="500@399")
            gx,gy,gz = gp[-1][1:]
            rec["geo"] = {"xyz":[round(gx,5),round(gy,5),round(gz,5)], "distKm": round(math.sqrt(gx*gx+gy*gy+gz*gz)*AU_KM),
                          "path":[[round(q[1],5),round(q[2],5),round(q[3],5)] for q in gp], "pathDays": days}
        except Exception as ex:
            print("GEOFAIL", k, str(ex)[:120], file=sys.stderr)
    print(k, name, e, "sun %.3f AU  earth %.3f AU"%(r,d))

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs", "data")
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "trajectories.js"),"w") as f:
    f.write("// 자동 생성 파일 — tools/fetch_horizons.py (수정하지 말고 스크립트로 갱신)\n")
    f.write("window.TRAJ = " + json.dumps(out, separators=(",",":")) + ";\n")
