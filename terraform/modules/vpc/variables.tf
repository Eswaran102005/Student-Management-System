variable "environment" {
  type        = string
  description = "Deployment environment (dev, staging, prod)"
}

variable "vpc_cidr" {
  type        = string
  default     = "10.0.0.0/16"
  description = "VPC CIDR block"
}

variable "availability_zones" {
  type        = list(string)
  default     = ["ap-south-1a", "ap-south-1b", "ap-south-1c"]
  description = "Target AWS availability zones in Mumbai"
}

variable "single_nat_gateway" {
  type        = bool
  default     = false
  description = "True for cost-saving in dev; false for multi-AZ redundancy in prod"
}

variable "tags" {
  type        = map(string)
  default     = {}
}

