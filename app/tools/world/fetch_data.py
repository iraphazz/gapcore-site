"""Busca única dos dados reais do GAPCORE World para a landing (Fase 5).

- Overpass (OpenStreetMap): a MESMA consulta do backend da Platform (internal/world/overpass.go),
  para Florianópolis (IBGE 4205407), feita UMA vez. Se o arquivo já existe, o script não consulta de novo.
- IBGE (servicodados.ibge.gov.br): listas e malhas usadas pelas telas e pelo globo ilustrado.

Uso:  py tools/world/fetch_data.py
Saída: tools/world/data/  (overpass-4205407.json, meta.json, ibge/*.json)
"""
import json
import pathlib
import sys
import time
import urllib.parse
import urllib.request

CITY = 4205407  # Florianópolis
UF = 42  # Santa Catarina
LIMIT = 2500
OVERPASS = 'https://overpass-api.de/api/interpreter'
UA = 'GapCoreLanding/1.0 (busca unica)'

DATA = pathlib.Path(__file__).resolve().parent / 'data'

QUERY = f'''[out:json][timeout:70];
area["IBGE:GEOCODIGO"="{CITY}"]["boundary"="administrative"]->.city;
(
  nwr["shop"]["name"](area.city);
  nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|food_court|pharmacy|clinic|dentist|doctors|veterinary|fuel|car_wash|car_rental|bank|marketplace|coworking_space|driving_school|language_school)$"]["name"](area.city);
  nwr["office"~"^(company|estate_agent|lawyer|accountant|insurance|it|architect|advertising_agency|consulting)$"]["name"](area.city);
  nwr["craft"]["name"](area.city);
  nwr["tourism"~"^(hotel|motel|hostel|guest_house)$"]["name"](area.city);
  nwr["leisure"~"^(fitness_centre|sports_centre|dance)$"]["name"](area.city);
);
out center tags {LIMIT};'''

IBGE = 'https://servicodados.ibge.gov.br/api'
GJ = 'formato=application/vnd.geo+json'
IBGE_FILES = {
    'estados.json': '/v1/localidades/estados?orderBy=nome',
    f'municipios-{UF}.json': f'/v1/localidades/estados/{UF}/municipios?orderBy=nome',
    'malha-br-ufs-minima.json': f'/v3/malhas/paises/BR?{GJ}&intrarregiao=UF&qualidade=minima',
    f'malha-uf-{UF}.json': f'/v3/malhas/estados/{UF}?{GJ}&qualidade=intermediaria',
    f'malha-municipio-{CITY}.json': f'/v3/malhas/municipios/{CITY}?{GJ}&qualidade=intermediaria',
}


def get(url: str, data: bytes | None = None, timeout: int = 120) -> bytes:
    req = urllib.request.Request(url, data=data, headers={'User-Agent': UA})
    if data:
        req.add_header('Content-Type', 'application/x-www-form-urlencoded')
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def main() -> None:
    (DATA / 'ibge').mkdir(parents=True, exist_ok=True)
    meta_path = DATA / 'meta.json'
    meta = json.loads(meta_path.read_text('utf-8')) if meta_path.exists() else {}

    osm = DATA / f'overpass-{CITY}.json'
    if osm.exists():
        print('Overpass: arquivo já existe, nenhuma consulta feita.')
    else:
        t0 = time.time()
        raw = get(OVERPASS, urllib.parse.urlencode({'data': QUERY}).encode(), timeout=100)
        body = json.loads(raw)
        if body.get('remark'):
            print('Overpass devolveu "remark" (resposta incompleta):', body['remark'])
        osm.write_bytes(raw)
        meta['overpass'] = {
            'endpoint': OVERPASS,
            'cidade': 'Florianópolis (SC)',
            'ibge': CITY,
            'consulta': QUERY,
            'baixado_em': time.strftime('%Y-%m-%dT%H:%M:%S%z'),
            'osm_base': body.get('osm3s', {}).get('timestamp_osm_base'),
            'elementos': len(body.get('elements', [])),
            'segundos': round(time.time() - t0, 1),
            'licenca': 'ODbL — © colaboradores do OpenStreetMap',
        }
        print('Overpass:', meta['overpass']['elementos'], 'elementos em', meta['overpass']['segundos'], 's')

    for name, path in IBGE_FILES.items():
        f = DATA / 'ibge' / name
        if f.exists():
            continue
        f.write_bytes(get(IBGE + path))
        print('IBGE:', name, f.stat().st_size, 'bytes')
    meta['ibge'] = {'base': IBGE, 'arquivos': IBGE_FILES, 'fonte': 'IBGE, API de localidades e malhas'}
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), 'utf-8')


if __name__ == '__main__':
    sys.exit(main())
