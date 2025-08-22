// 🔥 DEV-ONLY: Service interceptor for API call tracking
// This file is only used in development builds

import { devReport } from './devReport';

// Intercept service method calls to track API endpoints
export const interceptServiceCall = (
  serviceName: string,
  methodName: string,
  httpMethod: string,
  urlPath: string,
  payload?: any
) => {
  if (!__DEV__) return;

  devReport.trackApiCall(
    `${serviceName}.${methodName}`,
    httpMethod,
    urlPath,
    payload
  );
};

// Higher-order function to wrap service methods
export const withApiTracking = <T extends any[], R>(
  serviceName: string,
  methodName: string,
  httpMethod: string,
  urlPath: string,
  originalMethod: (...args: T) => Promise<R>
) => {
  return async (...args: T): Promise<R> => {
    if (__DEV__) {
      // Extract payload from args (usually the first argument)
      const payload = args.length > 0 ? args[0] : undefined;
      interceptServiceCall(serviceName, methodName, httpMethod, urlPath, payload);
    }
    
    return originalMethod(...args);
  };
};

