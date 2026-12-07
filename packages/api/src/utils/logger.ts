import pino, { LoggerOptions } from "pino";
import pinoHttp, { Options as HttpLoggerOptions, AutoLoggingOptions } from "pino-http";

import { apiRoutes } from "./constants";

import { LOG_LEVEL, isProd } from "./env";

const loggerOpts: LoggerOptions = {
  level: LOG_LEVEL,
  prettyPrint: true,
};

export const logger = pino(loggerOpts);

let httpLoggerOpts: HttpLoggerOptions = {
  level: LOG_LEVEL,
  // GET /auth/token sends `Authorization: Basic base64(clientId:secret)`, and cookies carry
  // sessions: keep both out of the request logs.
  redact: ["req.headers.authorization", "req.headers.cookie"],
};

const autoLoggingOpts: AutoLoggingOptions = {
  ignore: (req) => {
    return !!req.url?.includes(apiRoutes.healthCheck);
  },
};

if (isProd) {
  httpLoggerOpts = {
    autoLogging: autoLoggingOpts,
    ...httpLoggerOpts,
  };
}

export const httpLogger = pinoHttp(httpLoggerOpts);
