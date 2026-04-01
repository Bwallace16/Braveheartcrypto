export type ErrorType = "status_code" | "message" | "response_url";

export interface SiteData {
  url: string;
  urlMain: string;
  errorType: ErrorType;
  errorMsg?: string | string[];
  errorUrl?: string;
  regexCheck?: string;
  urlProbe?: string;
  username_claimed?: string;
  isNSFW?: boolean;
}

export type QueryStatus = "claimed" | "available" | "unknown" | "illegal" | "waf";

export interface QueryResult {
  site: string;
  url: string;
  urlMain: string;
  status: QueryStatus;
  httpStatus?: number;
  responseText?: string;
}
