import { Construct } from "constructs";
import { CorsHttpMethod, DomainName, HttpApi, SecurityPolicy } from "aws-cdk-lib/aws-apigatewayv2";
import { ARecord, IHostedZone, RecordTarget } from "aws-cdk-lib/aws-route53";
import { ICertificate } from "aws-cdk-lib/aws-certificatemanager";
import { fromEnv } from "../util/fromEnv";
import { ApiGatewayv2DomainProperties } from "aws-cdk-lib/aws-route53-targets";

export interface ApiGatewayConstructProps {
    serviceName: string;
    environment: string;
    hostedZone: IHostedZone;
    certificate: ICertificate;
}

export class ApiGatewayConstruct extends Construct {
    public readonly httpApi: HttpApi;

    constructor(scope: Construct, id: string, props: ApiGatewayConstructProps) {
        super(scope, id);

        const { serviceName, environment, hostedZone, certificate } = props;

        const domain = fromEnv("DOMAIN");
        const prefix = "api";

        const fullDomain = `${prefix}.${domain}`;

        const domainName = new DomainName(this, "DomainName", {
            domainName: fullDomain,
            certificate,
            securityPolicy: SecurityPolicy.TLS_1_2,
        });

        new ARecord(this, "ARecord", {
            comment: `${serviceName}-${environment}: A record for ${fullDomain}`,
            zone: hostedZone,
            recordName: fullDomain,
            target: RecordTarget.fromAlias(
                new ApiGatewayv2DomainProperties(
                    domainName.regionalDomainName,
                    domainName.regionalHostedZoneId,
                ),
            ),
        });

        this.httpApi = new HttpApi(this, "HttpApi", {
            apiName: `${serviceName}-${environment}-api`,
            defaultDomainMapping: { domainName },
            corsPreflight: {
                allowMethods: [CorsHttpMethod.ANY],
                allowOrigins: ["*"],
                allowHeaders: ["*"],
            },
        });
    }
}
