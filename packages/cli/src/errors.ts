/** Usage or configuration failure. The process exits 2. */
export class CliError extends Error {
  readonly exitCode: 2 = 2;

  constructor(message: string) {
    super(message);
    this.name = "CliError";
  }
}
