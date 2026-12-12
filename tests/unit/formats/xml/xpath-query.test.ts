import { describe, expect, test } from "bun:test";
import { namesAsWritten } from "../../../../src/formats/xml/xpath-query.ts";

describe("namesAsWritten", () => {
  test("tests element names as written, with or without a prefix", () => {
    expect(namesAsWritten("/Invoice/cac:InvoiceLine[2]")).toBe("/*[name()='Invoice']/*[name()='cac:InvoiceLine'][2]");
    expect(namesAsWritten("//cac:*")).toBe("//*[starts-with(name(),'cac:')]");
  });

  test("leaves functions, axes, operators, literals and attributes without a prefix alone", () => {
    expect(namesAsWritten("//item[@id = 'a b' and count(child::part) > 1 div 2]")).toBe(
      "//*[name()='item'][@id = 'a b' and count(child::*[name()='part']) > 1 div 2]",
    );
    expect(namesAsWritten("//text()[contains(., 'x')]")).toBe("//text()[contains(., 'x')]");
    expect(namesAsWritten("count(//a) * 2")).toBe("count(//*[name()='a']) * 2");
  });

  test("tests attribute names with a prefix as written", () => {
    expect(namesAsWritten("//*[@xml:lang='de']")).toBe("//*[@*[name()='xml:lang']='de']");
    expect(namesAsWritten("//a/attribute::x:b")).toBe("//*[name()='a']/attribute::*[name()='x:b']");
  });

  test("reads names outside ASCII and names with dots and dashes", () => {
    expect(namesAsWritten("/straße/my-item.v2")).toBe("/*[name()='straße']/*[name()='my-item.v2']");
  });

  test("gives up on characters XPath does not know", () => {
    expect(namesAsWritten("/a/Q{urn:x}b")).toBeNull();
    expect(namesAsWritten("/a/cac:")).toBeNull();
  });
});
