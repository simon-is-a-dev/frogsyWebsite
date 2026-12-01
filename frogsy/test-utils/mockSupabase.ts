import { jest } from "@jest/globals";

export type MockOperation = "select" | "insert" | "update" | "delete" | "upsert";

export type MockResponse = {
  data: unknown;
  error: { message?: string } | null;
};

export type MockResponses = Partial<Record<MockOperation, MockResponse>>;

const emptyResponse: MockResponse = { data: null, error: null };

export function createMockQuery(responses: MockResponses = {}) {
  let operation: MockOperation = "select";
  const query: Record<string, any> = {};
  const chain = () => query;
  const result = () => responses[operation] ?? emptyResponse;

  query.select = jest.fn(chain);
  query.eq = jest.fn(chain);
  query.is = jest.fn(chain);
  query.order = jest.fn(chain);
  query.limit = jest.fn(chain);
  query.maybeSingle = jest.fn(() => Promise.resolve(result()));
  query.insert = jest.fn(() => {
    operation = "insert";
    return query;
  });
  query.update = jest.fn(() => {
    operation = "update";
    return query;
  });
  query.delete = jest.fn(() => {
    operation = "delete";
    return query;
  });
  query.upsert = jest.fn(() => {
    operation = "upsert";
    return query;
  });
  query.then = (onFulfilled: (value: MockResponse) => unknown, onRejected?: (reason: unknown) => unknown) =>
    Promise.resolve(result()).then(onFulfilled, onRejected);

  return query;
}

