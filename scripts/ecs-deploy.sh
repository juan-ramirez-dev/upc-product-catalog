#!/usr/bin/env bash
# Registers a new revision of an ECS service's task definition with a new image and rolls it out.
# Usage: scripts/ecs-deploy.sh <cluster> <service> <container-name> <image>
# Secrets (JWT_SECRET, DATABASE_URL) are not touched: they are referenced from AWS Secrets Manager
# inside the task definition, so they never pass through GitHub.
set -euo pipefail

cluster="$1"
service="$2"
container="$3"
image="$4"

task_definition_arn=$(aws ecs describe-services --cluster "$cluster" --services "$service" \
  --query 'services[0].taskDefinition' --output text)

aws ecs describe-task-definition --task-definition "$task_definition_arn" --query taskDefinition \
  | jq --arg container "$container" --arg image "$image" '
      .containerDefinitions |= map(if .name == $container then .image = $image else . end)
      | del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities,
            .registeredAt, .registeredBy)' > task-definition.json

new_arn=$(aws ecs register-task-definition --cli-input-json file://task-definition.json \
  --query 'taskDefinition.taskDefinitionArn' --output text)

aws ecs update-service --cluster "$cluster" --service "$service" --task-definition "$new_arn" > /dev/null
aws ecs wait services-stable --cluster "$cluster" --services "$service"
echo "Deployed $image to $service ($new_arn)"
