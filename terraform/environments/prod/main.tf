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
      Environment = "prod"
      ManagedBy   = "Terraform"
      TargetVUs   = "5000"
    }
  }
}

locals {
  environment = "prod"
}

# 1. VPC across 3 AZs in Mumbai
module "vpc" {
  source             = "../../modules/vpc"
  environment        = local.environment
  vpc_cidr           = "10.0.0.0/16"
  availability_zones = ["ap-south-1a", "ap-south-1b", "ap-south-1c"]
  single_nat_gateway = false # Redundant NAT in every AZ
}

# 2. Security Groups
module "security_groups" {
  source      = "../../modules/security_groups"
  environment = local.environment
  vpc_id      = module.vpc.vpc_id
}

# 3. Application Load Balancer
module "alb" {
  source                = "../../modules/alb"
  environment           = local.environment
  vpc_id                = module.vpc.vpc_id
  public_subnet_ids     = module.vpc.public_subnet_ids
  alb_security_group_id = module.security_groups.alb_security_group_id
  certificate_arn       = var.certificate_arn
}

# 4. Amazon ElastiCache for Valkey (Multi-AZ)
module "elasticache_valkey" {
  source                        = "../../modules/elasticache_valkey"
  environment                   = local.environment
  private_data_subnet_ids       = module.vpc.private_data_subnet_ids
  elasticache_security_group_id = module.security_groups.elasticache_security_group_id
}

# 5. Secrets Manager & KMS CMK
module "secrets" {
  source             = "../../modules/secrets"
  environment        = local.environment
  database_url       = var.database_url
  jwt_access_secret  = var.jwt_access_secret
  jwt_refresh_secret = var.jwt_refresh_secret
}

# 6. AWS WAF v2
module "waf" {
  source      = "../../modules/waf"
  environment = local.environment
}

# 7. S3 Private Origin & CloudFront Distribution
module "s3_cloudfront" {
  source          = "../../modules/s3_cloudfront"
  environment     = local.environment
  alb_dns_name    = module.alb.alb_dns_name
  waf_web_acl_arn = module.waf.web_acl_arn
}

# 8. ECS Fargate Cluster & Services (API: 4-20 tasks, Worker: 2-8 tasks)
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

  api_min_count     = 4
  api_desired_count = 6
  api_max_count     = 20

  worker_min_count     = 2
  worker_desired_count = 2
  worker_max_count     = 8
}

