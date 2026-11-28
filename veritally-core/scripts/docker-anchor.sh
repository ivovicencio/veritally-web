#!/usr/bin/env bash
set -euo pipefail

CMD="${1:-all}"

# Optional Devnet RPC override, e.g.:
#   docker run -e RPC_URL="https://devnet.helius-rpc.com/?api-key=XXX" ...
# The public endpoint (https://api.devnet.solana.com) aggressively rate-limits
# (HTTP 429) large uploads like `anchor deploy`, so a dedicated RPC is recommended.
RPC_URL="${RPC_URL:-}"

resolve_cluster() {
  if [ -n "$RPC_URL" ]; then echo "$RPC_URL"; else echo "devnet"; fi
}

check_rpc() {
  local url="$1"
  local resp
  resp=$(curl -s -m 15 -X POST -H 'Content-Type: application/json' \
    -d '{"jsonrpc":"2.0","id":1,"method":"getHealth"}' "$url" 2>/dev/null || true)
  if [ -z "$resp" ]; then
    echo "ERROR: could not reach RPC $url"
    exit 1
  fi
  if echo "$resp" | grep -qi '429\|Too Many Requests'; then
    echo "ERROR: RPC is rate-limiting this IP (429) at $url"
    echo "Retry later, or pass a dedicated Devnet RPC, e.g.:"
    echo "  docker run --rm -e RPC_URL='https://devnet.helius-rpc.com/?api-key=YOUR_KEY' \\"
    echo "    -v \"d:/Hackaton/veritally-core:/workspace\" solanafoundation/anchor:v0.31.1 \\"
    echo "    bash -c \"sed 's/\\r\$//' /workspace/scripts/docker-anchor.sh > /tmp/run.sh && chmod +x /tmp/run.sh && /tmp/run.sh deploy\""
    exit 1
  fi
}

mkdir -p /workspace/.keys /workspace/target/deploy /workspace/target/idl /workspace/target/types

if [ ! -f /workspace/.keys/deployer.json ]; then
  solana-keygen new --no-bip39-passphrase -o /workspace/.keys/deployer.json
fi

if [ ! -f /workspace/target/deploy/veritally_escrow-keypair.json ]; then
  solana-keygen new --no-bip39-passphrase -o /workspace/target/deploy/veritally_escrow-keypair.json
fi

prepare_build_dir() {
  rm -rf /tmp/build && mkdir -p /tmp/build/target/deploy
  cp -r /workspace/Anchor.toml /workspace/Cargo.toml /workspace/package.json /workspace/tsconfig.json /workspace/programs /workspace/tests /tmp/build/
  cp -r /workspace/.keys /tmp/build/.keys
  cp /workspace/target/deploy/veritally_escrow-keypair.json /tmp/build/target/deploy/
  if [ -f /workspace/Cargo.lock ]; then
    cp /workspace/Cargo.lock /tmp/build/Cargo.lock
  fi
}

sync_and_build() {
  prepare_build_dir
  cd /tmp/build

  anchor keys sync
  cp /tmp/build/Anchor.toml /workspace/Anchor.toml
  cp /tmp/build/programs/veritally_escrow/src/lib.rs /workspace/programs/veritally_escrow/src/lib.rs

  if [ ! -f /tmp/build/Cargo.lock ]; then
    cargo generate-lockfile
    cargo update -p blake3 --precise 1.5.5
    cargo update -p zeroize --precise 1.8.1
    cargo update -p proc-macro-crate@3.5.0 --precise 3.2.0 || true
    cargo update -p indexmap --precise 2.7.1 || true
    cargo update -p unicode-segmentation --precise 1.12.0 || true
  fi

  anchor build

  cp /tmp/build/Cargo.lock /workspace/Cargo.lock
  cp /tmp/build/target/deploy/veritally_escrow.so /workspace/target/deploy/
  cp /tmp/build/target/idl/veritally_escrow.json /workspace/target/idl/
  if [ -f /tmp/build/target/types/veritally_escrow.ts ]; then
    cp /tmp/build/target/types/veritally_escrow.ts /workspace/target/types/
  fi

  echo "=== BUILD COMPLETE ==="
  echo "Program ID: $(solana-keygen pubkey /workspace/target/deploy/veritally_escrow-keypair.json)"
  echo "Deployer/Sponsor Pubkey: $(solana-keygen pubkey /workspace/.keys/deployer.json)"
}

run_tests() {
  if [ ! -f /workspace/target/deploy/veritally_escrow.so ]; then
    sync_and_build
  else
    prepare_build_dir
    cp -r /workspace/target/idl /tmp/build/target/
    cp -r /workspace/target/types /tmp/build/target/
    cp /workspace/target/deploy/veritally_escrow.so /tmp/build/target/deploy/
  fi

  cd /tmp/build
  npm install --no-audit --no-fund
  solana config set --url localhost --keypair /tmp/build/.keys/deployer.json >/dev/null
  anchor test --skip-build --provider.cluster localnet
  echo "=== ANCHOR TESTS PASSED ==="
}

deploy_devnet() {
  if [ ! -f /workspace/target/deploy/veritally_escrow.so ]; then
    sync_and_build
  fi

  prepare_build_dir
  cp -r /workspace/target/idl /tmp/build/target/
  cp -r /workspace/target/types /tmp/build/target/
  cp /workspace/target/deploy/veritally_escrow.so /tmp/build/target/deploy/

  cd /tmp/build
  CLUSTER=$(resolve_cluster)
  echo "RPC: $CLUSTER"
  check_rpc "$CLUSTER"
  solana config set --url "$CLUSTER" --keypair /tmp/build/.keys/deployer.json >/dev/null
  PUBKEY=$(solana-keygen pubkey /tmp/build/.keys/deployer.json)
  PROG_ID=$(solana-keygen pubkey /tmp/build/target/deploy/veritally_escrow-keypair.json)
  BAL=$(solana balance "$PUBKEY" --url "$CLUSTER" | awk '{print $1}')
  echo "Deployer/Sponsor: $PUBKEY (Balance: $BAL SOL)"
  echo "Program ID: $PROG_ID"

  anchor deploy --provider.cluster "$CLUSTER"
  echo "=== DEVNET DEPLOY COMPLETE ==="
  echo "Explorer: https://explorer.solana.com/address/${PROG_ID}?cluster=devnet"
}

case "$CMD" in
  build)
    sync_and_build
    ;;
  test)
    run_tests
    ;;
  deploy)
    deploy_devnet
    ;;
  all)
    sync_and_build
    run_tests
    deploy_devnet
    ;;
  *)
    echo "Usage: $0 {build|test|deploy|all}"
    exit 1
    ;;
esac
