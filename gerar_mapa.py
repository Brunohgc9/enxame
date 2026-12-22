"""Gera web/mapa.js: 36 territórios a partir dos países do Natural Earth (domínio público).

uso: python gerar_mapa.py paises.geojson
"""
import json
import os
import sys

# id: (nome, continente)
T = {
    "ala": ("Alasca", "an"), "cno": ("Canadá Oeste", "an"), "cne": ("Canadá Leste", "an"),
    "gro": ("Groenlândia", "an"), "euo": ("Estados Unidos Oeste", "an"),
    "eul": ("Estados Unidos Leste", "an"), "mex": ("América Central", "an"),
    "and": ("Andes do Norte", "as"), "ama": ("Amazônia", "as"), "pla": ("Planalto", "as"),
    "sul": ("Cone Sul", "as"),
    "bri": ("Ilhas do Norte", "eu"), "esc": ("Escandinávia", "eu"), "oci": ("Europa Ocidental", "eu"),
    "cen": ("Europa Central", "eu"), "bal": ("Bálcãs", "eu"), "ori": ("Europa Oriental", "eu"),
    "mag": ("Magrebe", "af"), "nil": ("Nilo", "af"), "gui": ("África Ocidental", "af"),
    "con": ("Congo", "af"), "les": ("África Oriental", "af"), "afs": ("África Austral", "af"),
    "omd": ("Oriente Médio", "az"), "per": ("Pérsia", "az"), "est": ("Estepes", "az"),
    "sio": ("Sibéria Ocidental", "az"), "sic": ("Sibéria Central", "az"),
    "ext": ("Extremo Leste", "az"), "chi": ("China", "az"), "ind": ("Índia", "az"),
    "sud": ("Sudeste Asiático", "az"), "jap": ("Japão e Coreia", "az"),
    "ins": ("Insulíndia", "oc"), "auo": ("Austrália Oeste", "oc"), "aul": ("Austrália Leste", "oc"),
}

PAISES = {
    "mex": "MEX GTM BLZ HND SLV NIC CRI PAN CUB HTI DOM JAM PRI BHS TTO",
    "gro": "GRL",
    "and": "COL VEN ECU PER GUY SUR",
    "pla": "PRY URY BOL",
    "sul": "ARG CHL FLK",
    "bri": "ISL GBR IRL",
    "esc": "NOR SWE FIN DNK",
    "oci": "ESP PRT BEL NLD LUX",
    "cen": "DEU CHE AUT ITA POL CZE SVK HUN SVN HRV",
    "bal": "BIH SRB MNE KOS ALB MKD GRC BGR ROU",
    "ori": "UKR BLR MDA LTU LVA EST",
    "mag": "MAR DZA TUN LBY SAH MRT",
    "nil": "EGY SDN SDS",
    "gui": "MLI NER SEN GMB GNB GIN SLE LBR CIV BFA GHA TGO BEN NGA",
    "con": "TCD CMR CAF GAB GNQ COG COD",
    "les": "ETH ERI DJI SOM SOL KEN UGA RWA BDI TZA",
    "afs": "AGO ZMB MWI MOZ ZWE BWA NAM ZAF LSO SWZ MDG",
    "omd": "TUR SYR LBN ISR PSX JOR IRQ SAU YEM OMN ARE QAT KWT CYP CYN",
    "per": "IRN AFG PAK ARM AZE GEO",
    "est": "KAZ UZB TKM KGZ TJK",
    "chi": "CHN TWN MNG",
    "ind": "IND NPL BTN BGD LKA",
    "sud": "MMR THA LAO KHM VNM MYS",
    "jap": "JPN KOR PRK",
    "ins": "IDN PNG TLS PHL BRN",
    "aul": "NZL NCL VUT FJI SLB",
}
DE = {p: t for t, ps in PAISES.items() for p in ps.split()}


def cortar(anel, eixo, c, maior):
    """Sutherland-Hodgman: fica com a parte do anel de um lado da linha eixo = c."""
    dentro = lambda p: p[eixo] >= c if maior else p[eixo] <= c
    saida = []
    for a, b in zip(anel, anel[1:] + anel[:1]):
        if dentro(a):
            saida.append(a)
        if dentro(a) != dentro(b):
            k = (c - a[eixo]) / (b[eixo] - a[eixo])
            saida.append([a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])])
    return saida


def faixa(anel, eixo, mn=None, mx=None):
    if mn is not None:
        anel = cortar(anel, eixo, mn, True)
    if mx is not None and anel:
        anel = cortar(anel, eixo, mx, False)
    return anel


def partes(codigo, anel):
    """Devolve [(território, anel)] para um contorno de país."""
    lon = sum(p[0] for p in anel) / len(anel)
    lat = sum(p[1] for p in anel) / len(anel)
    if codigo == "USA":
        if lat > 50:
            return [("ala", anel)]
        if lon < -140:  # Havaí
            return [("euo", anel)]
        return [("euo", faixa(anel, 0, mx=-98)), ("eul", faixa(anel, 0, mn=-98))]
    if codigo == "CAN":
        return [("cno", faixa(anel, 0, mx=-92)), ("cne", faixa(anel, 0, mn=-92))]
    if codigo == "BRA":
        return [("ama", faixa(anel, 1, mn=-12)), ("pla", faixa(anel, 1, mx=-12))]
    if codigo == "FRA":
        return [("and" if lon < -30 else "oci", anel)]
    if codigo == "RUS":
        if lon < 0:
            return [("ext", anel)]
        return [("ori", faixa(anel, 0, mx=60)), ("sio", faixa(anel, 0, 60, 98)),
                ("sic", faixa(anel, 0, 98, 140)), ("ext", faixa(anel, 0, mn=140))]
    if codigo == "AUS":
        return [("auo", faixa(anel, 0, mx=135)), ("aul", faixa(anel, 0, mn=135))]
    return [(DE[codigo], anel)] if codigo in DE else []


def xy(p):
    return (round((p[0] + 180) * 4, 1), round((85 - p[1]) * 4, 1))


def area(a):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(a, a[1:] + a[:1]))) / 2


dados = json.load(open(sys.argv[1], encoding="utf-8"))
caminhos = {t: [] for t in T}
fora = set()
for f in dados["features"]:
    codigo = f["properties"]["ADM0_A3"]
    g = f["geometry"]
    poligonos = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    for poligono in poligonos:
        achou = partes(codigo, poligono[0][:-1])
        if not achou:
            fora.add(codigo)
        for t, anel in achou:
            if len(anel) > 2:
                caminhos[t].append([xy(p) for p in anel])

saida = {}
for t, (nome, cont) in T.items():
    assert caminhos[t], t
    maior = max(caminhos[t], key=area)
    xs, ys = [p[0] for p in maior], [p[1] for p in maior]
    saida[t] = {
        "nome": nome, "cont": cont,
        "d": "".join("M" + " ".join(f"{x},{y}" for x, y in a) + "Z" for a in caminhos[t]),
        "x": round((min(xs) + max(xs)) / 2), "y": round((min(ys) + max(ys)) / 2),
    }
destino = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "mapa.js")
os.makedirs(os.path.dirname(destino), exist_ok=True)
with open(destino, "w", encoding="utf-8") as a:
    a.write("// gerado por gerar_mapa.py a partir do Natural Earth (domínio público)\n")
    a.write("const MAPA = " + json.dumps(saida, ensure_ascii=False) + ";\n")
print(len(saida), "territórios; fora do mapa:", sorted(fora))
