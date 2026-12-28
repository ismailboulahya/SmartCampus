terraform {
  required_providers {
    kubernetes = { source = "hashicorp/kubernetes", version = "~> 3.0" }
  }

  # État conservé hors du workspace Jenkins.
  backend "local" {
    path = "/var/jenkins_home/terraform/smartcampus.tfstate"
  }
}

# Lit le kubeconfig indiqué par la variable KUBE_CONFIG_PATH.
provider "kubernetes" {}

resource "kubernetes_namespace_v1" "smartcampus" {
  metadata {
    name = "smartcampus-local"
  }
}
