import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { Altair } from "./Altair";
import { duelPayout, maxStake, stakeFrom } from "./model";

beforeEach(() => history.replaceState(null, "", "/"));

describe("Altair without a configured realm", () => {
  it("makes the skip link keyboard reachable before navigation", async () => {
    render(<Altair />);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Altair home" })).toHaveFocus();
  });

  it("offers unranked practice without requesting a wallet", async () => {
    history.replaceState(null, "", "/app/practice");
    render(<Altair />);
    expect(
      await screen.findByRole("button", { name: /launch practice/i }),
    ).toBeEnabled();
    expect(screen.getByText(/unranked · unlimited/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /connect wallet/i }),
    ).toBeNull();
  });

  it("shows the three-flight allowance and all ten published shares without synthesizing a pool", () => {
    history.replaceState(null, "", "/app/weekly");
    render(<Altair />);
    expect(screen.getByText(/three free ranked flights/i)).toBeInTheDocument();
    expect(
      screen.getByText(/live game data is unavailable/i),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    expect(screen.queryByText("Current prize pool")).toBeNull();
  });

  it("shows the exact stake, fee and payout before any wallet call", () => {
    history.replaceState(null, "", "/app/duel");
    render(<Altair />);
    fireEvent.change(screen.getByLabelText("Rival pilot address"), {
      target: { value: "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" },
    });
    fireEvent.change(screen.getByLabelText("Your stake in ugnot"), {
      target: { value: "53" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Review stake" }));
    expect(screen.getByText("10 ugnot")).toBeInTheDocument();
    expect(screen.getByText("96 ugnot")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm in Adena" }),
    ).toBeDisabled();
  });
});

it("uses exact integer coin arithmetic and rejects stakes outside the realm bounds", () => {
  expect(stakeFrom("0")).toBeNull();
  expect(stakeFrom("1.5")).toBeNull();
  expect(stakeFrom(String(maxStake + 1n))).toBeNull();
  expect(stakeFrom(String(maxStake))).toBe(maxStake);
  expect(duelPayout(maxStake).fee + duelPayout(maxStake).payout).toBe(
    maxStake * 2n,
  );
});
