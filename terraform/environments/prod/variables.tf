variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "api_image" {
  type        = string
  description = "ECR image URI for API and Worker containers"
}

variable "database_url" {
  type        = string
  sensitive   = true
  description = "MongoDB Atlas M40 connection URI"
}

variable "jwt_access_secret" {
  type      = string
  sensitive = true
}

variable "jwt_refresh_secret" {
  type      = string
  sensitive = true
}

variable "certificate_arn" {
  type        = string
  default     = ""
  description = "ACM Certificate ARN for HTTPS ALB"
}

