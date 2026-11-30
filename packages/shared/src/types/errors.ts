// RFC 7807 Problem Details
export interface ApiError {
  type: string; // URI reference identifying the problem type
  title: string; // Short, human-readable summary
  status: number; // HTTP status code
  detail?: string; // Human-readable explanation
  instance?: string; // URI reference to the specific occurrence
  traceId?: string; // Request trace ID for debugging
  errorCode?: string; // Machine-readable error code for UI mapping
  errors?: ValidationError[]; // Validation errors array
}

export interface ValidationError {
  field: string; // Field path (e.g., "body.email" or "query.page")
  message: string; // Human-readable error message
  code?: string; // Validation error code (e.g., "too_small", "invalid_type")
}
