output "secrets_arn" {
  value = aws_secretsmanager_secret.app_secrets.arn
}

output "kms_key_arn" {
  value = aws_kms_key.secrets.arn
}

