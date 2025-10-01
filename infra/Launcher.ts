import { App, Tags } from "aws-cdk-lib";
import { MainStack } from "./stacks/MainStack";
import { fromEnv } from "./util/fromEnv";

const environment = fromEnv("ENVIRONMENT");

const serviceName = "cdk-matchmaker";

const app = new App();

const stack = new MainStack(app, "MainStack", {
    stackName: `${serviceName}-${environment}`,
    env: {
        account: process.env.CDK_DEFAULT_ACCOUNT,
        region: process.env.CDK_DEFAULT_REGION,
    },
    serviceName,
    environment,
});

Tags.of(stack).add("serviceName", `${serviceName}-${environment}`);

app.synth();
