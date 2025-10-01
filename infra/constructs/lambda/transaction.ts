import { Construct } from "constructs";
import { HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { Fn } from "aws-cdk-lib";
import { lambdasWithScope } from "../../util/lambda";
import { Effect, ManagedPolicy, PolicyStatement } from "aws-cdk-lib/aws-iam";
import { ParamsAndSecretsLayerVersion, ParamsAndSecretsVersions } from "aws-cdk-lib/aws-lambda";

export interface TransactionConstructProps {
    serviceName: string;
    environment: string;
    httpApi: HttpApi;
}

export class TransactionConstruct extends Construct {
    constructor(scope: Construct, id: string, props: TransactionConstructProps) {
        super(scope, id);

        const { serviceName, environment, httpApi } = props;

        const transactionTableName = Fn.importValue(
            `cdk-dalesuerte-core-${environment}-TransactionTableName`,
        );
        const raffleTableName = Fn.importValue(
            `cdk-dalesuerte-core-${environment}-RaffleTableName`,
        );
        const emailQueueUrl = Fn.importValue(
            `cdk-dalesuerte-notification-${environment}-EmailQueueUrl`,
        );

        const { newFunction } = lambdasWithScope(this, serviceName, environment, {
            prefix: "transaction",
            httpApi,
            environment: {
                SERVICE_NAME: serviceName,
                ENVIRONMENT: environment,
            },
        });

        newFunction("getPaymentProcessorToken", {
            paramsAndSecrets: ParamsAndSecretsLayerVersion.fromVersion(
                ParamsAndSecretsVersions.V1_0_103,
            ),
            managedPolicies: [
                ManagedPolicy.fromAwsManagedPolicyName("AmazonSSMReadOnlyAccess"),
                ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess"),
            ],
            policyStatements: [
                new PolicyStatement({
                    effect: Effect.ALLOW,
                    actions: ["kms:Decrypt"],
                    resources: ["*"],
                }),
            ],
            environment: {
                TRANSACTION_TABLE_NAME: transactionTableName,
                RAFFLE_TABLE_NAME: raffleTableName,
            },
            httpApiOptions: {
                path: "/v1/processor/token",
                methods: [HttpMethod.POST],
            },
        });

        newFunction("authorizePaymentProcessor", {
            paramsAndSecrets: ParamsAndSecretsLayerVersion.fromVersion(
                ParamsAndSecretsVersions.V1_0_103,
            ),
            managedPolicies: [
                ManagedPolicy.fromAwsManagedPolicyName("AmazonSSMReadOnlyAccess"),
                ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess"),
                ManagedPolicy.fromAwsManagedPolicyName("AWSLambda_FullAccess"),
                ManagedPolicy.fromAwsManagedPolicyName("AmazonSQSFullAccess"),
            ],
            policyStatements: [
                new PolicyStatement({
                    effect: Effect.ALLOW,
                    actions: ["kms:Decrypt"],
                    resources: ["*"],
                }),
            ],
            environment: {
                TRANSACTION_TABLE_NAME: transactionTableName,
                RAFFLE_TABLE_NAME: raffleTableName,
                EMAIL_QUEUE_URL: emailQueueUrl,
            },
            httpApiOptions: {
                path: "/v1/processor/authorize",
                methods: [HttpMethod.POST],
            },
        });

        newFunction("getTransaction", {
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess")],
            environment: {
                TRANSACTION_TABLE_NAME: transactionTableName,
            },
            httpApiOptions: {
                path: "/v1/transactions/{trxId}",
                methods: [HttpMethod.GET],
            },
        });
    }
}
