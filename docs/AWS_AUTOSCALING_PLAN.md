# AWS_AUTOSCALING_PLAN.md — ECS Fargate, ALB & Terraform Review

Inspected Terraform files under `terraform/modules/ecs/main.tf`, `terraform/modules/alb/main.tf`, `terraform/modules/elasticache_valkey/main.tf`, `terraform/modules/waf/main.tf`.

## 1. Existing Infrastructure & Scaling Policies
- **API ECS Service (`ecs/main.tf`)**: Fargate `2048` CPU (2 vCPU), `4096` MB RAM (`4GB`), Target Tracking scaling policies:
  - CPU Utilization target: `70.0%` (`scale_in_cooldown: 300s`, `scale_out_cooldown: 60s`)
  - ALB Request Count per Target: `120.0` requests/target/min
- **Worker ECS Service (`ecs/main.tf`)**: Dedicated `aws_ecs_service.worker` with separate `aws_appautoscaling_target.worker` (`reportWorker` concurrency 5, `notificationWorker` concurrency 10, `importWorker` concurrency 2).

## 2. Infrastructure Gaps Identified for Pre-Apply Action
- **Missing `MFA_ENCRYPTION_KEY` & `SMTP_*` Secrets in ECS Task Definition**: `terraform/modules/ecs/main.tf:70-74` injects `DATABASE_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` from Secrets Manager, but does not yet inject `MFA_ENCRYPTION_KEY` (required by `environment.ts` in `NODE_ENV=production`).
- **`docker-compose.yml` Cleanup**: Local compose file contains sample credentials inline (`docker-compose.yml:34, 39-40, 60`); replace with `.env` variable substitution before sharing or deploying.
- **Status**: **DOCUMENTED ONLY** (Terraform plan/apply not executed against AWS in this local pass).
