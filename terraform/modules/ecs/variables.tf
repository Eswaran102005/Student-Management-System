variable "environment" { type = string }
variable "private_app_subnet_ids" { type = list(string) }
variable "ecs_tasks_security_group_id" { type = string }
variable "target_group_arn" { type = string }
variable "api_image" { type = string }
variable "redis_endpoint" { type = string }
variable "client_url" { type = string }
variable "secrets_arn" { type = string }
variable "alb_resource_label" { type = string default = "" }

variable "api_min_count" { type = number default = 4 }
variable "api_desired_count" { type = number default = 6 }
variable "api_max_count" { type = number default = 20 }

variable "worker_min_count" { type = number default = 2 }
variable "worker_desired_count" { type = number default = 2 }
variable "worker_max_count" { type = number default = 8 }

variable "tags" { type = map(string) default = {} }

