# Development image definitions only. Promotion requires digests, complete locks, SBOMs,
# vulnerability/license review and an approved isolation provider.
FROM python:3.11-slim-bookworm AS common
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PYTHONNOUSERSITE=1 \
    HOME=/workspace XDG_CACHE_HOME=/workspace/.cache HF_HOME=/workspace/.cache/huggingface \
    TORCH_HOME=/workspace/.cache/torch MPLCONFIGDIR=/workspace/.cache/matplotlib \
    JUPYTER_DATA_DIR=/workspace/.local/share/jupyter JUPYTER_CONFIG_DIR=/workspace/.jupyter
RUN groupadd --gid 10001 execution && useradd --uid 10001 --gid 10001 --home-dir /workspace --no-create-home execution \
    && mkdir -p /workspace && chown 10001:10001 /workspace
COPY requirements-base.txt /tmp/requirements-base.txt
RUN python -m pip install --no-cache-dir -r /tmp/requirements-base.txt && python -m pip check
WORKDIR /workspace

FROM common AS python-base
USER 10001:10001
CMD ["python", "--version"]

FROM common AS pytorch-cpu
COPY requirements-pytorch.txt /tmp/requirements-pytorch.txt
RUN python -m pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.7.1 \
    && python -m pip install --no-cache-dir -r /tmp/requirements-pytorch.txt && python -m pip check
USER 10001:10001
CMD ["python", "--version"]

FROM common AS pytorch-cuda
COPY requirements-pytorch.txt /tmp/requirements-pytorch.txt
RUN python -m pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cu126 torch==2.7.1 \
    && python -m pip install --no-cache-dir -r /tmp/requirements-pytorch.txt && python -m pip check
# Driver, device assignment and GPU validation are separate. This is not a CUDA development compiler image.
USER 10001:10001
CMD ["python", "--version"]

FROM common AS keras-tensorflow
RUN python -m pip install --no-cache-dir tensorflow-cpu==2.19.0 keras==3.10.0 && python -m pip check
USER 10001:10001
CMD ["python", "--version"]

FROM common AS jax-cpu
RUN python -m pip install --no-cache-dir jax==0.4.38 && python -m pip check
USER 10001:10001
CMD ["python", "--version"]
