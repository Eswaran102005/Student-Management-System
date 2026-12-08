terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.50"
    }
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = {
      Project     = "Student Management & Attendance System"
      Environment = "staging"
      ManagedBy   = "Terraform"
    }
  }
}

locals {
  environment = "staging"
}

module "vpc" {
  source             = "../../modules/vpc"
  environment        = local.environment
  vpc_cidr           = "10.1.0.0/16"
  single_nat_gateway = true # Cost-effective single NAT for staging
}

module "security_groups" {
  source      = "../../modules/security_groups"
  environment = local.environment
  vpc_id      = module.vpc.vpc_id
}

module "alb" {
  source                = "../../modules/alb"
  environment           = local.environment
  vpc_id                = module.vpc.vpc_id
  public_subnet_ids     = module.vpc.public_subnet_ids
  alb_security_group_id = module.security_groups.alb_security_group_id
  certificate_arn       = var.certificate_arn
}

module "elasticache_valkey" {
  source                        = "../../modules/elasticache_valkey"
  environment                   = local.environment
  private_data_subnet_ids       = module.vpc.private_data_subnet_ids
  elasticache_security_group_id = module.security_groups.elasticache_security_group_id
}

module "secrets" {
  source             = "../../modules/secrets"
  environment        = local.environment
  database_url       = var.database_url
  jwt_access_secret  = var.jwt_access_secret
  jwt_refresh_secret = var.jwt_refresh_secret
}

module "s3_cloudfront" {
  source       = "../../modules/s3_cloudfront"
  environment  = local.environment
  alb_dns_name = module.alb.alb_dns_name
}

module "ecs" {
  source                      = "../../modules/ecs"
  environment                 = local.environment
  private_app_subnet_ids      = module.vpc.private_app_subnet_ids
  ecs_tasks_security_group_id = module.security_groups.ecs_tasks_security_group_id
  target_group_arn            = module.alb.target_group_arn
  api_image                   = var.api_image
  redis_endpoint              = module.elasticache_valkey.primary_endpoint_address
  client_url                  = "https://${module.s3_cloudfront.cloudfront_domain_name}"
  secrets_arn                 = module.secrets.secrets_arn

  api_min_count     = 2
  api_desired_count = 2
  api_max_count     = 6

  worker_min_count     = 1
  worker_desired_count = 1
  worker_max_count     = 3
}

