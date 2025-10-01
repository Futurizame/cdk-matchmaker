import { RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import { Construct } from "constructs";
import {
    AmazonLinuxCpuType,
    CfnEIP,
    Instance,
    InstanceClass,
    InstanceSize,
    InstanceType,
    KeyPair,
    MachineImage,
    Peer,
    Port,
    SecurityGroup,
    SubnetType,
    Vpc,
} from "aws-cdk-lib/aws-ec2";
import { ManagedPolicy } from "aws-cdk-lib/aws-iam";
import { Repository } from "aws-cdk-lib/aws-ecr";

export interface MainStackProps extends StackProps {
    serviceName: string;
    environment: string;
}

export class MainStack extends Stack {
    constructor(scope: Construct, id: string, props: MainStackProps) {
        super(scope, id, props);

        const vpc = Vpc.fromLookup(this, "DefaultVpc", {
            isDefault: true,
        });

        const repo = new Repository(this, "ECRRepository", {
            repositoryName: `${props.serviceName}-${props.environment}`,
            removalPolicy: RemovalPolicy.DESTROY,
            lifecycleRules: [
                {
                    maxImageCount: 10,
                    rulePriority: 1,
                    description: "Keep only the last 10 images",
                }
            ]
        })

        const sg = new SecurityGroup(this, "SecurityGroup", {
            vpc,
            allowAllOutbound: true,
        });
        sg.addIngressRule(Peer.anyIpv4(), Port.SSH, "Allow SSH access from anywhere");
        sg.addIngressRule(Peer.anyIpv4(), Port.HTTP, "Allow HTTP access from anywhere");
        sg.addIngressRule(Peer.anyIpv4(), Port.HTTPS, "Allow HTTPS access from anywhere");

        const instance = new Instance(this, "EC2Instance", {
            vpc,
            instanceType: InstanceType.of(InstanceClass.T4G, InstanceSize.NANO),
            machineImage: MachineImage.latestAmazonLinux2023({
                cpuType: AmazonLinuxCpuType.ARM_64,
            }),
            vpcSubnets: { subnetType: SubnetType.PUBLIC },
            securityGroup: sg,
            keyPair: KeyPair.fromKeyPairName(this, "KeyPairRef", "will-main-pc"),
        });

        repo.grantPull(instance.role);

        instance.role.addManagedPolicy(
            ManagedPolicy.fromAwsManagedPolicyName('AmazonEC2ContainerRegistryReadOnly')
        );

        instance.addUserData(
            "dnf update -y",
            "dnf install -y docker",

            "sudo service docker start",
            "sudo usermod -a -G docker ec2-user",
        );

        new CfnEIP(this, 'ElasticIp', {
            instanceId: instance.instanceId,
        });
    }
}
