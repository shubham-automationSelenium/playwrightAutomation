// ENUM: A set of named constants. easier to read than "INFO", "DEBUG" strings everywhere.
export enum LogLevel {
    INFO = 'INFO',
    DEBUG = 'DEBUG',
    WARN = 'WARN',
    ERROR = 'ERROR'
}

// SINGLETON PATTERN: This class is designed so that only ONE instance of it ever exists.
// This is done by making the constructor private and providing a static method to get the instance.
export class Logger {
    private static instance: Logger;
    private logLevel: LogLevel;

    // Private constructor: "new Logger()" will fail outside this class.
    private constructor() {
        this.logLevel = (process.env.LOG_LEVEL as LogLevel) || LogLevel.INFO;
    }

    // Static method: call this as Logger.getInstance()
    public static getInstance(): Logger {
        if (!Logger.instance) {
            Logger.instance = new Logger();
        }
        return Logger.instance; // Return existing instance
    }

    private formatMessage(level: LogLevel, message: string): string {
        const timestamp = new Date().toISOString();
        return `[${timestamp}] [${level}] ${message}`;
    }

    public info(message: string): void {
        console.log(this.formatMessage(LogLevel.INFO, message));
    }

    public debug(message: string): void {
        if (this.logLevel === LogLevel.DEBUG) {
            console.log(this.formatMessage(LogLevel.DEBUG, message));
        }
    }

    public warn(message: string): void {
        console.warn(this.formatMessage(LogLevel.WARN, message));
    }

    public error(message: string): void {
        console.error(this.formatMessage(LogLevel.ERROR, message));
    }

    public step(stepName: string): void {
        console.log(this.formatMessage(LogLevel.INFO, `📍 STEP: ${stepName}`));
    }
}

export const logger = Logger.getInstance();
