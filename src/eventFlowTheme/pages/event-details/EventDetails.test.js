import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { getEventAddons, getEventDetails, getEventReviews, getFilteredListings } from "../../../utils/api";
import EventDetails from "./EventDetails";

jest.mock("../../../utils/api");
jest.mock("../../../components/JUI/BookingSystem", () => ({ BookingSystem: () => null }));
jest.mock("../../../components/JUI/Footer", () => ({ Footer: () => null }));
jest.mock("../../../components/DetailPageNavPortal", () => () => null);
jest.mock("../../../components/Favorite", () => () => null);

test.each([375, 1280])("recommended event navigation resets add-on selections and subtotal at %ipx", async (width) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const originalWidth = window.innerWidth;
  const originalObserver = window.IntersectionObserver;
  window.innerWidth = width;
  window.IntersectionObserver = jest.fn(() => ({ observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }));

  getEventDetails.mockImplementation(async (id) => ({ eventId: Number(id), title: `Event ${id}` }));
  getEventAddons.mockImplementation(async (id) => [
    { addonId: 10, title: `Add-on for event ${id}`, price: id === "1" ? 100 : 250 },
  ]);
  getEventReviews.mockResolvedValue([]);
  getFilteredListings.mockResolvedValue({ listings: [{ eventId: 1, title: "Event 1" }, { eventId: 2, title: "Event 2" }] });

  const addButton = () => Array.from(container.querySelectorAll("button"))
    .find((button) => button.textContent === "Add");
  const subtotal = () => Array.from(container.querySelectorAll("p"))
    .find((label) => label.textContent === "Subtotal")?.nextElementSibling.textContent;

  try {
    // ReactDOM.render needs act to flush effects from the initial render.
    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={["/event?id=1"]}>
          <EventDetails />
        </MemoryRouter>,
        container
      );
    });

    act(() => { addButton().click(); });
    expect(subtotal()).toBe("₹100.00");
    expect(container.textContent).toContain("More Events You Might Like");

    await act(async () => { container.querySelector('a[href="/event?id=2"]').click(); });
    expect(container.textContent).toContain("Add-on for event 2");
    expect(subtotal()).toBeUndefined();

    act(() => { addButton().click(); });
    expect(subtotal()).toBe("₹250.00");
  } finally {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
    window.innerWidth = originalWidth;
    window.IntersectionObserver = originalObserver;
  }
});
