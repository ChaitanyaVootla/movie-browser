import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProfileStatsPreview } from "./profile-stats-preview";
import type { ProfileStatsPreviewDTO } from "@/types/social";

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}`,
  count: i === 11 ? 4 : 0,
}));

const preview: ProfileStatsPreviewDTO = {
  hours: 123,
  films: 40,
  episodes: 12,
  showsFinished: 1,
  longestStreakDays: 5,
  months,
  posters: ["/a.jpg", "/b.jpg"],
  genres: ["Drama", "Thriller", "Comedy"],
};

describe("ProfileStatsPreview", () => {
  it("links the public stats page and prints the headline figures", () => {
    const { getByRole, getByText } = render(
      <ProfileStatsPreview username="ada" displayName="Ada" preview={preview} />
    );
    expect(getByRole("link").getAttribute("href")).toBe("/u/ada/stats");
    expect(getByText("123 hours")).toBeTruthy();
    expect(getByText(/mostly drama, thriller and comedy/)).toBeTruthy();
    expect(getByText("See all stats")).toBeTruthy();
  });

  it("renders nothing when nothing public is logged", () => {
    const { container } = render(
      <ProfileStatsPreview
        username="ada"
        displayName="Ada"
        preview={{ ...preview, films: 0, episodes: 0, hours: 0 }}
      />
    );
    expect(container.innerHTML).toBe("");
  });
});
