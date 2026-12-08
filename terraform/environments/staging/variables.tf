variable "aws_region" { type = string default = "ap-south-1" }
variable "api_image" { type = string }
variable "database_url" { type = string sensitive = true }
variable "jwt_access_secret" { type = string sensitive = true }
variable "jwt_refresh_secret" { type = string sensitive = true }
variable "certificate_arn" { type = string default = "" }

