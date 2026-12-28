output "inventaire" {
  value = templatefile("${path.module}/hosts.tftpl", {
    noeuds = {
      for nom, serveur in docker_container.web : nom => {
        adresse = var.depuis_jenkins ? one([
          for net in serveur.network_data : net.ip_address if net.network_name == "bridge"
        ]) : "127.0.0.1"
        ssh = var.depuis_jenkins ? 22 : local.noeuds[nom].ssh
      }
    }
  })
}
