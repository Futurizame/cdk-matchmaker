import { AddRoutesOptions, HttpApi } from "aws-cdk-lib/aws-apigatewayv2";
import { LogLevel, NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import {
    Architecture,
    LambdaInsightsVersion,
    LoggingFormat,
    ParamsAndSecretsLayerVersion,
    Runtime,
} from "aws-cdk-lib/aws-lambda";
import { Effect, IManagedPolicy, PolicyStatement } from "aws-cdk-lib/aws-iam";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { Construct } from "constructs";
import { Duration } from "aws-cdk-lib";

export const lambdasWithScope = (
    scope: Construct,
    serviceName: string,
    environment: string,
    opt?: {
        prefix?: string;
        httpApi?: HttpApi;
        environment?: { [key: string]: string };
    },
) => ({
    newFunction: (
        entry: string,
        options?: {
            environment?: { [key: string]: string };
            httpApiOptions?: Pick<AddRoutesOptions, "path" | "methods">;
            insightsVersion?: LambdaInsightsVersion;
            paramsAndSecrets?: ParamsAndSecretsLayerVersion;
            managedPolicies?: IManagedPolicy[];
            policyStatements?: PolicyStatement[];
        },
    ): NodejsFunction => {
        const id = `${entry.charAt(0).toUpperCase() + entry.slice(1)}LambdaFunction`;

        const prefix = opt?.prefix ? `${opt.prefix}/` : "";

        const sourceFolder = `src/functions/${prefix}${entry}`;

        const functionName = `${serviceName}-${environment}-${entry}`;

        const lambdaFunction = new NodejsFunction(scope, id, {
            functionName,
            entry: `${sourceFolder}/index.ts`,
            timeout: Duration.seconds(15),
            architecture: Architecture.ARM_64,
            runtime: Runtime.NODEJS_22_X,
            loggingFormat: LoggingFormat.JSON,
            environment: {
                ...opt?.environment,
                ...options?.environment,
                SERVICE_NAME: serviceName,
            },
            insightsVersion: options?.insightsVersion, // LambdaInsightsVersion.VERSION_1_0_333_0,
            paramsAndSecrets: options?.paramsAndSecrets, // ParamsAndSecretsLayerVersion.fromVersion(ParamsAndSecretsVersions.V1_0_103),
            bundling: {
                platform: "node",
                format: OutputFormat.ESM,
                minify: true,
                logLevel: LogLevel.INFO,
                externalModules: [],
                bundleAwsSDK: true,
                banner: 'const require = (await import("node:module")).createRequire(import.meta.url);  const __filename = (await import("node:url")).fileURLToPath(import.meta.url);  const __dirname = (await import("node:path")).dirname(__filename);',
                commandHooks: {
                    beforeInstall: () => [],
                    beforeBundling: () => [],
                    afterBundling: (inputDir: string, outputDir: string): string[] => {
                        const inputFolder = `${inputDir}/${sourceFolder}/`;
                        const commonFolder = `${inputDir}/src/lambda/common/`;

                        return [
                            `rsync -av --exclude='*.ts' ${commonFolder} ${outputDir} || true`,
                            `rsync -av --exclude='*.ts' ${inputFolder} ${outputDir} || true`,
                        ];
                    },
                },
            },
        });

        lambdaFunction.addToRolePolicy(
            new PolicyStatement({
                actions: ["kms:Decrypt"],
                effect: Effect.ALLOW,
                resources: ["*"],
            }),
        );

        options?.managedPolicies?.forEach((managedPolicy) => {
            lambdaFunction.role?.addManagedPolicy(managedPolicy);
        });

        options?.policyStatements?.forEach((policyStatement) => {
            lambdaFunction.role?.addToPrincipalPolicy(policyStatement);
        });

        if (options?.httpApiOptions !== undefined) {
            const { path, methods } = options.httpApiOptions;

            opt?.httpApi?.addRoutes({
                path,
                methods,
                integration: new HttpLambdaIntegration(`${id}Integration`, lambdaFunction),
            });
        }

        return lambdaFunction;
    },
});
