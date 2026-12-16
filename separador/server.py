"""
Separador de faixas do Guitarra (Demucs htdemucs_6s, só CPU).

Recebe pedidos do servidor do app e separa a gravação de uma música em
guitarra, baixo, bateria, voz, piano e outros. Um trabalho por vez (o Demucs
usa vários GB de RAM); os demais esperam na fila.

  GET  /saude    -> {"ok": true, "fila": n}
  POST /separar  {"id": "<id>", "input": "repertorio/audio/<id>/original.<ext>"}

O andamento fica em /data/repertorio/audio/<id>/separacao.json
({state: queued|running|done|error, progress 0..1, error?}) e as faixas em
/data/repertorio/audio/<id>/faixas/<stem>.mp3. O app lê esses arquivos direto.
"""

import json
import os
import queue
import re
import shutil
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DATA = Path(os.environ.get("DADOS_DIR", "/data")).resolve()
AUDIO = DATA / "repertorio" / "audio"
MODEL = os.environ.get("DEMUCS_MODEL", "htdemucs_6s")
SEGMENT = os.environ.get("DEMUCS_SEGMENT", "7")
BITRATE = os.environ.get("DEMUCS_MP3_KBPS", "192")
STEMS = ("guitar", "bass", "drums", "vocals", "piano", "other")
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
EXTS = ("mp3", "wav", "ogg", "m4a", "flac", "aac", "webm")

jobs: "queue.Queue[tuple[str, Path]]" = queue.Queue()
pending: set[str] = set()
lock = threading.Lock()


def log(*args: object) -> None:
    print("[separador]", *args, file=sys.stderr, flush=True)


def write_status(song_id: str, state: str, progress: float = 0.0, error: str | None = None) -> None:
    folder = AUDIO / song_id
    if not folder.is_dir():
        return  # música (ou gravação) apagada no meio do caminho
    body = {"state": state, "progress": round(progress, 3)}
    if error:
        body["error"] = error
    tmp = folder / ".separacao.json.tmp"
    tmp.write_text(json.dumps(body))
    tmp.replace(folder / "separacao.json")


def separate(song_id: str, source: Path) -> None:
    folder = AUDIO / song_id
    work = folder / ".separando"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    write_status(song_id, "running", 0.0)
    cmd = [
        sys.executable, "-m", "demucs",
        "-n", MODEL,
        "--mp3", "--mp3-bitrate", BITRATE,
        "-j", "1",
        "--segment", SEGMENT,
        "-o", str(work),
        "--filename", "{stem}.{ext}",
        str(source),
    ]
    log("separando", song_id)
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    assert proc.stderr is not None
    tail: list[str] = []
    buf = b""
    last = -1.0
    # o tqdm do Demucs escreve "  37%|███▋      | 58.5/157.95 [...]" com \r
    while True:
        chunk = proc.stderr.read(256)
        if not chunk:
            break
        buf += chunk
        parts = re.split(rb"[\r\n]", buf)
        buf = parts.pop()
        for raw in parts:
            line = raw.decode("utf-8", "replace").strip()
            if not line:
                continue
            match = re.search(r"(\d{1,3})%\|", line)
            if match:
                progress = min(0.99, int(match.group(1)) / 100)
                if progress - last >= 0.02:
                    last = progress
                    write_status(song_id, "running", progress)
            else:
                tail = (tail + [line])[-8:]
    code = proc.wait()
    if code != 0:
        shutil.rmtree(work, ignore_errors=True)
        log("falhou", song_id, *tail)
        hint = "memória insuficiente" if code in (-9, 137) else (tail[-1] if tail else f"código {code}")
        raise RuntimeError(f"O Demucs parou ({hint}).")
    produced = work / MODEL
    if not folder.is_dir():
        return
    out = folder / "faixas"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir()
    for stem in STEMS:
        f = produced / f"{stem}.mp3"
        if f.exists():
            f.replace(out / f"{stem}.mp3")
    shutil.rmtree(work, ignore_errors=True)
    write_status(song_id, "done", 1.0)
    log("pronto", song_id)


def worker() -> None:
    while True:
        song_id, source = jobs.get()
        try:
            if source.exists():
                separate(song_id, source)
        except Exception as exc:  # noqa: BLE001 — o erro vai para a tela do app
            write_status(song_id, "error", 0.0, str(exc)[:300])
        finally:
            with lock:
                pending.discard(song_id)
            jobs.task_done()


def recover() -> None:
    """Trabalhos que estavam na fila quando o container parou viram erro (pode pedir de novo)."""
    if not AUDIO.is_dir():
        return
    for status in AUDIO.glob("*/separacao.json"):
        try:
            if json.loads(status.read_text()).get("state") in ("queued", "running"):
                write_status(status.parent.name, "error", 0.0, "O separador foi reiniciado. Peça de novo.")
                shutil.rmtree(status.parent / ".separando", ignore_errors=True)
        except (OSError, ValueError):
            pass


class Handler(BaseHTTPRequestHandler):
    server_version = "separador"

    def send(self, code: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/saude":
            return self.send(200, {"ok": True, "fila": jobs.qsize(), "modelo": MODEL})
        self.send(404, {"erro": "Não encontrado."})

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/separar":
            return self.send(404, {"erro": "Não encontrado."})
        try:
            length = int(self.headers.get("Content-Length") or 0)
            if length > 4096:
                raise ValueError
            body = json.loads(self.rfile.read(length))
            song_id = str(body["id"])
            rel = str(body["input"])
        except (ValueError, KeyError, TypeError):
            return self.send(400, {"erro": "Pedido inválido."})
        if not ID_RE.match(song_id):
            return self.send(400, {"erro": "Música inválida."})
        source = (DATA / rel).resolve()
        expected = {AUDIO / song_id / f"original.{ext}" for ext in EXTS}
        if source not in expected or not source.is_file():
            return self.send(404, {"erro": "Gravação não encontrada."})
        with lock:
            if song_id in pending:
                return self.send(202, {"state": "queued"})
            pending.add(song_id)
        write_status(song_id, "queued", 0.0)
        jobs.put((song_id, source))
        self.send(202, {"state": "queued"})

    def log_message(self, fmt: str, *args: object) -> None:
        if not self.path.startswith("/saude"):
            log(self.address_string(), fmt % args)


def main() -> None:
    recover()
    threading.Thread(target=worker, daemon=True).start()
    port = int(os.environ.get("PORT", "8000"))
    log(f"no ar na porta {port}, modelo {MODEL}, dados em {DATA}")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()


if __name__ == "__main__":
    main()
