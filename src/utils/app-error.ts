export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code: string,
    public details: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = "AppError";
  }
}
