terraform {
  required_version = ">= 1.10, < 2.0"
  backend "s3" {
    bucket       = "smartcampus-tfstate"
    key          = "smartcampus/dev/terraform.tfstate"
    region       = "auto"
    endpoints    = { s3 = "https://983663aeae5e7a46d665e6a4a4e91cba.r2.cloudflarestorage.com" }
    use_lockfile = true

    use_path_style              = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true
  }
}

variable "message" {
  type    = string
  default = "bonjour"
}

resource "terraform_data" "test" {
  input = var.message
}

output "message" {
  value = terraform_data.test.output
}