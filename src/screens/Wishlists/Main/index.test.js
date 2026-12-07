import React from "react";
import { render as mount, unmountComponentAtNode } from "react-dom";
import { act } from "react-dom/test-utils";
import Main from "./index";
import { getCustomerWishlistItems } from "../../../utils/api";

jest.mock("../../../utils/api", () => ({ getCustomerWishlistItems: jest.fn() }));
jest.mock("../../../hooks/useWishlist", () => ({ primeWishlistCache: jest.fn() }));
jest.mock("../../../components/Card", () => () => null);
jest.mock("../../../components/LoginPromptModal", () => ({ onClose }) => (
  <button onClick={onClose}>Close login</button>
));

let container;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  localStorage.removeItem("jwtToken");
  getCustomerWishlistItems.mockReset();
});

afterEach(() => {
  act(() => {
    unmountComponentAtNode(container);
  });
  container.remove();
  localStorage.removeItem("jwtToken");
});

const renderWishlist = async () => {
  await act(async () => {
    mount(<Main />, container);
  });
};

test("a signed-out visitor can open and dismiss the sign-in prompt without fetching a wishlist", async () => {
  await renderWishlist();
  expect(container.textContent).toContain("Sign in to view your wishlist");
  expect(getCustomerWishlistItems).not.toHaveBeenCalled();

  act(() => container.querySelector("button").click());
  expect(container.textContent).toContain("Close login");

  const closeButton = Array.from(container.querySelectorAll("button"))
    .find((button) => button.textContent === "Close login");
  act(() => closeButton.click());
  expect(container.textContent).not.toContain("Close login");
  expect(container.textContent).toContain("Sign in to view your wishlist");
});

test.each([401, 403])("shows the sign-in prompt when the wishlist API returns %i", async (status) => {
  localStorage.setItem("jwtToken", "test-token");
  getCustomerWishlistItems.mockRejectedValue({ response: { status } });

  await renderWishlist();
  expect(container.textContent).toContain("Sign in to view your wishlist");
});

test("shows an empty state when a signed-in user has no saved items", async () => {
  localStorage.setItem("jwtToken", "test-token");
  getCustomerWishlistItems.mockResolvedValue([]);

  await renderWishlist();
  expect(container.textContent).toContain("Your wishlist is empty");
  expect(container.textContent).not.toContain("Sign in");
});
