export const fromEnv = (envName: string): string => {
    const env = process.env[envName];
    if (!env) {
        throw new Error(`Environment variable ${envName} is not defined`);
    }

    return env;
};
