#!/usr/bin/env bash
# Build the pilot API and web images from the CI-hardened Dockerfile with the same pinned bases as CI.
set -euo pipefail
cd "$(dirname "$0")/../.."
node_base='node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb'
docker pull "$node_base" >/dev/null
docker pull ubuntu:24.04 >/dev/null
runtime="$(docker image inspect ubuntu:24.04 --format '{{index .RepoDigests 0}}')"
rev="$(git rev-parse --short HEAD)"
sha="$(git rev-parse HEAD)"
for target in api web; do
  docker build --file infra/staging/Dockerfile --build-arg "NODE_IMAGE=$node_base" --build-arg "RUNTIME_IMAGE=$runtime" --build-arg "GIT_SHA=$sha" \
    --target "$target" --tag "marketing-os-pilot-$target:$rev" --tag "marketing-os-pilot-$target:local" .
  test "$(docker image inspect "marketing-os-pilot-$target:local" --format '{{.Config.User}}')" = "65532:65532"
done
echo "Built marketing-os-pilot-{api,web}:$rev (also tagged :local)"
