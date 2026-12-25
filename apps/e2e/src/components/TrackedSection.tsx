import { memo, useCallback, useRef } from "react";
import { type SectionScrollInfo } from "@react-scrollytelling/core";
import { useTrackedSectionScroll } from "@react-scrollytelling/grouped";

interface TrackedSectionProps {
  sectionID: string;
  colorClass: string;
  isFirst?: boolean;
  isLast?: boolean;
}

export const TrackedSection = memo(function TrackedSection({
  sectionID,
  colorClass,
  isFirst,
  isLast,
}: TrackedSectionProps) {
  const sectionRef = useRef<HTMLDivElement>(null);

  // Written on the element for the tests to read.
  const onScroll = useCallback(({ scrolledRatio }: SectionScrollInfo) => {
    sectionRef.current?.setAttribute("data-progress", `${scrolledRatio}`);
  }, []);
  useTrackedSectionScroll(sectionRef, sectionID, onScroll);

  const classNames = [
    "tracked-section",
    colorClass,
    isFirst ? "tracked-section--first" : "",
    isLast ? "tracked-section--last" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      ref={sectionRef}
      id={sectionID}
      className={classNames}
      data-testid={`section-${sectionID}`}
    >
      <div className="tracked-section__label">
        <span>{sectionID}</span>
      </div>
    </section>
  );
});
