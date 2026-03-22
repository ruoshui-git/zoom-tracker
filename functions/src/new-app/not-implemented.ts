export class NotImplementedFunctionError extends Error {
  constructor(moduleName: string) {
    super(`${moduleName} is not implemented yet.`);
    this.name = "NotImplementedFunctionError";
  }
}

export const throwNotImplementedFunction = (moduleName: string): never => {
  throw new NotImplementedFunctionError(moduleName);
};
