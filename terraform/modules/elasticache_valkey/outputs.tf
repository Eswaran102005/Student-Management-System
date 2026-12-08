output "primary_endpoint_address" {
  value = aws_elasticache_replication_group.valkey.primary_endpoint_address
}

output "reader_endpoint_address" {
  value = aws_elasticache_replication_group.valkey.reader_endpoint_address
}

output "port" {
  value = aws_elasticache_replication_group.valkey.port
}

