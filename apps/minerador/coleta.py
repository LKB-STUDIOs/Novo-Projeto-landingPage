"""Coleta de visualizações de canais do YouTube e do TikTok via yt-dlp."""
import re
from datetime import datetime, timezone
from urllib.parse import urlsplit

import yt_dlp
from yt_dlp.extractor.youtube._tab import YoutubeTabIE
from yt_dlp.utils import parse_count


class ErroColeta(Exception):
    pass


# Correção para o yt-dlp 2026.12.12: o YouTube passou a enviar as visualizações
# dos Shorts em overlayMetadata.secondRow, e o extrator ainda não lê esse campo.
_entradas_originais = YoutubeTabIE._rich_entries


def _entradas_com_views_de_shorts(self, rich_grid_renderer):
    short = (rich_grid_renderer.get("content") or {}).get("shortsLockupViewModel") or {}
    meta = short.get("overlayMetadata") or {}
    partes = (meta.get("secondRow") or {}).get("metadataParts") or []
    for entrada in _entradas_originais(self, rich_grid_renderer):
        if partes and entrada.get("view_count") is None:
            entrada["view_count"] = parse_count((partes[0].get("text") or {}).get("content"))
        yield entrada


YoutubeTabIE._rich_entries = _entradas_com_views_de_shorts


# Segunda correção: em vídeos de colaboração os nomes dos canais vêm antes da
# contagem, e o extrator não a encontra. A parte certa tem o ícone de "play".
_lockup_original = YoutubeTabIE._extract_lockup_view_model


def _lockup_com_views_de_colaboracao(self, view_model):
    entrada = _lockup_original(self, view_model)
    if entrada and entrada.get("view_count") is None:
        meta = view_model
        for chave in ("metadata", "lockupMetadataViewModel", "metadata", "contentMetadataViewModel"):
            meta = meta.get(chave) or {}
        for linha in meta.get("metadataRows") or []:
            for parte in linha.get("metadataParts") or []:
                if (parte.get("leadingIcon") or {}).get("name") == "PLAY_ARROW_OUTLINED":
                    entrada["view_count"] = parse_count((parte.get("text") or {}).get("content"))
    return entrada


YoutubeTabIE._extract_lockup_view_model = _lockup_com_views_de_colaboracao


def identificar(entrada, plataforma=None):
    """Recebe link ou @usuario e devolve (plataforma, endereço base do canal)."""
    entrada = entrada.strip()
    if re.fullmatch(r"@?[\w.\-]+", entrada) and not re.search(r"\.com", entrada):
        nome = entrada.lstrip("@")
        base = {
            "youtube": f"https://www.youtube.com/@{nome}",
            "tiktok": f"https://www.tiktok.com/@{nome}",
            "instagram": f"https://www.instagram.com/{nome}",
        }.get(plataforma)
        if not base:
            raise ErroColeta("Cole o link do canal ou escolha a plataforma.")
        return plataforma, base

    partes = urlsplit(entrada if "://" in entrada else "https://" + entrada)
    host = (partes.hostname or "").removeprefix("www.").removeprefix("m.")
    caminho = [p for p in partes.path.split("/") if p]
    if host == "youtube.com" and caminho:
        if caminho[0].startswith("@"):
            return "youtube", f"https://www.youtube.com/{caminho[0]}"
        if caminho[0] in ("channel", "c", "user") and len(caminho) > 1:
            return "youtube", f"https://www.youtube.com/{caminho[0]}/{caminho[1]}"
    if host == "tiktok.com" and caminho and caminho[0].startswith("@"):
        return "tiktok", f"https://www.tiktok.com/{caminho[0]}"
    if host == "instagram.com" and caminho:
        return "instagram", f"https://www.instagram.com/{caminho[0]}"
    raise ErroColeta("Link não reconhecido. Use o link do canal ou perfil, não o de um vídeo.")


def _listar(url, limite):
    opcoes = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": "in_playlist",
        "playlistend": limite,
        "extractor_args": {"youtubetab": {"approximate_date": [""]}},
    }
    with yt_dlp.YoutubeDL(opcoes) as ydl:
        return ydl.extract_info(url, download=False)


def _video(e, formato):
    data = None
    if e.get("timestamp"):
        data = datetime.fromtimestamp(e["timestamp"], timezone.utc).date().isoformat()
    capas = e.get("thumbnails") or []
    return {
        "capa": capas[-1].get("url") if capas else None,
        "titulo": e.get("title") or e.get("id"),
        "url": e.get("url"),
        "views": e.get("view_count"),
        "data": data,
        "formato": formato,
    }


def coletar(entrada, plataforma=None, limite=100):
    """Devolve (nome do canal, vídeos, avisos) com até `limite` vídeos por formato."""
    plataforma, base = identificar(entrada, plataforma)
    if plataforma == "instagram":
        raise ErroColeta(
            "A coleta automática do Instagram não funciona no yt-dlp. "
            "Use a aba 'Colar números'."
        )
    if plataforma == "youtube":
        fontes = [("Vídeos", base + "/videos"), ("Shorts", base + "/shorts")]
    else:
        fontes = [("TikTok", base)]

    nome, videos, avisos, erros = None, [], [], []
    for formato, url in fontes:
        try:
            info = _listar(url, limite)
        except yt_dlp.utils.DownloadError as e:
            # Canal sem a aba pedida é normal (ex.: canal que não publica Shorts).
            if "does not have a" not in str(e):
                erros.append(f"{formato}: {e}")
            continue
        nome = nome or info.get("channel") or info.get("uploader") or info.get("title")
        lista = [_video(e, formato) for e in info.get("entries") or [] if e]
        sem_views = sum(v["views"] is None for v in lista)
        if sem_views:
            avisos.append(f"{formato}: {sem_views} de {len(lista)} vieram sem visualizações e ficaram fora.")
        videos += lista

    if not any(v["views"] is not None for v in videos):
        raise ErroColeta("Nenhum vídeo com visualizações encontrado. " + " ".join(erros + avisos))
    return nome or base, videos, avisos + erros
