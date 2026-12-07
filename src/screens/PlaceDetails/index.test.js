import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { getPlaceDetails } from "../../utils/api";
import PlaceDetails from "./index";

jest.mock("../../utils/api", () => ({ getPlaceDetails: jest.fn() }));
jest.mock("../../hooks/useDarkMode", () => () => ({ value: false }));
jest.mock("../../components/Favorite", () => () => null);
jest.mock("../../components/JournalSpreadCarousel", () => () => null);
jest.mock("../../components/RelatedListingsStrip", () => () => null);
jest.mock("../../components/DetailPageNavPortal", () => () => null);
jest.mock("../../components/CuratedContent", () => () => null);
jest.mock("../../components/JUI/Footer", () => ({ Footer: () => null }));

test("opens the Place itinerary on desktop and mobile and keeps the selected stop on resize", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);

  const originalWidth = window.innerWidth;
  const originalScrollTo = window.scrollTo;
  const originalObserver = window.IntersectionObserver;
  const dialogPrototype = window.HTMLDialogElement.prototype;
  const { showModal, close } = dialogPrototype;
  window.innerWidth = 1280;
  window.scrollTo = jest.fn();
  window.IntersectionObserver = jest.fn(() => ({ observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }));
  dialogPrototype.showModal = function () { this.open = true; };
  dialogPrototype.close = function () { this.open = false; };

  getPlaceDetails.mockResolvedValue({
    placeId: 1,
    placeName: "River Park",
    coverImageUrl: "/cover.jpg",
    itinerary: [
      { title: "Trailhead", imageUrl: "/trailhead.jpg", description: "Find the path by the bridge." },
      { name: "Lookout", images: [{ fileUrl: "/public-objects/lookout.jpg" }], desc: "A short climb.", fullDescription: "Follow the stone steps to the lookout above the river." },
      { title: "Rest stop", text: "Pause by the river." },
      { title: "Return", description: "Walk back along the riverside path." },
    ],
  });

  try {
    // This is ReactDOM.render, so effects still need to be flushed with act.
    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={["/place-details?id=1"]}>
          <PlaceDetails />
        </MemoryRouter>,
        container
      );
    });

    const click = (button) => act(() => { button.click(); });
    const findTrigger = (text) => [...container.querySelectorAll('button[aria-haspopup="dialog"]')]
      .find((button) => button.textContent.trim() === text);
    const getDialog = () => document.querySelector("dialog[open]");

    click(findTrigger("View itinerary"));
    const dialog = getDialog();
    expect(dialog.querySelector("h2").textContent).toBe("Trailhead");
    expect(dialog.querySelectorAll('nav[aria-label="Itinerary steps"] button')).toHaveLength(4);

    click(dialog.querySelector('button[aria-label="Step 4. Return"]'));
    act(() => {
      window.innerWidth = 390;
      window.dispatchEvent(new Event("resize"));
    });
    expect(getDialog()).toBe(dialog);
    expect(dialog.querySelector("h2").textContent).toBe("Return");

    click(dialog.querySelector('button[aria-label="Close itinerary details"]'));
    click(container.querySelector('button[aria-label="View details for Lookout"]'));
    expect(getDialog().querySelector("p").textContent).toBe("Follow the stone steps to the lookout above the river.");
    expect(getDialog().querySelector('img[alt="Lookout"]').getAttribute("src")).toBe("/public-objects/lookout.jpg");

    click(getDialog().querySelector('button[aria-label="Close itinerary details"]'));
    click(findTrigger("Pause by the river."));
    expect(getDialog().querySelector("h2").textContent).toBe("Rest stop");
    expect(getDialog().textContent).toContain("No image available");
  } finally {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
    window.innerWidth = originalWidth;
    window.scrollTo = originalScrollTo;
    window.IntersectionObserver = originalObserver;
    dialogPrototype.showModal = showModal;
    dialogPrototype.close = close;
  }
});
