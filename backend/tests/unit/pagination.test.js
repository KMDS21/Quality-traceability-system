const { getPagination, toPageMeta } = require("../../src/utils/pagination")

describe("pagination", () => {
  test("defaults to page 1 with 20 rows", () => {
    expect(getPagination({})).toEqual({ page: 1, limit: 20, offset: 0 })
    expect(getPagination()).toEqual({ page: 1, limit: 20, offset: 0 })
  })

  test("parses page and limit", () => {
    expect(getPagination({ page: "3", limit: "25" })).toEqual({
      page: 3,
      limit: 25,
      offset: 50,
    })
  })

  test("caps the limit at 100", () => {
    expect(getPagination({ limit: "5000" }).limit).toBe(100)
  })

  test("falls back on invalid or non-positive values", () => {
    expect(getPagination({ page: "-2", limit: "abc" })).toEqual({
      page: 1,
      limit: 20,
      offset: 0,
    })
    expect(getPagination({ page: "0" }).page).toBe(1)
  })

  test("computes page metadata", () => {
    expect(toPageMeta({ page: 2, limit: 10, total: 45 })).toEqual({
      page: 2,
      limit: 10,
      total: 45,
      totalPages: 5,
    })
    expect(toPageMeta({ page: 1, limit: 0, total: 10 }).totalPages).toBe(0)
  })
})
