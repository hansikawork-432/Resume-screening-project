import { render, screen } from "@testing-library/react";
import {
  getAnalysisHistory,
  getCurrentUser,
  getResumes,
} from "./services/api";
import App from "./App";

jest.mock("./services/api", () => ({
  getAnalysisHistory: jest.fn(),
  getCurrentUser: jest.fn(),
  getResumes: jest.fn(),
}));

beforeEach(() => {
  getCurrentUser.mockResolvedValue({
    user: {
      id: "test-user",
      full_name: "Test User",
      email: "test@example.com",
      has_profile_photo: false,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  });
  getAnalysisHistory.mockResolvedValue({ reports: [] });
  getResumes.mockResolvedValue({ resumes: [] });
});

test("renders the authenticated dashboard without fabricated metrics", async () => {
  window.history.pushState({}, "", "/");
  const { container } = render(<App />);
  await screen.findByRole("heading", { name: /Dream\. Prepare\. Achieve\./i });
  expect(
    screen.getByRole("heading", { name: /Dream\. Prepare\. Achieve\./i })
  ).toBeInTheDocument();
  expect(container.querySelector(".brand-name").textContent).toBe("CareerLens");
  expect(screen.getByText("Resume Screening System")).toBeInTheDocument();
  expect(screen.getByText("Test User")).toBeInTheDocument();
  expect(container.querySelectorAll(".metric-card")).toHaveLength(4);
  expect(container.querySelectorAll(".quick-card")).toHaveLength(6);
  expect(screen.getAllByText("Not available")).toHaveLength(2);
});

test("requires a session before rendering protected dashboard routes", async () => {
  const unauthenticated = new Error("Not signed in");
  unauthenticated.status = 401;
  getCurrentUser.mockRejectedValueOnce(unauthenticated);
  window.history.pushState({}, "", "/profile");
  render(<App />);
  expect(
    await screen.findByRole("heading", { name: /Sign in to CareerLens/i })
  ).toBeInTheDocument();
  expect(screen.queryByText("Test User")).not.toBeInTheDocument();
});
