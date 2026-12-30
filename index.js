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

function deserializeError(object, ancestors) {
  if (
    typeof object !== "object" ||
    object === null ||
    typeof object.name !== "string" ||
    typeof object.message !== "string"
  ) {
    return object;
  }
  if (ancestors.has(object)) {
    throw new TypeError(
      "Cannot deserialize a circular Error cause or aggregate member"
    );
  }
  ancestors.add(object);

  const ErrorConstructor = getErrorConstructor(object.name);
  const isAggregate =
    object.name === "AggregateError" && Array.isArray(object.errors);
  const error = isAggregate
    ? new AggregateError(
        object.errors.map((member) => deserializeError(member, ancestors)),
        object.message
      )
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
      value: deserializeError(object.cause, ancestors),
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

  ancestors.delete(object);
  return error;
}

export function deserialize(object) {
  return deserializeError(object, new Set());
}
