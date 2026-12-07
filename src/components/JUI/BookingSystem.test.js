import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { calculateEventTotal, getEventSlotAvailability, getEventTicketPrice } from "../../utils/api";
import { BookingSystem } from "./BookingSystem";
import { BookingSystem as ReBookingSystem } from "./ReBookingSystem";

jest.mock("../../utils/api", () => ({
  calculateEventTotal: jest.fn(),
  getEventSlotAvailability: jest.fn(),
  getEventTicketPrice: jest.fn(),
}));
jest.mock("../LoginPromptModal", () => () => null);
jest.mock("../../screens/StayDetails/StayBookingSystem", () => ({ StayInlineCalendar: () => null }));

test.each([
  ["booking", BookingSystem],
  ["rebooking", ReBookingSystem],
])("%s waits for ticket confirmation and uses the selected ticket type ID", async (_, BookingDrawer) => {
  jest.useFakeTimers();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const date = "2099-04-01";
  const listing = {
    eventId: 80,
    title: "Test event",
    eventSlots: [{ eventSlotId: 24, slotName: "Afternoon session", startDate: date, startTime: "14:00", endTime: "15:00" }],
    ticketTypes: [
      { id: 123, ticketTypeId: 41, name: "Standard ticket", price: 500, maxPerBooking: 6 },
      { id: 321, ticketTypeId: 42, name: "Premium ticket", price: 750, maxPerBooking: null },
    ],
  };
  getEventSlotAvailability.mockResolvedValue([]);
  getEventTicketPrice.mockResolvedValue([]);
  calculateEventTotal.mockReset().mockImplementation(({ booking }) => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (booking.tickets[0].ticketTypeId === 42) {
          resolve({ finalPayableAmount: 750 });
        } else {
          reject({ response: { data: { error: "No Ticket Type Available" } } });
        }
      }, 30000);
    });
  });

  const click = (element) => act(() => { element.click(); });
  const findText = (selector, value) => [...document.querySelectorAll(selector)]
    .find((element) => element.textContent.trim() === value);
  const advance = async (ms) => {
    await act(async () => { jest.advanceTimersByTime(ms); });
  };

  try {
    // ReactDOM.render needs act to flush component updates.
    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter>
          <BookingDrawer listing={listing} type="event" initialDate={date} initialGuests={1} externalOpen />
        </MemoryRouter>,
        container
      );
    });

    click(findText("p", "Slot"));
    click(findText("span", "Afternoon session"));
    expect(findText("h3", "Select Ticket")).toBeTruthy();

    await advance(250);
    await advance(30000);
    expect(calculateEventTotal).not.toHaveBeenCalled();
    expect(findText("h3", "Select Ticket")).toBeTruthy();
    expect(document.body.textContent).not.toContain("No Ticket Type Available");

    click(findText("div", "Premium ticket"));
    click(findText("button", "Confirm Ticket"));
    await advance(250);
    expect(calculateEventTotal).toHaveBeenLastCalledWith({
      booking: expect.objectContaining({
        eventId: 80,
        eventSlotId: 24,
        bookingDate: date,
        adultCount: 1,
        tickets: [expect.objectContaining({ ticketTypeId: 42 })],
      }),
    });
    expect(calculateEventTotal).toHaveBeenCalledTimes(1);
    await advance(30000);
    expect(document.body.textContent).not.toContain("No Ticket Type Available");
  } finally {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
    jest.useRealTimers();
  }
});
