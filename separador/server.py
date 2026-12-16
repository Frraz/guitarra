"""
Separador de faixas do Guitarra (Demucs htdemucs_6s, só CPU).

Recebe pedidos do servidor do app e separa a gravação de uma música em
guitarra, baixo, bateria, voz, piano e outros. Um trabalho por vez (o Demucs
usa vários GB de RAM); os demais esperam na fila.

  GET  /saude    -> {"ok": true, "fila": n}
  POST /separar  {"id": "<música>", "input": "usuarios/<conta>/repertorio/audio/<música>/original.<ext>"}

O andamento fica em .../audio/<música>/separacao.json
({state: queued|running|done|error, progress 0..1, error?}) e as faixas em
.../audio/<música>/faixas/<stem>.mp3, ao lado da gravação. O app lê esses
arquivos direto: a pasta de dados é a mesma, montada nos dois containers.
Cada trabalho é identificado pela pasta da música, relativa à de dados.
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
MODEL = os.environ.get("DEMUCS_MODEL", "htdemucs_6s")
SEGMENT = os.environ.get("DEMUCS_SEGMENT", "7")
BITRATE = os.environ.get("DEMUCS_MP3_KBPS", "192")
STEMS = ("guitar", "bass", "drums", "vocals", "piano", "other")
EXTS = ("mp3", "wav", "ogg", "m4a", "flac", "aac", "webm", "opus")
# só gravações de músicas das contas
INPUT_RE = re.compile(
    r"^usuarios/[a-f0-9]{12}/repertorio/audio/[a-z0-9][a-z0-9-]{0,63}/original\.(?:" + "|".join(EXTS) + r")$"
)

jobs: "queue.Queue[tuple[str, Path]]" = queue.Queue()
pending: set[str] = set()
lock = threading.Lock()


def log(*args: object) -> None:
    print("[separador]", *args, file=sys.stderr, flush=True)


def write_status(key: str, state: str, progress: float = 0.0, error: str | None = None) -> None:
    folder = DATA / key
    if not folder.is_dir():
        return  # música (ou gravação) apagada no meio do caminho
    body = {"state": state, "progress": round(progress, 3)}
    if error:
        body["error"] = error
    tmp = folder / ".separacao.json.tmp"
    tmp.write_text(json.dumps(body))
    tmp.replace(folder / "separacao.json")


def separate(key: str, source: Path) -> None:
    folder = DATA / key
    work = folder / ".separando"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    write_status(key, "running", 0.0)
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
    log("separando", key)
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
                    write_status(key, "running", progress)
            else:
                tail = (tail + [line])[-8:]
    code = proc.wait()
    if code != 0:
        shutil.rmtree(work, ignore_errors=True)
        log("falhou", key, *tail)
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
    write_status(key, "done", 1.0)
    log("pronto", key)


def worker() -> None:
    while True:
        key, source = jobs.get()
        try:
            if source.exists():
                separate(key, source)
        except Exception as exc:  # noqa: BLE001 — o erro vai para a tela do app
            write_status(key, "error", 0.0, str(exc)[:300])
        finally:
            with lock:
                pending.discard(key)
            jobs.task_done()


def recover() -> None:
    """Trabalhos que estavam na fila quando o container parou viram erro (pode pedir de novo)."""
    for status in DATA.glob("usuarios/*/repertorio/audio/*/separacao.json"):
        try:
            if json.loads(status.read_text()).get("state") in ("queued", "running"):
                write_status(str(status.parent.relative_to(DATA)), "error", 0.0, "O separador foi reiniciado. Peça de novo.")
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
            rel = str(body["input"])
        except (ValueError, KeyError, TypeError):
            return self.send(400, {"erro": "Pedido inválido."})
        if not INPUT_RE.match(rel):
            return self.send(400, {"erro": "Caminho de gravação inválido."})
        source = (DATA / rel).resolve()
        if not source.is_relative_to(DATA) or not source.is_file():
            return self.send(404, {"erro": "Gravação não encontrada."})
        key = str(source.parent.relative_to(DATA))
        with lock:
            if key in pending:
                return self.send(202, {"state": "queued"})
            pending.add(key)
        write_status(key, "queued", 0.0)
        jobs.put((key, source))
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
