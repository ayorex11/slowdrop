import { Play } from "lucide-react";
import { TUTORIAL_VIDEO_URL } from "@/config/tutorial";
import { useGoToHow, useHowInView } from "@/lib/howItWorks";

const CLS = "sd-btn sd-btn-primary sd-tutorial fixed bottom-8 right-8 z-50 !rounded-full !px-5";

export function TutorialButton() {
  const inView = useHowInView();
  const goToHow = useGoToHow();
  if (inView) return null;

  const content = (
    <>
      <Play className="h-4 w-4 fill-current" /> Tutorial
    </>
  );

  return TUTORIAL_VIDEO_URL ? (
    <a href={TUTORIAL_VIDEO_URL} target="_blank" rel="noopener noreferrer" className={CLS} data-testid="tutorial-floating-button">
      {content}
    </a>
  ) : (
    <button type="button" onClick={goToHow} className={CLS} data-testid="tutorial-floating-button">
      {content}
    </button>
  );
}
