# ========================================================
# AMAZON ELASTICACHE FOR VALKEY (REDIS-COMPATIBLE)
# TARGET: MULTI-AZ PRIMARY + REPLICA (ap-south-1)
# ========================================================

resource "aws_elasticache_subnet_group" "main" {
  name       = "${var.environment}-valkey-subnet-group"
  subnet_ids = var.private_data_subnet_ids

  tags = merge(var.tags, {
    Name = "${var.environment}-valkey-subnet-group"
  })
}

# Parameter Group for Valkey
resource "aws_elasticache_parameter_group" "valkey" {
  name   = "${var.environment}-valkey-params"
  family = "valkey7"

  parameter {
    name  = "maxmemory-policy"
    value = "allkeys-lru" # DB 0 app cache LRU eviction
  }

  parameter {
    name  = "timeout"
    value = "300"
  }
}

# Multi-AZ Replication Group with Automatic Failover
resource "aws_elasticache_replication_group" "valkey" {
  replication_group_id = "${var.environment}-valkey-cluster"
  description          = "Multi-AZ ElastiCache for Valkey for EduAttend"
  engine               = "valkey"
  engine_version       = "7.2"
  node_type            = "cache.r7g.large"
  num_cache_clusters   = 2 # 1 Primary, 1 Replica

  parameter_group_name = aws_elasticache_parameter_group.valkey.name
  subnet_group_name    = aws_elasticache_subnet_group.main.name
  security_group_ids   = [var.elasticache_security_group_id]

  automatic_failover_enabled = true
  multi_az_enabled           = true
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true

  maintenance_window = "sun:03:00-sun:04:00"
  snapshot_window    = "04:00-05:00"
  snapshot_retention_limit = 7

  tags = merge(var.tags, {
    Name = "${var.environment}-valkey-cluster"
  })
}

