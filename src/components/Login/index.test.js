import React from "react";
import ReactDOM from "react-dom";
import { act, Simulate } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { sendPhoneOTP } from "../../utils/api";
import Login from "./index";

jest.mock("@react-oauth/google", () => ({ GoogleLogin: () => null }));
jest.mock("../../utils/api", () => ({ sendPhoneOTP: jest.fn() }));

test("explains the OTP rate limit and lets the user retry the same number", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  sendPhoneOTP
    .mockRejectedValueOnce({
      response: { status: 429 },
      message: "Request failed with status code 429",
    })
    .mockResolvedValueOnce({ requiresProfileCompletion: false });

  try {
    // ReactDOM.render needs act to flush component updates.
    // eslint-disable-next-line testing-library/no-unnecessary-act
    act(() => {
      ReactDOM.render(<MemoryRouter><Login /></MemoryRouter>, container);
    });
    const input = container.querySelector('input[type="tel"]');
    const form = container.querySelector("form");

    act(() => {
      Simulate.change(input, { target: { value: "9876543210" } });
    });
    await act(async () => {
      Simulate.submit(form);
    });

    const message = container.querySelector('[role="alert"]').textContent;
    expect(message).toContain("Too many verification code requests for this number");
    expect(message).toContain("before requesting another code");
    expect(message).not.toContain("429");
    expect(input.value).toBe("9876543210");
    expect(sendPhoneOTP).toHaveBeenCalledWith("9876543210", "+91");

    await act(async () => {
      Simulate.submit(form);
    });
    expect(container.textContent).toContain("Enter your security code");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  } finally {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  }
});
