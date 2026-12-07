import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import MobileExperienceView from "./MobileExperienceView";

jest.mock("../../components/Favorite", () => () => null);
jest.mock("../../components/FullScreenImage", () => () => <div data-photo-viewer />);
jest.mock("../../components/JUI/BookingSystem", () => ({ BookingSystem: () => null }));
jest.mock("../../components/CuratedContent", () => () => null);

test("activity images and descriptions open the same details dialog with step navigation", () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const description = "Walk through the gardens.\nMeet the local growers at the end of the trail.";
  const originalObserver = window.IntersectionObserver;
  const originalScrollTo = window.scrollTo;
  const dialogPrototype = window.HTMLDialogElement.prototype;
  const { showModal, close } = dialogPrototype;

  window.IntersectionObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
  window.scrollTo = jest.fn();
  dialogPrototype.showModal = function () { this.open = true; };
  dialogPrototype.close = function () { this.open = false; };

  try {
    // This is ReactDOM.render, so effects still need to be flushed with act.
    // eslint-disable-next-line testing-library/no-unnecessary-act
    act(() => {
      ReactDOM.render(
        <MemoryRouter>
          <MobileExperienceView
            galleryItems={[]}
            selectedAddOns={[]}
            formatImageUrl={(url) => url}
            listing={{
              keyActivities: [],
              activities: [
                { title: "Garden walk", imageUrl: "/garden.jpg", description: "Explore the garden.", fullDescription: description },
                { name: "Tea tasting", about: "Taste teas grown on the estate." },
              ],
            }}
          />
        </MemoryRouter>,
        container
      );
    });

    const click = (element) => act(() => { element.click(); });
    const getDialog = () => document.querySelector("dialog[open]");

    click(container.querySelector('button[aria-label="View details for Garden walk"]'));
    const dialog = getDialog();
    expect(dialog.querySelector("h2").textContent).toBe("Garden walk");
    expect(dialog.querySelector("p").textContent).toBe(description);
    expect(dialog.querySelector('img[alt="Garden walk"]').getAttribute("src")).toBe("/garden.jpg");
    expect(document.querySelector("[data-photo-viewer]")).toBeNull();

    click(dialog.querySelector('button[aria-label="Step 2. Tea tasting"]'));
    expect(getDialog()).toBe(dialog);
    expect(dialog.querySelector("h2").textContent).toBe("Tea tasting");
    expect(dialog.querySelector("p").textContent).toBe("Taste teas grown on the estate.");
    expect(dialog.querySelector('[aria-current="step"]').getAttribute("aria-label")).toBe("Step 2. Tea tasting");

    click(dialog.querySelector('button[aria-label="Close itinerary details"]'));
    expect(getDialog()).toBeNull();
    click([...container.querySelectorAll('button[aria-haspopup="dialog"]')]
      .find((button) => button.textContent === "Taste teas grown on the estate."));
    expect(getDialog().querySelector("h2").textContent).toBe("Tea tasting");
  } finally {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
    window.IntersectionObserver = originalObserver;
    window.scrollTo = originalScrollTo;
    dialogPrototype.showModal = showModal;
    dialogPrototype.close = close;
  }
});
