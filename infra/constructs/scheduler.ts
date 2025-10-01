import { Construct } from "constructs";
import { ManagedPolicy, Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { ScheduleGroup } from "aws-cdk-lib/aws-scheduler";

export interface SchedulerConstructProps {
    serviceName: string;
    environment: string;
}

export class SchedulerConstruct extends Construct {
    public readonly schedulerRole: Role;
    public readonly scheduleGroup: ScheduleGroup;

    constructor(scope: Construct, id: string, props: SchedulerConstructProps) {
        super(scope, id);

        const { serviceName, environment } = props;

        this.schedulerRole = new Role(this, "Role", {
            roleName: `${serviceName}-${environment}-scheduler`,
            assumedBy: new ServicePrincipal(
                ServicePrincipal.servicePrincipalName("scheduler.amazonaws.com"),
            ),
            managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName("AWSLambda_FullAccess")],
        });

        this.scheduleGroup = new ScheduleGroup(this, "ScheduleGroup", {
            scheduleGroupName: `${serviceName}-${environment}-raffle`,
        });
    }
}
