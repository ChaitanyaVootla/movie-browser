import { describe, it, expect } from "vitest";
import {
  POLLY_NEURAL_COST_PER_CHAR,
  POLLY_STANDARD_COST_PER_CHAR,
  TRANSCRIBE_MIN_BILLED_SECONDS,
  TRANSCRIBE_STREAMING_COST_PER_SECOND,
  estimatePollyCost,
  estimateTranscribeCost,
  transcribeBilledSeconds,
} from "./model-pricing";

describe("voice pricing (ap-south-1 list prices)", () => {
  it("prices Polly at $4/1M standard and $16/1M neural characters", () => {
    expect(POLLY_STANDARD_COST_PER_CHAR * 1_000_000).toBeCloseTo(4, 10);
    expect(POLLY_NEURAL_COST_PER_CHAR * 1_000_000).toBeCloseTo(16, 10);
    expect(estimatePollyCost(1_000_000)).toBeCloseTo(4, 10);
    expect(estimatePollyCost(0, 1_000_000)).toBeCloseTo(16, 10);
    expect(estimatePollyCost(800, 800)).toBeCloseTo(800 * 4e-6 + 800 * 16e-6, 12);
  });

  it("prices Transcribe streaming at ~$0.01 a minute", () => {
    expect(TRANSCRIBE_STREAMING_COST_PER_SECOND * 60).toBeCloseTo(0.01, 5);
    expect(estimateTranscribeCost(60)).toBeCloseTo(0.010002, 6);
  });

  it("bills whole seconds with a 15-second minimum per request", () => {
    expect(TRANSCRIBE_MIN_BILLED_SECONDS).toBe(15);
    expect(transcribeBilledSeconds(0.4)).toBe(15);
    expect(transcribeBilledSeconds(15)).toBe(15);
    expect(transcribeBilledSeconds(15.01)).toBe(16);
    expect(transcribeBilledSeconds(59.2)).toBe(60);
  });

  it("treats a stream with no audio (or garbage) as unbilled", () => {
    expect(transcribeBilledSeconds(0)).toBe(0);
    expect(transcribeBilledSeconds(-3)).toBe(0);
    expect(transcribeBilledSeconds(Number.NaN)).toBe(0);
  });
});
