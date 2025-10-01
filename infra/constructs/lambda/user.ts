import { Construct } from "constructs";
import { lambdasWithScope } from "../../util/lambda";
import { HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { Fn } from "aws-cdk-lib";
import { ManagedPolicy } from "aws-cdk-lib/aws-iam";

export interface UserConstructProps {
    serviceName: string;
    environment: string;
    httpApi: HttpApi;
}

export class UserConstruct extends Construct {
    constructor(scope: Construct, id: string, props: UserConstructProps) {
        super(scope, id);

        const { serviceName, environment, httpApi } = props;

        const userTableName = Fn.importValue(`cdk-dalesuerte-core-${environment}-UserTableName`);

        const { newFunction } = lambdasWithScope(this, serviceName, environment, {
            prefix: "user",
            httpApi,
            environment: {
                ENVIRONMENT: environment,
            },
        });

        newFunction("updateUserData", {
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess")],
            environment: {
                USER_TABLE_NAME: userTableName,
            },
            httpApiOptions: {
                path: "/v1/users/{id}",
                methods: [HttpMethod.POST],
            },
        });

        newFunction("getUserData", {
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AmazonDynamoDBFullAccess")],
            environment: {
                USER_TABLE_NAME: userTableName,
            },
            httpApiOptions: {
                path: "/v1/users/{id}",
                methods: [HttpMethod.GET],
            },
        });
    }
}
