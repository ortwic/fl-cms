export const EMULATOR_HOSTNAME = 'localhost';

export function shouldUseEmulator(config?: string): boolean {
    return config && config.split(/\/|:/).indexOf(EMULATOR_HOSTNAME) > -1 || false;
}