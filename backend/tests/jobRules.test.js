const {
  orderStages,
  nextStageAfter,
  nextInSequence,
  failureRate,
  assertStageActionAllowed,
} = require("../src/domain/jobRules")

const stages = [
  { id: 3, orderNo: 3, name: "Machining" },
  { id: 1, orderNo: 1, name: "Inspection" },
  { id: 2, orderNo: 2, name: "Cutting" },
]

describe("job rules", () => {
  test("orders stages by their configured position", () => {
    expect(orderStages(stages).map((stage) => stage.id)).toEqual([1, 2, 3])
  })

  test("returns the next stage after the current one", () => {
    expect(nextStageAfter(stages, 1).id).toBe(2)
    expect(nextStageAfter(stages, 3)).toBeNull()
  })

  test("returns null for a stage that is not in the sequence", () => {
    expect(nextStageAfter(stages, 99)).toBeNull()
  })

  test("follows a job's own stage order, not the global one", () => {
    const sequence = [
      { stageId: 2, orderNo: 1 },
      { stageId: 1, orderNo: 2 },
      { stageId: 3, orderNo: 3 },
    ]
    expect(nextInSequence(sequence, 2).stageId).toBe(1)
    expect(nextInSequence(sequence, 1).stageId).toBe(3)
    expect(nextInSequence(sequence, 3)).toBeNull()
    expect(nextInSequence(sequence, 99)).toBeNull()
  })

  test("computes the failure rate over finished jobs only", () => {
    expect(failureRate(3, 12)).toBe(25)
    expect(failureRate(1, 3)).toBe(33.3)
    expect(failureRate(0, 0)).toBeNull()
  })

  test("rejects an action on a job that is no longer in progress", () => {
    expect(() =>
      assertStageActionAllowed({
        status: "completed",
        result: "pass",
        failReasonId: null,
        hasCurrentStage: true,
      })
    ).toThrow("no longer in progress")
  })

  test("requires a reason when the result is fail", () => {
    expect(() =>
      assertStageActionAllowed({
        status: "in_progress",
        result: "fail",
        failReasonId: null,
        hasCurrentStage: true,
      })
    ).toThrow("fail reason is required")
  })

  test("accepts a pass with no reason", () => {
    expect(() =>
      assertStageActionAllowed({
        status: "in_progress",
        result: "pass",
        failReasonId: null,
        hasCurrentStage: true,
      })
    ).not.toThrow()
  })

  test("accepts a fail that has a reason", () => {
    expect(() =>
      assertStageActionAllowed({
        status: "in_progress",
        result: "fail",
        failReasonId: 7,
        hasCurrentStage: true,
      })
    ).not.toThrow()
  })

  test("rejects a job with no current stage", () => {
    expect(() =>
      assertStageActionAllowed({
        status: "in_progress",
        result: "pass",
        failReasonId: null,
        hasCurrentStage: false,
      })
    ).toThrow("no current stage")
  })

  test("rounds failure rates to one decimal", () => {
    expect(failureRate(2, 3)).toBe(66.7)
    expect(failureRate(1, 8)).toBe(12.5)
  })
})
