variable "environment" { type = string }
variable "private_data_subnet_ids" { type = list(string) }
variable "elasticache_security_group_id" { type = string }
variable "tags" { type = map(string) default = {} }

