import { Construct } from "constructs";
import { HostedZone, IHostedZone } from "aws-cdk-lib/aws-route53";
import { Certificate, ICertificate } from "aws-cdk-lib/aws-certificatemanager";
import { Fn } from "aws-cdk-lib";
import { fromEnv } from "../util/fromEnv";

export interface Route53ConstructProps {
    serviceName: string;
    environment: string;
}

export class Route53Construct extends Construct {
    public readonly hostedZone: IHostedZone;
    public readonly certificate: ICertificate;

    constructor(scope: Construct, id: string, props: Route53ConstructProps) {
        super(scope, id);

        const { environment } = props;

        const domain = fromEnv("DOMAIN");

        const hostedZoneId = Fn.importValue(`cdk-dalesuerte-core-${environment}-HostedZoneId`);
        const certificateArn = Fn.importValue(`cdk-dalesuerte-core-${environment}-CertificateArn`);

        this.hostedZone = HostedZone.fromHostedZoneAttributes(this, "HostedZone", {
            zoneName: domain,
            hostedZoneId,
        });
        this.certificate = Certificate.fromCertificateArn(this, "ImportCert", certificateArn);
    }
}
