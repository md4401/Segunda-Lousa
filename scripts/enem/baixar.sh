#!/usr/bin/env bash
# Baixa as provas e gabaritos oficiais do Enem (links do Inep) para data/enem/<ano>/. Rode no SEU computador (o ambiente de nuvem não alcança o Inep).
# Uso: bash scripts/enem/baixar.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
while read -r url; do
  [ -z "$url" ] && continue
  ano=$(echo "$url" | grep -oE '/(20[0-9]{2})/' | tr -d /)
  tipo=$(echo "$url" | grep -q '/gabaritos/' && echo gabarito || echo prova)
  mkdir -p "data/enem/$ano"
  dest="data/enem/$ano/${tipo}_$(basename "$url")"
  [ -s "$dest" ] || curl -fsSL --retry 3 -o "$dest" "$url" || echo "FALHOU: $url"
done < scripts/enem/links-inep.txt
echo "Pronto: data/enem/"
