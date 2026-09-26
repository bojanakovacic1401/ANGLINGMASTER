#!/usr/bin/env bash
set -euo pipefail

RESOURCE_GROUP="anglingmaster-rg"
WEBAPP_NAME="anglingmaster"
IDENTITY_NAME="anglingmaster-github-deploy"
LOCATION="austriaeast"
FEDERATED_CREDENTIAL_NAME="github-main-immutable"
GITHUB_SUBJECT="repo:bojanakovacic1401@158755298/ANGLINGMASTER@1378726319:ref:refs/heads/main"

SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
TENANT_ID="$(az account show --query tenantId -o tsv)"

if ! az identity show -g "$RESOURCE_GROUP" -n "$IDENTITY_NAME" >/dev/null 2>&1; then
  az identity create -g "$RESOURCE_GROUP" -n "$IDENTITY_NAME" -l "$LOCATION" >/dev/null
fi

CLIENT_ID="$(az identity show -g "$RESOURCE_GROUP" -n "$IDENTITY_NAME" --query clientId -o tsv)"
PRINCIPAL_ID="$(az identity show -g "$RESOURCE_GROUP" -n "$IDENTITY_NAME" --query principalId -o tsv)"
WEBAPP_ID="$(az webapp show -g "$RESOURCE_GROUP" -n "$WEBAPP_NAME" --query id -o tsv)"

if ! az role assignment list --assignee "$PRINCIPAL_ID" --scope "$WEBAPP_ID" --role "Website Contributor" --query '[0].id' -o tsv | grep -q .; then
  az role assignment create \
    --assignee-object-id "$PRINCIPAL_ID" \
    --assignee-principal-type ServicePrincipal \
    --role "Website Contributor" \
    --scope "$WEBAPP_ID" >/dev/null
fi

if ! az identity federated-credential show \
  -g "$RESOURCE_GROUP" \
  --identity-name "$IDENTITY_NAME" \
  -n "$FEDERATED_CREDENTIAL_NAME" >/dev/null 2>&1; then
  az identity federated-credential create \
    -g "$RESOURCE_GROUP" \
    --identity-name "$IDENTITY_NAME" \
    -n "$FEDERATED_CREDENTIAL_NAME" \
    --issuer "https://token.actions.githubusercontent.com" \
    --subject "$GITHUB_SUBJECT" \
    --audiences "api://AzureADTokenExchange" >/dev/null
fi

cat <<EOF
OIDC setup complete.

Create these GitHub repository secrets under:
Settings > Secrets and variables > Actions > New repository secret

AZURE_CLIENT_ID=$CLIENT_ID
AZURE_TENANT_ID=$TENANT_ID
AZURE_SUBSCRIPTION_ID=$SUBSCRIPTION_ID

Federated subject:
$GITHUB_SUBJECT
EOF
