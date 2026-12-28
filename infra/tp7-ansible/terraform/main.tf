terraform {
  backend "local" {}

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 3.0"
    }
  }
}

provider "docker" {}

variable "depuis_jenkins" {
  description = "Utiliser la clé Jenkins et les adresses internes du réseau Docker."
  type        = bool
  default     = false
}

locals {
  fichier_cle = var.depuis_jenkins ? "jenkins.pub" : "cle.pub"
  noeuds = {
    web1 = { ssh = 2221, http = 8081 }
    web2 = { ssh = 2222, http = 8083 }
  }
}

resource "docker_image" "noeud" {
  name = "smartcampus-noeud:1.0"
  build {
    context    = "${path.module}/noeud"
    build_args = { FICHIER_CLE = local.fichier_cle }
  }
  triggers = {
    dockerfile = filesha1("${path.module}/noeud/Dockerfile")
    cle        = filesha1("${path.module}/noeud/${local.fichier_cle}")
  }
}

resource "docker_container" "web" {
  for_each = local.noeuds
  name     = each.key
  hostname = each.key
  image    = docker_image.noeud.image_id

  ports {
    ip       = "127.0.0.1"
    internal = 22
    external = each.value.ssh
  }
  ports {
    ip       = "127.0.0.1"
    internal = 80
    external = each.value.http
  }
}
