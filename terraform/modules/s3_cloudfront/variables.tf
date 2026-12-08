variable "environment" { type = string }
variable "alb_dns_name" { type = string }
variable "waf_web_acl_arn" { type = string default = null }
variable "tags" { type = map(string) default = {} }

