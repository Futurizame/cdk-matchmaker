import { Construct } from "constructs";
import { HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { ManagedPolicy, Role } from "aws-cdk-lib/aws-iam";
import { lambdasWithScope } from "../../util/lambda";
import { Fn } from "aws-cdk-lib";
import { ScheduleGroup } from "aws-cdk-lib/aws-scheduler";

export interface RaffleConstructProps {
    serviceName: string;
    environment: string;
    httpApi: HttpApi;
    schedulerRole: Role;
    scheduleGroup: ScheduleGroup;
}

export class RaffleConstruct extends Construct {
    constructor(scope: Construct, id: string, props: RaffleConstructProps) {
        super(scope, id);

        const { serviceName, environment, httpApi, schedulerRole, scheduleGroup } = props;

        const raffleTableName = Fn.importValue(
            `cdk-dalesuerte-core-${environment}-RaffleTableName`,
        );
        const raffleTableStatusIndex = Fn.importValue(
            `cdk-dalesuerte-core-${environment}-RaffleTableStatusIndex`,
        );
        const emailQueueUrl = Fn.importValue(
            `cdk-dalesuerte-notification-${environment}-EmailQueueUrl`,
        );

        const { newFunction } = lambdasWithScope(this, serviceName, environment, {
            prefix: "raffle",
            httpApi,
            environment: {
                ENVIRONMENT: environment,
            },
        });

        const updateRaffleStatusFunction = newFunction("updateRaffleStatus", {
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess")],
            environment: {
                RAFFLE_TABLE_NAME: raffleTableName,
            },
        });

        const selectRaffleWinnerFunction = newFunction("selectRaffleWinner", {
            managedPolicies: [
                ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess"),
                ManagedPolicy.fromAwsManagedPolicyName("AmazonSQSFullAccess"),
            ],
            environment: {
                RAFFLE_TABLE_NAME: raffleTableName,
                EMAIL_QUEUE_URL: emailQueueUrl,
            },
        });

        newFunction("generateRaffle", {
            managedPolicies: [
                ManagedPolicy.fromAwsManagedPolicyName("AmazonEventBridgeSchedulerFullAccess"),
                ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess"),
            ],
            environment: {
                RAFFLE_TABLE_NAME: raffleTableName,
                SCHEDULER_ROLE_ARN: schedulerRole.roleArn,
                SCHEDULE_GROUP_NAME: scheduleGroup.scheduleGroupName,
                RAFFLE_STATUS_FUNCTION_ARN: updateRaffleStatusFunction.functionArn,
                RAFFLE_WINNER_FUNCTION_ARN: selectRaffleWinnerFunction.functionArn,
            },
        });

        newFunction("getActiveRaffle", {
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess")],
            environment: {
                RAFFLE_TABLE_NAME: raffleTableName,
                RAFFLE_TABLE_STATUS_INDEX: raffleTableStatusIndex,
            },
            httpApiOptions: {
                path: "/v1/raffles/active",
                methods: [HttpMethod.GET],
            },
        });

        newFunction("getActiveRaffleStats", {
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess")],
            environment: {
                RAFFLE_TABLE_NAME: raffleTableName,
                RAFFLE_TABLE_STATUS_INDEX: raffleTableStatusIndex,
            },
            httpApiOptions: {
                path: "/v1/raffles/active/stats",
                methods: [HttpMethod.GET],
            },
        });

        newFunction("getLastRaffleWinner", {
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess")],
            environment: {
                RAFFLE_TABLE_NAME: raffleTableName,
                RAFFLE_TABLE_STATUS_INDEX: raffleTableStatusIndex,
            },
            httpApiOptions: {
                path: "/v1/raffles/winner",
                methods: [HttpMethod.GET],
            },
        });
    }
}
