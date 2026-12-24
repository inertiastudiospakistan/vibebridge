import { describe, expect, it } from "vitest";
import { applyAssessment, assessBehaviour, assessMessage, normalizeText, riskState } from "@/lib/riskEngine";

describe("normalizeText", () => {
  it("collapses spaced digits", () => {
    expect(normalizeText("i am 1 4")).toContain("14");
    expect(normalizeText("1-5 yo")).toContain("15");
  });
  it("expands number words", () => {
    expect(normalizeText("im fourteen")).toContain("14");
    expect(normalizeText("i am sixteen years old")).toContain("16");
  });
  it("keeps age tokens and undoes leetspeak", () => {
    expect(normalizeText("14yo")).toContain("14yo");
    expect(normalizeText("u18")).toContain("u18");
    expect(normalizeText("s3nd pics")).toContain("send");
  });
});

describe("assessMessage", () => {
  it("flags underage self-disclosure as severe", () => {
    for (const text of ["im 14", "i am 1 5", "15yo here", "im sixteen", "turning 17 soon"]) {
      const result = assessMessage(text, 21);
      expect(result.severity, text).toBe(3);
      expect(result.delta).toBe(100);
    }
  });
  it("does not flag adult ages or normal chat", () => {
    expect(assessMessage("im 24, from Lahore", 24).severity).toBe(0);
    expect(assessMessage("hello, nice to meet you", 21).delta).toBe(0);
    expect(assessMessage("i have 14 cats lol", 21).severity).toBe(0);
  });
  it("scores solicitation and age-asking mildly, combined higher", () => {
    expect(assessMessage("how old are you?", 21).severity).toBe(1);
    expect(assessMessage("send pics", 21).severity).toBe(1);
    expect(assessMessage("how old are you, send pics", 21).severity).toBe(2);
  });
  it("treats underage term + solicitation as severe", () => {
    expect(assessMessage("im u18 send pics", 21).severity).toBe(3);
    expect(assessMessage("still in high school", 21).severity).toBe(2);
  });
});

describe("riskState thresholds", () => {
  it("restricts escalations, step-up and block at thresholds", () => {
    expect(riskState(0).restrictEscalations).toBe(false);
    expect(riskState(40).restrictEscalations).toBe(true);
    expect(riskState(70).requireStepUp).toBe(true);
    expect(riskState(100).blocked).toBe(true);
    expect(riskState(250).score).toBe(100);
  });
  it("accumulates via applyAssessment", () => {
    const next = applyAssessment(35, { delta: 12, severity: 1, kind: "x" });
    expect(next.score).toBe(47);
    expect(next.restrictEscalations).toBe(true);
  });
  it("scores rapid behaviour", () => {
    expect(assessBehaviour({ skipsLastMinute: 1, messagesLastMinute: 2 }).delta).toBe(0);
    expect(assessBehaviour({ skipsLastMinute: 13, messagesLastMinute: 2 }).severity).toBe(2);
  });
});
