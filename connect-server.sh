#!/bin/bash
set -euo pipefail

KEY="${SSH_KEY:-$HOME/.ssh/id_rsa}"
BASTION="cowrkr@10.100.0.4"
TARGET="cowrkr@10.1.1.6"

# 1) Start ssh-agent and add key
eval "$(ssh-agent -s)"
ssh-add "$KEY"

# 2) Jump via bastion with agent forwarding, then 3) connect to target
ssh -A -t "$BASTION" "ssh -t $TARGET"
