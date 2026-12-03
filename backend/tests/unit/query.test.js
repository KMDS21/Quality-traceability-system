const { toInt, toBool, toText } = require("../../src/utils/query")

describe("query parsers", () => {
  test("toInt parses integers and rejects junk", () => {
    expect(toInt("42")).toBe(42)
    expect(toInt(7)).toBe(7)
    expect(toInt("")).toBeUndefined()
    expect(toInt(null)).toBeUndefined()
    expect(toInt(undefined)).toBeUndefined()
    expect(toInt("abc")).toBeUndefined()
    expect(toInt("12abc")).toBe(12)
  })

  test("toBool only accepts true and false", () => {
    expect(toBool("true")).toBe(true)
    expect(toBool("false")).toBe(false)
    expect(toBool(true)).toBe(true)
    expect(toBool(false)).toBe(false)
    expect(toBool("yes")).toBeUndefined()
    expect(toBool(undefined)).toBeUndefined()
  })

  test("toText trims and drops empty values", () => {
    expect(toText("  rack 1 ")).toBe("rack 1")
    expect(toText("   ")).toBeUndefined()
    expect(toText("")).toBeUndefined()
    expect(toText(12)).toBeUndefined()
  })
})
