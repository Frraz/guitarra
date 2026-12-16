# Separador de faixas (Demucs htdemucs_6s, só CPU). Imagem grande (~2 GB):
# o PyTorch e o modelo ficam dentro dela, então o primeiro build demora.
FROM python:3.11-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*

# PyTorch só para CPU (bem menor que a versão com CUDA); versões fixas
RUN pip install --no-cache-dir \
    --index-url https://download.pytorch.org/whl/cpu \
    torch==2.3.1 torchaudio==2.3.1 \
  && pip install --no-cache-dir "numpy<2" demucs==4.0.1 lameenc==1.7.0

# baixa o modelo no build: o container não precisa de internet para separar
ENV TORCH_HOME=/models
RUN python -c "from demucs.pretrained import get_model; get_model('htdemucs_6s')" \
  && chmod -R a+rX /models

WORKDIR /app
COPY server.py .
# se este container montar o volume antes do app, a pasta já nasce do usuário certo
RUN mkdir -p /data && chown 1000:1000 /data
ENV PYTHONUNBUFFERED=1 DADOS_DIR=/data PORT=8000
# mesmo usuário do container do app (node = 1000): as faixas ficam apagáveis por ele
USER 1000:1000
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/saude', timeout=2)" || exit 1
CMD ["python", "server.py"]
