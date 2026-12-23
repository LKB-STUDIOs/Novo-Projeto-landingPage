"""Regra do outlier: visualizações >= multiplicador x mediana do canal."""
import re
from statistics import median

AMOSTRA_MINIMA = 10

SUFIXOS = {"k": 1e3, "mil": 1e3, "m": 1e6, "mi": 1e6, "b": 1e9, "bi": 1e9}
NUMERO = r"\d[\d.,]*\s*(?:mil|mi|bi|k|m|b)?"


def analisar(videos, multiplicador=5.0):
    """Calcula a mediana por formato e marca os outliers.

    Shorts e vídeos longos têm distribuições muito diferentes, por isso
    cada formato é comparado apenas com ele mesmo.
    """
    grupos = {}
    for v in videos:
        if v.get("views") is not None:
            grupos.setdefault(v["formato"], []).append(v)

    resumo, outliers = [], []
    for formato, lista in grupos.items():
        med = median(v["views"] for v in lista)
        achados, serie = 0, []
        for v in lista:
            vezes = v["views"] / med if med > 0 else 0
            serie.append({**v, "vezes": vezes})
            if med > 0 and v["views"] >= multiplicador * med:
                outliers.append({**v, "vezes": v["views"] / med})
                achados += 1
        resumo.append({
            "formato": formato,
            "mediana": med,
            "analisados": len(lista),
            "outliers": achados,
            "amostra_pequena": len(lista) < AMOSTRA_MINIMA,
            "serie": serie,
        })
    outliers.sort(key=lambda v: v["vezes"], reverse=True)
    return {"multiplicador": multiplicador, "resumo": resumo, "outliers": outliers}


def ler_numero(texto):
    """Converte '12.345', '1,2 mi', '3.4M', '850 mil' em inteiro."""
    m = re.fullmatch(r"(\d[\d.,]*)\s*(mil|mi|bi|k|m|b)?", texto.strip().lower())
    if not m:
        raise ValueError(f"número inválido: {texto!r}")
    numero, sufixo = m.groups()
    if sufixo:
        return round(float(numero.replace(",", ".")) * SUFIXOS[sufixo])
    return int(re.sub(r"[.,]", "", numero))


def ler_colagem(texto):
    """Uma linha por vídeo: 'link ou título <espaço, ; ou tab> visualizações'."""
    videos, ignoradas = [], []
    padrao = re.compile(rf"(?:(.*?)[\s;|]+)?({NUMERO})", re.IGNORECASE)
    for i, linha in enumerate(texto.splitlines(), 1):
        linha = linha.strip()
        if not linha:
            continue
        m = padrao.fullmatch(linha)
        try:
            if not m:
                raise ValueError
            views = ler_numero(m.group(2))
        except ValueError:
            ignoradas.append(i)
            continue
        rotulo = (m.group(1) or "").strip(" ;|,") or f"Vídeo da linha {i}"
        url = re.search(r"https?://\S+", rotulo)
        videos.append({
            "titulo": rotulo,
            "url": url.group(0).rstrip(";|,") if url else None,
            "views": views,
            "data": None,
            "formato": "Importado",
        })
    return videos, ignoradas
