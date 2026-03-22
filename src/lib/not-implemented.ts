export class NotImplementedArchitectureError extends Error {
  constructor(moduleName: string) {
    super(`${moduleName} is not implemented yet.`);
    this.name = 'NotImplementedArchitectureError';
  }
}

export function throwNotImplemented(moduleName: string): never {
  throw new NotImplementedArchitectureError(moduleName);
}
