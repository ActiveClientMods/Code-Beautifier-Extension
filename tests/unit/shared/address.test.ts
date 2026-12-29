import { describe, expect, test } from "bun:test";
import { nameOfAddress } from "../../../src/shared/address.ts";

describe("nameOfAddress", () => {
  test("gives the last part of the path, decoded", () => {
    expect(nameOfAddress(new URL("file:///C:/data/Rechnung%20M%C3%A4rz.xml"))).toBe("Rechnung März.xml");
    expect(nameOfAddress(new URL("https://api.example.com/v1/users?key=secret#top"))).toBe("users");
    expect(nameOfAddress(new URL("https://api.example.com/v1/users/"))).toBe("users");
  });

  test("gives the host when the path is empty", () => {
    expect(nameOfAddress(new URL("https://api.example.com/?key=secret"))).toBe("api.example.com");
    expect(nameOfAddress(new URL("http://localhost:8080"))).toBe("localhost:8080");
  });

  test("keeps a part that can't be decoded", () => {
    expect(nameOfAddress(new URL("https://api.example.com/50%off"))).toBe("50%off");
  });
});
