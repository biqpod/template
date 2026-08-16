import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const { t } = useTranslation();

  const handleDismiss = useCallback(() => {
    setIsVisible(false);
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    // Quick, simple duration (800ms) with clean auto-dismiss
    const timer = setTimeout(() => {
      handleDismiss();
    }, 900);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        handleDismiss();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleDismiss]);

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div
        id="splash-screen"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        onClick={handleDismiss}
        className="fixed inset-0 z-50 flex flex-col justify-between items-center bg-background/95 backdrop-blur-sm p-6 cursor-pointer select-none"
        role="dialog"
        aria-label="Splash Screen"
      >
        {/* Top bar with quick Skip button */}
        <div className="w-full flex justify-end">
          <button
            id="splash-skip-button"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleDismiss();
            }}
            className="text-xs font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-3 py-1.5 rounded-full transition-colors"
          >
            {t("common.skip", "Skip")} ✕
          </button>
        </div>

        {/* Center content: Simple & elegant animation */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="flex flex-col items-center text-center gap-4 max-w-sm"
        >
          <div className="w-16 h-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shadow-lg font-bold text-2xl tracking-tight">
            T
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              Template
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("splash_tagline", "Modern fullstack starter template")}
            </p>
          </div>

          {/* Simple subtle loading indicator */}
          <div className="w-32 h-1 bg-muted rounded-full overflow-hidden mt-2">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 0.85, ease: "easeInOut" }}
            />
          </div>
        </motion.div>

        {/* Bottom helper text */}
        <div className="text-xs text-muted-foreground/60">
          {t("splash_loading", "Loading...")}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
