FROM python:3.11-slim AS builder
WORKDIR /app
COPY requirements.txt .
# CPU build of torch first (the watermark library imports it): the default Linux wheel carries CUDA.
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir -r requirements.txt

FROM python:3.11-slim AS runtime
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libcairo2 libpango-1.0-0 libgdk-pixbuf-2.0-0 libffi8 \
    libfribidi0 fonts-dejavu-core fonts-noto-core \
    qpdf tesseract-ocr tesseract-ocr-eng tesseract-ocr-hin tesseract-ocr-guj tesseract-ocr-mar \
 && rm -rf /var/lib/apt/lists/*
COPY --from=builder /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin
COPY . .
USER 1001:1001
# One core for each page: Tesseract's own threads slow it down when several pages are read at once.
ENV PYTHONUNBUFFERED=1 HOME=/tmp OMP_THREAD_LIMIT=1
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=12 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"]
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
