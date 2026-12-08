variable "environment" { type = string }
variable "database_url" { type = string sensitive = true }
variable "jwt_access_secret" { type = string sensitive = true }
variable "jwt_refresh_secret" { type = string sensitive = true }
variable "tags" { type = map(string) default = {} }

