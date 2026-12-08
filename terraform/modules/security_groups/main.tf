resource "aws_security_group" "alb" {
  name        = "${var.environment}-eduattend-alb-sg"
  description = "Controls HTTPS access to ALB"
  vpc_id      = var.vpc_id

  ingress {
    description = "Allow HTTPS from Internet / CloudFront"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "Allow HTTP for redirect"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Outbound to ECS tasks"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(var.tags, { Name = "${var.environment}-alb-sg" })
}

resource "aws_security_group" "ecs_tasks" {
  name        = "${var.environment}-eduattend-ecs-tasks-sg"
  description = "Allows traffic from ALB to ECS Fargate API tasks"
  vpc_id      = var.vpc_id

  ingress {
    description     = "Inbound from ALB strictly on port 5001"
    from_port       = 5001
    to_port         = 5001
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  egress {
    description = "Allow all outbound (HTTPS to Mongo Atlas, Valkey, S3, Secrets Manager)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(var.tags, { Name = "${var.environment}-ecs-tasks-sg" })
}

resource "aws_security_group" "elasticache" {
  name        = "${var.environment}-eduattend-valkey-sg"
  description = "Allows Valkey Redis access strictly from ECS tasks"
  vpc_id      = var.vpc_id

  ingress {
    description     = "Inbound Redis port 6379 from ECS tasks"
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.ecs_tasks.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(var.tags, { Name = "${var.environment}-valkey-sg" })
}

