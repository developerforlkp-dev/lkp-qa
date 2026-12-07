import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Image, X } from "lucide-react";
import { lockBodyScroll } from "../../utils/scrollLock";
import styles from "./ItineraryDetailModal.module.css";

export function getItineraryStepImage(step, formatUrl) {
  const images = Array.isArray(step?.images) ? step.images : [];
  const imageUrls = Array.isArray(step?.imageUrls) ? step.imageUrls : [];
  for (const image of [...images, ...imageUrls, step?.imageUrl, step?.fileUrl, step?.image]) {
    const url = typeof image === "string" ? image : image?.url || image?.fileUrl || image?.imageUrl;
    const formattedUrl = url && formatUrl(url);
    if (formattedUrl) return formattedUrl;
  }
  return null;
}

export function ItineraryStepTrigger({ image = false, className = "", ...props }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={`${styles.trigger} ${image ? styles.imageTrigger : ""} ${className}`}
      {...props}
    />
  );
}

function StepImage({ src, alt, fallback, lazy = false }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img src={src} alt={alt} loading={lazy ? "lazy" : undefined} onError={() => setFailed(true)} />
  ) : fallback;
}

export const getItineraryStepTitle = (step, index) => step?.title || step?.name || `Step ${index + 1}`;

export const getItineraryStepDescription = (step) =>
  step?.fullDescription || step?.description || step?.desc || step?.text ||
  step?.pilot || step?.briefDescription || step?.about || "";

function StepDialog({ steps, selectedIndex, getImage, onSelect, onClose }) {
  const dialogRef = useRef(null);
  const activeThumbnailRef = useRef(null);
  const thumbnailsRef = useRef(null);
  const contentRef = useRef(null);
  const detailsRef = useRef(null);
  const step = steps[selectedIndex];
  const title = getItineraryStepTitle(step, selectedIndex);
  const description = getItineraryStepDescription(step);
  const image = getImage(step);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    const unlockScroll = lockBodyScroll();
    return () => {
      dialog.close();
      unlockScroll();
    };
  }, []);

  useLayoutEffect(() => {
    contentRef.current.scrollTop = 0;
    detailsRef.current.scrollTop = 0;
    const strip = thumbnailsRef.current;
    const thumbnail = activeThumbnailRef.current;
    if (!thumbnail) return;

    const bottom = thumbnail.offsetTop + thumbnail.offsetHeight;
    if (thumbnail.offsetTop < strip.scrollTop) {
      strip.scrollTop = thumbnail.offsetTop;
    } else if (bottom > strip.scrollTop + strip.clientHeight) {
      strip.scrollTop = bottom - strip.clientHeight;
    }
  }, [selectedIndex]);

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label="Itinerary details"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.panel}>
        <button type="button" className={styles.close} aria-label="Close itinerary details" onClick={onClose}>
          <X size={22} aria-hidden="true" />
        </button>
        <div className={styles.content} ref={contentRef}>
          <div className={styles.image}>
            <StepImage
              key={image}
              src={image}
              alt={title}
              fallback={<span className={styles.imageFallback}><Image size={32} aria-hidden="true" /> No image available</span>}
            />
          </div>
          <div className={styles.details} ref={detailsRef}>
            <h2 aria-live="polite">{title}</h2>
            {description && <p>{description}</p>}
          </div>
        </div>
        <nav className={styles.thumbnails} aria-label="Itinerary steps" ref={thumbnailsRef}>
          {steps.map((item, index) => {
            const selected = selectedIndex === index;
            const thumbnail = getImage(item);
            return (
              <button
                key={index}
                ref={selected ? activeThumbnailRef : null}
                type="button"
                className={styles.thumbnail}
                aria-label={`Step ${index + 1}. ${getItineraryStepTitle(item, index)}`}
                aria-current={selected ? "step" : undefined}
                onClick={() => onSelect(index)}
              >
                <StepImage key={thumbnail} src={thumbnail} alt="" lazy fallback={<span>{index + 1}</span>} />
              </button>
            );
          })}
        </nav>
      </div>
    </dialog>,
    document.body
  );
}

export default function ItineraryDetailModal(props) {
  return props.steps?.[props.selectedIndex] ? <StepDialog {...props} /> : null;
}
