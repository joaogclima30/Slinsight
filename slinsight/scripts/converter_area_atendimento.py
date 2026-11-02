import json
from pathlib import Path

import shapefile
from pyproj import CRS, Transformer
from shapely.geometry import shape, mapping
from shapely.ops import transform
from shapely.validation import explain_validity


RAIZ = Path(__file__).resolve().parents[1]

ORIGEM = (
    RAIZ
    / "dados"
    / "ibge"
    / "MA_Municipios_2024"
    / "MA_Municipios_2024.shp"
)

DESTINO = (
    RAIZ
    / "src"
    / "main"
    / "resources"
    / "geo"
    / "area-atendimento-2024.geojson"
)

MUNICIPIOS = {
    "2111300": "São Luís",
    "2111201": "São José de Ribamar",
    "2107506": "Paço do Lumiar",
    "2109452": "Raposa",
}


def main():
    crs_origem = CRS.from_wkt(
        ORIGEM.with_suffix(".prj").read_text(encoding="utf-8")
    )

    conversor = Transformer.from_crs(
        crs_origem,
        "EPSG:4326",
        always_xy=True
    )

    features = []
    encontrados = set()

    with shapefile.Reader(str(ORIGEM), encoding="cp1252") as leitor:
        for registro in leitor.iterShapeRecords():
            dados = registro.record.as_dict()
            codigo = str(dados["CD_MUN"]).strip()

            if codigo not in MUNICIPIOS:
                continue

            if codigo in encontrados:
                raise RuntimeError(
                    f"Município duplicado na origem: {codigo}"
                )

            geometria = shape(registro.shape.__geo_interface__)

            geometria = transform(
                conversor.transform,
                geometria
            )

            if geometria.geom_type not in ("Polygon", "MultiPolygon"):
                raise RuntimeError(
                    f"Geometria inesperada para {codigo}: "
                    f"{geometria.geom_type}"
                )

            if geometria.is_empty or not geometria.is_valid:
                raise RuntimeError(
                    f"Geometria inválida para {codigo}: "
                    f"{explain_validity(geometria)}"
                )

            features.append({
                "type": "Feature",
                "properties": {
                    "codigoIbge": codigo,
                    "nome": MUNICIPIOS[codigo],
                    "anoMalha": 2024,
                    "fonte": "IBGE"
                },
                "geometry": mapping(geometria)
            })

            encontrados.add(codigo)

    faltantes = set(MUNICIPIOS) - encontrados

    if faltantes:
        raise RuntimeError(
            f"Municípios não encontrados: {sorted(faltantes)}"
        )

    features.sort(
        key=lambda feature: feature["properties"]["codigoIbge"]
    )

    resultado = {
        "type": "FeatureCollection",
        "features": features
    }

    DESTINO.parent.mkdir(parents=True, exist_ok=True)

    DESTINO.write_text(
        json.dumps(
            resultado,
            ensure_ascii=False,
            allow_nan=False,
            separators=(",", ":")
        ),
        encoding="utf-8"
    )

    print(f"Arquivo gerado: {DESTINO}")

    for feature in features:
        propriedades = feature["properties"]
        print(
            f'- {propriedades["codigoIbge"]}: '
            f'{propriedades["nome"]}'
        )

    print(f"Tamanho: {DESTINO.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()