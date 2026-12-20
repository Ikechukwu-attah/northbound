#!/usr/bin/env python3
"""Prepare offline Toronto runtime data, checking counts, geometry and licenses.
No new data downloads or unlicensed imagery. Run from any working directory.
"""
import argparse
import gzip
import json
import math
from pathlib import Path
import shutil
import subprocess

PROJECT = Path(__file__).resolve().parents[1]
REPO = PROJECT.parents[1]


def unpack(path):
    parts = sorted(path.parent.glob(path.name + '.part*'))
    if path.is_file() and parts:
        raise ValueError(f'ambiguous full and split data: {path}')
    data = path.read_bytes() if path.is_file() else b''.join(x.read_bytes() for x in parts)
    if not data:
        raise FileNotFoundError(path)
    return gzip.decompress(data)


def validate(area, entry, nav):
    assert area['id'] == entry['id']
    v, i = area['vertices'], area['indices']
    assert len(v) % 3 == len(i) % 3 == 0 and area['unit'] > 0
    assert all(isinstance(x, int) for x in v)
    assert all(isinstance(x, int) and 0 <= x < len(v)//3 for x in i)
    assert len(area['buildings']) == entry['buildings']
    assert len(area['roads']) == entry['roads']
    assert len(i)//3 == entry['triangles']
    offset = 0
    for b in area['buildings']:
        assert b[5] == offset and b[6] > 0
        offset += b[6]
    assert offset == len(i)//3
    for road in area['roads']:
        assert road['width'] > 0 and len(road['points']) >= 2
        assert all(len(p) == 2 and all(math.isfinite(x) for x in p) for p in road['points'])
    if nav:
        nodes = nav['nodes']
        ids = {b[0] for b in area['buildings']}
        assert all(0 <= a < len(nodes) and 0 <= b < len(nodes) for a,b in nav['edges'])
        for door in nav['doors']:
            assert 0 <= door['node'] < len(nodes)
            if door['kind'] != 'gateway':
                assert door['building'] in ids


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--area', action='append', help='Only stage specific area(s); default all')
    args = p.parse_args()
    dst = PROJECT/'Content/TorontoData'
    staged = PROJECT/'Staged'
    dst.mkdir(parents=True, exist_ok=True)
    staged.mkdir(exist_ok=True)
    source = REPO/'public/toronto'
    manifest = json.loads((source/'manifest.json').read_text())
    navigation = {a['id']:a for a in json.loads((REPO/'data/toronto/geographic-navigation.json').read_text())['areas']}
    trees = json.loads((REPO/'data/toronto/trees.json').read_text())
    requested = set(args.area or [a['id'] for a in manifest['areas']])
    assert requested <= set(a['id'] for a in manifest['areas']), 'Unknown area'
    summary = []
    for entry in manifest['areas']:
        key = entry['id']
        if key not in requested:
            continue
        area = json.loads(unpack(source/(key+'.json.gz')))
        nav = navigation.get(key)
        validate(area, entry, nav)
        area['navigation'] = nav or {'nodes': [], 'edges': [], 'doors': []}
        area['trees'] = trees.get(key, [])
        (dst/(key+'.json')).write_text(json.dumps(area, separators=(',', ':')))
        summary.append(entry)
        print(key, len(area['buildings']), len(area['roads']), len(area['indices'])//3, len(area['trees']))
    (dst/'manifest.json').write_text(json.dumps({'areas': summary}, separators=(',', ':')))
    # Export the actual source layouts without maintaining a conflicting second layout.
    subprocess.run(['node', str(Path(__file__).with_name('export_layouts.cjs')), str(REPO), str(dst/'layouts.json')], check=True)
    for path in sorted((source/'materials').glob('*.jpg')):
        shutil.copyfile(path, staged/path.name)
    for path in [source/'furnishings.glb.gz', *[source/'detail'/f'{n}.glb.gz' for n in ['props','sofa_02','dining_chair_02']],
                 *[REPO/'public/characters/realistic'/f'{n}.glb.gz' for n in ['male-dark','male-light','female-dark','female-light']]]:
        output = staged/path.name.removesuffix('.gz')
        raw = unpack(path)
        assert raw[:4] == b'glTF' and int.from_bytes(raw[8:12], 'little') == len(raw)
        output.write_bytes(raw)
    shutil.copyfile(source/'detail/sky.hdr', staged/'sky.hdr')
    print(f'Staged {len(summary)} areas; {sum(a["buildings"] for a in summary)} buildings, {sum(a["roads"] for a in summary)} road segments.')
    print(f'Data {dst}; source art {staged}')

if __name__ == '__main__':
    main()
