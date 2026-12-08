output "cloudfront_domain_name" {
  description = "Frontend Production URL via CloudFront CDN"
  value       = module.s3_cloudfront.cloudfront_domain_name
}

output "alb_dns_name" {
  description = "Application Load Balancer DNS"
  value       = module.alb.alb_dns_name
}

output "valkey_primary_endpoint" {
  description = "Amazon ElastiCache for Valkey Primary Endpoint"
  value       = module.elasticache_valkey.primary_endpoint_address
}

output "ecs_cluster_name" {
  value = module.ecs.cluster_name
}

