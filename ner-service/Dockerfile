FROM python:3.11-slim AS builder
WORKDIR /app
COPY requirements.txt .
# CPU build of torch first: the default Linux wheel carries CUDA and is several GB larger.
RUN pip install --no-cache-dir torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir -r requirements.txt

FROM python:3.11-slim AS runtime
WORKDIR /app
COPY --from=builder /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin
COPY . .
RUN mkdir -p /models && chown -R 1001:1001 /models
USER 1001:1001
ENV PYTHONUNBUFFERED=1 HF_HOME=/models HF_HUB_DISABLE_TELEMETRY=1
EXPOSE 8000
# The first start downloads the models into the volume.
HEALTHCHECK --interval=15s --timeout=5s --start-period=1200s --retries=8 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/readyz')"]
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
