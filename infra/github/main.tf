terraform {
  required_version = ">= 1.5.0"

  # State lives in R2 (ADR 0043). Credentials and the endpoint are not written
  # here: scripts/terraform.sh supplies them for each run.
  backend "s3" {
    bucket       = "c0mpiled-kfc-terraform-state"
    key          = "github/terraform.tfstate"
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
    github = {
      source  = "integrations/github"
      version = "~> 6.0"
    }
  }
}

# Auth: GITHUB_TOKEN, supplied by scripts/terraform.sh from `gh auth token`.
provider "github" {
  owner = "last-blackhole"
}

import {
  to = github_repository.this
  id = "factory"
}

resource "github_repository" "this" {
  name        = "factory"
  description = "Hackathon project for c0mpiled-15: SanFransokyo #3 (2026-12-05)"
  visibility  = "public"

  has_issues      = true
  has_projects    = true
  has_wiki        = false
  has_discussions = false

  # Squash merge only. The squashed commit uses the PR title and body.
  allow_squash_merge          = true
  allow_merge_commit          = false
  allow_rebase_merge          = false
  squash_merge_commit_title   = "PR_TITLE"
  squash_merge_commit_message = "PR_BODY"

  allow_auto_merge       = false
  allow_update_branch    = true
  delete_branch_on_merge = true

  lifecycle {
    prevent_destroy = true
  }
}

# Dependabot alerts. Version updates are Renovate's job (renovate.json).
resource "github_repository_vulnerability_alerts" "this" {
  repository = github_repository.this.name
  enabled    = true
}

# Dependabot opens PRs that fix vulnerable dependencies.
resource "github_repository_dependabot_security_updates" "this" {
  repository = github_repository.this.name
  enabled    = true

  depends_on = [github_repository_vulnerability_alerts.this]
}

# Blocks direct pushes, force pushes and deletion of main, and allows only
# squash merges from pull requests. GitHub Free offers rulesets only for public
# repositories: set enable_main_ruleset = false if the repository goes private.
variable "enable_main_ruleset" {
  type    = bool
  default = true
}

# The ruleset was created with the GitHub API before Terraform managed it.
import {
  to = github_repository_ruleset.main[0]
  id = "factory:28804990"
}

resource "github_repository_ruleset" "main" {
  count       = var.enable_main_ruleset ? 1 : 0
  name        = "protect-main"
  repository  = github_repository.this.name
  target      = "branch"
  enforcement = "active"

  conditions {
    ref_name {
      include = ["~DEFAULT_BRANCH"]
      exclude = []
    }
  }

  rules {
    deletion         = true
    non_fast_forward = true

    pull_request {
      required_approving_review_count = 0
      allowed_merge_methods           = ["squash"]
    }
  }
}
