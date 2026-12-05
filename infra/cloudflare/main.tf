terraform {
  # Import blocks with a variable in `id` need Terraform 1.6 or later.
  required_version = ">= 1.6.0"

  # State lives in R2 (ADR 0043). Credentials and the endpoint are not written
  # here: scripts/terraform.sh supplies them for each run.
  backend "s3" {
    bucket       = "c0mpiled-kfc-terraform-state"
    key          = "cloudflare/terraform.tfstate"
    region       = "auto"
    use_lockfile = true

    # R2 is S3-compatible but not AWS.
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = true
  }

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

# Auth: CLOUDFLARE_API_TOKEN, supplied by scripts/terraform.sh from the macOS
# Keychain (needs Account > D1 > Edit).
provider "cloudflare" {}

# Set by scripts/terraform.sh from CLOUDFLARE_ACCOUNT_ID.
variable "account_id" {
  type        = string
  description = "Cloudflare account that owns the factory and the product."
}

# The Worker itself (code, static assets, bindings) is not managed here.
# `cf deploy` owns it: see apps/web/cloudflare.config.ts and
# .github/workflows/deploy.yml. The Worker finds these
# databases by name, so the names must match cloudflare.config.ts.

# Production database: the product's tables and the Ledger.
# It was first created by `cf deploy`, so it is imported, not recreated.
import {
  to = cloudflare_d1_database.production
  id = "${var.account_id}/0c990d73-cb21-4605-ace0-7765b8eb9f71"
}

resource "cloudflare_d1_database" "production" {
  account_id = var.account_id
  name       = "c0mpiled-kfc"

  lifecycle {
    prevent_destroy = true
  }
}

# Shared by every pull request preview, so that test data never reaches the
# production Ledger (.github/workflows/preview.yml).
resource "cloudflare_d1_database" "preview" {
  account_id = var.account_id
  name       = "c0mpiled-kfc-preview"
}

output "d1_production_id" {
  value = cloudflare_d1_database.production.id
}

output "d1_preview_id" {
  value = cloudflare_d1_database.preview.id
}
