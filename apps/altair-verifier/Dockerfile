FROM node:24.21.0-bookworm-slim AS tools
ARG TARGETARCH
ARG GNO_RELEASE=v1.8.0-rc.1
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
    && case "$TARGETARCH" in \
      amd64) digest=cd66b953213e3f7a1c8d62282769aa94bddc6cceb98ddf35c87e3d5e398b57b2 ;; \
      arm64) digest=f2f0c77f291fffdd601834edc2ea6ec895f1813e9ab5b1c64690172e81f26af9 ;; \
      *) exit 1 ;; \
    esac \
    && curl --fail --silent --show-error --location --retry 3 \
      "https://github.com/gnolang/gno/releases/download/${GNO_RELEASE}/gnokey_linux_${TARGETARCH}" \
      --output /usr/local/bin/gnokey \
    && echo "$digest  /usr/local/bin/gnokey" | sha256sum --check \
    && chmod 0755 /usr/local/bin/gnokey

FROM node:24.21.0-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates gosu \
    && rm -rf /var/lib/apt/lists/*
COPY --from=tools /usr/local/bin/gnokey /usr/local/bin/gnokey
WORKDIR /app
COPY apps/altair-verifier/ apps/altair-verifier/
COPY packages/simulation/src/ packages/simulation/src/
EXPOSE 4191
ENTRYPOINT ["/bin/sh", "/app/apps/altair-verifier/fly-entrypoint.sh"]
