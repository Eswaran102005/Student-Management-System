# ========================================================
# AWS SECRETS MANAGER & KMS CUSTOMER-MANAGED KEY
# ========================================================

resource "aws_kms_key" "secrets" {
  description             = "KMS CMK for EduAttend Secrets Encryption"
  deletion_window_in_days = 30
  enable_key_rotation     = true

  tags = merge(var.tags, {
    Name = "${var.environment}-eduattend-kms-key"
  })
}

resource "aws_kms_alias" "secrets" {
  name          = "alias/${var.environment}-eduattend-secrets"
  target_key_id = aws_kms_key.secrets.key_id
}

resource "aws_secretsmanager_secret" "app_secrets" {
  name                    = "${var.environment}/eduattend/credentials"
  kms_key_id             = aws_kms_key.secrets.arn
  recovery_window_in_days = var.environment == "prod" ? 30 : 0

  tags = merge(var.tags, {
    Name = "${var.environment}-eduattend-secrets"
  })
}

resource "aws_secretsmanager_secret_version" "app_secrets" {
  secret_id = aws_secretsmanager_secret.app_secrets.id
  secret_string = jsonencode({
    DATABASE_URL       = var.database_url
    JWT_ACCESS_SECRET  = var.jwt_access_secret
    JWT_REFRESH_SECRET = var.jwt_refresh_secret
  })
}

