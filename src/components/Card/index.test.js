import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import Card from "./index";
import { getStayCardPrice } from "../../utils/api";

jest.mock("../../utils/api", () => ({ getStayCardPrice: jest.fn() }));
jest.mock("../Favorite", () => () => null);

const originalWidth = window.innerWidth;
let container;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  getStayCardPrice.mockReset().mockResolvedValue(7500);
});

afterEach(() => {
  act(() => {
    ReactDOM.unmountComponentAtNode(container);
  });
  container.remove();
  window.innerWidth = originalWidth;
});

test.each([
  [390, false, true],
  [1024, false, false],
  [390, true, false],
])("loads a missing stay rate at viewport %i with hidePrice=%s", async (width, hidePrice, shouldLoad) => {
  window.innerWidth = width;
  const item = {
    title: "Test stay",
    itemType: "stay",
    url: "/stay-details?id=42",
    rawListing: { id: 42, individualPrice: 0 },
  };

  await act(async () => {
    ReactDOM.render(
      <MemoryRouter>
        <Card item={item} hidePrice={hidePrice} />
      </MemoryRouter>,
      container
    );
  });

  if (shouldLoad) {
    expect(getStayCardPrice).toHaveBeenCalledWith({ ...item.rawListing, stayId: "42" });
    expect(container.textContent).toContain("₹7,500");
  } else {
    expect(getStayCardPrice).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("₹7,500");
  }
});
