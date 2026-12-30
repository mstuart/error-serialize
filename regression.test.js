import test from "ava";
import { deserialize, serialize } from "./index.js";

test("custom error names survive a JSON round trip", (t) => {
  const original = new Error("custom");
  original.name = "ApplicationError";
  t.is(
    deserialize(JSON.parse(JSON.stringify(serialize(original)))).name,
    "ApplicationError"
  );
});

test("constructor-table prototype names fall back to real Errors", (t) => {
  for (const name of [
    "__proto__",
    "constructor",
    "toString",
    "hasOwnProperty",
  ]) {
    const error = deserialize({ message: "example", name });
    t.true(error instanceof Error);
    t.is(error.name, name);
    t.is(error.message, "example");
  }
});

test("custom prototype-named properties remain own data through serialization", (t) => {
  const original = new Error("custom properties");
  for (const key of ["__proto__", "constructor", "toString"]) {
    Object.defineProperty(original, key, {
      configurable: true,
      enumerable: true,
      value: { custom: key },
      writable: true,
    });
  }
  const serialized = serialize(original);
  const restored = deserialize(JSON.parse(JSON.stringify(serialized)));
  t.is(Object.getPrototypeOf(serialized), Object.prototype);
  t.is(Object.getPrototypeOf(restored), Error.prototype);
  for (const key of ["__proto__", "constructor", "toString"]) {
    t.true(Object.hasOwn(serialized, key));
    t.true(Object.hasOwn(restored, key));
    t.deepEqual(restored[key], { custom: key });
  }
});

test("untrusted __proto__ input cannot change the reconstructed Error prototype", (t) => {
  const restored = deserialize(
    JSON.parse(
      '{"name":"TypeError","message":"example","__proto__":{"injected":true}}'
    )
  );
  t.is(Object.getPrototypeOf(restored), TypeError.prototype);
  t.true(restored instanceof TypeError);
  t.false(Object.hasOwn(restored, "injected"));
  t.true(Object.hasOwn(restored, "__proto__"));
});

test("restoring names keeps native error enumerability", (t) => {
  const builtin = deserialize({ message: "example", name: "TypeError" });
  t.false(Object.hasOwn(builtin, "name"));
  const custom = deserialize({ message: "example", name: "ApplicationError" });
  t.is(custom.name, "ApplicationError");
  t.false(Object.getOwnPropertyDescriptor(custom, "name").enumerable);
  t.deepEqual(Object.keys(custom), []);
});

test("restoring causes keeps native Error property descriptors", (t) => {
  const original = new Error("outer", { cause: new TypeError("inner") });
  const restored = deserialize(serialize(original));
  const descriptor = Object.getOwnPropertyDescriptor(restored, "cause");
  t.true(descriptor.value instanceof TypeError);
  t.is(descriptor.value.message, "inner");
  t.false(descriptor.enumerable);
  t.true(descriptor.configurable);
  t.true(descriptor.writable);
  t.deepEqual(Object.keys(restored), []);
});

test("rejects cycles through causes and aggregate members", (t) => {
  const outer = new Error("outer");
  outer.cause = new AggregateError([outer], "inner");
  t.throws(() => serialize(outer), {
    instanceOf: TypeError,
    message: "Cannot serialize a circular Error cause or aggregate member",
  });
});

test("serializes an Error shared by different branches", (t) => {
  const shared = new Error("shared");
  const aggregate = new AggregateError([shared, shared], "outer", {
    cause: shared,
  });
  const serialized = serialize(aggregate);
  t.is(serialized.cause.message, "shared");
  t.deepEqual(serialized.errors, [serialized.cause, serialized.cause]);
});

test("rejects circular serialized causes and aggregate members explicitly", (t) => {
  const outer = { message: "outer", name: "Error" };
  outer.cause = { errors: [outer], message: "inner", name: "AggregateError" };

  t.throws(() => deserialize(outer), {
    instanceOf: TypeError,
    message: "Cannot deserialize a circular Error cause or aggregate member",
  });
});

test("deserializes a record shared by different branches", (t) => {
  const shared = { message: "shared", name: "TypeError" };
  const result = deserialize({
    cause: shared,
    errors: [shared],
    message: "outer",
    name: "AggregateError",
  });

  t.true(result.cause instanceof TypeError);
  t.true(result.errors[0] instanceof TypeError);
  t.is(result.cause.message, "shared");
  t.is(result.errors[0].message, "shared");
});

test("reads built-in error accessors once during serialization", (t) => {
  const reads = { cause: 0, code: 0, errors: 0 };
  const error = new AggregateError([new Error("member")], "outer");
  Object.defineProperties(error, {
    cause: {
      configurable: true,
      get() {
        reads.cause += 1;
        return reads.cause === 1 ? new TypeError("inner") : undefined;
      },
    },
    code: {
      configurable: true,
      enumerable: true,
      get() {
        reads.code += 1;
        return reads.code === 1 ? "ERR_FIRST" : "ERR_SECOND";
      },
    },
    errors: {
      configurable: true,
      get() {
        reads.errors += 1;
        return reads.errors === 1 ? [new TypeError("member")] : [];
      },
    },
  });

  const serialized = serialize(error);

  t.deepEqual(reads, { cause: 1, code: 1, errors: 1 });
  t.is(serialized.code, "ERR_FIRST");
  t.is(serialized.cause.name, "TypeError");
  t.is(serialized.errors[0].name, "TypeError");
});
