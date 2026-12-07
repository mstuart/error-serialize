import { expectError, expectType } from "tsd";
import type { SerializedError } from "./index.js";
import { deserialize, serialize } from "./index.js";

const serialized = serialize(new Error("test"));
expectType<SerializedError>(serialized);
expectType<unknown>(serialized.cause);
expectError(serialized.cause?.message);
expectType<Error>(
  deserialize({ message: "outer", name: "Error", cause: "reason" })
);

const deserialized = deserialize({ message: "test", name: "Error" });
expectType<Error>(deserialized);

const unknown_ = serialize("not an error");
expectType<unknown>(unknown_);

const unknownDeser = deserialize("not an object");
expectType<unknown>(unknownDeser);

expectError(serialize());

expectType<unknown[] | undefined>(
  serialize(new AggregateError([new Error("member")], "batch")).errors
);
