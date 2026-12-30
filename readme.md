<div align="center">
  <img
    src="docs/assets/logo.svg"
    alt="error-serialize — Serialize and deserialize Error objects to plain objects, preserving cause chains"
    width="720"
  >
</div>

<p align="center">
  <strong
    >Serialize and deserialize Error objects to plain objects, preserving cause
    chains</strong
  >
</p>

<p align="center">
  <a
    href="https://github.com/mstuart/error-serialize/actions/workflows/main.yml"
    ><img
      src="https://github.com/mstuart/error-serialize/actions/workflows/main.yml/badge.svg"
      alt="CI"
    ></a
  >
  <a href="LICENSE"
    ><img
      src="https://img.shields.io/badge/license-MIT-blue.svg"
      alt="License: MIT"
    ></a
  >
  <a href="https://www.npmjs.com/package/error-serialize"
    ><img
      src="https://img.shields.io/npm/v/error-serialize?label=npm"
      alt="npm"
    ></a
  >
  <a href="https://deepwiki.com/mstuart/error-serialize"
    ><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki"></a
  >
  <a href="https://socket.dev/npm/package/error-serialize"
    ><img
      src="https://socket.dev/api/badge/npm/package/error-serialize"
      alt="Socket"
    ></a
  >
  <img
    src="https://img.shields.io/badge/node-%E2%89%A520-339933.svg"
    alt="Node 20+"
  >
</p>

---

## Install

```sh
npm install error-serialize
```

## Usage

```js
import { serialize, deserialize } from "error-serialize";

const error = new TypeError("Invalid input");
error.code = "ERR_INVALID";

const serialized = serialize(error);
//=> {name: 'TypeError', message: 'Invalid input', stack: '...', code: 'ERR_INVALID'}

const json = JSON.stringify(serialized);

const deserialized = deserialize(JSON.parse(json));
deserialized instanceof TypeError;
//=> true
```

### Cause chains

```js
import { serialize, deserialize } from "error-serialize";

const cause = new RangeError("Value out of range");
const error = new Error("Operation failed", { cause });

const serialized = serialize(error);
serialized.cause.name;
//=> 'RangeError'

const restored = deserialize(serialized);
restored.cause instanceof RangeError;
//=> true
```

A cause does not have to be an Error. Serialization leaves non-Error causes unchanged,
so the TypeScript type for `serialized.cause` is `unknown`. Narrow it before
accessing properties.

## API

### serialize(error)

Returns a plain `object` with `name`, `message`, `stack`, and any custom enumerable properties. Recursively serializes `error.cause` and the member reasons in `AggregateError.errors`. Non-Error values are returned as-is.

If an Error appears again along its own cause or aggregate member chain, serialization throws a `TypeError`. The same Error can appear in separate branches.

#### error

Type: `Error`

The Error object to serialize.

### deserialize(object)

Reconstructs an `Error` from any object with string `name` and `message`
properties. Other values pass through unchanged. Maps `name` to built-in error
constructors and applies the same rule to causes and `AggregateError` members.
Circular cause or aggregate member chains are rejected with a `TypeError`.
For example, a plain cause object with `name: "TypeError"` and a string
`message` becomes a `TypeError` when deserialized.

#### object

Type: `object`

The plain object to deserialize.

## Related

- [graphql-hash](https://github.com/mstuart/graphql-hash) - Generate a deterministic hash of a GraphQL query

## License

MIT
