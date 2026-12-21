import { expect, test } from "vitest";
import {
  redactLiterals,
  redactProps,
} from "../../../packages/cli/src/draft-redact.ts";

const PREFIXES = [
  "sk-test-fake-key",
  "pk_test_fake_key",
  "ghp_testfakeTOKEN1",
  "gho_testfakeTOKEN1",
  "xoxb-test-fake-token",
  "AKIAtestfakekey0001",
  "AIzaTestFakeKey0001",
  "eyJhbGciOiJub25lIn0.payload.sig",
];

test("redacts string literals that start with a known key prefix", () => {
  for (const secret of PREFIXES) {
    const double = redactLiterals(`const value = "${secret}";`);
    const single = redactLiterals(`const value = '${secret}';`);
    expect(double.text).toBe('const value = "[redacted]";');
    expect(single.text).toBe('const value = "[redacted]";');
    expect(double.count).toBe(1);
    expect(single.count).toBe(1);
    expect(double.text).not.toContain(secret);
  }
});

test("redacts URLs that embed credentials and leaves ordinary URLs", () => {
  const postgres = redactLiterals(
    'const db = "postgres://app:s3cret@db.internal/billing";',
  );
  const basic = redactLiterals(
    'const db = "https://user:pass@example.com/db";',
  );
  const docs = 'const docs = "https://example.com/invoices";';
  const port = 'const docs = "https://example.com:443/invoices";';
  expect(postgres.text).toBe('const db = "[redacted]";');
  expect(postgres.count).toBe(1);
  expect(basic.text).toBe('const db = "[redacted]";');
  expect(redactLiterals(docs)).toEqual({ text: docs, count: 0 });
  expect(redactLiterals(port)).toEqual({ text: port, count: 0 });
});

test("redacts 20-character high-entropy tokens and leaves shorter or repetitive ones", () => {
  const high = redactLiterals('const token = "Qm9uam91ci1mYWtlLXRv";');
  const short = 'const token = "q7Kx9Lm2Np4Qr8St1Uv";';
  const low = 'const token = "abababababababababab";';
  expect(high.text).toBe('const token = "[redacted]";');
  expect(high.count).toBe(1);
  expect(redactLiterals(short)).toEqual({ text: short, count: 0 });
  expect(redactLiterals(low)).toEqual({ text: low, count: 0 });
});

test("leaves ordinary UI copy", () => {
  const label = 'const label = "Save invoice";';
  expect(redactLiterals(label)).toEqual({ text: label, count: 0 });
});

test("redacts a string literal that appears only inside a template interpolation", () => {
  const secret = "sk-nested-secret-value";
  const source = `const nested = \`prefix \${"${secret}"} and \${"Save invoice"}\`;`;
  const result = redactLiterals(source);
  expect(result.text).toBe(source.replaceAll(secret, "[redacted]"));
  expect(result.count).toBe(1);
  expect(result.text).not.toContain(secret);
  expect(result.text).toContain("Save invoice");
});

test("redacts a secret inside a nested template literal", () => {
  const secret = "sk-inner-secret-value";
  const beside = `const nested = \`outer \${"${secret}" + \`inner\`}\`;`;
  const inside = `const nested = \`outer \${\`inner \${"${secret}"}\`}\`;`;
  for (const source of [beside, inside]) {
    const result = redactLiterals(source);
    expect(result.text).toBe(source.replaceAll(secret, "[redacted]"));
    expect(result.count).toBe(1);
    expect(result.text).not.toContain(secret);
    expect(result.text).toContain("outer");
    expect(result.text).toContain("inner");
  }
});

test("redacts a secret template chunk and keeps the expression", () => {
  const hole = `$${""}{id}`;
  const leading = redactLiterals(`const value = \`sk-chunk-secret-${hole}\`;`);
  const trailing = redactLiterals(`const value = \`${hole}sk-chunk-secret\`;`);
  const whole = redactLiterals(
    "const db = `postgres://app:s3cret@db.internal/billing`;",
  );
  const label = "const label = `Save invoice`;";
  expect(leading.text).toBe(`const value = \`"[redacted]"${hole}\`;`);
  expect(leading.count).toBe(1);
  expect(trailing.text).toBe(`const value = \`${hole}"[redacted]"\`;`);
  expect(trailing.count).toBe(1);
  expect(whole.text).toBe('const db = "[redacted]";');
  expect(redactLiterals(label)).toEqual({ text: label, count: 0 });
});

test("redacts sensitive prop names and secret-like prop values", () => {
  const result = redactProps({
    type: "button",
    apiKey: "not-a-prefix",
    API_KEY: "not-a-prefix",
    accessToken: "plain",
    clientSecret: "plain",
    password: "hunter2",
    PASSWORD: true,
    "aria-label": "Save invoice",
    href: "https://example.com/invoices",
    title: "sk-test-fake-key",
    note: "Qm9uam91ci1mYWtlLXRv",
    short: "q7Kx9Lm2Np4Qr8St1Uv",
  });
  expect(result.props).toEqual({
    type: "button",
    apiKey: "[redacted]",
    API_KEY: "[redacted]",
    accessToken: "[redacted]",
    clientSecret: "[redacted]",
    password: "[redacted]",
    PASSWORD: "[redacted]",
    "aria-label": "Save invoice",
    href: "https://example.com/invoices",
    title: "[redacted]",
    note: "[redacted]",
    short: "q7Kx9Lm2Np4Qr8St1Uv",
  });
  expect(result.count).toBe(8);
});

test("redacts sensitive attribute literals left in the surrounding source", () => {
  const result = redactLiterals(
    '<button apiKey="not-a-prefix" password={"hunter2"} aria-label="Save invoice">',
  );
  expect(result.text).toBe(
    '<button apiKey="[redacted]" password={"[redacted]"} aria-label="Save invoice">',
  );
  expect(result.count).toBe(2);
});
