# Build from repository root; one image per API.
# Rustup selects the exact compiler from backend/rust-toolchain.toml.
# The official Bookworm builder can lag new Rust release tags.
FROM rust:bookworm AS build
ARG SERVICE
WORKDIR /source
COPY backend ./backend
COPY packages/contracts/openapi ./packages/contracts/openapi
COPY infrastructure/runtime/profiles.json ./infrastructure/runtime/profiles.json
RUN case "$SERVICE" in foundation|cloud) ;; *) exit 1 ;; esac && \
    cd backend && unset RUSTUP_TOOLCHAIN && rustup show && cargo build --locked --release --bin "neumae-${SERVICE}-api" && \
    cp "target/release/neumae-${SERVICE}-api" /neumae-api

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/* && \
    groupadd --system neumae && useradd --system --gid neumae neumae
COPY --from=build /neumae-api /usr/local/bin/neumae-api
USER neumae
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/neumae-api"]
