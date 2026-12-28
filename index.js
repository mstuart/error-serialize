const errorConstructors = {
  Error,
  EvalError,
  RangeError,
  ReferenceError,
  SyntaxError,
  TypeError,
  URIError,
};

function getErrorConstructor(name) {
  return Object.hasOwn(errorConstructors, name)
    ? errorConstructors[name]
    : Error;
}

export function serialize(error) {
  if (!(error instanceof Error)) {
    return error;
  }

  const serialized = {
    message: error.message,
    name: error.name,
    stack: error.stack,
  };

  const { code } = error;
  if (code !== undefined) {
    serialized.code = code;
  }

  const { cause } = error;
  if (cause !== undefined) {
    serialized.cause = serialize(cause);
  }

  if (error instanceof AggregateError) {
    const { errors } = error;
    serialized.errors = Array.isArray(errors) ? errors.map(serialize) : errors;
  }

  for (const key of Object.keys(error)) {
    if (!Object.hasOwn(serialized, key)) {
      Object.defineProperty(serialized, key, {
        configurable: true,
        enumerable: true,
        value: error[key],
        writable: true,
      });
    }
  }

  return serialized;
}

export function deserialize(object) {
  if (
    typeof object !== "object" ||
    object === null ||
    typeof object.name !== "string" ||
    typeof object.message !== "string"
  ) {
    return object;
  }

  const ErrorConstructor = getErrorConstructor(object.name);
  const isAggregate =
    object.name === "AggregateError" && Array.isArray(object.errors);
  const error = isAggregate
    ? new AggregateError(object.errors.map(deserialize), object.message)
    : new ErrorConstructor(object.message);
  if (error.name !== object.name) {
    Object.defineProperty(error, "name", {
      configurable: true,
      value: object.name,
      writable: true,
    });
  }

  if (object.stack !== undefined) {
    error.stack = object.stack;
  }

  if (object.code !== undefined) {
    error.code = object.code;
  }

  if (object.cause !== undefined) {
    Object.defineProperty(error, "cause", {
      configurable: true,
      value: deserialize(object.cause),
      writable: true,
    });
  }

  for (const key of Object.keys(object)) {
    if (key === "errors" && isAggregate) {
      continue;
    }
    if (!["name", "message", "stack", "code", "cause"].includes(key)) {
      Object.defineProperty(error, key, {
        configurable: true,
        enumerable: true,
        value: object[key],
        writable: true,
      });
    }
  }

  return error;
}
