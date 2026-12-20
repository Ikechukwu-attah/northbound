#!/usr/bin/env python3
"""Extract official Toronto 2026 3D Multipatch surfaces and matching road centreline
samples. Run with system Python + GDAL (e.g. /usr/bin/python3 on Ubuntu).
The City source is EPSG:3857 despite the WGS84 archive name. Coordinates are
converted to local ground metres. Actual 3D roof/wall topology is retained.
Only public building IDs, measured source heights and named transportation
lines are extracted. No residential owner or address information is collected.
"""
import argparse
import json
import math
import pathlib
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from osgeo import ogr

OGR_SOURCE = "https://open.toronto.ca/dataset/3d-massing/"
CENTRELINE_SOURCE = "https://gis.toronto.ca/arcgis/rest/services/cot_geospatial/FeatureServer/2/query"
MASSING_RESOURCE = "https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/387b2e3b-2a76-4199-8b3b-0b7d22e2ec10/resource/9925f118-2bae-4da5-aa23-41797e33eb5c/download/3dmassingmultipatch_2026_wgs84.zip"
LICENCE = "https://open.toronto.ca/open-data-licence/"
ROOT = pathlib.Path(__file__).resolve().parents[1]
ANCHORS = [
    ("kensington", "Kensington Market", "toronto", "place", "home", 340),
    ("queen-cafe", "Queen & Spadina", "toronto", "place", "queen", 230),
    ("bloor-yonge", "Bloor & Yonge", "toronto", "place", "reference", 260),
    ("queen-west", "Queen West", "toronto", "stop", "queenbathurst", 300),
    ("harbourfront", "CN Tower & Waterfront", "toronto", "place", "cn", 400),
    ("north-york", "North York Centre", "north-york", "place", "nycentre", 300),
    ("scarborough", "Scarborough Town Centre", "scarborough", "place", "stc", 350),
    ("etobicoke", "Mimico, Etobicoke", "etobicoke", "place", "mimico", 300),
    ("york", "Weston, York", "york", "place", "weston", 300),
    ("east-york", "Danforth & Coxwell", "east-york", "stop", "coxwell", 300),
]
# Widths are estimates by road class, not measured curb lines.
WIDTH = {201100: 25, 201101: 9, 201200: 13, 201201: 8, 201300: 11,
         201301: 7, 201400: 9, 201401: 6, 201500: 7, 201600: 5,
         201601: 5, 201700: 3, 201801: 6, 201803: 4, 202001: 4, 202002: 3,
         204001: 2.2, 204002: 1.8}

def mercator(lon, lat):
    r = 6378137
    return (r * math.radians(lon), r * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))

def get_surfaces(geom):
    if geom is None: return
    kind = geom.GetGeometryName().upper()
    if kind in ("POLYGON", "TRIANGLE"):
        rings = []
        for j in range(geom.GetGeometryCount()):
            ring = geom.GetGeometryRef(j)
            pts = [ring.GetPoint(k) for k in range(ring.GetPointCount())]
            if len(pts) > 2:
                if pts[0] == pts[-1]: pts.pop()
                rings.append(pts)
        if rings and len(rings[0]) >= 3: yield rings
    else:
        for i in range(geom.GetGeometryCount()):
            yield from get_surfaces(geom.GetGeometryRef(i))

def clip_segment(a, b, radius):
    x, y = a
    dx, dy = b[0]-x, b[1]-y
    lo, hi = 0., 1.
    for p,q in ((-dx,x+radius),(dx,radius-x),(-dy,y+radius),(dy,radius-y)):
        if abs(p)<1e-9:
            if q < 0: return None
        else:
            t=q/p
            if p < 0: lo=max(lo,t)
            else: hi=min(hi,t)
            if lo > hi: return None
    return [[round(x+lo*dx,2), round(y+lo*dy,2)],[round(x+hi*dx,2), round(y+hi*dy,2)]]

def street_data(bounds, local, radius):
    params = {"f":"json", "geometry":",".join(map(str,bounds)), "geometryType":"esriGeometryEnvelope",
      "inSR":"3857","outSR":"3857","spatialRel":"esriSpatialRelIntersects",
      "where":"FEATURE_CODE IN ("+",".join(map(str,WIDTH))+")",
      "outFields":"CENTRELINE_ID,LINEAR_NAME_FULL,FEATURE_CODE","returnGeometry":"true","resultRecordCount":"2000"}
    url = CENTRELINE_SOURCE+"?"+urllib.parse.urlencode(params)
    with urllib.request.urlopen(url,timeout=45) as r: data=json.load(r)
    if data.get("error") or data.get("exceededTransferLimit") or "features" not in data:
        raise RuntimeError("Centreline query failed or incomplete: "+str(data)[:500])
    roads=[]
    for f in data["features"]:
        attrs=f["attributes"]; code=int(attrs["FEATURE_CODE"]); name=attrs.get("LINEAR_NAME_FULL") or ""
        for line in f["geometry"].get("paths",[]):
            paths=[]
            for a,b in zip(line,line[1:]):
                segment=clip_segment(local(a),local(b),radius)
                if not segment or segment[0]==segment[1]: continue
                if paths and paths[-1][-1]==segment[0]:paths[-1].append(segment[1])
                else:paths.append(segment)
            for points in paths:
                roads.append({"id":str(attrs["CENTRELINE_ID"]), "name":name, "code":code,"width":WIDTH[code],"points":points})
    return roads

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--source-gdb",required=True)
    ap.add_argument("--out",required=True,type=pathlib.Path)
    ap.add_argument("--only",nargs="*")
    args=ap.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    geo=json.loads((ROOT/"data/osm/geo.json").read_text())
    ds=ogr.Open(args.source_gdb)
    if not ds: raise SystemExit("Cannot open the official Multipatch FileGDB")
    tiles=ds.GetLayerByName("Context_Tiles")
    if tiles.GetSpatialRef().GetAuthorityCode(None)!="3857":raise ValueError("Unexpected tile projection")
    for zone,label,district,kind,anchor,radius in ANCHORS:
        if args.only and zone not in args.only: continue
        lon,lat=geo["stops" if kind=="stop" else "places"][anchor]["c"]
        mx,my=mercator(lon,lat);scale=math.cos(math.radians(lat));extent=radius/scale
        bounds=(mx-extent,my-extent,mx+extent,my+extent)
        def local(p): return ((p[0]-mx)*scale,(my-p[1])*scale)
        names=[]
        tiles.SetSpatialFilterRect(*bounds)
        for tile in tiles: names.append(tile["Tile_Name"])
        if not names: raise ValueError("No municipal GIS tiles for "+zone)
        features=[];seen=set()
        for tile in names:
            layer=ds.GetLayerByName("Multipatch_"+tile)
            if layer is None: raise ValueError("Missing Multipatch tile "+tile)
            if layer.GetSpatialRef().GetAuthorityCode(None)!="3857": raise ValueError("Unexpected CRS")
            layer.SetSpatialFilterRect(*bounds)
            for f in layer:
                geom=f.GetGeometryRef()
                if geom is None or geom.IsEmpty(): continue
                env=geom.GetEnvelope3D(); centre=local(((env[0]+env[1])/2,(env[2]+env[3])/2))
                if max(map(abs,centre))>radius: continue
                bid=int(f["buildingid"]);key=(bid,round(env[0],2),round(env[2],2),round(env[4],2))
                if key in seen:continue
                seen.add(key)
                h=float(f["bldheight"] or 0)
                if not (0 < env[5]-env[4] < 700): continue
                faces=[]
                # Both horizontal axes preserve the source location, while terrain
                # is flattened by the part's base elevation for this pilot.
                for rings in get_surfaces(geom):
                    face=[[[round(local(p)[0],2),round(p[2]-env[4],2),round(local(p)[1],2)] for p in ring] for ring in rings]
                    if face:faces.append(face)
                if faces:features.append({"id":bid,"sourceHeight":round(h,2) if h>0 else None,
                    "height":round(env[5]-env[4],2),"baseElevation":round(env[4],2),
                    "cx":round(centre[0],2),"cz":round(centre[1],2),"faces":faces})
        roads=street_data(bounds,local,radius)
        if not features or not roads: raise ValueError("Missing geometry: "+zone)
        result={"version":1,"id":zone,"name":label,"district":district,"anchor":[lon,lat],"radius":radius,
            "source":{"buildings":OGR_SOURCE,"resource":MASSING_RESOURCE,"roads":CENTRELINE_SOURCE,"licence":LICENCE,
            "attribution":"Contains information licensed under the Open Government Licence – Toronto.",
            "buildingDate":"2026-12-09","streetsRetrieved":str(datetime.now(timezone.utc).date()),"tiles":sorted(names),"crs":"EPSG:3857 local ground metres"},
            "buildings":features,"roads":roads}
        out=args.out/(zone+".json");out.write_text(json.dumps(result,separators=(",",":")))
        print(zone,len(features),"features",len(roads),"road paths",round(out.stat().st_size/1024),"KiB",flush=True)
if __name__=="__main__":
    main()
