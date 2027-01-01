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

function serializeError(error, ancestors) {
  if (!(error instanceof Error)) {
    return error;
  }
  if (ancestors.has(error)) {
    throw new TypeError(
      "Cannot serialize a circular Error cause or aggregate member"
    );
  }
  ancestors.add(error);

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
    serialized.cause = serializeError(cause, ancestors);
  }

  if (error instanceof AggregateError) {
    const { errors } = error;
    serialized.errors = Array.isArray(errors)
      ? errors.map((member) => serializeError(member, ancestors))
      : errors;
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

  ancestors.delete(error);
  return serialized;
}

export function serialize(error) {
  return serializeError(error, new Set());
}

function restoreErrorDetails(error, object, ancestors) {
  const { stack, code, cause } = object;
  if (stack !== undefined) {
    error.stack = stack;
  }

  if (code !== undefined) {
    error.code = code;
  }

  if (cause !== undefined) {
    Object.defineProperty(error, "cause", {
      configurable: true,
      value: deserializeError(cause, ancestors),
      writable: true,
    });
  }
}

function deserializeError(object, ancestors) {
  if (typeof object !== "object" || object === null) {
    return object;
  }
  const { name } = object;
  const message = typeof name === "string" ? object.message : undefined;
  if (typeof name !== "string" || typeof message !== "string") {
    return object;
  }
  if (ancestors.has(object)) {
    throw new TypeError(
      "Cannot deserialize a circular Error cause or aggregate member"
    );
  }
  ancestors.add(object);

  const ErrorConstructor = getErrorConstructor(name);
  const errors = name === "AggregateError" ? object.errors : undefined;
  const isAggregate = Array.isArray(errors);
  const error = isAggregate
    ? new AggregateError(
        errors.map((member) => deserializeError(member, ancestors)),
        message
      )
    : new ErrorConstructor(message);
  if (error.name !== name) {
    Object.defineProperty(error, "name", {
      configurable: true,
      value: name,
      writable: true,
    });
  }

  restoreErrorDetails(error, object, ancestors);

  for (const key of Object.keys(object)) {
    if (key === "errors" && isAggregate) {
      continue;
    }
    if (!["name", "message", "stack", "code", "cause"].includes(key)) {
      Object.defineProperty(error, key, {
        configurable: true,
        enumerable: true,
        value:
          key === "errors" && name === "AggregateError" ? errors : object[key],
        writable: true,
      });
    }
  }

  ancestors.delete(object);
  return error;
}

export function deserialize(object) {
  return deserializeError(object, new Set());
}
