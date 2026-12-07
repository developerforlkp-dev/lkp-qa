import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { getHost, getHostContent, getStayCardPrice } from "../../../utils/api";
import Main from "./index";

jest.mock("../../../utils/api", () => ({
  getHost: jest.fn(),
  getHostContent: jest.fn(),
  getStayCardPrice: jest.fn(),
}));
jest.mock("../../../components/Favorite", () => () => null);
jest.mock("../../../components/LoadingSkeleton", () => () => null);

const originalWidth = window.innerWidth;
let container;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  getHost.mockReset().mockResolvedValue({ host: { firstName: "Test Host" } });
  getHostContent.mockReset().mockResolvedValue({
    stays: [
      { itemId: 42, propertyName: "Rate from booking API", individualPrice: 0 },
      { stayId: 43, propertyName: "Listed rate", individualPrice: 0, startingPrice: "5000" },
    ],
  });
  getStayCardPrice.mockReset();
});

afterEach(() => {
  act(() => {
    ReactDOM.unmountComponentAtNode(container);
  });
  container.remove();
  window.innerWidth = originalWidth;
});

const renderProfile = async (width) => {
  window.innerWidth = width;
  // ReactDOM.render requires act because the profile loads data in an effect.
  // eslint-disable-next-line testing-library/no-unnecessary-act
  await act(async () => {
    ReactDOM.render(
      <MemoryRouter>
        <Main hostId="1" />
      </MemoryRouter>,
      container
    );
  });
};

const stayCard = (id) => container.querySelector(`a[href="/stay-details?id=${id}"]`);

test.each([390, 1024])("shows resolved and listed stay rates at viewport %i", async (width) => {
  let resolvePrice;
  getStayCardPrice.mockReturnValue(new Promise((resolve) => {
    resolvePrice = resolve;
  }));
  await renderProfile(width);

  expect(stayCard(42).textContent).not.toContain("Explore");
  expect(stayCard(43).textContent).toContain("₹5,000");
  expect(getStayCardPrice).toHaveBeenCalledTimes(1);
  expect(getStayCardPrice).toHaveBeenCalledWith(expect.objectContaining({ stayId: 42 }));

  await act(async () => {
    resolvePrice(7500);
  });

  expect(stayCard(42).textContent).toContain("₹7,500");
});

test("shows Explore on mobile when the stay has no public rate", async () => {
  getStayCardPrice.mockResolvedValue(null);
  await renderProfile(390);

  expect(stayCard(42).textContent).toContain("Explore");
});
